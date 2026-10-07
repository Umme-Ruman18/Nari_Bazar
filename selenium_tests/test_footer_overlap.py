
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC


def test_footer_contact_click():
    driver = webdriver.Chrome()

    try:
        driver.get("http://localhost:5174/")

        link = WebDriverWait(driver, 10).until(
            EC.presence_of_element_located(
                (By.CSS_SELECTOR, '.footer-column a[href="/contact"]')
            )
        )

        before = driver.execute_script("""
            const el = arguments[0];
            const r = el.getBoundingClientRect();

            return {
                scrollY: window.scrollY,
                pageHeight: document.documentElement.scrollHeight,
                viewportHeight: window.innerHeight,
                rectTop: r.top,
                rectBottom: r.bottom
            };
        """, link)

        print("BEFORE SCROLL:", before)

        driver.execute_script("""
            window.scrollTo({
                top: document.documentElement.scrollHeight,
                behavior: 'instant'
            });
        """)

        after = driver.execute_script("""
            const el = arguments[0];
            const r = el.getBoundingClientRect();

            const x = r.left + r.width / 2;
            const y = r.top + r.height / 2;

            const topElement = (
                x >= 0 &&
                x < window.innerWidth &&
                y >= 0 &&
                y < window.innerHeight
            ) ? document.elementFromPoint(x, y) : null;

            return {
                scrollY: window.scrollY,
                pageHeight: document.documentElement.scrollHeight,
                viewportHeight: window.innerHeight,

                rect: {
                    left: r.left,
                    top: r.top,
                    right: r.right,
                    bottom: r.bottom,
                    width: r.width,
                    height: r.height
                },

                point: {
                    x: x,
                    y: y
                },

                elementAtPoint: topElement ? {
                    tag: topElement.tagName,
                    id: topElement.id,
                    className: String(topElement.className),
                    text: (topElement.innerText || '').substring(0, 200)
                } : null
            };
        """, link)

        print("AFTER PAGE SCROLL:", after)

        fixed_elements = driver.execute_script("""
            return Array.from(document.querySelectorAll('*'))
                .filter(el => {
                    const style = window.getComputedStyle(el);
                    const r = el.getBoundingClientRect();

                    return (
                        (style.position === 'fixed' ||
                         style.position === 'sticky') &&
                        r.width > 0 &&
                        r.height > 0 &&
                        parseFloat(style.zIndex || '0') >= 10
                    );
                })
                .map(el => {
                    const r = el.getBoundingClientRect();
                    const style = window.getComputedStyle(el);

                    return {
                        tag: el.tagName,
                        id: el.id,
                        className: String(el.className),
                        position: style.position,
                        zIndex: style.zIndex,
                        left: r.left,
                        top: r.top,
                        right: r.right,
                        bottom: r.bottom,
                        width: r.width,
                        height: r.height,
                        text: (el.innerText || '').substring(0, 100)
                    };
                });
        """)

        print("FIXED/STICKY ELEMENTS:")

        for item in fixed_elements:
            print(item)

    finally:
        driver.quit()


if __name__ == "__main__":
    test_footer_contact_click()