"""
test_06_chatbot.py  –  Selenium tests for the NariBazar ChatBot (NariSakhi).

Actual class names from ChatBot.jsx:
  - Launcher button:  class="ask-narisakhi-launcher ..."   aria-label="Ask NariSakhi AI"
  - Chat window:      class="nb-chat-window chatbot-open-top"
  - Chat body:        class="nb-chat-body"
  - Chat footer:      class="nb-chat-footer"
  - Input field:      <input type="text"> inside div.nb-chat-footer
  - Send button:      class="footer-send"
  - Close button:     class="close-btn"  (in ChatHeader.jsx)
"""

import time
import pytest
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC

BASE_URL = "http://localhost:5173"


class TestChatBot:

    def go_to_home(self, driver):
        driver.get(BASE_URL + "/")
        wait = WebDriverWait(driver, 15)
        # Wait for page body to load
        wait.until(EC.presence_of_element_located((By.TAG_NAME, "body")))
        # Wait for the intro-overlay animation to finish (class: nb-logo-overlay)
        try:
            wait.until(
                EC.invisibility_of_element_located((By.CLASS_NAME, "nb-logo-overlay"))
            )
        except Exception:
            pass  # overlay may not exist on all runs

    def open_chatbot(self, driver):
        """Click the chatbot floating launcher to open the chat window.
        ChatBot.jsx: <button class='ask-narisakhi-launcher ...' aria-label='Ask NariSakhi AI'>
        """
        wait = WebDriverWait(driver, 10)
        launcher = wait.until(
            EC.element_to_be_clickable(
                (By.CSS_SELECTOR, "button.ask-narisakhi-launcher")
            )
        )
        launcher.click()
        # Wait for the chat window to appear
        wait.until(
            EC.presence_of_element_located((By.CLASS_NAME, "nb-chat-window"))
        )

    # ------------------------------------------------------------------ #
    #  Tests                                                               #
    # ------------------------------------------------------------------ #

    def test_chatbot_icon_visible(self, driver):
        """
        Chatbot floating launcher must be present on the home page.
        ChatBot.jsx: <button class='ask-narisakhi-launcher ...'>
        """
        self.go_to_home(driver)
        wait = WebDriverWait(driver, 10)
        launcher = wait.until(
            EC.presence_of_element_located(
                (By.CSS_SELECTOR, "button.ask-narisakhi-launcher")
            )
        )
        assert launcher is not None, "ChatBot launcher button not found on home page"

    def test_chatbot_opens_on_click(self, driver):
        """Clicking the launcher should reveal div.nb-chat-window."""
        self.go_to_home(driver)
        self.open_chatbot(driver)
        wait = WebDriverWait(driver, 5)
        chat_window = wait.until(
            EC.presence_of_element_located((By.CLASS_NAME, "nb-chat-window"))
        )
        assert chat_window is not None, "Chat window (nb-chat-window) did not appear"

    def test_chat_input_field_present(self, driver):
        """
        Chat footer contains a text input.
        ChatInput.jsx: <div class='nb-chat-footer'><input type='text' ...>
        """
        self.go_to_home(driver)
        self.open_chatbot(driver)
        wait = WebDriverWait(driver, 5)
        # Input lives inside div.nb-chat-footer
        chat_input = wait.until(
            EC.presence_of_element_located(
                (By.CSS_SELECTOR, "div.nb-chat-footer input[type='text']")
            )
        )
        assert chat_input is not None, "Chat input field not found in nb-chat-footer"

    def test_send_message(self, driver):
        """
        Typing a message and pressing Enter should add it to the chat body.
        Input is <input type='text'> inside div.nb-chat-footer.
        Send button: class='footer-send'
        """
        self.go_to_home(driver)
        self.open_chatbot(driver)
        wait = WebDriverWait(driver, 5)

        chat_input = wait.until(
            EC.element_to_be_clickable(
                (By.CSS_SELECTOR, "div.nb-chat-footer input[type='text']")
            )
        )

        test_message = "Hello NariSakhi"
        chat_input.click()
        chat_input.send_keys(test_message)

        # Click the send button (class: footer-send) or press Enter
        try:
            send_btn = driver.find_element(By.CLASS_NAME, "footer-send")
            send_btn.click()
        except Exception:
            chat_input.send_keys(Keys.RETURN)

        time.sleep(1.5)

        # The sent message should appear in the chat body (div.nb-chat-body)
        chat_body = driver.find_element(By.CLASS_NAME, "nb-chat-body")
        assert test_message in chat_body.text, \
            f"Sent message '{test_message}' not found in nb-chat-body"

    def test_chatbot_closes(self, driver):
        """
        Close button (class='close-btn') in ChatHeader should hide the window.
        ChatHeader.jsx: <button class='close-btn' onClick={onClose}>
        """
        self.go_to_home(driver)
        self.open_chatbot(driver)

        wait = WebDriverWait(driver, 5)
        close_btn = wait.until(
            EC.element_to_be_clickable((By.CLASS_NAME, "close-btn"))
        )
        close_btn.click()
        time.sleep(0.5)

        # After closing, nb-chat-window should not be in the DOM (isOpen=false → not rendered)
        chat_windows = driver.find_elements(By.CLASS_NAME, "nb-chat-window")
        assert len(chat_windows) == 0, \
            "nb-chat-window still present in DOM after clicking close-btn"
