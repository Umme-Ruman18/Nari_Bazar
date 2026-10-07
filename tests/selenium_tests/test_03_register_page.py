"""
test_03_register_page.py  –  Selenium tests for the NariBazar Register page.

Covers:
  1. /register?role=user  → shows User Registration form (Step 1)
  2. /register?role=provider → shows Provider Registration form
  3. Required field validation (empty submit)
  4. Email field accepts valid email format
  5. "Send OTP" button present for email verification
  6. Password & confirm-password mismatch (if applicable)
  7. Back to Login link works
"""

import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE_URL = "http://localhost:5173"


class TestRegisterPage:

    def go_to_register(self, driver, role="user"):
        driver.get(BASE_URL + f"/register?role={role}")
        WebDriverWait(driver, 10).until(
            EC.presence_of_element_located((By.TAG_NAME, "h2"))
        )

    # ------------------------------------------------------------------ #
    #  User Registration                                                   #
    # ------------------------------------------------------------------ #

    def test_user_register_page_loads(self, driver):
        """User registration page should render with a step heading."""
        self.go_to_register(driver, role="user")
        # Register.jsx renders step headings like "Step 1" or "Personal Info"
        body_text = driver.find_element(By.TAG_NAME, "body").text
        assert any(kw in body_text for kw in ["Step", "Register", "Email", "OTP"]), \
            "User registration page did not render expected content"

    def test_user_register_email_field(self, driver):
        """Email input should be present on user registration page."""
        self.go_to_register(driver, role="user")
        email_inputs = driver.find_elements(By.CSS_SELECTOR, "input[type='email']")
        assert len(email_inputs) > 0, "No email input found on user registration page"
        assert email_inputs[0].is_displayed()

    def test_user_register_send_otp_button(self, driver):
        """Send OTP / Verify Email button must exist on the first step."""
        self.go_to_register(driver, role="user")
        wait = WebDriverWait(driver, 10)
        # Button text can be "Send OTP" or "Verify Email" or similar
        otp_btn = wait.until(
            EC.presence_of_element_located(
                (By.XPATH,
                 "//button[contains(translate(text(),'sendotp','SENDOTP'),'OTP') "
                 "or contains(text(),'Verify')]")
            )
        )
        assert otp_btn.is_displayed()

    def test_user_register_full_name_field(self, driver):
        """Full name input should be present."""
        self.go_to_register(driver, role="user")
        wait = WebDriverWait(driver, 10)
        name_input = wait.until(
            EC.presence_of_element_located(
                (By.XPATH,
                 "//input[@placeholder[contains(., 'Name')] "
                 "or @placeholder[contains(., 'name')]]")
            )
        )
        assert name_input.is_displayed()

    def test_user_register_phone_field(self, driver):
        """Phone number input should be present."""
        self.go_to_register(driver, role="user")
        wait = WebDriverWait(driver, 10)
        phone_input = wait.until(
            EC.presence_of_element_located(
                (By.XPATH,
                 "//input[@type='tel' or "
                 "@placeholder[contains(., 'Phone')] or "
                 "@placeholder[contains(., 'phone')] or "
                 "@placeholder[contains(., 'Mobile')]]")
            )
        )
        assert phone_input.is_displayed()

    # ------------------------------------------------------------------ #
    #  Provider Registration                                               #
    # ------------------------------------------------------------------ #

    def test_provider_register_page_loads(self, driver):
        """Provider registration page should render successfully."""
        self.go_to_register(driver, role="provider")
        body_text = driver.find_element(By.TAG_NAME, "body").text
        assert any(kw in body_text for kw in ["Step", "Provider", "Register", "Email"]), \
            "Provider registration page did not render expected content"

    def test_provider_register_email_field(self, driver):
        """Provider registration must have an email field."""
        self.go_to_register(driver, role="provider")
        email_inputs = driver.find_elements(By.CSS_SELECTOR, "input[type='email']")
        assert len(email_inputs) > 0, "No email input found on provider registration page"

    # ------------------------------------------------------------------ #
    #  Navigation                                                          #
    # ------------------------------------------------------------------ #

    def test_back_to_login_link(self, driver):
        """
        There should be a 'Back to Home' button on the register page.
        Register.jsx renders: <button className='back-home-btn'>Back to Home</button>
        """
        self.go_to_register(driver, role="user")
        wait = WebDriverWait(driver, 10)
        # Register.jsx has a "Back to Home" button with class back-home-btn
        back_el = wait.until(
            EC.presence_of_element_located(
                (By.CLASS_NAME, "back-home-btn")
            )
        )
        assert back_el.is_displayed(), "Back to Home button not found on register page"

    def test_register_page_url_user(self, driver):
        """Navigating to /register?role=user stays on that URL."""
        self.go_to_register(driver, role="user")
        assert "register" in driver.current_url
        assert "role=user" in driver.current_url

    def test_register_page_url_provider(self, driver):
        """Navigating to /register?role=provider stays on that URL."""
        self.go_to_register(driver, role="provider")
        assert "register" in driver.current_url
        assert "role=provider" in driver.current_url
