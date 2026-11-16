"""
Test script to verify the export asset works correctly without requiring
the full Dagster dev server to be running.

This directly calls the build_export logic that the asset wraps.
"""

import sys
import pathlib

# Add export path to imports
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "export"))

from build_export import main as build_export_main

# Test the export logic directly
print("Testing export logic directly...")
build_export_main()
print("Export logic executed successfully")
