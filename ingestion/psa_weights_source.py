"""
dlt source for PSA OpenSTAT's CPI Weights table.

Table: "Consumer Price Index for All Income Households by Commodity Group
(2018=100): Weights", 0012M4ACP12.px.

SCOPE:
  - Geolocation: PHILIPPINES + 17 top-level regions (see GEOLOCATION_CODES
    below). IMPORTANT: geolocation codes are TABLE-SPECIFIC - they are
    NOT the same codes as psa_cpi_source.py's GEOLOCATION_CODES. The CPI
    table's code 60 is "Region VII"; in this table code 60 is the City of
    Iloilo (a provincial row) and Region VII is code 62. Reusing CPI codes
    here silently fetches provinces instead of regions.
  - Negros Island Region (NIR) does NOT exist in this table: NIR was
    created in June 2024, after the 2018-base weights were set. Its
    provinces' weights live inside Regions VI and VII. Coverage is
    therefore PHILIPPINES + 17 regions (252 rows), not 19 geographies.
  - The table also contains "Areas Outside National Capital Region (NCR)"
    (code 2), a national-level aggregate - excluded because it is not a
    dashboard region.
  - Commodity Description: ALL ITEMS + all 13 top-level commodity divisions
    (same 14 codes as psa_cpi_source.py's COMMODITY_CODES - verified
    identical across the two tables).
  - NO Year/Period dimension exists on this table - weights are static,
    not time-series data.

RESPONSE SHAPE: Since there's no time dimension, the CSV layout is:
- 3 columns: Geolocation, Commodity Description, Weights
- One row per (geolocation, commodity) combination
- Already in long format (no melting needed, unlike the CPI table which
  has columns for each Year+Period combination)
"""

import io
import pathlib
import datetime

import dlt
import pandas as pd

from psa_http_client import build_session, psa_rate_limiter, PXWEB_BASE

TABLE_PATH = "DB/2M/PI/CPI/2018/0012M4ACP12.px"

# Geolocation codes for THIS table - fetched from the table's own
# /PXWeb metadata (the dimension values differ from the CPI table's).
# PHILIPPINES + 17 regions; NIR does not exist in the 2018-base weights,
# and "Areas Outside NCR" (code 2) is a national aggregate, not a region.
GEOLOCATION_CODES = [
    "0",    # PHILIPPINES (national)
    "1",    # NCR
    "3",    # CAR
    "11",   # Region I (Ilocos Region)
    "16",   # Region II (Cagayan Valley)
    "22",   # Region III (Central Luzon)
    "32",   # Region IV-A (CALABARZON)
    "39",   # MIMAROPA Region
    "46",   # Region V (Bicol Region)
    "53",   # Region VI (Western Visayas)
    "62",   # Region VII (Central Visayas)
    "70",   # Region VIII (Eastern Visayas)
    "78",   # Region IX (Zamboanga Peninsula)
    "84",   # Region X (Northern Mindanao)
    "92",   # Region XI (Davao Region)
    "99",   # Region XII (SOCCSKSARGEN)
    "106",  # BARMM
    "112",  # Region XIII (Caraga)
]

COMMODITY_CODES = [
    "0",    # ALL ITEMS
    "1",    # 01 Food and non-alcoholic beverages
    "79",   # 02 Alcoholic beverages and tobacco
    "97",   # 03 Clothing and footwear
    "119",  # 04 Housing, water, electricity, gas, and other fuels
    "141",  # 05 Furnishings, household equipment and routine household maintenance
    "180",  # 06 Health
    "203",  # 07 Transport
    "242",  # 08 Information and communication
    "264",  # 09 Recreation, sport and culture
    "307",  # 10 Education services
    "323",  # 11 Restaurants and accommodation services
    "330",  # 12 Financial services
    "336",  # 13 Personal care, and miscellaneous goods and services
]

RAW_LANDING_DIR = pathlib.Path(__file__).resolve().parent.parent / "raw" / "psa"

_session = build_session()


def _build_query() -> dict:
    return {
        "query": [
            {"code": "Geolocation", "selection": {"filter": "item", "values": GEOLOCATION_CODES}},
            {"code": "Commodity Description", "selection": {"filter": "item", "values": COMMODITY_CODES}},
        ],
        "response": {"format": "csv"},
    }


def _land_raw(csv_text: str) -> pathlib.Path:
    RAW_LANDING_DIR.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.utcnow().strftime("%Y%m%dT%H%M%S")
    path = RAW_LANDING_DIR / f"weights_{ts}.csv"
    path.write_text(csv_text)
    return path


def _fetch_weights_csv() -> str:
    """Isolated so tests can monkeypatch this one function instead of the network."""
    psa_rate_limiter.wait_if_needed()
    resp = _session.post(
        f"{PXWEB_BASE}/{TABLE_PATH}",
        json=_build_query(),
        timeout=60,
    )
    resp.raise_for_status()
    return resp.text


def parse_csv_to_records(csv_text: str) -> list[dict]:
    """
    Pure function (no I/O) so it's independently testable against a fixture.

    The weights table CSV layout is:
    - 3 columns: Geolocation, Commodity Description, Weights
    - One row per (geolocation, commodity) combination
    - No melting needed - already in long format

    NOTE: The API returns both regional-level (e.g., "..National Capital Region (NCR)")
    and provincial-level (e.g., "....City of Iloilo (Capital)") geolocations.
    We filter to only regional-level data that matches the CPI dataset's structure.
    """
    df = pd.read_csv(io.StringIO(csv_text), na_values=["..", "-", ""])

    records = []
    for _, row in df.iterrows():
        geo_name = row["Geolocation"]
        # Filter out provincial-level geolocations (start with "....")
        # Keep only regional-level (start with "..") and national (no prefix)
        if geo_name.startswith("...."):
            continue

        # Normalize geolocation names to match CPI data format
        # Remove leading ".." for regional geolocations
        normalized_geo = geo_name
        if geo_name.startswith(".."):
            normalized_geo = geo_name[2:]

        records.append({
            "geolocation_name": normalized_geo,
            "commodity_name": row["Commodity Description"],
            "weight_value": None if pd.isna(row["Weights"]) else float(row["Weights"]),
        })
    return records


@dlt.resource(
    name="cpi_weights",
    write_disposition="merge",
    primary_key=("geolocation_name", "commodity_name"),
)
def cpi_weights():
    csv_text = _fetch_weights_csv()
    raw_path = _land_raw(csv_text)

    for record in parse_csv_to_records(csv_text):
        record["_raw_snapshot_path"] = str(raw_path)
        yield record


@dlt.source
def psa_weights_source():
    yield cpi_weights()


# --- Why "merge", not "replace" or "append", for this table ---
# Same reasoning as PSA CPI: weights are static reference data that PSA
# occasionally revises. "append" would add duplicate rows for the same
# (geolocation, commodity) on every run. "replace" wipes the entire table
# on each run, which is safe but wasteful for a mature pipeline.
#
# "merge" (upsert on a primary key) is the correct choice: it updates
# existing (geolocation, commodity) rows with revised values and inserts
# new ones, without wiping history. With the composite primary key
# (geolocation_name, commodity_name), each weight has exactly one row
# that reflects the most recent authoritative value from PSA.
