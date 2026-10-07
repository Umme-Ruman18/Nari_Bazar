from selenium import webdriver
from selenium.webdriver.common.by import By

def test_footer_contact_destination():
    driver = webdriver.Chrome()

    try:
        driver.get("http://localhost:5174/")

        contact_link = driver.find_element(
            By.CSS_SELECTOR,
            '.footer-column a[href="/contact"]'
        )

        href = contact_link.get_attribute("href")

        print("Contact link href:", href)

        assert href.endswith("/contact"), f"Unexpected Contact href: {href}"

        driver.get(href)

        assert "/contact" in driver.current_url

        print("Footer Contact navigation PASSED")

    finally:
        driver.quit()
