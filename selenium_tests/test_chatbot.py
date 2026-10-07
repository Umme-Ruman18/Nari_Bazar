from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


def test_chatbot_open_and_close():
    driver = webdriver.Chrome()

    try:
        driver.get("http://localhost:5174/")

        wait = WebDriverWait(driver, 10)

        launcher = wait.until(
            EC.element_to_be_clickable(
                (By.CSS_SELECTOR, ".ask-narisakhi-launcher")
            )
        )

        launcher.click()

        chat_window = wait.until(
            EC.visibility_of_element_located(
                (By.CSS_SELECTOR, ".nb-chat-window")
            )
        )

        assert chat_window.is_displayed(), "Chatbot did not open"

        close_button = wait.until(
            EC.element_to_be_clickable(
                (By.CSS_SELECTOR, ".close-btn")
            )
        )

        close_button.click()

        wait.until(
            EC.invisibility_of_element_located(
                (By.CSS_SELECTOR, ".nb-chat-window")
            )
        )

        print("Chatbot open/close test PASSED")

    finally:
        driver.quit()
