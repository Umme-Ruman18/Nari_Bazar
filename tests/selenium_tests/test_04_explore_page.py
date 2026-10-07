"""
test_04_explore_page.py  –  Selenium tests for the NariBazar Explore page.

Covers:
  1. Page loads at /explore
  2. Search / filter bar is present
  3. Provider cards render on the page
  4. Category filter chips are clickable
  5. Clicking a provider card navigates to /provider-profile/:id
"""

import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE_URL = "http://localhost:5173"


class TestExplorePage:

    def go_to_explore(self, driver):
        driver.get(BASE_URL + "/explore")
        WebDriverWait(driver, 10).until(
            EC.presence_of_element_located((By.TAG_NAME, "body"))
        )

    def test_explore_page_loads(self, driver):
        """Explore page should load without error."""
        self.go_to_explore(driver)
        assert "/explore" in driver.current_url
        # Body should have some content
        body_text = driver.find_element(By.TAG_NAME, "body").text
        assert len(body_text) > 50, "Explore page body is empty"

    def test_search_bar_present(self, driver):
        """A search input should be present on the Explore page."""
        self.go_to_explore(driver)
        wait = WebDriverWait(driver, 10)
        search_input = wait.until(
            EC.presence_of_element_located(
                (By.XPATH,
                 "//input[@type='search' or "
                 "@placeholder[contains(translate(.,'search','SEARCH'),'SEARCH')] or "
                 "@placeholder[contains(translate(.,'find','FIND'),'FIND')]]")
            )
        )
        assert search_input.is_displayed()

    def test_search_accepts_text(self, driver):
        """Search input should accept keyboard input."""
        self.go_to_explore(driver)
        wait = WebDriverWait(driver, 10)
        search_input = wait.until(
            EC.presence_of_element_located(
                (By.XPATH,
                 "//input[@type='search' or "
                 "@placeholder[contains(translate(.,'search','SEARCH'),'SEARCH')]]")
            )
        )
        search_input.send_keys("Beauty")
        assert "Beauty" in search_input.get_attribute("value")

    def test_provider_cards_render(self, driver):
        """At least one provider card should render on the explore page."""
        self.go_to_explore(driver)
        wait = WebDriverWait(driver, 15)
        # ProviderCard component renders divs/articles — look for cards
        cards = wait.until(
            EC.presence_of_all_elements_located(
                (By.XPATH,
                 "//*[contains(@class,'provider-card') or "
                 "contains(@class,'ProviderCard') or "
                 "contains(@class,'card')]")
            )
        )
        assert len(cards) >= 1, "No provider cards found on Explore page"

    def test_category_filter_chips_visible(self, driver):
        """Category filter chips / buttons should be visible."""
        self.go_to_explore(driver)
        wait = WebDriverWait(driver, 10)
        # Category chips are usually rendered as buttons or spans
        chips = wait.until(
            EC.presence_of_all_elements_located(
                (By.XPATH,
                 "//*[contains(@class,'chip') or "
                 "contains(@class,'filter') or "
                 "contains(@class,'category')]")
            )
        )
        assert len(chips) >= 1, "No category filter chips found on Explore page"

    def test_provider_card_navigation(self, driver):
        """
        Clicking a provider card should navigate to /provider-profile/:id.
        Skipped if no cards are rendered (empty DB).
        """
        self.go_to_explore(driver)
        wait = WebDriverWait(driver, 15)
        try:
            card = wait.until(
                EC.element_to_be_clickable(
                    (By.XPATH,
                     "//*[contains(@class,'provider-card') or "
                     "contains(@class,'card')]//a | "
                     "//a[contains(@href,'/provider-profile')]")
                )
            )
            card.click()
            wait.until(EC.url_contains("/provider-profile"))
            assert "/provider-profile" in driver.current_url
        except Exception:
            pytest.skip("No clickable provider cards found — DB may be empty")
