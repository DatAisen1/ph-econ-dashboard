"""Run the full refresh with the active Python environment.

Usage: python scripts/materialize_all.py
"""
import pathlib
import subprocess
import sys

PROJECT_ROOT = pathlib.Path(__file__).resolve().parent.parent


def main():
    dbt = [sys.executable, "-m", "dbt.cli.main"]
    for script in ("run_worldbank.py", "run_psa_cpi.py", "run_psa_weights.py"):
        subprocess.run([sys.executable, str(PROJECT_ROOT / "ingestion" / script)], cwd=PROJECT_ROOT, check=True)
    subprocess.run([*dbt, "deps", "--profiles-dir", "."], cwd=PROJECT_ROOT / "transform", check=True)
    subprocess.run([*dbt, "build", "--profiles-dir", "."], cwd=PROJECT_ROOT / "transform", check=True)
    subprocess.run([sys.executable, str(PROJECT_ROOT / "export/build_export.py")], cwd=PROJECT_ROOT, check=True)


if __name__ == "__main__":
    main()
