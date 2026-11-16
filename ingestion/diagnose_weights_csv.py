"""
Diagnose the actual CSV structure of the PSA Weights table response.
"""

import sys
import pathlib

sys.path.insert(0, str(pathlib.Path(__file__).parent))

from psa_http_client import build_session, psa_rate_limiter, PXWEB_BASE

TABLE_PATH = "DB/2M/PI/CPI/2018/0012M4ACP12.px"

# Geolocation codes for THIS table (table-specific - NOT the CPI table's
# codes). NIR does not exist in the 2018-base weights table.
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
]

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

print("Status:", resp.status_code)
print("\nFull CSV response:")
print(resp.text)
print("\n\nDistinct geolocations returned:")
lines = resp.text.split('\n')
geolocations = set()
for line in lines[1:]:  # Skip header
    if line.strip():
        geo = line.split(',')[0].strip('"')
        if geo:
            geolocations.add(geo)
for geo in sorted(geolocations):
    print(f"  {geo}")
