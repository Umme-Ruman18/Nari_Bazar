import Hero from "../Components/Hero";
import BrowseCategories from "../Components/BrowseCategories";
import RecommendedServices from "../Components/RecommendedServices";
import CategoryServices from "../Components/CategoryServices";
import WhyChoose from "../Components/WhyChoose";
import HowItWorks from "../Components/HowItWorks";
import "./Home.css";

const Home = () => {
  return (
    <div className="home-page">
      {/* 1. Hero / Banner Section */}
      <section id="hero">
        <Hero />
      </section>

      {/* 2. Browse Categories Section */}
      <section id="browse-categories">
        <BrowseCategories />
      </section>

      {/* 3. Recommended Services Section */}
      <section id="recommended-services">
        <RecommendedServices />
      </section>

      {/* 4. Find Service for Your Need Section */}
      <section id="category-services">
        <CategoryServices />
      </section>

      {/* 5. Why Choose NariBazar Section */}
      <section id="why-choose">
        <WhyChoose />
      </section>

      {/* 6. How It Works Section */}
      <section id="how-it-works">
        <HowItWorks />
      </section>
    </div>
  );
};

export default Home;