import "./BrowseCategories.css";
import { useNavigate } from "react-router-dom";

const baseCategories = [
  {
    title: "Beauty & Wellness",
    image: "/image/Beauty.jpg",
  },
  {
    title: "Mehendi & Bridal",
    image: "/image/Mehandi.jpg",
  },
  {
    title: "Tailoring & Fashion",
    image: "/image/Tailoring.jpg",
  },
  {
    title: "Food & Catering",
    image: "/image/Cooking.jpg",
  },
  {
    title: "Education & Tutoring",
    image: "/image/Teaching.jpg",
  },
  {
    title: "Yoga & Fitness",
    image: "/image/Yoga.jpg",
  },
  {
  title: "Home Services",
    image: "/image/Cleaning.jpg",
  },
  {
  title: "Arts & Crafts",
    image: "/image/Art.png",
  },


];

export default function BrowseCategories() {
  const navigate = useNavigate();

  const categorySlugs = {
    "Beauty & Wellness": "beauty-wellness",
    "Mehendi & Bridal": "mehendi-bridal",
    "Tailoring & Fashion": "tailoring-fashion",
    "Food & Catering": "food-catering",
    "Education & Tutoring": "education",
    "Yoga & Fitness": "yoga-fitness",
    "Home Services": "home-services",
    "Arts & Crafts": "arts-crafts",
  };

  const handleCategoryClick = (categoryTitle) => {
    const slug = categorySlugs[categoryTitle];
    if (!slug) return;
    navigate(`/explore?category=${encodeURIComponent(slug)}`);
  };

  // Duplicate cards so the horizontal animation looks continuous
  const categories = [...baseCategories, ...baseCategories];

  return (
    <section className="browse-categories">
      {/* HEADER */}
      <div className="browse-header">
        <span className="section-tag">EXPLORE</span>

        <h2>Browse Categories</h2>

        <p>Discover premium services</p>
      </div>

      {/* AUTO SCROLL */}
      <div className="scroll-wrapper">
        <div className="auto-scroll-track">
          {categories.map((item, index) => (
            <article
              className="category-card"
              key={`${item.title}-${index}`}
              role="button"
              tabIndex={0}
              aria-label={`Explore ${item.title} services`}
              onClick={() => handleCategoryClick(item.title)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  handleCategoryClick(item.title);
                }
              }}
            >
              <img
                src={item.image}
                alt={item.title}
                loading="lazy"
              />

              <div className="card-overlay"></div>

              <div className="category-content">
                <h3>{item.title}</h3>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}