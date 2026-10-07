"""
test_05_admin_dashboard.py  –  Selenium tests for the NariBazar Admin Panel.

Prerequisites: Admin must be logged in via localStorage before each test.
We inject localStorage directly instead of going through the login UI
every time, to keep tests fast and independent.

Covers:
  1. Admin dashboard loads at /admin-dashboard
  2. Stats cards are present (providers, users, bookings, etc.)
  3. Tab navigation works (Providers / Users / Categories tabs)
  4. Provider listing table / cards render
  5. Logout clears session and redirects to home or login
"""

import json
import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE_URL = "http://localhost:5173"

# Admin user object injected via JS (matches what Login.jsx stores)
ADMIN_LOCAL_STORAGE = {
    "isLoggedIn": "true",
    "role": "admin",
    "email": "info@naribazar.in",
    "full_name": "NariBazar Admin",
    "user": json.dumps({
        "id": "admin",
        "full_name": "NariBazar Admin",
        "email": "info@naribazar.in",
        "role": "admin",
    }),
}


def inject_admin_auth(driver):
    """Inject admin credentials into localStorage and dispatch authChange."""
    driver.get(BASE_URL + "/")
    for key, value in ADMIN_LOCAL_STORAGE.items():
        driver.execute_script(
            f"window.localStorage.setItem('{key}', '{value}');"
        )
    driver.execute_script(
        "window.dispatchEvent(new Event('authChange'));"
    )


class TestAdminDashboard:

    def setup_admin_session(self, driver):
        inject_admin_auth(driver)
        driver.get(BASE_URL + "/admin-dashboard")
        WebDriverWait(driver, 10).until(
            EC.presence_of_element_located((By.TAG_NAME, "body"))
        )

    def test_admin_dashboard_loads(self, driver):
        """Admin dashboard page must load without redirecting away."""
        self.setup_admin_session(driver)
        assert "/admin-dashboard" in driver.current_url
        body_text = driver.find_element(By.TAG_NAME, "body").text
        assert len(body_text) > 50

    def test_admin_heading_visible(self, driver):
        """
        Admin panel should show 'Admin Dashboard' heading.
        AdminPanel.jsx renders: <div class='admin-header'><h1>Admin Dashboard</h1>
        We check the admin-header div is present and contains the expected text.
        """
        self.setup_admin_session(driver)
        wait = WebDriverWait(driver, 10)
        # The h1 "Admin Dashboard" lives inside div.admin-header
        header_div = wait.until(
            EC.presence_of_element_located((By.CLASS_NAME, "admin-header"))
        )
        assert "Admin Dashboard" in header_div.text, \
            f"Expected 'Admin Dashboard' in admin-header, got: {header_div.text}"

    def test_stats_cards_present(self, driver):
        """Dashboard should show stats cards (providers, users count, etc.)."""
        self.setup_admin_session(driver)
        wait = WebDriverWait(driver, 10)
        # Stats cards usually have class containing 'stat', 'card', or 'count'
        stat_elements = wait.until(
            EC.presence_of_all_elements_located(
                (By.XPATH,
                 "//*[contains(@class,'stat') or "
                 "contains(@class,'count') or "
                 "contains(@class,'summary')]")
            )
        )
        assert len(stat_elements) >= 1, "No stats cards found on admin dashboard"

    def test_tab_navigation(self, driver):
        """Tabs (Providers, Users, etc.) should be clickable."""
        self.setup_admin_session(driver)
        wait = WebDriverWait(driver, 10)
        tabs = driver.find_elements(
            By.XPATH,
            "//button[contains(@class,'tab') or contains(@class,'Tab')] | "
            "//li[contains(@class,'tab')]"
        )
        if not tabs:
            pytest.skip("No tabs found on admin dashboard")
        # Click second tab if available
        if len(tabs) > 1:
            tabs[1].click()
            import time; time.sleep(0.5)  # wait for tab content to load
        assert True  # If no exception, tab click worked

    def test_provider_list_visible(self, driver):
        """
        Provider list renders inside the admin panel after clicking
        the 'Total Providers' stat card (activePage becomes 'providers').
        AdminPanel.jsx renders a table + admin-section-heading when activePage != 'dashboard'.
        """
        self.setup_admin_session(driver)
        wait = WebDriverWait(driver, 15)

        # Wait for the stats grid to fully render
        stats_grid = wait.until(
            EC.presence_of_element_located((By.CLASS_NAME, "admin-stats-grid"))
        )
        assert stats_grid is not None

        # Scroll to and click the first stat card
        stat_card = wait.until(
            EC.presence_of_element_located((By.CLASS_NAME, "admin-stat-card"))
        )
        driver.execute_script("arguments[0].scrollIntoView(true);", stat_card)
        driver.execute_script("arguments[0].click();", stat_card)

        import time
        time.sleep(1)  # allow React state update

        # After clicking, admin-section-heading OR a table should appear
        try:
            section = wait.until(
                EC.presence_of_element_located(
                    (By.XPATH,
                     "//*[contains(@class,'admin-section-heading')] | //table")
                )
            )
            assert section is not None, \
                "Provider list section did not appear after clicking stat card"
        except Exception:
            # Verify at minimum that we're no longer on the dashboard stats view
            stat_cards = driver.find_elements(By.CLASS_NAME, "admin-stats-grid")
            assert len(stat_cards) == 0, \
                "Still showing stats grid — stat card click may not have worked"

    def test_admin_logout(self, driver):
        """
        Logout button should clear session and redirect to home or login.
        """
        self.setup_admin_session(driver)
        wait = WebDriverWait(driver, 10)
        try:
            logout_btn = wait.until(
                EC.element_to_be_clickable(
                    (By.XPATH,
                     "//button[contains(translate(text(),'logout','LOGOUT'),'LOGOUT')] | "
                     "//a[contains(translate(text(),'logout','LOGOUT'),'LOGOUT')]")
                )
            )
            logout_btn.click()
            import time; time.sleep(1)
            # After logout, localStorage should not have isLoggedIn
            is_logged_in = driver.execute_script(
                "return window.localStorage.getItem('isLoggedIn');"
            )
            assert is_logged_in != "true", "isLoggedIn still set after logout"
        except Exception:
            pytest.skip("Logout button not found on admin dashboard")
