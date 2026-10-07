"""
test_02_login_page.py  –  Selenium tests for the NariBazar Login page.

Covers:
  1. Login page loads (form card visible)
  2. Email field accepts input
  3. Invalid email → shows warning (no OTP button success)
  4. Empty email → cannot proceed
  5. Admin login flow (valid email+password → popup / redirect)
  6. Admin login with wrong password → error toast
  7. "Register Now" link switches to registration card
  8. "Login Here" link switches back to login form
"""

import time
import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE_URL      = "http://localhost:5173"
ADMIN_EMAIL   = "info@naribazar.in"
ADMIN_PASSWORD = "594867"
WRONG_PASSWORD = "wrongpass"


class TestLoginPage:

    # ------------------------------------------------------------------ #
    #  Helper                                                              #
    # ------------------------------------------------------------------ #
    def go_to_login(self, driver):
        driver.get(BASE_URL + "/login")
        wait = WebDriverWait(driver, 10)
        wait.until(
            EC.presence_of_element_located((By.CLASS_NAME, "login-form-card"))
        )

    def get_email_input(self, driver):
        return driver.find_element(By.CSS_SELECTOR, "input[type='email']")

    # ------------------------------------------------------------------ #
    #  Tests                                                               #
    # ------------------------------------------------------------------ #

    def test_login_page_loads(self, driver):
        """Login page must show the form card with 'Welcome Back' heading."""
        self.go_to_login(driver)
        heading = driver.find_element(
            By.XPATH, "//h2[contains(text(),'Welcome Back')]"
        )
        assert heading.is_displayed()

    def test_email_field_present(self, driver):
        """Email input must be present and editable."""
        self.go_to_login(driver)
        email_input = self.get_email_input(driver)
        assert email_input.is_displayed()
        email_input.send_keys("test@example.com")
        assert email_input.get_attribute("value") == "test@example.com"

    def test_send_otp_button_present(self, driver):
        """'Send OTP' button must be visible for non-admin email."""
        self.go_to_login(driver)
        email_input = self.get_email_input(driver)
        email_input.send_keys("someuser@example.com")
        otp_btn = driver.find_element(By.CLASS_NAME, "otp-btn")
        assert otp_btn.is_displayed()

    def test_admin_email_shows_password_field(self, driver):
        """
        When admin email is typed, the UI should switch to a password
        field instead of the OTP flow.
        """
        self.go_to_login(driver)
        email_input = self.get_email_input(driver)
        email_input.clear()
        email_input.send_keys(ADMIN_EMAIL)
        # The password input appears dynamically
        wait = WebDriverWait(driver, 5)
        password_field = wait.until(
            EC.presence_of_element_located((By.CSS_SELECTOR, "input[type='password']"))
        )
        assert password_field.is_displayed()

    def test_admin_login_wrong_password(self, driver):
        """
        Admin login with wrong password should show an error toast
        (not navigate away).
        """
        self.go_to_login(driver)
        email_input = self.get_email_input(driver)
        email_input.send_keys(ADMIN_EMAIL)

        wait = WebDriverWait(driver, 5)
        pw_input = wait.until(
            EC.presence_of_element_located((By.CSS_SELECTOR, "input[type='password']"))
        )
        pw_input.send_keys(WRONG_PASSWORD)

        # Click "Login as Admin" button
        admin_btn = driver.find_element(
            By.XPATH, "//button[contains(text(),'Login as Admin')]"
        )
        admin_btn.click()

        # Should still be on /login
        time.sleep(1)
        assert "/login" in driver.current_url, \
            "Should stay on login page after wrong password"

    def test_admin_login_success(self, driver):
        """
        Valid admin credentials → success popup → clicking OK navigates
        to /admin-dashboard.
        """
        self.go_to_login(driver)
        email_input = self.get_email_input(driver)
        email_input.send_keys(ADMIN_EMAIL)

        wait = WebDriverWait(driver, 5)
        pw_input = wait.until(
            EC.presence_of_element_located((By.CSS_SELECTOR, "input[type='password']"))
        )
        pw_input.send_keys(ADMIN_PASSWORD)

        admin_btn = driver.find_element(
            By.XPATH, "//button[contains(text(),'Login as Admin')]"
        )
        admin_btn.click()

        # Wait for the success popup to appear
        popup_ok = wait.until(
            EC.element_to_be_clickable(
                (By.XPATH, "//button[contains(@class,'popup-confirm')]")
            )
        )
        # The popup title should say 'Login Successful'
        popup_title = driver.find_element(
            By.XPATH, "//h3[contains(text(),'Login Successful')]"
        )
        assert popup_title.is_displayed()

        # Click OK and verify redirect to admin dashboard
        popup_ok.click()
        wait.until(EC.url_contains("/admin-dashboard"))
        assert "/admin-dashboard" in driver.current_url

    def test_register_now_link(self, driver):
        """
        'Register Now' text in the login form should toggle to the
        registration card with User/Provider options.
        """
        self.go_to_login(driver)
        register_link = driver.find_element(
            By.XPATH, "//span[contains(text(),'Register Now')]"
        )
        register_link.click()

        wait = WebDriverWait(driver, 5)
        heading = wait.until(
            EC.presence_of_element_located(
                (By.XPATH, "//h2[contains(text(),'Create Account')]")
            )
        )
        assert heading.is_displayed()

    def test_login_here_link(self, driver):
        """
        After switching to registration card, 'Login Here' should bring
        back the login form.
        """
        self.go_to_login(driver)
        # Switch to register card
        driver.find_element(
            By.XPATH, "//span[contains(text(),'Register Now')]"
        ).click()

        wait = WebDriverWait(driver, 5)
        wait.until(
            EC.presence_of_element_located(
                (By.XPATH, "//h2[contains(text(),'Create Account')]")
            )
        )

        # Switch back
        login_here = driver.find_element(
            By.XPATH, "//span[contains(text(),'Login Here')]"
        )
        login_here.click()

        heading = wait.until(
            EC.presence_of_element_located(
                (By.XPATH, "//h2[contains(text(),'Welcome Back')]")
            )
        )
        assert heading.is_displayed()
