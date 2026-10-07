from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


def test_chatbot_close_stops_voice():
    driver = webdriver.Chrome()

    try:
        driver.get("http://localhost:5173/")

        wait = WebDriverWait(driver, 10)

        launcher = wait.until(
            EC.element_to_be_clickable(
                (By.CSS_SELECTOR, ".ask-narisakhi-launcher")
            )
        )

        driver.execute_script("""
            window.__speechCancelCalled = false;

            const originalCancel = window.speechSynthesis.cancel;

            window.speechSynthesis.cancel = function() {
                window.__speechCancelCalled = true;
                return originalCancel.call(window.speechSynthesis);
            };
        """)

        launcher.click()

        close_button = wait.until(
            EC.element_to_be_clickable(
                (By.CSS_SELECTOR, ".close-btn")
            )
        )

        close_button.click()

        cancel_called = driver.execute_script(
            "return window.__speechCancelCalled;"
        )

        assert cancel_called, "Closing chatbot did not stop speech"

        print("Chatbot voice-stop test PASSED")

    finally:
        driver.quit()