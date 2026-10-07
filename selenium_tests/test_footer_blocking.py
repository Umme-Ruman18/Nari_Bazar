from selenium import webdriver
from selenium.webdriver.common.by import By


def test_footer_contact_blocking_element():
    driver = webdriver.Chrome()

    try:
        driver.get("http://localhost:5174/")

        link = driver.find_element(
            By.CSS_SELECTOR,
            '.footer-column a[href="/contact"]'
        )

        # Scroll the footer link into the viewport.
        driver.execute_script("""
            arguments[0].scrollIntoView({
                behavior: 'instant',
                block: 'center',
                inline: 'center'
            });
        """, link)

        # Verify the browser actually positioned the link in the viewport.
        result = driver.execute_script("""
            const el = arguments[0];
            const r = el.getBoundingClientRect();

            return {
                top: r.top,
                bottom: r.bottom,
                left: r.left,
                right: r.right,
                viewportHeight: window.innerHeight,
                viewportWidth: window.innerWidth
            };
        """, link)

        print("CONTACT RECT:", result)

        assert link.is_displayed(), "Contact link is not visible"

        assert result["top"] >= 0, (
            "Contact link is above the viewport"
        )

        assert result["bottom"] <= result["viewportHeight"], (
            "Contact link is below the viewport"
        )

        # Check the center point only after confirming it is inside
        # the viewport.
        blocking_result = driver.execute_script("""
            const el = arguments[0];
            const r = el.getBoundingClientRect();

            const x = r.left + r.width / 2;
            const y = r.top + r.height / 2;

            const top = document.elementFromPoint(x, y);

            return {
                topElement: top ? top.outerHTML.substring(0, 500) : null,
                topClass: top ? top.className : null,
                sameElement: top === el || el.contains(top)
            };
        """, link)

        print("TOP ELEMENT AT LINK:", blocking_result["topElement"])
        print("TOP ELEMENT CLASS:", blocking_result["topClass"])

        # If the browser returns an element at the link's center,
        # it must be the Contact link or one of its children.
        if blocking_result["topElement"] is not None:
            assert blocking_result["sameElement"], (
                "Another element is covering the Contact link"
            )

        print("Footer Contact blocking test PASSED")

    finally:
        driver.quit()