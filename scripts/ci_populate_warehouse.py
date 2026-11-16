"""
CI-only fixture script: populates warehouse.duckdb with minimal mocked data
so dbt can run without hitting live APIs in CI.

This script reuses the exact mock patterns from the existing test files:
- ingestion/test_worldbank_pipeline.py patches worldbank_source._session.get
- ingestion/test_psa_cpi_pipeline.py patches psa_cpi_source._fetch_cpi_csv

Run this before dbt seed/run/test in CI.
"""

import pathlib
import sys
import shutil
from unittest.mock import patch, MagicMock

# Add ingestion/ to path so we can import the sources
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "ingestion"))

import dlt
from worldbank_source import worldbank_source
from psa_cpi_source import psa_cpi_source, RAW_LANDING_DIR
from psa_weights_source import psa_weights_source
import csv
import io

WAREHOUSE_PATH = pathlib.Path(__file__).parent.parent / "warehouse.duckdb"

# Minimal fixture data matching the test patterns
WB_FIXTURE_PAYLOAD = (
    {"page": 1, "pages": 1, "per_page": 1000, "total": 2},
    [
        {
            "indicator": {"id": "NY.GDP.MKTP.CD", "value": "GDP (current US$)"},
            "country": {"id": "PH", "value": "Philippines"},
            "countryiso3code": "PHL",
            "date": "2023",
            "value": 437147404860.9,
            "unit": "",
        },
        {
            "indicator": {"id": "NY.GDP.MKTP.CD", "value": "GDP (current US$)"},
            "country": {"id": "ID", "value": "Indonesia"},
            "countryiso3code": "IDN",
            "date": "2023",
            "value": 1371171607679.0,
            "unit": "",
        },
    ],
)

DIVISIONS = ['01 - FOOD AND NON-ALCOHOLIC BEVERAGES', '02 - ALCOHOLIC BEVERAGES AND TOBACCO', '03 - CLOTHING AND FOOTWEAR', '04 - HOUSING, WATER, ELECTRICITY, GAS, AND OTHER FUELS', '05 - FURNISHINGS, HOUSEHOLD EQUIPMENT AND ROUTINE HOUSEHOLD MAINTENANCE', '06 - HEALTH', '07 - TRANSPORT', '08 - INFORMATION AND COMMUNICATION', '09 - RECREATION, SPORT AND CULTURE', '10 - EDUCATION SERVICES', '11 - RESTAURANTS AND ACCOMMODATION SERVICES', '12 - FINANCIAL SERVICES', '13 - PERSONAL CARE, AND MISCELLANEOUS GOODS AND SERVICES']

def _csv(header, rows):
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(header)
    writer.writerows(rows)
    return out.getvalue()


GEOGRAPHIES = ["PHILIPPINES", "..National Capital Region (NCR)"]
COMMODITIES = ["0 - ALL ITEMS", *DIVISIONS]
MONTHS = [f"{year} {month}" for year in (2018, 2019) for month in ("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")]
PSA_CPI_FIXTURE = _csv(
    ["Geolocation", "Commodity Description", *MONTHS],
    ([geo, commodity, *[100 + i / 10 for i in range(24)]] for geo in GEOGRAPHIES for commodity in COMMODITIES),
)
PSA_WEIGHTS_FIXTURE = _csv(
    ["Geolocation", "Commodity Description", "Weights"],
    ([geo, commodity, 100 if commodity == "0 - ALL ITEMS" else 100 / len(DIVISIONS)] for geo in GEOGRAPHIES for commodity in COMMODITIES),
)


def _mock_worldbank_ingestion():
    """Populate raw_wb.wb_observations with minimal fixture data."""
    print("Populating raw_wb.wb_observations with CI fixture data...")

    mock_response = MagicMock()
    mock_response.json.return_value = WB_FIXTURE_PAYLOAD
    mock_response.raise_for_status.return_value = None
    mock_get = MagicMock(return_value=mock_response)

    with patch("worldbank_source._session.get", mock_get):
        pipeline = dlt.pipeline(
            pipeline_name="worldbank_ci",
            pipelines_dir=str(WAREHOUSE_PATH.parent / ".dlt_pipelines"),
            destination=dlt.destinations.duckdb(str(WAREHOUSE_PATH)),
            dataset_name="raw_wb",
        )
        load_info = pipeline.run(
            worldbank_source(
                countries=["PHL", "IDN"],
                indicators={"NY.GDP.MKTP.CD": "gdp_current_usd"}
            )
        )
        assert not load_info.has_failed_jobs, load_info

    with pipeline.sql_client() as client:
        count = client.execute_sql("SELECT COUNT(*) FROM raw_wb.wb_observations")[0][0]
    print(f"Loaded {count} rows into raw_wb.wb_observations")


def _mock_psa_cpi_ingestion():
    """Populate raw_psa.cpi_observations with minimal fixture data."""
    print("Populating raw_psa.cpi_observations with CI fixture data...")

    # Clean up any existing raw landing directory
    shutil.rmtree(RAW_LANDING_DIR, ignore_errors=True)

    with patch("psa_cpi_source._fetch_cpi_csv", return_value=PSA_CPI_FIXTURE):
        pipeline = dlt.pipeline(
            pipeline_name="psa_ci",
            pipelines_dir=str(WAREHOUSE_PATH.parent / ".dlt_pipelines"),
            destination=dlt.destinations.duckdb(str(WAREHOUSE_PATH)),
            dataset_name="raw_psa",
        )
        load_info = pipeline.run(psa_cpi_source())
        assert not load_info.has_failed_jobs, load_info

    with pipeline.sql_client() as client:
        count = client.execute_sql("SELECT COUNT(*) FROM raw_psa.cpi_observations")[0][0]
    print(f"Loaded {count} rows into raw_psa.cpi_observations")


def _mock_psa_weights_ingestion():
    with patch("psa_weights_source._fetch_weights_csv", return_value=PSA_WEIGHTS_FIXTURE):
        pipeline = dlt.pipeline(
            pipeline_name="psa_weights_ci",
            destination=dlt.destinations.duckdb(str(WAREHOUSE_PATH)),
            dataset_name="raw_psa",
            pipelines_dir=str(WAREHOUSE_PATH.parent / ".dlt_pipelines"),
        )
        load_info = pipeline.run(psa_weights_source())
        assert not load_info.has_failed_jobs, load_info


def main():
    if WAREHOUSE_PATH.exists():
        raise SystemExit("Fixture warehouse already exists. Use scripts/verify_pipeline.py for an isolated run.")
    _mock_worldbank_ingestion()
    _mock_psa_cpi_ingestion()
    _mock_psa_weights_ingestion()
    print("CI fixture warehouse populated successfully")


if __name__ == "__main__":
    main()
