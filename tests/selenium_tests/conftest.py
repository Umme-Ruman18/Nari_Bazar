"""
conftest.py  –  Pytest fixtures shared across all Selenium tests.

Sets up a Chrome WebDriver using webdriver-manager (no manual
ChromeDriver download needed) and tears it down after every test.
"""

import pytest
from selenium import webdriver
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.chrome.options import Options
from webdriver_manager.chrome import ChromeDriverManager

# ------------------------------------------------------------------ #
#  Change these two constants to match your running dev environment.  #
# ------------------------------------------------------------------ #
BASE_URL = "http://localhost:5173"   # Vite dev server
IMPLICIT_WAIT = 10                   # seconds

# ------------------------------------------------------------------ #
#  Admin credentials (hardcoded in Login.jsx)                         #
# ------------------------------------------------------------------ #
ADMIN_EMAIL    = "info@naribazar.in"
ADMIN_PASSWORD = "594867"

# ------------------------------------------------------------------ #
#  Test user credentials (must exist in your DB / Supabase)           #
# ------------------------------------------------------------------ #
TEST_USER_EMAIL    = "testuser@example.com"
TEST_PROVIDER_EMAIL = "testprovider@example.com"


@pytest.fixture(scope="function")
def driver():
    """
    Yield a fresh Chrome WebDriver for each test function.
    Uses headless=False so you can watch the browser run.
    Change to headless=True for CI.
    """
    options = Options()
    # options.add_argument("--headless")      # uncomment for headless / CI
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")
    options.add_argument("--window-size=1400,900")
    options.add_argument("--start-maximized")

    service = Service(ChromeDriverManager().install())
    browser = webdriver.Chrome(service=service, options=options)
    browser.implicitly_wait(IMPLICIT_WAIT)
    browser.get(BASE_URL)

    yield browser

    browser.quit()
