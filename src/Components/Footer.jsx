import "./Footer.css";
import logo from "../assets/Logo.jpeg";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";

import {
  FaWhatsapp,
  FaInstagram,
  FaPhoneAlt,
  FaMapMarkerAlt,
  FaHeart,
} from "react-icons/fa";

import { MdEmail } from "react-icons/md";
import { FiChevronDown } from "react-icons/fi";

const MOBILE_QUERY = "(max-width: 768px)";

function Footer() {
  // Which accordion section is open (mobile only). null = all closed.
  const [openSection, setOpenSection] = useState(null);

  // Accordion headings are only rendered on mobile; desktop keeps plain <h3>.
  const [isMobile, setIsMobile] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia(MOBILE_QUERY).matches
  );

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const onChange = (e) => setIsMobile(e.matches);

    setIsMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggleSection = (id) =>
    setOpenSection((current) => (current === id ? null : id));

  const renderHeading = (id, title, mobileTitle = title) => {
    if (!isMobile) return <h3>{title}</h3>;

    return (
      <h3>
        <button
          type="button"
          className="footer-toggle"
          aria-expanded={openSection === id}
          aria-controls={`footer-panel-${id}`}
          onClick={() => toggleSection(id)}
        >
          <span>{mobileTitle}</span>
          <FiChevronDown className="footer-chevron" aria-hidden="true" />
        </button>
      </h3>
    );
  };

  const columnClass = (id) =>
    `footer-column footer-column--${id}${openSection === id ? " open" : ""}`;

  return (
    <footer className="footer">
      <div className="footer-container">

        {/* ================= BRAND ================= */}

        <div className="footer-brand">

          <div className="footer-logo">
            <img src={logo} alt="NariBazar Logo" />

            <div className="footer-logo-content">
              <h2 className="footer-logo-text">
                <span className="nari">Nari</span>
                <span className="bazar">Bazar</span>
              </h2>

              <p className="footer-tagline">
                Empowering Women Entrepreneurs.
              </p>
              <p className="footer-subtagline">
                Discover • Connect • Thrive
              </p>
            </div>
          </div>

          <p className="footer-description">
            NariBazar connects skilled women entrepreneurs with customers across
            India, helping them showcase their services, grow their businesses,
            and build a brighter future.
          </p>

        </div>

        {/* ================= QUICK LINKS ================= */}

        <div className={columnClass("links")}>

          {renderHeading("links", "Quick Links")}

          <div className="footer-column-body" id="footer-panel-links">
            <div className="footer-column-inner">

              <Link to="/">Home</Link>

              <Link to="/explore">Explore</Link>

              <Link to="/about">About</Link>

              <Link to="/contact">Contact</Link>

            </div>
          </div>

        </div>

        {/* ================= BROWSE CATEGORIES ================= */}

        <div className={columnClass("categories")}>

          {renderHeading("categories", "Browse Categories", "Categories")}

          <div className="footer-column-body" id="footer-panel-categories">
            <div className="footer-column-inner">

              <Link to="/explore?category=beauty-wellness">
                Beauty & Wellness
              </Link>

              <Link to="/explore?category=mehendi-bridal">
                Mehendi & Bridal
              </Link>

              <Link to="/explore?category=tailoring-fashion">
                Tailoring & Fashion
              </Link>

              <Link to="/explore?category=food-catering">
                Food & Catering
              </Link>

              <Link to="/explore?category=education-tutoring">
                Education & Tutoring
              </Link>

              <Link to="/explore?category=yoga-fitness">
                Yoga & Fitness
              </Link>

              <Link to="/explore?category=home-services">
                Home Services
              </Link>

              <Link to="/explore?category=arts-crafts">
                Arts & Crafts
              </Link>

              <Link to="/explore?category=hospitality">
                Hospitality
              </Link>

              <Link to="/explore?category=others">
                Others
              </Link>

            </div>
          </div>

        </div>

        {/* ================= CONTACT ================= */}

        <div className={columnClass("contact")}>

          {renderHeading("contact", "Contact")}

          <div className="footer-column-body" id="footer-panel-contact">
            <div className="footer-column-inner">

              <div className="footer-contact">

                {/* Phone */}
                <div className="contact-row">
                  <FaPhoneAlt />
                  <a href="tel:+919490594867" className="contact-link">
                    +91 9490594867
                  </a>
                </div>

                {/* Email */}
                <div className="contact-row">
                  <MdEmail />
                  <a href="mailto:info@naribazar.in" className="contact-link">
                    info@naribazar.in
                  </a>
                </div>

                {/* Location */}
                <div className="contact-row">
                  <FaMapMarkerAlt />
                  <a
                    href="https://www.google.com/maps/place/Credencer+Technologies/@17.4366455,78.3642267,17z/data=!3m2!4b1!5s0x3bcb93ca67b0a531:0x5e9995f09d025bda!4m6!3m5!1s0x3bcb97c1def849f9:0xc19cbff77a08d69b!8m2!3d17.4366404!4d78.3668016!16s%2Fg%2F11flf5lpzz?entry=ttu&g_ep=EgoyMDI2MDcxMy4wIKXMDSoASAFQAw%3D%3D"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-link"
                  >
                    Gachibowli,
                    <br />
                    Hyderabad,
                    Telangana
                  </a>
                </div>

              </div>

            </div>
          </div>

        </div>

        {/* ================= SUPPORT PILL (mobile only) ================= */}

        <div className="footer-support">
          <FaHeart aria-hidden="true" />
          <span>Support Women Support Local</span>
        </div>

      </div>

      {/* ================= DIVIDER ================= */}

      <div className="footer-divider"></div>

      {/* ================= BOTTOM ================= */}

      <div className="footer-bottom">

        <p>
          © 2026 Nari Bazar. All rights reserved.{" "}
          <span className="footer-developed">
            Developed by{" "}
            <a
              href="https://credencer.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="developer-link"
            >
              Credencer Technologies
            </a>
          </span>
        </p>
{/* Cookie Preferences */}
  <button
    type="button"
    className="footer-cookie-preferences"
    onClick={() =>
      window.dispatchEvent(
        new Event("openCookiePreferences")
      )
    }
  >
    Cookie Preferences
  </button>
        <div className="footer-socials">

          <a
            href="https://www.google.com/maps/place/Credencer+Technologies/@17.4366455,78.3642267,17z/data=!3m2!4b1!5s0x3bcb93ca67b0a531:0x5e9995f09d025bda!4m6!3m5!1s0x3bcb97c1def849f9:0xc19cbff77a08d69b!8m2!3d17.4366404!4d78.3668016!16s%2Fg%2F11flf5lpzz?entry=ttu&g_ep=EgoyMDI2MDcxMy4wIKXMDSoASAFQAw%3D%3D"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Location"
          >
            <FaMapMarkerAlt />
          </a>

          <a href="tel:+919490594867" aria-label="Call">
            <FaPhoneAlt />
          </a>

          <a href="mailto:info@naribazar.in" aria-label="Email">
            <MdEmail />
          </a>

          <a
            href="https://wa.me/919490594867"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp"
          >
            <FaWhatsapp />
          </a>
          {/* Instagram */}
<a
  href="https://www.instagram.com/naribazarin/"
  target="_blank"
  rel="noopener noreferrer"
  aria-label="NariBazar Instagram"
>
  <FaInstagram />
</a>
        </div>

      </div>

    </footer>
  );
}

export default Footer;