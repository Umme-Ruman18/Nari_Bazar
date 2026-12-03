import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import "./RecommendedServices.css";

const RecommendedServices = () => {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [hasHistory, setHasHistory] = useState(false);
  const [loading, setLoading] = useState(true);

  // ==========================================
  // CATEGORY-WISE IMAGES
  // ==========================================

  const categoryImages = {
    "arts-crafts":
      "https://images.unsplash.com/photo-1764507768733-667e135d8cb9?auto=format&fit=crop&q=85&w=1200",

    "beauty-wellness":
      "https://cdn.readysetglow.io/images/services/classic-facial/hero.jpg",

    "education-tutoring":
      "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=85",

    "food-catering":
      "https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&q=80&w=1200",

    "home-services":
      "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&q=85",

    "tailoring-fashion":
      "https://images.unsplash.com/photo-1485968579580-b6d095142e6e?auto=format&fit=crop&w=1200&q=85",

    "mehndi-bridal":
      "https://images.unsplash.com/photo-1767607740740-25ef7ca4342b?auto=format&fit=crop&q=85&w=1200",
  };

  // ==========================================
  // GET RECOMMENDATIONS
  // ==========================================

  useEffect(() => {
    const fetchRecommendations = async () => {
      try {
        setLoading(true);

        const userId = localStorage.getItem("user_id");
        const role = localStorage.getItem("role");

        const isLoggedInUser =
          role === "user" && !!userId;

        console.log("USER ID FROM STORAGE:", userId);

        const response = await api.get("/recommendations/", {
          params: isLoggedInUser
            ? {
                user_id: Number(userId),
              }
            : {},
        });

        console.log("Recommendation Data:", response.data);

        setItems(response.data.items || []);
        setHasHistory(response.data.has_history === true);
      } catch (error) {
        console.error("Recommendation Error:", error);

        setItems([]);
        setHasHistory(false);
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, []);

  // ==========================================
  // CATEGORY CLICK
  // ==========================================

  const CATEGORY_SLUG_ALIASES = {
    "education": "education-tutoring",
    "education-tutoring": "education-tutoring",
    "mehndi-bridal": "mehendi-bridal",
    "mehendi-bridal": "mehendi-bridal",
    "beauty-wellness": "beauty-wellness",
    "tailoring-fashion": "tailoring-fashion",
    "food-catering": "food-catering",
    "yoga-fitness": "yoga-fitness",
    "home-services": "home-services",
    "arts-crafts": "arts-crafts",
    "hospitality": "hospitality",
    "others": "others",
  };

  const slugifyCategory = (value) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, " ")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const handleCategoryClick = (category) => {
    const rawSlug = category?.slug || slugifyCategory(category?.name);
    if (!rawSlug) return;

    const slug = CATEGORY_SLUG_ALIASES[rawSlug] || rawSlug;
    navigate(`/explore?category=${encodeURIComponent(slug)}`);
  };

  // ==========================================
  // SERVICE / PROVIDER CLICK
  // ==========================================

  const handleServiceClick = (service) => {
    if (!service?.provider_id || !service?.id) {
      console.error("Provider ID or Service ID missing:", service);
      return;
    }

    navigate(
      `/provider-profile/${service.provider_id}?service=${service.id}`
    );
  };

  // ==========================================
  // LOADING
  // ==========================================

  if (loading) {
    return (
      <section className="recommended-section">
        <div className="recommended-container">

          <div className="recommended-header">

            <div className="recommended-label">
              <span className="label-line"></span>

              <span className="label-text">
                FOR YOU
              </span>

              <span className="label-line"></span>
            </div>

            <h2>
              Recommended for You
            </h2>

            <p>
              Explore services you may love
            </p>

          </div>

          <div className="recommended-loading">
            Loading recommendations...
          </div>

        </div>
      </section>
    );
  }

  return (
    <section className="recommended-section">

      {/* ==========================================
          TOP DECORATION
      ========================================== */}

      <div className="recommended-decoration recommended-decoration-top">
        <span></span>
        <span></span>
        <span></span>
        <span></span>
        <span></span>
        <span></span>
        <span></span>
        <span></span>
      </div>

      <div className="recommended-container">

        {/* ==========================================
            HEADER
        ========================================== */}

        <div className="recommended-header">

          <div className="recommended-label">

            <span className="label-line"></span>

            <span className="label-text">
              FOR YOU
            </span>

            <span className="label-line"></span>

          </div>

          {/* SAME HEADING FOR BOTH USERS */}

          <h2>
            Recommended for You
          </h2>

          <p>
            Explore services you may love
          </p>

        </div>

        {/* ==================================================
            PART 1
            FIRST TIME USER / NO HISTORY
            SHOW TOP 4 CATEGORIES
        ================================================== */}

        {!hasHistory && items.length > 0 && (

          <div className="recommended-grid">

            {items.slice(0, 4).map((category) => (

              <div
                className="recommended-card"
                key={category.id}
                onClick={() => handleCategoryClick(category)}
              >

                {/* ======================================
                    IMAGE
                ====================================== */}

                <div className="recommended-image-area">

                  <img
                    src={
                      categoryImages[category.slug] ||
                      category.image ||
                      "https://images.unsplash.com/photo-1764507768733-667e135d8cb9?auto=format&fit=crop&q=85&w=1200"
                    }
                    alt={category.name}
                    className="recommended-image"
                  />

                </div>

                {/* ======================================
                    CONTENT
                ====================================== */}

                <div className="recommended-content">

                  <div className="recommended-category">
                    {category.name}
                  </div>

                  <h3>
                    {category.name}
                  </h3>

                  <p>
                    {category.description ||
                      "Discover trusted services in this category"}
                  </p>

                  <button
                    type="button"
                    className="use-service-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCategoryClick(category);
                    }}
                  >

                    <span>
                      Explore Services
                    </span>

                    <strong>
                      →
                    </strong>

                  </button>

                </div>

              </div>

            ))}

          </div>

        )}

        {/* ==================================================
            PART 2
            RETURNING USER
            SHOW RECOMMENDED SERVICES
        ================================================== */}

        {hasHistory && items.length > 0 && (

          <div className="recommended-grid">

            {items.map((service) => (

              <div
                className="recommended-card"
                key={service.id}
                onClick={() => handleServiceClick(service)}
              >

                {/* ======================================
                    IMAGE
                ====================================== */}

                <div className="recommended-image-area">

                  <img
                    src={
                      service.image ||
                      categoryImages[service.categorySlug] ||
                      "https://images.unsplash.com/photo-1764507768733-667e135d8cb9?auto=format&fit=crop&q=85&w=1200"
                    }
                    alt={service.name}
                    className="recommended-image"
                  />

                </div>

                {/* ======================================
                    CONTENT
                ====================================== */}

                <div className="recommended-content">

                  <div className="recommended-category">
                    {service.category || "SERVICES"}
                  </div>

                  <h3>
                    {service.name || "Service"}
                  </h3>

                  <p>
                    {service.description ||
                      "Explore this recommended service"}
                  </p>

                  {/* ======================================
                      VIEW PROVIDER PROFILE BUTTON
                  ====================================== */}

                  <button
                    type="button"
                    className="use-service-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleServiceClick(service);
                    }}
                  >

                    <span>
                      View Profile
                    </span>

                    <strong>
                      →
                    </strong>

                  </button>

                </div>

              </div>

            ))}

          </div>

        )}

        {/* ==========================================
            NO DATA
        ========================================== */}

        {items.length === 0 && (

          <div className="recommended-empty">

            <p>
              No recommendations available right now.
            </p>

          </div>

        )}

      </div>

      {/* ==========================================
          BOTTOM DECORATION
      ========================================== */}

      <div className="recommended-bottom-decoration">
        <span></span>
      </div>

    </section>
  );
};

export default RecommendedServices;