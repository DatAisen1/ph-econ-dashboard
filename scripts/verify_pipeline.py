"""Build/test/export fixtures in a temporary project, preserving local data."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent.parent


def main():
    dbt = [sys.executable, "-m", "dbt.cli.main"]
    with tempfile.TemporaryDirectory(prefix="ph-econ-check-") as directory:
        workspace = Path(directory)
        print(f"Isolated verification: {workspace}", flush=True)
        for folder in ("ingestion", "export", "transform", "seeds", "scripts", "orchestration"):
            shutil.copytree(ROOT / folder, workspace / folder, ignore=shutil.ignore_patterns("__pycache__", "target", "logs"))
        env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1", DLT_TELEMETRY="false", DLT_DATA_DIR=str(workspace / ".dlt_data"))
        def run(args, cwd=workspace):
            subprocess.run(args, cwd=cwd, env=env, check=True)
        for script in ("test_worldbank_pipeline.py", "test_psa_cpi_pipeline.py", "test_psa_weights_pipeline.py", "test_jsonstat2.py"):
            run([sys.executable, "-B", script], workspace / "ingestion")
        run([sys.executable, "-B", "test_transform_export.py"], workspace / "export")
        run([sys.executable, "-B", "scripts/ci_populate_warehouse.py"])
        if not (workspace / "transform/dbt_packages/dbt_utils").exists():
            run([*dbt, "deps", "--profiles-dir", "."], workspace / "transform")
        run([*dbt, "build", "--profiles-dir", "."], workspace / "transform")
        run([sys.executable, "-B", "export/build_export.py"])
        data = workspace / "web/public/data"
        for name in ("ph_detail", "ph_commodity", "country_comparison", "ph_weights"):
            assert json.loads((data / f"{name}.json").read_text()), name
        weights = json.loads((data / "ph_weights.json").read_text())
        assert len(weights) == 2
        for row in weights:
            assert len(row) == 14
            assert abs(sum(v for k, v in row.items() if k != "geolocation_name") - 100) < 0.001
        run([sys.executable, "-B", "-c", "from dagster import Definitions; from orchestration.ph_econ_orchestration.definitions import defs; Definitions.validate_loadable(defs); print('Dagster graph validated')"])
        print("PASS: isolated ingestion, dbt build/tests, all exports, Dagster graph", flush=True)


if __name__ == "__main__":
    main()
