"""
run_all_tests.py  –  One-click script to run all Selenium tests and
                     print a pretty summary.

Usage:
    python tests/selenium_tests/run_all_tests.py

Requirements:
  - Chrome browser installed
  - Vite dev server running: npm run dev  (http://localhost:5173)
  - FastAPI backend running: uvicorn app.main:app --reload  (http://127.0.0.1:8000)
"""

import subprocess
import sys
import os

# Path to the selenium_tests folder (this file lives there)
TESTS_DIR = os.path.dirname(os.path.abspath(__file__))


def main():
    print("\n" + "=" * 65)
    print("  NariBazar — Selenium UI Test Suite")
    print("=" * 65)
    print("  ✔  Make sure Chrome is installed")
    print("  ✔  Vite dev server:  npm run dev  → http://localhost:5173")
    print("  ✔  FastAPI backend:  uvicorn app.main:app --reload")
    print("=" * 65 + "\n")

    result = subprocess.run(
        [
            sys.executable, "-m", "pytest",
            TESTS_DIR,
            "-v",                   # verbose
            "--tb=short",           # short tracebacks
            "--no-header",
            "-p", "no:warnings",
        ],
        cwd=os.path.join(TESTS_DIR, "..", ".."),  # project root
    )

    print("\n" + "=" * 65)
    if result.returncode == 0:
        print("  ✅  ALL TESTS PASSED")
    else:
        print("  ❌  SOME TESTS FAILED — check output above")
    print("=" * 65 + "\n")

    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
