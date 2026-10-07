import { useState } from "react";
import "./WhyChoose.css";

/* =========================================================
   ICONS
   ========================================================= */

const ShieldIcon = () => (
  <svg viewBox="0 0 64 64" fill="none">
    <path
      d="M32 6L52 14V29C52 43 44 52 32 58C20 52 12 43 12 29V14L32 6Z"
      stroke="currentColor"
      strokeWidth="2"
    />
    <path
      d="M23 31L29 38L42 23"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const StarIcon = () => (
  <svg viewBox="0 0 64 64" fill="none">
    <path
      d="M32 6L39.5 22.5L57 24.8L44 37L47.5 54.5L32 45.8L16.5 54.5L20 37L7 24.8L24.5 22.5L32 6Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

const PinIcon = () => (
  <svg viewBox="0 0 64 64" fill="none">
    <path
      d="M32 6C20.5 6 11 15.4 11 26.8C11 40.5 27 53 32 57C37 53 53 40.5 53 26.8C53 15.4 43.5 6 32 6Z"
      stroke="currentColor"
      strokeWidth="2"
    />
    <circle
      cx="32"
      cy="27"
      r="8"
      stroke="currentColor"
      strokeWidth="2"
    />
  </svg>
);

const HeartIcon = () => (
  <svg viewBox="0 0 64 64" fill="none">
    <path
      d="M32 54S10 40 10 24C10 15 16 10 24 10C28 10 31 12 32 16C34 12 37 10 41 10C49 10 54 15 54 24C54 40 32 54 32 54Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

const SparkleIcon = () => (
  <svg viewBox="0 0 64 64" fill="none">
    <path
      d="M32 6L36.5 27.5L58 32L36.5 36.5L32 58L27.5 36.5L6 32L27.5 27.5L32 6Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

const PeopleIcon = () => (
  <svg viewBox="0 0 64 64" fill="none">
    <circle
      cx="32"
      cy="22"
      r="9"
      stroke="currentColor"
      strokeWidth="2"
    />

    <path
      d="M16 54C16 43 22 37 32 37C42 37 48 43 48 54"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />

    <path
      d="M14 31C9 32 6 36 6 42"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />

    <path
      d="M50 31C55 32 58 36 58 42"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);


/* =========================================================
   CARD DATA
   ========================================================= */

const cards = [
  {
    id: 1,
    className: "card-pink",
    icon: <ShieldIcon />,
    frontTitle: "Verified Providers",
    frontText:
      "Connect with women entrepreneurs whose profiles are carefully verified.",
    backTitle: "Confidence Before Connection",
    backText:
      "Discover genuine service providers so every enquiry begins with greater trust.",
  },

  {
    id: 2,
    className: "card-purple",
    icon: <StarIcon />,
    frontTitle: "Trusted Reviews",
    frontText:
      "Real ratings and customer experiences help you choose with confidence.",
    backTitle: "Know Before You Choose",
    backText:
      "Explore feedback from other customers and understand what each provider offers.",
  },

  {
    id: 3,
    className: "card-blue",
    icon: <PinIcon />,
    frontTitle: "Local Discovery",
    frontText:
      "Find talented women entrepreneurs and useful services around you.",
    backTitle: "Services Closer To You",
    backText:
      "Location-based discovery makes it easier to find services that fit your needs.",
  },

  {
    id: 4,
    className: "card-peach",
    icon: <HeartIcon />,
    frontTitle: "Women Empowerment",
    frontText:
      "A space created to help women showcase their skills, services and businesses.",
    backTitle: "Your Skills Deserve To Be Seen",
    backText:
      "Naari Bazar brings women entrepreneurs closer to customers looking for their services.",
  },

  {
    id: 5,
    className: "card-green",
    icon: <SparkleIcon />,
    frontTitle: "Easy Exploration",
    frontText:
      "Browse categories and discover services without making the search complicated.",
    backTitle: "Simple From Start To Finish",
    backText:
      "Explore, compare and connect through a clean experience designed around your needs.",
  },

  {
    id: 6,
    className: "card-lavender",
    icon: <PeopleIcon />,
    frontTitle: "Meaningful Connections",
    frontText:
      "Turn service discovery into genuine connections between customers and providers.",
    backTitle: "More Than A Marketplace",
    backText:
      "Naari Bazar creates opportunities for customers and women entrepreneurs to connect and grow together.",
  },
];


/* =========================================================
   COMPONENT
   ========================================================= */

const WhyChoose = () => {
  const [flipped, setFlipped] = useState(null);

  const handleFlip = (id) => {
    setFlipped((current) => (current === id ? null : id));
  };

  return (
    <section className="why-section">

      {/* Decorative background */}
      <div className="why-bg-shape why-bg-one"></div>
      <div className="why-bg-shape why-bg-two"></div>
      <div className="why-bg-shape why-bg-three"></div>

      <div className="why-container">

        {/* =================================================
            HEADING
            ================================================= */}

        <div className="why-heading-wrap">
          <h2 className="why-choose-title">
            <span className="why-text">Why choose</span>{" "}
            <span className="nari-text">Naribazar</span>
          </h2>
        </div>


        {/* =================================================
            FLIP CARDS
            ================================================= */}

        <div className="why-cards">

          {cards.map((card) => (

            <div
              key={card.id}
              className={`why-card-wrapper ${
                flipped === card.id ? "is-flipped" : ""
              }`}
              onClick={() => handleFlip(card.id)}
            >

              <div className={`why-card ${card.className}`}>

                {/* ================= FRONT ================= */}

                <div className="why-card-face why-card-front">

                  <div className="why-card-icon">
                    {card.icon}
                  </div>

                  <div className="why-card-label">
                    NARI BAZAR
                  </div>

                  <h3>
                    {card.frontTitle}
                  </h3>

                  <p>
                    {card.frontText}
                  </p>

                  <div className="flip-hint">
                    <span>TAP TO FLIP</span>

                    <span className="flip-arrow">
                      ↻
                    </span>
                  </div>

                </div>


                {/* ================= BACK ================= */}

                <div className="why-card-face why-card-back">

                  <div className="back-icon">
                    {card.icon}
                  </div>

                  <div className="why-card-label">
                    DISCOVER MORE
                  </div>

                  <h3>
                    {card.backTitle}
                  </h3>

                  <p>
                    {card.backText}
                  </p>

                  <div className="flip-hint">
                    <span>TAP TO FLIP BACK</span>

                    <span className="flip-arrow">
                      ↻
                    </span>
                  </div>

                </div>

              </div>

            </div>

          ))}

        </div>

      </div>

    </section>
  );
};

export default WhyChoose;