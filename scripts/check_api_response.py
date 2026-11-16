"""
Check what the PSA API actually returns for the full GEOLOCATION_CODES list.
"""

import sys
import pathlib

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "ingestion"))

from psa_http_client import build_session, psa_rate_limiter, PXWEB_BASE

TABLE_PATH = "DB/2M/PI/CPI/2018/0012M4ACP12.px"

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
    "60",   # Region VII (Central Visayas)
    "66",   # Region VIII (Eastern Visayas)
    "74",   # Region IX (Zamboanga Peninsula)
    "80",   # Region X (Northern Mindanao)
    "88",   # Region XI (Davao Region)
    "95",   # Region XII (SOCCSKSARGEN)
    "101",  # BARMM
    "108",  # Region XIII (Caraga)
    "115",  # Negros Island Region (NIR)
]

COMMODITY_CODES = ["0"]  # Just ALL ITEMS for checking

def _build_query() -> dict:
    return {
        "query": [
            {"code": "Geolocation", "selection": {"filter": "item", "values": GEOLOCATION_CODES}},
            {"code": "Commodity Description", "selection": {"filter": "item", "values": COMMODITY_CODES}},
        ],
        "response": {"format": "csv"},
    }

session = build_session()
psa_rate_limiter.wait_if_needed()
resp = session.post(
    f"{PXWEB_BASE}/{TABLE_PATH}",
    json=_build_query(),
    timeout=60,
)
resp.raise_for_status()

print("Requested geolocation codes:", GEOLOCATION_CODES)
print("\nDistinct geolocations returned:")
lines = resp.text.split('\n')
geolocations = set()
for line in lines[1:]:  # Skip header
    if line.strip():
        geo = line.split(',')[0].strip('"')
        if geo:
            geolocations.add(geo)
for geo in sorted(geolocations):
    print(f"  {geo}")

print(f"\nRequested: {len(GEOLOCATION_CODES)} codes")
print(f"Returned: {len(geolocations)} geolocations")
