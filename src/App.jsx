import { useEffect, useState } from "react";
import { useLocation, Routes, Route } from "react-router-dom";

import Header from "./Components/Header";
import Footer from "./Components/Footer";
import ScrollToTop from "./Components/ScrollToTop";
import ProviderNetwork from "./Components/ProviderNetwork";

import Home from "./Pages/Home";
import Login from "./Pages/Login";
import Register from "./Pages/Register";
import Explore from "./Pages/Explore";

import About from "./Components/About";
import Contact from "./Components/Contact";
import PageIntro from "./Components/PageIntro";

import ProviderProfile from "./Pages/ProviderProfile";
import ProviderDashboard from "./Pages/ProviderDashboard";
import UserDashboard from "./Pages/UserDashboard";

import ChatBot from "./Components/ChatBot/ChatBot";
import AdminPanel from "./Pages/AdminPanel";
import ToastContainer from "./Components/Toast/ToastContainer";
import CookieConsent from "./Components/CookieConsent";

// Premium opening animation (once per browser tab session, not on refresh)
import NariBazarIntro from "./Components/NariBazarIntro/NariBazarIntro";

// Same logo file that Header.jsx uses (served from /public/image/)
const INTRO_LOGO = "/image/logo2.jpeg";

function App() {
  const location = useLocation();

  // sessionStorage survives refreshes and route changes within this tab.
  const [showNariBazarIntro] = useState(() => {
    try {
      return sessionStorage.getItem("naribazar_intro_seen") !== "true";
    } catch {
      return true;
    }
  });

  // Hide the shared website layout on authentication pages.
  // Query parameters such as /register?role=user do not affect pathname,
  // so location.pathname will still be "/register".
  const hideLayout =
    location.pathname === "/login" ||
    location.pathname === "/register";

  // Mark the intro as seen only when the visitor reaches a page where it can show.
  useEffect(() => {
    if (hideLayout || !showNariBazarIntro) return;

    try {
      sessionStorage.setItem("naribazar_intro_seen", "true");
    } catch {
      // If storage is blocked, the intro still works for this page load.
    }
  }, [hideLayout, showNariBazarIntro]);

  return (
    <>
      <ScrollToTop />

      {/* Keep toast notifications available on every page, including auth pages. */}
      <ToastContainer />

      {!hideLayout && <PageIntro />}
      {!hideLayout && <Header />}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/provider-profile/:id" element={<ProviderProfile />} />
        <Route path="/provider-dashboard" element={<ProviderDashboard />} />
        <Route path="/user-dashboard" element={<UserDashboard />} />
        <Route path="/admin-dashboard" element={<AdminPanel />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
      </Routes>

      {!hideLayout && <Footer />}
      {!hideLayout && <ChatBot />}

      {/* Cookie consent popup */}
      <CookieConsent />

      {/* Opening animation stays above the page content and is hidden on auth pages. */}
      {!hideLayout && showNariBazarIntro && <NariBazarIntro logoSrc={INTRO_LOGO} />}
    </>
  );
}

export default App;