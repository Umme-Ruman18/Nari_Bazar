import { useState } from "react";
import "./Contact.css";

import {
  FaEnvelope,
  FaPhoneAlt,
  FaMapMarkerAlt,
  FaUser,
  FaPaperPlane,
} from "react-icons/fa";

import referenceFlower from "../assets/naribazar-reference-flower.png";

const Contact = () => {
  const [form, setForm] = useState({
    name: "",
    email: "",
    message: "",
  });

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const whatsappMessage = `*New Contact Request - NariBazar*

👤 Name: ${form.name}

📧 Email: ${form.email}

💬 Message:
${form.message}`;

    const phoneNumber = "919490594867";

    window.open(
      `https://wa.me/${phoneNumber}?text=${encodeURIComponent(
        whatsappMessage
      )}`,
      "_blank"
    );

    setForm({
      name: "",
      email: "",
      message: "",
    });
  };

  return (
    <div className="contact-page">

      {/* =========================
          BACKGROUND GLOW
      ========================== */}
      <div className="contact-bg-glow contact-bg-glow-one"></div>
      <div className="contact-bg-glow contact-bg-glow-two"></div>


      {/* =========================
          MAIN CONTENT
      ========================== */}
      <main className="contact-wrapper">


        {/* =========================
            LEFT SIDE
        ========================== */}
        <section className="contact-left">

          {/* LABEL */}
          <div className="contact-label">
            GET IN TOUCH
          </div>


          {/* =========================
              PREMIUM HEADING
          ========================== */}
          <h1 className="contact-title">

            <span className="title-dark">
              Have Any
            </span>

            <span className="title-pink">
              Queries?
            </span>

          </h1>


          {/* DESCRIPTION */}
          <p className="contact-description">
            We're here to help! Reach out to us anytime.
            <br />
            We'll get back to you as soon as possible.
          </p>


          {/* =========================
              CONTACT DETAILS
          ========================== */}
          <div className="contact-details">


            {/* EMAIL */}
            <div className="contact-detail">

              <div className="contact-icon">
                <FaEnvelope />
              </div>

              <div className="contact-detail-content">

                <h3>Email</h3>

                <a href="mailto:support@naribazar.in">
                  support@naribazar.in
                </a>

              </div>

            </div>


            {/* PHONE */}
            <div className="contact-detail">

              <div className="contact-icon">
                <FaPhoneAlt />
              </div>

              <div className="contact-detail-content">

                <h3>Phone</h3>

                <a href="tel:+919490594867">
                  +91 94905 94867
                </a>

              </div>

            </div>


            {/* ADDRESS */}
            <div className="contact-detail contact-address">

              <div className="contact-icon">
                <FaMapMarkerAlt />
              </div>

              <div className="contact-detail-content">

                <h3>Address</h3>

                <a
                  href="https://www.google.com/maps/search/?api=1&query=8th+Floor+Vaishnavi's+Cynosure+Gachibowli+Road+Hyderabad+Telangana+500032"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="address-link"
                >
                  8th Floor, Vaishnavi's Cynosure,
                  <br />
                  Gachibowli Road, Hyderabad,
                  <br />
                  Telangana - 500032
                </a>

              </div>

            </div>

          </div>


          {/* =========================
              LET'S CONNECT
          ========================== */}
          <div className="lets-connect">

            <div className="lets-connect-text">
              Let's connect
            </div>

            <span className="lets-connect-heart">
              ♡
            </span>

            <svg
              className="lets-connect-line"
              viewBox="0 0 300 65"
              preserveAspectRatio="none"
            >
              <path
                d="
                  M5 23
                  C55 52,
                  135 56,
                  195 38
                  C230 27,
                  260 17,
                  295 10
                "
              />
            </svg>

          </div>

        </section>


        {/* =========================
            RIGHT SIDE
        ========================== */}
        <section className="contact-right">


          {/* TOP LEFT FLOWER */}
          <img
            src={referenceFlower}
            alt=""
            className="card-flower card-flower-one"
          />


          {/* BOTTOM RIGHT FLOWER */}
          <img
            src={referenceFlower}
            alt=""
            className="card-flower card-flower-two"
          />


          {/* =========================
              MESSAGE CARD
          ========================== */}
          <div className="message-card">


            {/* MAIN FLOWER */}
            <img
              src={referenceFlower}
              alt=""
              className="form-flower"
            />


            {/* =========================
                FORM HEADING
            ========================== */}
            <div className="form-heading">

              <h2>
                Send a Message
              </h2>

              <p>
                Fill in the details and we'll get back to you soon.
              </p>

            </div>


            {/* =========================
                FORM
            ========================== */}
            <form
              className="contact-form"
              onSubmit={handleSubmit}
            >


              {/* NAME */}
              <div className="input-box">

                <FaUser className="input-icon" />

                <input
                  type="text"
                  name="name"
                  placeholder="Your Name"
                  value={form.name}
                  onChange={handleChange}
                  required
                />

              </div>


              {/* EMAIL */}
              <div className="input-box">

                <FaEnvelope className="input-icon" />

                <input
                  type="email"
                  name="email"
                  placeholder="Your Email"
                  value={form.email}
                  onChange={handleChange}
                  required
                />

              </div>


              {/* MESSAGE */}
              <div className="input-box message-box">

                <FaEnvelope className="input-icon textarea-icon" />

                <textarea
                  name="message"
                  placeholder="Your Message"
                  value={form.message}
                  onChange={handleChange}
                  required
                />

              </div>


              {/* SEND BUTTON */}
              <button
                type="submit"
                className="send-button"
              >

                <span>
                  Send Message
                </span>

                <FaPaperPlane />

              </button>

            </form>

          </div>

        </section>

      </main>


      {/* =========================
          BOTTOM WAVE
      ========================== */}
      <div className="bottom-decoration">

        <svg
          className="bottom-wave"
          viewBox="0 0 1600 430"
          preserveAspectRatio="none"
        >

          <path
            className="wave-main"
            d="
              M0 430
              C170 408,
              290 300,
              455 265
              C620 230,
              700 310,
              850 285
              C1040 253,
              1070 130,
              1240 108
              C1380 90,
              1490 118,
              1600 55
              L1600 430
              Z
            "
          />

          <path
            className="wave-secondary"
            d="
              M0 430
              C190 420,
              320 325,
              470 292
              C620 260,
              710 330,
              860 304
              C1035 274,
              1080 162,
              1245 140
              C1380 123,
              1500 145,
              1600 82
              L1600 430
              Z
            "
          />

          <path
            className="wave-outline"
            d="
              M0 430
              C170 408,
              290 300,
              455 265
              C620 230,
              700 310,
              850 285
              C1040 253,
              1070 130,
              1240 108
              C1380 90,
              1490 118,
              1600 55
            "
          />

        </svg>


        {/* BOTTOM FLOWER */}
        <img
          src={referenceFlower}
          alt=""
          className="bottom-flower"
        />

      </div>

    </div>
  );
};

export default Contact;