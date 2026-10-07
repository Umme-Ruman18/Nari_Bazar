from selenium import webdriver
from selenium.webdriver.common.by import By


def test_swagger_page_loads():
    driver = webdriver.Chrome()
    try:
        driver.get("http://127.0.0.1:8000/docs")

        assert "Nari Bazar API" in driver.title

        swagger_ui = driver.find_element(By.CLASS_NAME, "swagger-ui")
        assert swagger_ui.is_displayed()

        print("Swagger UI test PASSED")
    finally:
        driver.quit()


def test_providers_api():
    driver = webdriver.Chrome()
    try:
        driver.get("http://127.0.0.1:8000/api/v1/providers/")

        body_text = driver.find_element(By.TAG_NAME, "body").text

        assert body_text.startswith("[")
        assert len(body_text) > 2

        print("Providers API test PASSED")
    finally:
        driver.quit()


def test_categories_api():
    driver = webdriver.Chrome()
    try:
        driver.get("http://127.0.0.1:8000/api/v1/categories/")

        body_text = driver.find_element(By.TAG_NAME, "body").text

        assert body_text.startswith("[")
        assert len(body_text) > 2

        print("Categories API test PASSED")
    finally:
        driver.quit()


def test_services_api():
    driver = webdriver.Chrome()
    try:
        driver.get("http://127.0.0.1:8000/api/v1/services/")

        body_text = driver.find_element(By.TAG_NAME, "body").text

        assert body_text.startswith("[")
        assert len(body_text) > 2

        print("Services API test PASSED")
    finally:
        driver.quit()


def test_recommendations_api():
    driver = webdriver.Chrome()
    try:
        driver.get("http://127.0.0.1:8000/api/v1/recommendations/")

        body_text = driver.find_element(By.TAG_NAME, "body").text

        assert body_text.startswith("{")
        assert '"has_history"' in body_text
        assert '"type"' in body_text
        assert '"items"' in body_text

        print("Recommendations API test PASSED")
    finally:
        driver.quit()


def test_subcategories_api():
    driver = webdriver.Chrome()
    try:
        driver.get("http://127.0.0.1:8000/api/v1/subcategories/")

        body_text = driver.find_element(By.TAG_NAME, "body").text

        assert body_text.startswith("[")

        print("Subcategories API test PASSED")
    finally:
        driver.quit()