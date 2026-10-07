import "./About.css";
import { useState, useEffect, useRef } from "react";
import { FiPlus, FiMinus } from "react-icons/fi";
import {
  FiArrowUpRight,
  FiHeart,
  FiShield,
  FiTrendingUp,
} from "react-icons/fi";


const faqs = [
  {
    question: "What is Nari Bazar?",
    answer:
      "Nari Bazar is a trusted digital marketplace connecting customers with verified women entrepreneurs offering services across multiple categories.",
  },
  {
    question: "Do I need to create an account?",
    answer:
      "You can browse providers without registering. However, you'll need an account to save favourites, send enquiries, and manage bookings.",
  },
  {
    question: "Are all service providers verified?",
    answer:
      "Yes. Every service provider is verified before being listed on the platform.",
  },
  {
    question: "How do I contact a service provider?",
    answer:
      "Visit the provider's profile and click the enquiry button to connect directly.",
  },
  {
    question: "How can I become a service provider?",
    answer:
      "Register as a service provider, complete your profile, upload the required documents, and submit them for verification.",
  },
  {
    question: "Is Nari Bazar free to use?",
    answer:
      "Yes. Customers can browse and explore services without any registration fee.",
  },
  {
    question: "Can I update my profile later?",
    answer:
      "Yes. You can edit your profile details anytime after logging into your account.",
  },
  {
    question: "How do I search for services?",
    answer:
      "Use the search bar or browse categories to quickly find the services you need.",
  },
  {
    question: "Can I save my favourite service providers?",
    answer:
      "Yes. Logged-in users can bookmark providers and access them later from their profile.",
  },
  {
    question: "How long does verification take?",
    answer:
      "Verification usually takes 24–48 working hours after all required documents are submitted.",
  },
  {
    question: "Can I contact multiple providers?",
    answer:
      "Yes. You may send enquiries to multiple verified providers before making a decision.",
  },
  {
    question: "How do I reset my password?",
    answer:
      "Click the 'Forgot Password' option on the login page and follow the instructions sent to your email.",
  },
  {
    question: "Can I delete my account?",
    answer:
      "Yes. You can request account deletion through your profile settings or by contacting support.",
  },
  {
    question: "Is my personal information secure?",
    answer:
      "Yes. Your information is protected using secure authentication and privacy measures.",
  },
  {
    question: "Can service providers edit their listings?",
    answer:
      "Yes. Providers can update their services, pricing, and availability anytime.",
  },
  {
    question: "How will I know if my enquiry is received?",
    answer:
      "You will receive a confirmation once your enquiry has been successfully submitted.",
  },
  {
    question: "Can I report inappropriate content?",
    answer:
      "Yes. Users can report suspicious or inappropriate listings through the report option.",
  },
  {
    question: "What categories are available on Nari Bazar?",
    answer:
      "The platform offers services across beauty, tailoring, food, education, home services, and many more.",
  },
  {
    question: "Does Nari Bazar provide customer support?",
    answer:
      "Yes. Our support team is available to assist users with platform-related queries.",
  },
  {
    question: "Can I access Nari Bazar on mobile devices?",
    answer:
      "Yes. Nari Bazar is fully responsive and works smoothly on desktops, tablets, and mobile devices.",
  },
];

const aboutTabs = [
  {
    id: "mission",
    label: "Our Mission",
    title: "Connecting Women With Opportunity",
    text:
      "NariBazar connects customers with verified women entrepreneurs, skilled professionals, and service providers through a trusted digital marketplace.",
  },
  {
    id: "vision",
    label: "Our Vision",
    title: "A Digital Future Built For Women",
    text:
      "Our vision is to create a secure, transparent, and inclusive ecosystem where women can showcase their skills, reach customers, and grow their businesses.",
  },
  {
    id: "values",
    label: "Our Values",
    title: "Built Around Trust, Opportunity & Growth",
    text:
      "We believe every skill deserves recognition. Our platform is designed around dignity of work, safety, equal opportunity, and long-term growth.",
  },
];

const journeySteps = [
  {
    number: "01",
    title: "Create your profile",
    text: "Add your services, pricing, photos, and the areas you serve in a few simple steps.",
  },
  {
    number: "02",
    title: "Get verified",
    text: "Submit your documents and earn a verified badge that customers can trust.",
  },
  {
    number: "03",
    title: "Reach customers",
    text: "Get discovered through search and categories, and receive enquiries directly.",
  },
];

const titleSegments = [
  { text: "Where Women's Talent", className: "" },
  { break: true },
  { text: "Meets ", className: "" },
  { text: "Trusted Customers", className: "about-intro-hl" },
];

const TITLE_LENGTH = titleSegments.reduce(
  (sum, seg) => sum + (seg.text ? seg.text.length : 0),
  0
);

const About = () => {
  const [activeTab, setActiveTab] = useState("mission");
  const [openIndex, setOpenIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);

  const [typedCount, setTypedCount] = useState(0);
  const [introInView, setIntroInView] = useState(false);
  const introRef = useRef(null);

  // Replay animations every time the intro section enters the viewport
  useEffect(() => {
    const node = introRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => setIntroInView(entry.isIntersecting),
      { threshold: 0.25 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Letter-by-letter typing for the intro heading
  useEffect(() => {
    if (!introInView) {
      setTypedCount(0);
      return;
    }

    let count = 0;
    const interval = setInterval(() => {
      count += 1;
      setTypedCount(count);
      if (count >= TITLE_LENGTH) clearInterval(interval);
    }, 60);

    return () => clearInterval(interval);
  }, [introInView]);

  const typingDone = typedCount >= TITLE_LENGTH;

  const renderTypedTitle = () => {
    let remaining = typedCount;

    return titleSegments.map((seg, i) => {
      if (seg.break) return <br key={i} />;

      const visible = seg.text.slice(0, Math.max(remaining, 0));
      const hidden = seg.text.slice(visible.length);
      const isCurrent =
        !typingDone && remaining >= 0 && remaining < seg.text.length;
      remaining -= seg.text.length;

      return (
        <span key={i} className={seg.className}>
          {visible}
          {isCurrent && (
            <span className="about-intro-cursor" aria-hidden="true" />
          )}
          <span className="about-intro-ghost">{hidden}</span>
        </span>
      );
    });
  };

  const toggleFAQ = (index) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  const activeContent =
    aboutTabs.find((tab) => tab.id === activeTab) || aboutTabs[0];

  return (
    <main className="about-page-wrapper" id="about">
      {/* =========================================================
          HERO SECTION — FIRST SECTION
      ========================================================= */}
      <section className="about-hero">
        <div className="about-shell">

          {/* LEFT: EDITORIAL CONTENT */}
          <div className="about-copy">
            <span className="about-eyebrow">About NariBazar</span>

            <h1>
              Empowering Women
              <br />
              Through Digital
              <br />
              <span>Opportunities</span>
            </h1>

            <div className="about-pink-line" />

            <p className="about-description">
              NariBazar is a women-focused digital marketplace dedicated to
              empowering women entrepreneurs, skilled professionals, and
              service providers across India by connecting them with customers
              through a trusted online platform.
            </p>

            <p className="about-description about-description-small">
              From beauty and wellness to tailoring, food, education, fitness,
              home services, and arts & crafts, women can showcase their
              expertise and expand their businesses digitally.
            </p>

            <button
              className="about-cta"
              type="button"
              onClick={() =>
                document
                  .getElementById("about-content-panel")
                  ?.scrollIntoView({
                    behavior: "smooth",
                    block: "center",
                  })
              }
            >
              <span>
                Together, we're building India's women-powered marketplace.
              </span>

              
            </button>
          </div>

          {/* CENTER: HERO IMAGE */}
          <div
            className="about-visual"
            aria-label="NariBazar women empowerment"
          >
            <div className="pink-shape pink-shape-one" />
            <div className="pink-shape pink-shape-two" />

            <div className="about-photo-frame">
              <img
                src="/image/aboutpagewomen.png"
                alt="Woman representing NariBazar empowerment"
                className="about-photo"
              />
            </div>

            <div className="photo-caption">
              <span>Women</span>
              <span>Opportunity</span>
              <span>Growth</span>
            </div>
          </div>

          {/* RIGHT: MISSION / VISION / VALUES */}
          <aside className="about-side">
            <div
              className="side-tabs"
              role="tablist"
              aria-label="About NariBazar"
            >
              {aboutTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className={`side-tab ${
                    activeTab === tab.id ? "active" : ""
                  }`}
                  onClick={() => setActiveTab(tab.id)}
                >
                  <span>{tab.label}</span>
                  <span className="side-tab-dot" />
                </button>
              ))}
            </div>

            <div className="side-content" id="about-content-panel">
              <span className="side-content-label">NariBazar</span>

              <h2>{activeContent.title}</h2>

              <p>{activeContent.text}</p>
            </div>

            <div className="mini-values">
              <div className="mini-value">
                <span className="mini-icon">
                  <FiHeart />
                </span>
                <span>Empowerment</span>
              </div>

              <div className="mini-value">
                <span className="mini-icon">
                  <FiShield />
                </span>
                <span>Trust & Safety</span>
              </div>

              <div className="mini-value">
                <span className="mini-icon">
                  <FiTrendingUp />
                </span>
                <span>Growth</span>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* =========================================================
          INTRO SECTION — SECOND SECTION
      ========================================================= */}
      <section className="about-intro">
        <div
          className={`about-intro-shell${introInView ? " in-view" : ""}`}
          ref={introRef}
        >
          <div className="about-intro-copy">
            <span className="about-intro-eyebrow">Why NariBazar</span>

            <h1 aria-label="Where Women's Talent Meets Trusted Customers">
              {renderTypedTitle()}
            </h1>

            <div className="about-intro-line" />

            <p>
              Behind every home kitchen, tailoring shop, and beauty studio is a
              woman with a skill worth celebrating. NariBazar gives her a
              simple way to be found, trusted, and booked.
            </p>

            <p>
              Customers get a safe place to discover verified providers near
              them, compare services, and connect directly, without middlemen
              or guesswork.
            </p>

            <p>
              Every profile is reviewed before it goes live, and every enquiry
              reaches the provider directly, so both sides can talk openly and
              build trust from the very first message.
            </p>

            <div className="about-intro-highlight">
              Every enquiry brings a woman closer to her next customer.
            </div>
          </div>

          <div className="about-intro-steps">
            {journeySteps.map((step, index) => (
              <div
                className={`about-intro-step ${
                  index % 2 === 0 ? "from-left" : "from-right"
                }`}
                style={{ transitionDelay: `${0.2 + index * 0.25}s` }}
                key={step.number}
              >
                <span className="about-intro-number">{step.number}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>


      {/* =========================================================
          FAQ SECTION — THIRD SECTION
      ========================================================= */}
      <section className="about-faq-section" id="faq">
        <div className="about-faq-container">
          <div className="about-faq-heading">
            <span className="about-faq-eyebrow">FAQ</span>
            <h2>Frequently Asked Questions</h2>
            <p>Everything you need to know about using Nari Bazar.</p>
          </div>

          <div className="about-faq-list">
            {(showAll ? faqs : faqs.slice(0, 5)).map((faq, index) => (
              <div
                key={index}
                className={`about-faq-item ${
                  openIndex === index ? "active" : ""
                }`}
              >
                <button
                  type="button"
                  className="about-faq-question"
                  onClick={() => toggleFAQ(index)}
                  aria-expanded={openIndex === index}
                >
                  <span>{faq.question}</span>
                  <span className="about-faq-icon">
                    {openIndex === index ? <FiMinus /> : <FiPlus />}
                  </span>
                </button>

                <div
                  className={`about-faq-answer ${
                    openIndex === index ? "show" : ""
                  }`}
                >
                  <p>{faq.answer}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="about-faq-button-wrap">
            <button
              type="button"
              className="about-faq-view-all"
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Show Less FAQs" : "View All FAQs"}
            </button>
          </div>
        </div>
      </section>

      {/* Supporting service categories */}
      <section className="about-bottom">
        <div className="about-bottom-inner">
          <span>Beauty & Wellness</span>
          <span>Tailoring & Fashion</span>
          <span>Food & Catering</span>
          <span>Education</span>
          <span>Home Services</span>
          <span>Arts & Crafts</span>
        </div>
      </section>
    </main>
  );
};

export default About;