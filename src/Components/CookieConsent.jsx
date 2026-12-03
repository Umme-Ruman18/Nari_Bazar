import { useEffect, useState } from "react";
import "./CookieConsent.css";

const COOKIE_KEY = "naribazar_cookie_consent";

const defaultPreferences = {
  necessary: true,
  analytics: false,
  marketing: false,
};

function CookieConsent() {
  const [showPopup, setShowPopup] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);

  const [preferences, setPreferences] = useState(defaultPreferences);

  // =========================================================
  // LOAD SAVED COOKIE PREFERENCES
  // =========================================================

  useEffect(() => {
    const loadSavedPreferences = () => {
      try {
        const savedConsent = localStorage.getItem(COOKIE_KEY);

        if (savedConsent) {
          const parsedConsent = JSON.parse(savedConsent);

          if (
            parsedConsent &&
            typeof parsedConsent.analytics === "boolean" &&
            typeof parsedConsent.marketing === "boolean"
          ) {
            setPreferences({
              necessary: true,
              analytics: parsedConsent.analytics,
              marketing: parsedConsent.marketing,
            });

            return true;
          }
        }
      } catch (error) {
        console.error("Error loading cookie preferences:", error);
      }

      setPreferences(defaultPreferences);
      return false;
    };

    const hasSavedConsent = loadSavedPreferences();

    // Show popup only if user has not selected preferences.
    if (!hasSavedConsent) {
      setShowPopup(true);
    }

    // Open preferences from Footer.jsx
    const openSettings = () => {
      loadSavedPreferences();
      setShowCustomize(true);
      setShowPopup(true);
    };

    window.addEventListener("openCookiePreferences", openSettings);

    return () => {
      window.removeEventListener("openCookiePreferences", openSettings);
    };
  }, []);

  // =========================================================
  // SAVE COOKIE CONSENT
  // =========================================================

  const saveConsent = (newPreferences) => {
    const consentData = {
      ...newPreferences,
      necessary: true,
      updatedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(
        COOKIE_KEY,
        JSON.stringify(consentData)
      );
    } catch (error) {
      console.error("Error saving cookie preferences:", error);
    }

    setPreferences(consentData);
    setShowPopup(false);
    setShowCustomize(false);

    // Notify other components when consent changes.
    window.dispatchEvent(
      new CustomEvent("cookieConsentChanged", {
        detail: consentData,
      })
    );
  };

  // =========================================================
  // ACCEPT ALL COOKIES
  // =========================================================

  const acceptAll = () => {
    saveConsent({
      necessary: true,
      analytics: true,
      marketing: true,
    });
  };

  // =========================================================
  // REJECT OPTIONAL COOKIES
  // =========================================================

  const rejectOptional = () => {
    saveConsent({
      necessary: true,
      analytics: false,
      marketing: false,
    });
  };

  // =========================================================
  // SAVE CUSTOM COOKIE PREFERENCES
  // =========================================================

  const saveCustomPreferences = () => {
    saveConsent(preferences);
  };

  // =========================================================
  // CLOSE COOKIE POPUP
  // =========================================================

  const handleClosePopup = () => {
    try {
      const savedConsent = localStorage.getItem(COOKIE_KEY);

      if (savedConsent) {
        const parsedConsent = JSON.parse(savedConsent);

        if (
          parsedConsent &&
          typeof parsedConsent.analytics === "boolean" &&
          typeof parsedConsent.marketing === "boolean"
        ) {
          // Existing consent remains unchanged.
          setShowPopup(false);
          setShowCustomize(false);
          return;
        }
      }
    } catch (error) {
      console.error("Error checking cookie consent:", error);
    }

    // First-time user closing popup:
    // keep optional cookies disabled.
    rejectOptional();
  };

  // =========================================================
// DISABLE BACKGROUND SCROLL WHEN COOKIE POPUP IS OPEN
// =========================================================

useEffect(() => {
  if (!showPopup) return;

  const previousBodyOverflow = document.body.style.overflow;
  const previousHtmlOverflow = document.documentElement.style.overflow;

  document.body.style.overflow = "hidden";
  document.documentElement.style.overflow = "hidden";

  return () => {
    document.body.style.overflow = previousBodyOverflow;
    document.documentElement.style.overflow = previousHtmlOverflow;
  };
}, [showPopup]);
  // =========================================================
  // HIDE POPUP WHEN NOT REQUIRED
  // =========================================================

  if (!showPopup) return null;

  return (
    <div className="nb-cookie-overlay">
      <div
        className="nb-cookie-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="nb-cookie-title"
      >

        {/* =====================================================
            CLOSE BUTTON
        ===================================================== */}

        <button
          type="button"
          className="nb-cookie-close"
          onClick={handleClosePopup}
          aria-label="Close cookie preferences"
        >
          &times;
        </button>

        {/* =====================================================
            COOKIE POPUP HEADER
        ===================================================== */}

        <div className="nb-cookie-header">
          <h2 id="nb-cookie-title">
            Your Privacy Matters
          </h2>

          <p>
            We use cookies to provide essential website
            functionality and improve your experience on
            NariBazar. You can choose which optional cookies
            you want to allow.
          </p>
        </div>

        {/* =====================================================
            DEFAULT COOKIE ACTIONS
        ===================================================== */}

        {!showCustomize ? (
          <div className="nb-cookie-actions">

            {/* ACCEPT ALL */}

            <button
              type="button"
              className="nb-cookie-accept"
              onClick={acceptAll}
            >
              Accept All
            </button>

            {/* REJECT OPTIONAL */}

            <button
              type="button"
              className="nb-cookie-reject"
              onClick={rejectOptional}
            >
              Reject Optional
            </button>

            {/* CUSTOMIZE PREFERENCES */}

            <button
              type="button"
              className="nb-cookie-customize"
              onClick={() => setShowCustomize(true)}
            >
              Customize Preferences
            </button>

          </div>
        ) : (

          /* =====================================================
              CUSTOMIZE COOKIE PREFERENCES
          ===================================================== */

          <div className="nb-cookie-settings">

            {/* NECESSARY COOKIES */}

            <div className="nb-cookie-option">
              <div>
                <h4>Necessary Cookies</h4>

                <p>
                  Required for essential website functionality.
                </p>
              </div>

              <input
                type="checkbox"
                checked
                disabled
                aria-label="Necessary cookies always enabled"
              />
            </div>

            {/* ANALYTICS COOKIES */}

            <div className="nb-cookie-option">
              <div>
                <h4>Analytics Cookies</h4>

                <p>
                  Help us understand website usage.
                </p>
              </div>

              <input
                type="checkbox"
                checked={preferences.analytics}
                onChange={(e) =>
                  setPreferences((prev) => ({
                    ...prev,
                    analytics: e.target.checked,
                  }))
                }
                aria-label="Allow analytics cookies"
              />
            </div>

            {/* MARKETING COOKIES */}

            <div className="nb-cookie-option">
              <div>
                <h4>Marketing Cookies</h4>

                <p>
                  Used for relevant promotions and advertising.
                </p>
              </div>

              <input
                type="checkbox"
                checked={preferences.marketing}
                onChange={(e) =>
                  setPreferences((prev) => ({
                    ...prev,
                    marketing: e.target.checked,
                  }))
                }
                aria-label="Allow marketing cookies"
              />
            </div>

            {/* SAVE / REJECT BUTTONS */}

            <div className="nb-cookie-actions">

              <button
                type="button"
                className="nb-cookie-accept"
                onClick={saveCustomPreferences}
              >
                Save Preferences
              </button>

              <button
                type="button"
                className="nb-cookie-reject"
                onClick={rejectOptional}
              >
                Reject Optional
              </button>

            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default CookieConsent;