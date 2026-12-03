import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "./ProviderProfile.css";
import api from "../services/api";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import {
  FaShareAlt, FaCheck, FaCalendarAlt, FaArrowRight, FaWhatsapp,
  FaRegEnvelope, FaRegHeart, FaHeart, FaPlus, FaRegCommentDots,
  FaRegUser, FaPhoneAlt, FaPaperPlane,
  FaCheckCircle, FaAward, FaRegCalendarAlt, FaRupeeSign, FaRegCalendarCheck,
} from "react-icons/fa";
import ChatModal from "../Components/chat/ChatModal";


// 🔴 REMOVED DATABASE_PERSISTED_PROVIDER_ROW (the hardcoded "Mehendi by Sana" /
// +919876543210 seed row). Every profile was reading id/phone/full_name/
// is_available from this single fixed object, so ALL providers showed the
// same WhatsApp number and the same "Available Now" status. The component
// now uses the real fetched `provider` object everywhere instead.

// Maps provider.category_id (from the `providers` table) -> category name
// (from the real `categories` table). Same mapping used in Explore.jsx, so
// category names stay consistent across the app.
const CATEGORY_MAP = {
  1: "Beauty & Wellness",
  2: "Mehndi & Bridal",
  3: "Tailoring & Fashion",
  4: "Food & Catering",
  5: "Education & Tutoring",
  6: "Yoga & Fitness",
  7: "Home Services",
  8: "Arts & Crafts",
  9: "Beauty",
  11: "House Cleaning",
  12: "Yoga Trainer",
  14: "Dance Trainer",
  15: "Bridal Makeup",
  16: "Mehendi Artist",
};

const FRONTEND_UI_DISPLAY_METRICS = {
  // Visual fallback only. Availability is never seeded/hardcoded here.
  profile_image: "/1.jpeg",
};

// ---------------------------------------------------------------------------
// 🆕 REVIEW PHOTO UPLOAD FEATURE — config + temporary sample/mock data
// ---------------------------------------------------------------------------
// Max number of photos a visitor can attach to a single review, and the max
// size (per photo) enforced client-side before it's ever sent to the server.
const MAX_REVIEW_PHOTOS = 5;
const MAX_REVIEW_PHOTO_SIZE_MB = 5;

// 🧪 TEMPORARY SAMPLE DATA — FOR UI TESTING ONLY, SAFE TO DELETE LATER.
// The live `reviews` table / GET /reviews/service/:id response does not yet
// return a `photos` (or `photo_urls`) field per review (see
// app/models/review.py — no photo column exists there yet). Until the
// backend adds that column + includes it in the response, real reviews from
// the API will simply have no photos to show, which makes the new gallery UI
// impossible to eyeball. These local sample images (already shipped in
// /public) are used ONLY as a fallback so the feature is visibly testable
// today. The moment the API starts returning `photos`/`photo_urls` on a
// review, that real data is used instead automatically (see
// loadServiceReviews below) — no code change required.
// Set this to `false` any time to turn the sample fallback off completely.
const ENABLE_SAMPLE_REVIEW_PHOTOS_FALLBACK = false;
const SAMPLE_REVIEW_PHOTOS_FOR_TESTING = ["/1.jpeg", "/2.jpeg", "/3.jpeg", "/4.jpeg"];

// 🔴 REMOVED hardcoded SEED_SERVICES_TABLE_ROWS (Bridal Mehndi ₹500-1500, etc.)
// Real services now come from GET /services/provider/:id inside Explore's
// component below. ⚠️ Note: the real `services` table has NO price_min/
// price_max columns (schema: service_name, custom_service_title, service_bio,
// service_profile_image, is_item_available, service_mode) — pricing isn't
// tracked per-service in the backend yet, so it's dropped from the display
// below rather than showing fake numbers.

// 🔴 REMOVED SEED_PORTFOLIO_IMAGES_ROWS (12 hardcoded /1.jpeg../4.jpeg rows,
// all provider_id: 42). This was the main bug the user reported — every
// provider's PORTFOLIO section showed this same fixed set of local images
// instead of that provider's own uploaded work. Portfolio images are now
// fetched per-provider from the backend below (see fetchPortfolio).
// ⚠️ ASSUMPTION: no portfolio endpoint was visible in the files provided, so
// this calls GET /portfolio/provider/:id, matching the existing
// GET /services/provider/:id convention used just below it. If your backend
// route is named differently (e.g. /providers/:id/portfolio or
// /portfolio-images/provider/:id), update the URL in fetchPortfolio to match.


// ---------------------------------------------------------------------------
// PAGE WIDTH = NAVBAR WIDTH
// The profile page is drawn on a fixed 1017px-wide canvas (background image +
// absolutely positioned cards). To make the whole page exactly as wide as the
// navbar WITHOUT moving anything inside it, the canvas is scaled uniformly
// (CSS zoom) so its rendered width equals the navbar width.
// If the page ever looks a bit narrower/wider than the navbar, only change
// NAVBAR_WIDTH_RATIO (navbar width / viewport width, e.g. 0.92 = 92%).
// ---------------------------------------------------------------------------
const PROFILE_CANVAS_WIDTH = 1017;
const NAVBAR_WIDTH_RATIO = 1; // 1 = page fills the full screen width (no white side gaps)

const ProviderProfile = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();

  const selectedServiceId = searchParams.get("service");

  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uiExtensions] = useState(FRONTEND_UI_DISPLAY_METRICS);

  // Scale the fixed-size profile canvas so its width matches the navbar width.
  const profileShellRef = useRef(null);
  useEffect(() => {
    const shell = profileShellRef.current;
    if (!shell) return undefined;
    const fitToNavbarWidth = () => {
      const viewportWidth = document.documentElement.clientWidth;

      if (window.matchMedia("(max-width: 836px)").matches) {
        shell.style.setProperty("zoom", "1", "important");
        shell.style.setProperty("--pp-text-zoom", "1");
        return;
      }

      const zoom = Math.min(
        Math.max(
          (viewportWidth * NAVBAR_WIDTH_RATIO) / PROFILE_CANVAS_WIDTH,
          0.3
        ),
        1.8
      );
      shell.style.setProperty("zoom", String(zoom), "important");
      shell.style.setProperty(
        "--pp-text-zoom",
        String(Math.max(zoom, 1.3))
      );
    };
    fitToNavbarWidth();
    window.addEventListener("resize", fitToNavbarWidth);
    return () => window.removeEventListener("resize", fitToNavbarWidth);
  }, [loading, provider]);
  const [servicesList, setServicesList] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(true);

  // Every Explore card sends its service id as:
  // /provider-profile/:providerId?service=:serviceId
  // This keeps one dashboard/provider account while giving each service its
  // own public profile view.
  const selectedService = selectedServiceId
    ? servicesList.find(
      (service) =>
        Number(service.id) === Number(selectedServiceId)
    )
    : servicesList[0];

  const visibleServices = selectedService
    ? [selectedService]
    : [];

  // 🟢 Sub-offer packages (e.g. "Minimal / Finger Design", "Bridal Mehndi
  // Full Hand") belonging to the currently viewed service — the same list
  // shown in the SERVICES OFFERED card above. The review form's "Service
  // Selected" dropdown used to just repeat the single service name (since
  // this page only ever shows one service at a time via ?service=), which
  // gave the visitor nothing meaningful to pick. It now lists the actual
  // packages so a reviewer can say which one they booked.
  const subOfferOptions = selectedService?.offers?.length
    ? selectedService.offers.map((offer) => offer.offer_name)
    : selectedService
      ? [selectedService.custom_service_title || selectedService.service_name]
      : [];

  const categoryName =
    CATEGORY_MAP[
    selectedService?.category_id ||
    provider?.category_id
    ] || "Uncategorized";

  // Sub-categories selected by the provider in Dashboard > My Services.
  // The dashboard persists these as `sub_categories` (with legacy fallbacks
  // for older service records). Keep only real, non-empty names and de-dupe
  // them case-insensitively so the same selections can be shown consistently
  // in both the hero tags and the Services Offered card.
  const serviceSubcategoryNames = (() => {
    const raw =
      selectedService?.sub_categories ??
      selectedService?.subcategories ??
      selectedService?.subcategory_names ??
      [];

    const names = Array.isArray(raw)
      ? raw
        .map((item) => {
          if (typeof item === "string") return item.trim();
          if (item && typeof item === "object") {
            return String(item.name ?? item.subcategory_name ?? "").trim();
          }
          return "";
        })
        .filter(Boolean)
      : [];

    // Legacy API shape: one subcategory name may still be returned directly.
    const legacyName = String(
      selectedService?.subcategory_name ||
      selectedService?.subcategory?.name ||
      ""
    ).trim();

    const allNames = names.length ? names : (legacyName ? [legacyName] : []);
    return allNames.filter((name, index, list) =>
      list.findIndex((item) => item.toLowerCase() === name.toLowerCase()) === index
    );
  })();

  // Subcategories are displayed only as the hero tags above the action buttons
  // and inside the Services Offered card. They are not appended to the category name.

  const displayName =
    selectedService?.custom_service_title ||
    selectedService?.service_name ||
    provider?.full_name;

  // 🔴 FIX: portfolioList now starts empty and is populated per-provider by
  // fetchPortfolio() below, instead of always being the hardcoded seed rows.
  const [portfolioList, setPortfolioList] = useState([]);
  const [heroSideImageFailed, setHeroSideImageFailed] = useState(false);
  // Profile/service photo first (always a proper picture of the provider);
  // portfolio photo only as a last fallback.
  const heroSideImageSrc =
    selectedService?.service_profile_image ||
    provider?.profile_image ||
    portfolioList?.[0]?.image_url ||
    "";
  useEffect(() => {
    setHeroSideImageFailed(false);
  }, [heroSideImageSrc]);
  const [portfolioLoading, setPortfolioLoading] = useState(true);
  const [reviewsList, setReviewsList] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState("");
  // 🆕 Review photo attachments being staged in the "Write a Review" form.
  // Each entry: { id, file, previewUrl (local, instant), uploadedUrl (server
  // URL once /upload finishes), uploading, error }. Mirrors the exact
  // pattern ProviderDashboard.jsx already uses for portfolio image uploads.
  const [reviewPhotos, setReviewPhotos] = useState([]);
  // 🆕 Session-only memory of { reviewId: [photoUrls] } for reviews *this
  // visitor* just submitted with photos. Needed because the backend
  // `reviews` table/API has no `photos` column yet (see app/models/review.py
  // + app/schemas/review.py) — it silently accepts and drops the `photos`
  // field we send, and never returns it on GET. Without this, a review you
  // just submitted with a photo would immediately "lose" that photo the
  // moment the list re-fetches from the server. This map is purely a
  // client-side patch so YOUR own upload is visible in YOUR session; it does
  // not persist across a page reload and is not visible to other visitors
  // until the backend adds real photo storage (see note below).
  const [sessionReviewPhotoOverrides, setSessionReviewPhotoOverrides] = useState({});
  // 🆕 Session-only memory of { reviewId: "Sub-Offer Name" } for the exact
  // package/sub-offer a visitor picked in the "Service Selected" dropdown
  // when writing their review. Needed for the same reason as the photo
  // overrides above: the `reviews` table/API only stores `service_id` (see
  // app/models/review.py + app/schemas/review.py) — there's no column for
  // the specific sub-offer name, so it's never sent to or returned by the
  // backend. Without this, a review card would always fall back to showing
  // the service's generic name instead of the actual package the reviewer
  // selected.
  const [sessionReviewServiceTagOverrides, setSessionReviewServiceTagOverrides] = useState({});
  // Single photo currently shown full-size when a reviewer's attached photo
  // is clicked in a review card. Kept separate from the existing portfolio
  // `lightboxIndex` state below so this feature never touches that logic.
  const [reviewPhotoLightboxUrl, setReviewPhotoLightboxUrl] = useState(null);
  const [serviceReviewStats, setServiceReviewStats] = useState({
    average_rating: 0,
    total_reviews: 0,
  });

  const [lightboxIndex, setLightboxIndex] = useState(null);
  const handlePrevImage = () => {
  setLightboxIndex((currentIndex) => {
    if (currentIndex === null || portfolioList.length === 0) {
      return currentIndex;
    }

    return (
      (currentIndex - 1 + portfolioList.length) %
      portfolioList.length
    );
  });
};

const handleNextImage = () => {
  setLightboxIndex((currentIndex) => {
    if (currentIndex === null || portfolioList.length === 0) {
      return currentIndex;
    }

    return (currentIndex + 1) % portfolioList.length;
  });
};
  const [showCalendarInLine, setShowCalendarInLine] = useState(false);
  const [showWriteReviewInLine, setShowWriteReviewInLine] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [reviewFormSuccess, setReviewFormSuccess] = useState(false);
  const [isAddedToList, setIsAddedToList] = useState(false);
  const [showAllHeroTags, setShowAllHeroTags] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);
  const [showChatModal, setShowChatModal] = useState(false);
  const navigate = useNavigate();

  // Refs used purely to scroll each panel into view (centered) when it opens — no effect on existing logic below.
  const calendarSectionRef = useRef(null);
  const reviewSectionRef = useRef(null);
  const experienceSectionRef = useRef(null);
  const reviewPhotoInputRef = useRef(null);
  const reviewCarouselRef = useRef(null);
  const [activeReviewIndex, setActiveReviewIndex] = useState(0);

  const scrollReviewCard = (direction) => {
    const node = reviewCarouselRef.current;
    if (!node) return;

    const card = node.querySelector(".marquee-fixed-card");
    const step = card ? card.getBoundingClientRect().width + 14 : node.clientWidth * 0.82;

    node.scrollBy({
      left: direction * step,
      behavior: "smooth",
    });
  };

  const goToReview = (index) => {
    const node = reviewCarouselRef.current;
    if (!node) return;

    const cards = node.querySelectorAll(".marquee-fixed-card");
    const target = cards[index];
    if (!target) return;

    node.scrollTo({
      left: Math.max(0, target.offsetLeft - (node.clientWidth - target.offsetWidth) / 2),
      behavior: "smooth",
    });
    setActiveReviewIndex(index);
  };

  const handleReviewCarouselScroll = () => {
    const node = reviewCarouselRef.current;
    if (!node) return;

    const cards = [...node.querySelectorAll(".marquee-fixed-card")];
    if (!cards.length) return;

    const center = node.scrollLeft + node.clientWidth / 2;
    let nearest = 0;
    let nearestDistance = Infinity;

    cards.slice(0, reviewsList.length).forEach((card, index) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const distance = Math.abs(cardCenter - center);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    });

    setActiveReviewIndex(nearest);
  };

  const [reviewForm, setReviewForm] = useState({ author: "", rating: "", service_tag: "", text: "" });
  // 🆕 Live "preview" star while the reviewer is hovering the star row,
  // before they actually click one. Purely visual — the real selected value
  // stays in reviewForm.rating.
  const [hoveredReviewStar, setHoveredReviewStar] = useState(0);
  const [currentDate, setCurrentDate] = useState(new Date());
  // 🔴 FIX: removed the hardcoded "Priya Rao" / "+919876543210" default values.
  // Every visitor's enquiry form was pre-filled with this same fake customer's
  // name and phone number regardless of who they actually were. The form now
  // starts blank so each visitor enters their own real details.
  const [enquiryFormData, setEnquiryFormData] = useState({ customer_name: "", customer_phone: "", message: "" });

  // --- 📅 READ-ONLY HOURLY AVAILABILITY (mirrors what the provider sets in their Dashboard) ---
  const BUSINESS_HOURS = Array.from({ length: 12 }, (_, i) => i * 2); // 2-hour slots, midnight to midnight (next day)
  const formatHourSlotLabel = (h) => {
    const toClock = (hr) => {
      const normalized = hr % 24;
      const period = normalized >= 12 ? "PM" : "AM";
      const display = normalized % 12 === 0 ? 12 : normalized % 12;
      return `${display}:00 ${period}`;
    };
    return `${toClock(h)} - ${toClock(h + 2)}`;
  };
  const AVAILABILITY_STORAGE_KEY =
    `naaribazar_provider_availability_${provider?.id ?? id}`;

  const [busyHoursMap, setBusyHoursMap] = useState({});
  const [expandedReadOnlyDate, setExpandedReadOnlyDate] = useState(null);
  const [selectedBookingDate, setSelectedBookingDate] = useState(null);
  const [selectedBookingTimes, setSelectedBookingTimes] = useState([]); // multi-slot, same as UserDashboard "Book Again"
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  // 🆕 "Booking request sent!" success modal (replaces the old window.alert()
  // on a successful booking) — matches the reference confirmation screen.
  const [showBookingSuccessModal, setShowBookingSuccessModal] = useState(false);

  const loadAvailabilityFromStorage = () => {
    try {
      const stored = localStorage.getItem(AVAILABILITY_STORAGE_KEY);

      if (!stored) {
        setBusyHoursMap({});
        return;
      }

      const parsed = JSON.parse(stored);

      setBusyHoursMap(
        parsed && typeof parsed === "object" && !Array.isArray(parsed)
          ? parsed
          : {}
      );
    } catch (error) {
      console.error("Failed to read provider availability:", error);
      setBusyHoursMap({});
    }
  };

  useEffect(() => {
    loadAvailabilityFromStorage();
  }, [provider?.id, id]);

  // Same merge UserDashboard's "Book Again" calendar uses: a slot is busy if
  // EITHER the provider's manual Store Availability OR an existing booking
  // (backend /availability/provider/:id) says so.
  const loadMergedAvailability = async () => {
    const providerId = Number(provider?.id ?? id);
    if (!providerId) return;
    const readManual = () => {
      try {
        const canonical = JSON.parse(localStorage.getItem(`naaribazar_provider_availability_${providerId}`) || "{}");
        const legacy = JSON.parse(localStorage.getItem(`naribazar_provider_availability_${providerId}`) || "{}");
        return {
          ...(legacy && typeof legacy === "object" ? legacy : {}),
          ...(canonical && typeof canonical === "object" ? canonical : {}),
        };
      } catch {
        return {};
      }
    };
    const manualMap = readManual();
    let backendMap = {};
    try {
      const response = await api.get(`/availability/provider/${providerId}`);
      const data = response.data?.data;
      backendMap = data && typeof data === "object" && !Array.isArray(data) ? data : {};
    } catch (error) {
      console.error("Unable to load provider availability:", error);
    }
    const merged = {};
    new Set([...Object.keys(manualMap), ...Object.keys(backendMap)]).forEach((dateKey) => {
      const manualHours = Array.isArray(manualMap[dateKey]) ? manualMap[dateKey] : [];
      const bookedHours = Array.isArray(backendMap[dateKey]) ? backendMap[dateKey] : [];
      merged[dateKey] = Array.from(new Set([...manualHours, ...bookedHours].map(Number))).sort((a, b) => a - b);
    });
    setBusyHoursMap(merged);
  };

  // Re-read every time the visitor opens the calendar.
  useEffect(() => {
    if (showCalendarInLine) {
      loadAvailabilityFromStorage();
      loadMergedAvailability();
      setExpandedReadOnlyDate(null);
      setSelectedBookingDate(null);
      setSelectedBookingTimes([]);
    }
  }, [showCalendarInLine, AVAILABILITY_STORAGE_KEY]);

  // Dynamic same-browser synchronization:
  // 1. "storage" => updates from another browser tab/window.
  // 2. custom event => updates from another route/component in the same SPA.
  useEffect(() => {
    const activeProviderId = Number(provider?.id ?? id);

    const handleStorageChange = (event) => {
      if (event.key !== AVAILABILITY_STORAGE_KEY) return;
      loadAvailabilityFromStorage();
    };

    const handleAvailabilityUpdate = (event) => {
      if (Number(event.detail?.providerId) !== activeProviderId) return;

      const nextMap = event.detail?.map;

      setBusyHoursMap(
        nextMap && typeof nextMap === "object" && !Array.isArray(nextMap)
          ? nextMap
          : {}
      );
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(
      "naaribazar-availability-updated",
      handleAvailabilityUpdate
    );

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        "naaribazar-availability-updated",
        handleAvailabilityUpdate
      );
    };
  }, [provider?.id, id, AVAILABILITY_STORAGE_KEY]);

  // Center the "Write a Review" form in the viewport whenever it's opened via the "Add Review" button.
  useEffect(() => {
    if (loading || !provider || window.location.hash !== "#experience") return;

    const timer = window.setTimeout(() => {
      experienceSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [loading, provider, selectedServiceId]);

  // Normalizes availability flags coming back from the API, which can arrive
  // as real booleans, 1/0 integers, or "1"/"0" strings depending on the
  // route (MySQL TINYINT columns often serialize as ints/strings). Matches
  // the same helper used in ProviderDashboard.jsx / Explore.jsx so the
  // "available" concept stays consistent across the app.
  const normalizeAvailabilityFlag = (value, fallback = true) => {
    if (value === true || value === 1 || value === "1") return true;
    if (value === false || value === 0 || value === "0") return false;
    return fallback;
  };

  // 🟢 DYNAMIC STATUS: the hero badge used to read only provider?.is_available,
  // so a provider who paused one specific service (is_item_available = false)
  // still showed "● Available" on every one of their service profile pages.
  // The badge now reflects BOTH:
  //   1) the provider's master availability toggle (providers.is_available)
  //   2) the currently viewed service's own toggle (services.is_item_available)
  // — the same combination Explore.jsx already uses to decide whether a
  // service card is bookable, so the two views can't disagree with each other.
  const isProviderAvailable = normalizeAvailabilityFlag(provider?.is_available);
  const isSelectedServiceAvailable = selectedService
    ? normalizeAvailabilityFlag(selectedService?.is_item_available)
    : true;

  const providerStatusDisplay = (() => {
    // Visitors don't need to know *why* it's unavailable (provider paused
    // everything vs. just this one service) — either way this specific
    // service can't be booked right now, so both cases show the same
    // "Service Paused" label instead of a separate "Provider Offline" one.
    if (!isProviderAvailable || !isSelectedServiceAvailable) {
      return { label: "⏸ Service Paused", className: "layout-status-tag-paused" };
    }
    return { label: "● Available for bookings", className: "layout-status-tag-active" };
  })();

  // 🆕 Sub-offer selection is compulsory and must be a deliberate choice —
  // this effect no longer auto-picks subOfferOptions[0] for the reviewer.
  // It only clears the field if the previously-selected package no longer
  // exists for the newly-viewed service (e.g. switching between services),
  // so a stale/invalid value is never silently submitted.
  useEffect(() => {
    if (!subOfferOptions.length) return;
    setReviewForm((previousForm) =>
      previousForm.service_tag && !subOfferOptions.includes(previousForm.service_tag)
        ? { ...previousForm, service_tag: "" }
        : previousForm
    );
  }, [selectedService?.id, subOfferOptions.join("|")]);

  const getDayAvailabilityStatus = (dateString) => {
    const busyHoursForDay = busyHoursMap[dateString] || [];
    if (busyHoursForDay.length === 0) return "available";
    if (busyHoursForDay.length >= BUSINESS_HOURS.length) return "busy";
    return "partial";
  };

  const submitNewBooking = async () => {
    const userId = Number(localStorage.getItem("user_id"));
    const providerId = Number(provider?.id ?? id);
    const serviceId = Number(selectedService?.id);

    if (!userId) {
      window.alert("Please log in as a user before booking a service.");
      return;
    }

    if (!providerId || !serviceId || !selectedBookingDate || selectedBookingTimes.length === 0) {
      window.alert("Please select an available date and at least one time slot.");
      return;
    }

    if (selectedBookingTimes.some((hour) => (busyHoursMap?.[selectedBookingDate] || []).map(Number).includes(Number(hour)))) {
      window.alert("That time slot is currently busy. Please choose another slot.");
      return;
    }

    setBookingSubmitting(true);
    try {
      const firstOffer = selectedService?.offers?.[0];
      const amount = firstOffer?.price_min != null ? Number(firstOffer.price_min) : null;

      await api.post("/bookings/", {
        user_id: userId,
        provider_id: providerId,
        service_id: serviceId,
        booking_date: selectedBookingDate,
        booking_times: selectedBookingTimes.map((hour) => `${String(hour).padStart(2, "0")}:00:00`),
        amount,
      });

      setExpandedReadOnlyDate(null);
      setSelectedBookingDate(null);
      setSelectedBookingTimes([]);
      setShowCalendarInLine(false);
      setShowBookingSuccessModal(true);
    } catch (error) {
      console.error("Booking failed:", error);
      window.alert(error.response?.data?.detail || "Unable to create your booking.");
    } finally {
      setBookingSubmitting(false);
    }
  };

  // 🔴 FIX (Issue 1): removed the duplicate fetchProvider definition + its duplicate useEffect.
  // Only one fetchProvider function and one useEffect calling it now remain.
  const fetchProvider = async () => {
    try {
      const response = await api.get(`/providers/${id}`);
      console.log("Provider Data:", response.data);
      console.log("Profile Image:", response.data.profile_image);
      setProvider(response.data);
    } catch (error) {
      console.error("Provider Error:", error);
      alert("Unable to load provider details");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProvider();
  }, [id]);

  // 🟢 REAL DATA: fetch this provider's services from the real `services`
  // table via GET /services/provider/:id, then fetch each service's own
  // Sub-Offer Packages (e.g. "Minimal / Finger Design: ₹100 – ₹200") from
  // GET /offers/service/:id so visitors can see pricing per design/package,
  // not just the service name.
  useEffect(() => {
  const fetchServices = async () => {
    setServicesLoading(true);

    try {
      const response = await api.get(`/services/provider/${id}`);

      const rawServices = Array.isArray(response.data)
        ? response.data
        : response.data?.data || [];

      const servicesWithOffers = await Promise.all(
        rawServices.map(async (service) => {
          try {
            const offersResponse = await api.get(
              `/offers/service/${service.id}`
            );

            const offersPayload =
              offersResponse.data?.data ??
              offersResponse.data ??
              [];

            const offers = Array.isArray(offersPayload)
              ? offersPayload
              : [];

            console.log(
              `Packages for service ${service.id}:`,
              offers
            );

            return {
              ...service,
              offers,
            };
          } catch (offerError) {
            console.error(
              `Failed to load packages for service ${service.id}:`,
              offerError
            );

            return {
              ...service,
              offers: [],
            };
          }
        })
      );

      console.log(
        "Provider services with packages:",
        servicesWithOffers
      );

      setServicesList(servicesWithOffers);
    } catch (error) {
      console.error(
        "Error fetching provider services:",
        error
      );

      setServicesList([]);
    } finally {
      setServicesLoading(false);
    }
  };

  fetchServices();
}, [id]);

  // Load only the portfolio images linked to the selected service.
  // Home Services and Education therefore keep separate galleries even though
  // they belong to the same provider account/dashboard.
  useEffect(() => {
    const fetchPortfolio = async () => {
      setPortfolioLoading(true);

      try {
        if (!selectedServiceId) {
          setPortfolioList([]);
          return;
        }

        const response = await api.get(
          `/portfolio/service/${selectedServiceId}`
        );

        const imagesPayload =
          response.data?.data ||
          response.data ||
          [];

        setPortfolioList(
          Array.isArray(imagesPayload)
            ? imagesPayload
            : []
        );
      } catch (err) {
        console.error(
          `Error fetching portfolio for service ${selectedServiceId}:`,
          err
        );
        setPortfolioList([]);
      } finally {
        setPortfolioLoading(false);
      }
    };

    fetchPortfolio();
  }, [selectedServiceId]);



  const loadServiceReviews = async () => {
    if (!selectedServiceId) {
      setReviewsList([]);
      setServiceReviewStats({
        average_rating: 0,
        total_reviews: 0,
      });
      return;
    }

    setReviewsLoading(true);
    setReviewError("");

    try {
      const response = await api.get(
        `/reviews/service/${selectedServiceId}`
      );

      const rawReviews =
        response.data?.data || [];

      const normalized = (
        Array.isArray(rawReviews)
          ? rawReviews
          : []
      ).map((item) => {
        // 🆕 Prefer real photos from the API the moment the backend starts
        // sending them (either `photos` or `photo_urls` — accepting both
        // keys so this keeps working regardless of which name the backend
        // team lands on). Falls back to local sample images only while the
        // sample-fallback flag above is on, purely so the gallery UI is
        // visible before that backend work ships.
        const apiPhotos = Array.isArray(item.photos)
          ? item.photos
          : Array.isArray(item.photo_urls)
            ? item.photo_urls
            : [];

        // 🆕 Second priority: photos WE know this reviewer just uploaded in
        // this session (see sessionReviewPhotoOverrides above), since the
        // backend doesn't echo them back yet.
        const sessionOverridePhotos = sessionReviewPhotoOverrides[item.id];

        const photos =
          apiPhotos.length > 0
            ? apiPhotos
            : Array.isArray(sessionOverridePhotos) && sessionOverridePhotos.length > 0
              ? sessionOverridePhotos
              : ENABLE_SAMPLE_REVIEW_PHOTOS_FALLBACK && Number(item.id) % 2 === 0
                ? SAMPLE_REVIEW_PHOTOS_FOR_TESTING.slice(0, 2)
                : [];

        // 🆕 Which sub-offer/package to show on this card. Priority order:
        // 1) A real value from the API itself (`service_tag` or
        //    `package_name`), the moment the backend adds support for it —
        //    forward-compatible with zero frontend changes needed then.
        // 2) The sub-offer WE know this reviewer picked in this session
        //    (see sessionReviewServiceTagOverrides above).
        // 3) Fall back to the service's own name, same as before, only when
        //    neither of the above is available (e.g. reviews from before
        //    this feature existed).
        const apiServiceTag = item.service_tag || item.package_name || "";
        const sessionOverrideServiceTag = sessionReviewServiceTagOverrides[item.id];

        const service_tag =
          apiServiceTag ||
          sessionOverrideServiceTag ||
          selectedService?.custom_service_title ||
          selectedService?.service_name ||
          "Service";

        return {
          ...item,
          author:
            item.customer_name ||
            "Guest User",
          profile_photo_url:
            item.profile_photo_url ||
            item.profile_image ||
            "",
          text:
            item.review || "",
          service_tag,
          date: item.created_at
            ? new Date(
              item.created_at
            ).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })
            : "Recent",
          photos,
        };
      });

      setReviewsList(normalized);

      setServiceReviewStats({
        average_rating: Number(
          response.data?.summary?.average_rating || 0
        ),
        total_reviews: Number(
          response.data?.summary?.total_reviews ||
          normalized.length
        ),
      });
    } catch (error) {
      console.error(
        "Error loading service reviews:",
        error
      );

      setReviewsList([]);
      setServiceReviewStats({
        average_rating: 0,
        total_reviews: 0,
      });
      setReviewError(
        "Unable to load customer reviews."
      );
    } finally {
      setReviewsLoading(false);
    }
  };

  useEffect(() => {
    loadServiceReviews();
  }, [selectedServiceId]);


  // Dashboard entries are service-specific. A provider can have multiple services,
  // so selectedService.id is used instead of provider.id.
  const dashboardItemId = selectedService?.id
    ? `service-${selectedService.id}`
    : null;

  useEffect(() => {
    if (!dashboardItemId) {
      setIsAddedToList(false);
      return;
    }

    const dashboardServices = JSON.parse(
      localStorage.getItem("providerDashboardServices") || "[]"
    );

    setIsAddedToList(
      dashboardServices.some((item) => String(item.id) === dashboardItemId)
    );
  }, [dashboardItemId]);

  const toggleSaveProfileToDashboardList = () => {
    const role = localStorage.getItem("role");
const loggedInUserId = localStorage.getItem("user_id");

if (role !== "user" || !loggedInUserId) {
  return;
}
    if (!provider || !selectedService || !dashboardItemId) {
      alert("Service information is still loading. Please try again.");
      return;
    }

    const dashboardServices = JSON.parse(
      localStorage.getItem("providerDashboardServices") || "[]"
    );

    const existingList = JSON.parse(
      localStorage.getItem("naaribazar_saved_providers") || "[]"
    );

    if (isAddedToList) {
      const updatedDashboardServices = dashboardServices.filter(
        (item) => String(item.id) !== dashboardItemId
      );

      const updatedSavedList = existingList.filter(
        (item) => String(item.id) !== dashboardItemId
      );

      localStorage.setItem(
        "providerDashboardServices",
        JSON.stringify(updatedDashboardServices)
      );
      localStorage.setItem(
        "naaribazar_saved_providers",
        JSON.stringify(updatedSavedList)
      );

      setIsAddedToList(false);
      return;
    }

    const serviceTitle =
      selectedService.custom_service_title ||
      selectedService.service_name ||
      "Service";

    const serviceImage =
      selectedService.service_profile_image ||
      provider.profile_image ||
      uiExtensions.profile_image;

    const rating = Number(serviceReviewStats.average_rating || 0);

    const dashboardItem = {
      id: dashboardItemId,
      service_id: selectedService.id,
      provider_id: provider.id,
      provider_name: provider.full_name || "",
      category_name: categoryName,
      service_name: serviceTitle,
      title: serviceTitle,
      rating,
      ratings_count: Number(serviceReviewStats.total_reviews || 0),
      city: provider.city || "",
      image: serviceImage,
      price: null,
    };

    const profileSummary = {
      ...dashboardItem,
      full_name: provider.full_name || "",
      avg_rating: rating,
      profile_image: serviceImage,
    };

    localStorage.setItem(
      "providerDashboardServices",
      JSON.stringify([
        ...dashboardServices.filter(
          (item) => String(item.id) !== dashboardItemId
        ),
        dashboardItem,
      ])
    );

    localStorage.setItem(
      "naaribazar_saved_providers",
      JSON.stringify([
        ...existingList.filter(
          (item) => String(item.id) !== dashboardItemId
        ),
        profileSummary,
      ])
    );

    setIsAddedToList(true);
  };

  // 🔴 FIX (Issue 3): corrected the WhatsApp deep-link — was "https://whatsapp.com{phone}&text=...",
  // now uses the proper wa.me format: https://wa.me/<phone>?text=<message>
  const triggerWhatsAppMessageSubmit = () => {
    // 🔴 FIX: this used to always send to providerRow.phone (the hardcoded
    // seed number, +919876543210) regardless of which provider's profile
    // was open. Now uses the real fetched provider's phone/name.
    if (!provider?.phone) {
      alert("This provider's phone number isn't available right now.");
      return;
    }
    const rawCleanPhoneString = provider.phone.replace(/[^0-9]/g, "");
    const compiledUrlTextPayload = `Hello ${provider.full_name}, I am contacting you through NariBazar regarding your services. My Name: ${enquiryFormData.customer_name}.`;
    window.open(
      `https://wa.me/${rawCleanPhoneString}?text=${encodeURIComponent(compiledUrlTextPayload)}`,
      "_blank"
    );
  };

  // 🟢 NEW: Share Button (Phase 2, item 10) — shares/copies the current
  // provider+service profile link. Uses the native Web Share sheet on
  // devices that support it (mobile browsers), and falls back to copying
  // the link to the clipboard on desktop, with brief "Link Copied!" feedback.
  const handleShareProfile = async () => {
    const shareUrl = window.location.href;
    const shareTitle = displayName
      ? `${displayName} on NariBazar`
      : "NariBazar";
    const shareText = `Check out ${displayName || "this provider"} on NariBazar!`;

    if (navigator.share) {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
      } catch (error) {
        // User cancelled the native share sheet — nothing to do.
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareFeedback(true);
      setTimeout(() => setShareFeedback(false), 2000);
    } catch (error) {
      // Clipboard API unavailable/blocked — last-resort fallback prompt.
      window.prompt("Copy this link to share:", shareUrl);
    }
  };

  // 🟢 NEW: Chat Interface (Phase 2, item 4) — opens a direct chat thread
  // with this provider. Requires the visitor to be logged in as a "user"
  // (chat needs a real, persistent identity on both sides), mirroring the
  // same auth-guard pattern already used on the Provider/User Dashboards.
  const handleOpenChat = () => {
    const role = localStorage.getItem("role");
    const loggedInUserId = localStorage.getItem("user_id");

    if (role !== "user" || !loggedInUserId) {
      alert("Please log in as a customer to chat with this provider.");
      navigate("/login");
      return;
    }

    setShowChatModal(true);
  };

  const [enquirySubmitting, setEnquirySubmitting] = useState(false);
  const [enquiryError, setEnquiryError] = useState(null);
  const [phoneError, setPhoneError] = useState("");

  const handleCustomerPhoneChange = (e) => {
    // Allow digits only and never allow more than 10 digits.
    const digitsOnly = e.target.value
      .replace(/\D/g, "")
      .slice(0, 10);

    setEnquiryFormData((previousData) => ({
      ...previousData,
      customer_phone: digitsOnly,
    }));

    // Clear the validation message once a valid 10-digit number is entered.
    if (digitsOnly.length === 10) {
      setPhoneError("");
    }
  };

  const validateCustomerPhone = () => {
    const isValid =
      /^\d{10}$/.test(enquiryFormData.customer_phone);

    setPhoneError(
      isValid
        ? ""
        : "Give proper phone number"
    );

    return isValid;
  };

  // 🟢 REAL DATA: POSTs to /enquiries.
  // service_id is included so the provider dashboard can keep enquiries
  // separated under the exact service the customer contacted.
  const handleEnquiryFormSubmit = async (e) => {
    e.preventDefault();
    setEnquiryError(null);

    if (!validateCustomerPhone()) {
      return;
    }

    if (!provider?.id || !selectedService?.id) {
      setEnquiryError(
        "Provider or service information is missing. Please refresh and try again."
      );
      return;
    }

    setEnquirySubmitting(true);

    // ⭐ RECOMMENDATION HISTORY
    const usedServices =
      JSON.parse(localStorage.getItem("used_services")) || [];

    const serviceAlreadyUsed = usedServices.some(
      (service) => Number(service.id) === Number(selectedService.id)
    );

    if (!serviceAlreadyUsed) {
      usedServices.push({
        id: selectedService.id,
        name:
          selectedService.custom_service_title ||
          selectedService.service_name ||
          "Service",
      });

      localStorage.setItem(
        "used_services",
        JSON.stringify(usedServices)
      );
    }

    // ⭐ Get the currently logged-in customer's user ID
    const loggedInUserId = localStorage.getItem("user_id");

    try {
      await api.post("/enquiries/", {
        provider_id: Number(provider.id),
        service_id: Number(selectedService.id),

        user_id: loggedInUserId
          ? Number(loggedInUserId)
          : null,

        customer_name: enquiryFormData.customer_name,
        customer_phone: enquiryFormData.customer_phone,
        message: enquiryFormData.message,
      });

      setIsSubmitted(true);
    } catch (error) {
      console.error("Error submitting enquiry:", error);
      setEnquiryError(
        "Unable to send your enquiry right now. Please try again."
      );
    } finally {
      setEnquirySubmitting(false);
    }
  };
  // --- 🆕 Review Photo Upload Helpers ---------------------------------------
  // Same convention already used in ProviderDashboard.jsx for portfolio
  // images: POST multipart/form-data to /upload (field name "file"), backend
  // returns { url }. If your backend's actual upload route/field/response
  // shape differs, this is the one function to update — everything below it
  // already calls through it and doesn't need to change.
  const uploadImageToServer = async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", "images/Reviews");

    const res = await api.post("/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    const uploadedUrl = res.data?.secure_url || res.data?.url;
    if (!uploadedUrl) {
      throw new Error("Cloudinary did not return an image URL.");
    }
    return uploadedUrl;
  };

  // Fired when the reviewer picks one or more photos to attach to their
  // review. Shows an instant local preview per photo, then uploads each to
  // the server in the background and swaps the preview for the real,
  // permanent URL once it's done.
  const handleReviewPhotoSelect = async (e) => {
    const rawFiles = e.target.files;
    if (!rawFiles || rawFiles.length === 0) return;
    const incomingFiles = Array.from(rawFiles);
    e.target.value = ""; // allow re-selecting the same file later

    const availableSlots = MAX_REVIEW_PHOTOS - reviewPhotos.length;
    if (availableSlots <= 0) {
      setReviewError(`You can attach up to ${MAX_REVIEW_PHOTOS} photos per review.`);
      return;
    }

    const candidateFiles = incomingFiles.slice(0, availableSlots);
    const skippedForLimit = incomingFiles.length - candidateFiles.length;

    const validFiles = candidateFiles.filter((file) => {
      if (!file.type.startsWith("image/")) return false;
      if (file.size > MAX_REVIEW_PHOTO_SIZE_MB * 1024 * 1024) return false;
      return true;
    });

    const skippedForValidation = candidateFiles.length - validFiles.length;

    if (skippedForLimit > 0 || skippedForValidation > 0) {
      setReviewError(
        `Some files were skipped (max ${MAX_REVIEW_PHOTOS} photos, ${MAX_REVIEW_PHOTO_SIZE_MB}MB each, images only).`
      );
    } else {
      setReviewError("");
    }

    if (validFiles.length === 0) return;

    const newPhotoEntries = validFiles.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      uploadedUrl: "",
      uploading: true,
      error: false,
    }));

    setReviewPhotos((prev) => [...prev, ...newPhotoEntries]);

    newPhotoEntries.forEach((entry) => {
      uploadImageToServer(entry.file)
        .then((uploadedUrl) => {
          setReviewPhotos((prev) =>
            prev.map((p) =>
              p.id === entry.id ? { ...p, uploadedUrl, uploading: false } : p
            )
          );
        })
        .catch((err) => {
          console.error("Review photo upload failed:", err);
          setReviewError(
            `Photo upload failed: ${err?.response?.data?.detail || err?.response?.status || err?.message || "unknown error"}`
          );
          setReviewPhotos((prev) =>
            prev.map((p) =>
              p.id === entry.id ? { ...p, uploading: false, error: true } : p
            )
          );
        });
    });
  };

  const removeReviewPhoto = (photoId) => {
    setReviewPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== photoId);
    });
  };

  const handleReviewFormSubmit = async (e) => {
    e.preventDefault();

    if (!provider?.id || !selectedServiceId) {
      setReviewError(
        "Provider or service information is missing."
      );
      return;
    }

    const customerName =
      reviewForm.author.trim();

    const reviewText =
      reviewForm.text.trim();

    if (!customerName || !reviewText) {
      setReviewError(
        "Please enter your name and review."
      );
      return;
    }

    // 🆕 Both the star rating and the sub-offer/package are now compulsory —
    // neither has a default value anymore (see reviewForm initial state and
    // the sub-offer effect above), so an empty value here means the
    // reviewer genuinely hasn't picked one yet.
    if (!reviewForm.rating) {
      setReviewError("Please select a star rating.");
      return;
    }

    if (!reviewForm.service_tag) {
      setReviewError("Please select the package/service you received.");
      return;
    }

    // 🆕 Don't let the reviewer submit while a photo is still mid-upload —
    // otherwise its real URL wouldn't exist yet to attach to the review.
    if (reviewPhotos.some((p) => p.uploading)) {
      setReviewError("Please wait for photo uploads to finish before submitting.");
      return;
    }

    setReviewSubmitting(true);
    setReviewError("");

    let storedUser = null;

    try {
      storedUser = JSON.parse(localStorage.getItem("user") || "null");
    } catch (error) {
      console.error("Unable to read stored user for review:", error);
    }

    const storedUserId =
      storedUser?.user_id ??
      localStorage.getItem("user_id") ??
      storedUser?.id ??
      null;

    // 🆕 Only successfully-uploaded photo URLs are sent — failed uploads are
    // simply dropped rather than blocking the whole review submission.
    const uploadedReviewPhotoUrls = reviewPhotos
      .filter((p) => p.uploadedUrl && !p.error)
      .map((p) => p.uploadedUrl);

    try {
      const createResponse = await api.post("/reviews/", {
        provider_id: Number(provider.id),
        service_id: Number(selectedServiceId),
        user_id: storedUserId
          ? Number(storedUserId)
          : null,
        customer_name: customerName,
        rating: Number(reviewForm.rating),
        review: reviewText,
        // 🆕 Review photo attachments (array of uploaded image URLs from
        // POST /upload). ⚠️ ASSUMPTION: the `reviews` table / ReviewCreate
        // schema does not have a `photos` column yet (see
        // app/models/review.py + app/schemas/review.py). Sending this field
        // now is forward-compatible — FastAPI/Pydantic ignores unknown keys
        // by default, so nothing breaks today. Once the backend adds a
        // `photos` (JSON/array) column, updates ReviewCreate to accept it,
        // and includes it in the GET /reviews/service/:id response, this
        // will start working end-to-end with zero frontend changes (see
        // loadServiceReviews above, which already reads `item.photos`).
        photos: uploadedReviewPhotoUrls,
        // 🆕 The exact sub-offer/package the reviewer selected (e.g.
        // "Bridal Mehndi — Full Hand"), not just the service_id. ⚠️
        // ASSUMPTION: same as photos above — the `reviews` table has no
        // column for this yet, so it's dropped by the backend today.
        // Sending it now means zero frontend changes are needed once the
        // backend adds a `service_tag` (or `package_name`) column and
        // returns it (see loadServiceReviews above, which already reads
        // `item.service_tag` / `item.package_name` first).
        service_tag: reviewForm.service_tag,
      });

      // 🆕 The backend still can't store/return photos or the selected
      // sub-offer (see notes above), so as soon as we know the real id of
      // the review we just created, remember both locally for this session
      // AND patch them straight into reviewsList below — otherwise the
      // refetch right after this would show the review with no photo and
      // the generic service name instead of the package actually picked.
      const createdReviewId = createResponse?.data?.data?.id;

      await Promise.all([
        loadServiceReviews(),
        fetchProvider(),
      ]);

      if (createdReviewId && uploadedReviewPhotoUrls.length > 0) {
        setSessionReviewPhotoOverrides((prev) => ({
          ...prev,
          [createdReviewId]: uploadedReviewPhotoUrls,
        }));
      }

      if (createdReviewId && reviewForm.service_tag) {
        setSessionReviewServiceTagOverrides((prev) => ({
          ...prev,
          [createdReviewId]: reviewForm.service_tag,
        }));
      }

      if (createdReviewId) {
        setReviewsList((prev) =>
          prev.map((r) =>
            Number(r.id) === Number(createdReviewId)
              ? {
                ...r,
                ...(uploadedReviewPhotoUrls.length > 0
                  ? { photos: uploadedReviewPhotoUrls }
                  : {}),
                ...(reviewForm.service_tag
                  ? { service_tag: reviewForm.service_tag }
                  : {}),
              }
              : r
          )
        );
      }

      setReviewForm({
        author: "",
        rating: "",
        service_tag: "",
        text: "",
      });
      setHoveredReviewStar(0);

      // 🆕 Clear staged review photos (and free their local preview blobs).
      reviewPhotos.forEach((p) => {
        if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
      });
      setReviewPhotos([]);

      setShowWriteReviewInLine(false);
      setReviewFormSuccess(true);

      setTimeout(
        () => setReviewFormSuccess(false),
        4000
      );
    } catch (error) {
      console.error(
        "Error submitting review:",
        error.response?.data || error
      );

      setReviewError(
        error.response?.data?.detail ||
        "Unable to submit your review."
      );
    } finally {
      setReviewSubmitting(false);
    }
  };

  const year = currentDate.getFullYear();
  const monthIndex = currentDate.getMonth();
  const monthLabel = currentDate.toLocaleString("default", { month: "long" });

  const firstDayIndex = new Date(year, monthIndex, 1).getDay();
  const totalDaysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const adjustedStartOffset = firstDayIndex === 0 ? 6 : firstDayIndex - 1;
  const blankCellsArray = Array(adjustedStartOffset).fill(null);
  const calendarDaysArray = Array.from({ length: totalDaysInMonth }, (_, idx) => idx + 1);

  const handlePrevMonth = () => {
    const today = new Date();
    if (year === today.getFullYear() && monthIndex <= today.getMonth()) return;
    setCurrentDate(new Date(year, monthIndex - 1, 1));
  };

  const handleNextMonth = () => setCurrentDate(new Date(year, monthIndex + 1, 1));

  // Product decision: only scroll/loop the marquee once there are at least
  // 4 real reviews. Below that, the cards are shown once, static, with no
  // animation — looping 1-3 reviews doesn't add anything and the earlier
  // "pad it out and always animate" approach was more complexity than the
  // request called for.
  const MARQUEE_MIN_REVIEWS_TO_SCROLL = 4;
  const shouldLoopReviews = reviewsList.length >= MARQUEE_MIN_REVIEWS_TO_SCROLL;
  const marqueeReviews = shouldLoopReviews
    ? [...reviewsList, ...reviewsList]
    : reviewsList;
  const marqueeDurationSeconds = Math.max(15, reviewsList.length * 4);



  const providerExperienceYears =
    selectedService?.experience ??
    provider?.experience_years ??
    provider?.experience ??
    provider?.years_experience ??
    "—";

  const offerPrices = (selectedService?.offers || [])
    .map((offer) => [Number(offer.price_min), Number(offer.price_max)])
    .filter(([min, max]) => Number.isFinite(min) || Number.isFinite(max));

  const priceRangeText = offerPrices.length
    ? `₹${Math.min(...offerPrices.map(([min]) => Number.isFinite(min) ? min : Infinity)).toLocaleString("en-IN")} – ₹${Math.max(...offerPrices.map(([, max]) => Number.isFinite(max) ? max : 0)).toLocaleString("en-IN")}`
    : "Price on request";

  // HERO TAGS = exactly the sub-categories selected in Dashboard > My Services.
  // Show only the first 3 tags initially; remaining tags are revealed by the +N box.
  // Sub-offer packages are intentionally not used here.
  const heroTags = serviceSubcategoryNames.length
    ? serviceSubcategoryNames
    : [selectedService?.service_name || categoryName].filter(Boolean);
  const visibleHeroTags = showAllHeroTags ? heroTags : heroTags.slice(0, 3);
  const remainingHeroTagCount = Math.max(heroTags.length - 3, 0);

  if (loading) {
    return (
      <div style={{ textAlign: "center", marginTop: "50px" }}>
        <h2>Loading Provider...</h2>
      </div>
    );
  }

  if (!provider) {
    return (
      <div style={{ textAlign: "center", marginTop: "50px" }}>
        <h2>Provider Not Found</h2>
      </div>
    );
  }

  return (
    <div ref={profileShellRef} className="layout-profile-container nb-reference-shell provider-profile-reference-page">
      {/* 🚀 THE FIX: A solid layout spacer replacing the cover image to push content down below the sticky nav */}
      {/* HERO VENDOR DETAILS SYSTEM CARD SECTION (Section 1) */}
      <header className="layout-header-card pristine-top-alignment-card">
        {/* 🖼️ Dynamic hero photo on the right side (no card) — blends straight into
            the page background. Uses this provider's first portfolio photo, then
            the service photo, then the profile photo. */}
        {heroSideImageSrc && !heroSideImageFailed && (
          <img
            key={heroSideImageSrc}
            src={heroSideImageSrc}
            alt=""
            aria-hidden="true"
            className="nb-hero-side-image"
            onError={() => setHeroSideImageFailed(true)}
          />
        )}
        <img
          src={
            selectedService?.service_profile_image ||
            provider?.profile_image ||
            uiExtensions.profile_image
          }
          alt={displayName}
          className="layout-avatar"
        />
        <div className="layout-header-info">
          <div className="layout-name-line">
            <h1>{displayName}</h1>
            {provider?.status === "approved" && <span className="layout-verified-tag"><FaCheckCircle aria-hidden="true" className="layout-verified-icon" /><span>Verified</span></span>}
          </div>
          <p className="layout-subtitle-txt">
            {categoryName}
          </p>
          <p className="layout-location-txt">📍 {provider?.city}</p>
          <div className="layout-metrics-line">
            <span>
              ⭐ {serviceReviewStats.average_rating.toFixed(1)}
              {" "}
              ({serviceReviewStats.total_reviews} Reviews)
            </span>
            <span className={providerStatusDisplay.className}>
              {providerStatusDisplay.label}
            </span>
          </div>
        </div>

        <div className="nb-hero-tags" aria-label="Service tags">
          {visibleHeroTags.map((tag, index) => (
            <span className="nb-hero-tag" key={`${tag}-${index}`}>{tag}</span>
          ))}
          {remainingHeroTagCount > 0 && !showAllHeroTags && (
            <button
              type="button"
              className="nb-hero-tag nb-hero-tag-more"
              onClick={() => setShowAllHeroTags(true)}
              aria-label={`Show ${remainingHeroTagCount} more services`}
            >
              +{remainingHeroTagCount}
            </button>
          )}
        </div>

        {/* HERO ACTION ROW — one clean flex line (uses its own nb-act* classes so the
            older stacked/absolute action-button CSS can no longer overlap these). */}
        <div className="nb-hero-actions-v2">
          {/* Check Availability is kept (logic untouched) but stays hidden, as before. */}
          <button
            type="button"
            className="nb-act-hidden"
            style={{ display: "none" }}
            onClick={() => {
              setShowCalendarInLine(true);
              setShowWriteReviewInLine(false);
              setExpandedReadOnlyDate(null);
              setSelectedBookingDate(null);
              setSelectedBookingTimes([]);
            }}
          >
            {showCalendarInLine ? "📅 Hide Availability" : "📅 Check Availability"}
          </button>

          <button
            type="button"
            className="nb-act nb-act-enquiry"
            onClick={() => document.getElementById("contactSectionBlock")?.scrollIntoView({ behavior: "smooth" })}
          >
            <FaRegEnvelope aria-hidden="true" />
            <span>Send Enquiry</span>
          </button>

          <button
            type="button"
            className="nb-act nb-act-whatsapp"
            onClick={triggerWhatsAppMessageSubmit}
            aria-label="Chat on WhatsApp"
          >
            <FaWhatsapp aria-hidden="true" />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            className={`nb-act nb-act-circle nb-act-fav ${isAddedToList ? "is-saved" : ""}`}
            onClick={toggleSaveProfileToDashboardList}
disabled={
  localStorage.getItem("role") !== "user" ||
  !localStorage.getItem("user_id")
}
aria-label={isAddedToList ? "Remove from Favourite" : "Add to Favourite"}
title={
  localStorage.getItem("role") === "user" && localStorage.getItem("user_id")
    ? (isAddedToList ? "Remove from Favourite" : "Add to Favourite")
    : "Please log in as a customer to use Favorites"
}
          >
            {isAddedToList ? <FaHeart aria-hidden="true" /> : <FaRegHeart aria-hidden="true" />}
          </button>

          <button
            type="button"
            className="nb-act nb-act-circle nb-act-share"
            onClick={handleShareProfile}
            title="Share this profile"
            aria-label="Share this profile"
          >
            {shareFeedback ? <FaCheck aria-hidden="true" /> : <FaShareAlt aria-hidden="true" />}
          </button>

          <button
            type="button"
            className="nb-act nb-act-chat"
            onClick={handleOpenChat}
          >
            <FaRegCommentDots aria-hidden="true" />
            <span>Chat with {provider?.full_name?.split(" ")[0] || "Provider"}</span>
          </button>

          {shareFeedback && (
            <span className="nb-act-copied">Link copied!</span>
          )}
        </div>
      </header>

      <section
        ref={experienceSectionRef}
        id="experience"
        className="nb-reference-stats"
        aria-label="Provider highlights"
      >
        <div className="nb-stat">
          <span className="nb-stat-icon"><FaAward aria-hidden="true" /></span>
          <div><strong>{providerExperienceYears}{providerExperienceYears !== "—" ? "+" : ""}</strong><small>Years Experience</small></div>
        </div>
        <div className="nb-stat">
          <span className="nb-stat-icon"><FaRegCalendarAlt aria-hidden="true" /></span>
          <div><strong>{serviceSubcategoryNames.length}</strong><small>Services Offered</small></div>
        </div>
        <div className="nb-stat">
          <span className="nb-stat-icon"><FaRupeeSign aria-hidden="true" /></span>
          <div><strong>{priceRangeText}</strong><small>Price Range</small></div>
        </div>
        <div className="nb-stat">
          <span className="nb-stat-icon"><FaRegCalendarCheck aria-hidden="true" /></span>
          <div><strong>{isProviderAvailable && isSelectedServiceAvailable ? "Available" : "Paused"}</strong><small>For Bookings</small></div>
        </div>
      </section>

      {/* ABOUT CARD */}
      <section className="layout-card-block full-width-block profile-about-full-row">
        <h3>About Me</h3>
        {/* Scrollable body: if the bio is long, only this area scrolls (heading stays fixed). */}
        <div className="pp-card-scroll pp-about-scroll">
          {(() => {
            // 📝 About Me content = the "Description / Bio" the provider typed in
            // Register step 3 (saved as services.service_bio / providers.bio).
            // Each line (or sentence) becomes a ticked point, like the reference.
            const rawBio = String(
              selectedService?.service_bio ||
              provider?.bio ||
              provider?.service_description ||
              ""
            ).trim();
            if (!rawBio) {
              return <p className="layout-body-bio">No description added yet.</p>;
            }
            const parts = rawBio
              .split(/\r?\n|•|;|(?<=[.!?])\s+/)
              .map((part) => part.replace(/^[-*✓✔\s]+/, "").trim())
              .filter(Boolean);
            if (parts.length <= 1) {
              return <p className="layout-body-bio pp-about-title">{rawBio}</p>;
            }
            const [aboutTitle, ...aboutPoints] = parts;
            return (
              <>
                <p className="layout-body-bio pp-about-title">{aboutTitle}</p>
                <ul className="pp-about-list">
                  {aboutPoints.map((point, index) => (
                    <li key={`${point}-${index}`}>
                      <FaCheckCircle aria-hidden="true" className="pp-about-list-icon" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </>
            );
          })()}
        </div>
      </section>

      {/* 📅 BOOK SERVICE CALENDAR MODAL */}
      {showCalendarInLine &&
        createPortal(
          <div
            className="booking-calendar-modal-overlay"
            onClick={() => {
              if (!bookingSubmitting) {
                setShowCalendarInLine(false);
                setExpandedReadOnlyDate(null);
                setSelectedBookingDate(null);
                setSelectedBookingTimes([]);
              }
            }}
          >
            <div
              ref={calendarSectionRef}
              className="booking-calendar-modal"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="booking-calendar-modal-close"
                onClick={() => {
                  if (bookingSubmitting) return;
                  setShowCalendarInLine(false);
                  setExpandedReadOnlyDate(null);
                  setSelectedBookingDate(null);
                  setSelectedBookingTimes([]);
                }}
                aria-label="Close booking calendar"
              >
                ✕
              </button>

              <h2>Book Service</h2>
              <p className="booking-calendar-subtitle">
                {selectedService?.custom_service_title ||
                  selectedService?.service_name ||
                  "Selected service"}{" "}
                · with {provider?.full_name || "Provider"}
              </p>

              <div className="booking-calendar-panel">
                <div className="booking-calendar-navigation">
                  <button
                    type="button"
                    className="booking-calendar-nav-arrow"
                    onClick={handlePrevMonth}
                    aria-label="Previous month"
                  >
                    ◀
                  </button>

                  <strong>{monthLabel} {year}</strong>

                  <button
                    type="button"
                    className="booking-calendar-nav-arrow"
                    onClick={handleNextMonth}
                    aria-label="Next month"
                  >
                    ▶
                  </button>
                </div>

                <div className="booking-calendar-weekdays">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                    <span key={day}>{day}</span>
                  ))}
                </div>

                <div className="booking-calendar-days">
                  {blankCellsArray.map((_, index) => (
                    <div
                      key={`booking-empty-${index}`}
                      className="booking-calendar-day booking-calendar-day--blank"
                    />
                  ))}

                  {calendarDaysArray.map((dayNum) => {
                    const dateStringKey = `${year}-${String(monthIndex + 1).padStart(
                      2,
                      "0"
                    )}-${String(dayNum).padStart(2, "0")}`;

                    const cellDate = new Date(year, monthIndex, dayNum);
                    const todayDate = new Date();
                    cellDate.setHours(0, 0, 0, 0);
                    todayDate.setHours(0, 0, 0, 0);

                    const isPast = cellDate < todayDate;
                    const dayStatus = getDayAvailabilityStatus(dateStringKey);
                    const isSelected = selectedBookingDate === dateStringKey;

                    return (
                      <button
                        type="button"
                        key={dateStringKey}
                        disabled={isPast || bookingSubmitting}
                        className={`booking-calendar-day ${isPast
                          ? "is-past"
                          : isSelected
                            ? "is-selected"
                            : dayStatus === "busy"
                              ? "is-busy-day"
                              : dayStatus === "partial"
                                ? "is-partial-day"
                                : "is-available-day"
                          }`}
                        onClick={() => {
                          if (isPast) return;
                          setExpandedReadOnlyDate(dateStringKey);
                          setSelectedBookingDate(dateStringKey);
                          setSelectedBookingTimes([]);
                        }}
                        title={
                          isPast
                            ? "Past date"
                            : dayStatus === "busy"
                              ? "Busy"
                              : dayStatus === "partial"
                                ? "Partially busy"
                                : "Available"
                        }
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedBookingDate && (
                <div className="booking-slots-section">
                  <h3>
                    Available slots ·{" "}
                    {new Date(
                      selectedBookingDate + "T00:00:00"
                    ).toLocaleDateString("default", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </h3>

                  <p className="booking-slots-hint">
                    Tap a slot to select it — you can pick more than one.
                  </p>

                  <div className="booking-slots-grid">
                    {BUSINESS_HOURS.map((hour) => {
                      const busy = (
                        busyHoursMap?.[selectedBookingDate] || []
                      ).map(Number).includes(Number(hour));

                      const selected = selectedBookingTimes.includes(hour);

                      return (
                        <button
                          type="button"
                          key={hour}
                          disabled={busy || bookingSubmitting}
                          className={`booking-slot-button ${busy ? "is-busy" : ""
                            } ${selected ? "is-selected" : ""}`}
                          onClick={() =>
                            setSelectedBookingTimes((previous) =>
                              previous.includes(hour)
                                ? previous.filter((h) => h !== hour)
                                : [...previous, hour].sort((a, b) => a - b)
                            )
                          }
                        >
                          {formatHourSlotLabel(hour)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedBookingTimes.length > 0 && selectedBookingDate && (
                <div className="booking-selected-slots-section">
                  <h3>Selected Slots</h3>
                  <div className="booking-selected-slots-list">
                    {selectedBookingTimes.map((hour) => (
                      <div className="booking-selected-slot-chip" key={hour}>
                        <span className="booking-selected-slot-chip-label">
                          {new Date(selectedBookingDate + "T00:00:00").toLocaleDateString("default", {
                            day: "numeric",
                            month: "short",
                          })}{" "}
                          · {formatHourSlotLabel(hour)}
                        </span>
                        <button
                          type="button"
                          className="booking-selected-slot-remove"
                          disabled={bookingSubmitting}
                          onClick={() =>
                            setSelectedBookingTimes((previous) => previous.filter((h) => h !== hour))
                          }
                          aria-label={`Remove ${formatHourSlotLabel(hour)} slot`}
                          title="Remove slot"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedBookingTimes.length > 0 && (
                <button
                  type="button"
                  className="provider-profile-confirm-booking-btn booking-calendar-confirm-btn"
                  onClick={submitNewBooking}
                  disabled={bookingSubmitting}
                >
                  {bookingSubmitting
                    ? "Creating Booking..."
                    : "Confirm Booking Slot"}
                </button>
              )}
            </div>
          </div>,
          document.body
        )}


      {/* 🆕 BOOKING SUCCESS MODAL — shown right after a booking request is
          submitted, replacing the old plain window.alert(). */}
      {showBookingSuccessModal &&
        createPortal(
          <div
            className="booking-calendar-modal-overlay"
            onClick={() => setShowBookingSuccessModal(false)}
          >
            <div
              className="booking-success-modal"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                className="booking-calendar-modal-close"
                onClick={() => setShowBookingSuccessModal(false)}
                aria-label="Close"
              >
                ✕
              </button>

              <img
                src="/booking-success-illustration.png"
                alt="Booking request sent"
                className="booking-success-illustration"
              />

              <h2 className="booking-success-title">Booking request sent!</h2>
              <p className="booking-success-desc">
                We've notified {provider?.full_name || "the provider"}. You'll
                get a notification the moment your appointment is confirmed.
              </p>

              <button
                type="button"
                className="booking-success-done-btn"
                onClick={() => setShowBookingSuccessModal(false)}
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}


      {/* 50/50 MIDDLE COLUMNS LAYOUT SPLIT */}
      <div className="layout-double-columns dynamic-equal-height-grid-wrapper nb-services-portfolio-row">
        <div className="equal-column-box-cell">
          <section className="layout-card-block dynamic-height-card">
            <div className="reference-card-heading-row">
              <h3>Services Offered</h3>
              <span className="reference-view-all-count">
                ({serviceSubcategoryNames.length})
              </span>
            </div>
            <div className="layout-services-list">
  {servicesLoading && <p>Loading services...</p>}

  {!servicesLoading &&
    (!selectedService?.offers || selectedService.offers.length === 0) && (
      <p>No packages listed yet.</p>
    )}

  {!servicesLoading &&
    selectedService?.offers?.map((offer, index) => (
      <div
        key={`${selectedService.id}-offer-${offer.id || index}`}
        className="layout-service-row"
      >
        <span>{offer.offer_name}</span>

        <strong>
          ₹{Number(offer.price_min || 0).toLocaleString("en-IN")}
          {" – ₹"}
          {Number(offer.price_max || 0).toLocaleString("en-IN")}
        </strong>
      </div>
    ))}
</div>
          </section>
        </div>
        <div className="equal-column-box-cell">
          <section className="layout-card-block dynamic-height-card side-portfolio-box-panel mini-portfolio-override">
            <div className="reference-card-heading-row"><h3>My Portfolio</h3><span className="reference-view-all-count">View all ({portfolioList.length})</span></div>
            {portfolioLoading && <p>Loading portfolio...</p>}

            {!portfolioLoading && portfolioList.length === 0 && (
              <p>No portfolio images uploaded yet.</p>
            )}

            {!portfolioLoading && portfolioList.length > 0 && (
              <div className="layout-portfolio-grid in-column-portfolio-grid mini-grid-sizing">
                {portfolioList.slice(0, 12).map((item, idx) => (
                  <div key={item.id || idx} className="layout-portfolio-item mini-item-card" onClick={() => setLightboxIndex(idx)}>
                    <img
                      src={item.image_url}
                      alt={`Showcase piece ${idx + 1}`}
                      onError={(e) => {
                        console.log("Image failed:", item.image_url);
                        e.target.style.border = "3px solid red";
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
      {/* 🏆 INFINITE LOOP TICKER SCROLLER CUSTOMER REVIEWS BAR ROW */}
      <section className="layout-card-block full-width-block profile-reviews-lower-full-row portfolio-swapped-reviews-container">
        <div className="reviews-section-header-flex-line">
          <h3>What Clients Say</h3>
          {localStorage.getItem("role") !== "provider" && (
  <button
    type="button"
    className="add-review-action-trigger-btn"
    onClick={() => {
      setShowWriteReviewInLine(!showWriteReviewInLine);
      setShowCalendarInLine(false);
    }}
  >
    {showWriteReviewInLine ? "✕ Close Form" : "+ Add Review"}
  </button>
)}
        </div>
        {reviewFormSuccess && <div className="review-success-popup-toast">🎉 Your review was submitted successfully!</div>}

        {reviewsLoading && (
          <p>Loading customer reviews...</p>
        )}

        {!reviewsLoading && reviewError && (
          <p style={{ color: "crimson" }}>
            {reviewError}
          </p>
        )}

        {!reviewsLoading &&
          !reviewError &&
          reviewsList.length === 0 && (
            <p>No customer reviews yet.</p>
          )}

        {!reviewsLoading &&
          reviewsList.length > 0 && (
            <>
              <div className="review-carousel-shell">
                <button
                  type="button"
                  className="review-carousel-arrow review-carousel-arrow-left"
                  onClick={() => scrollReviewCard(-1)}
                  aria-label="Previous review"
                >
                  ‹
                </button>

                <div
                  ref={reviewCarouselRef}
                  className="infinity-marquee-scroller-viewport-mask"
                  onScroll={handleReviewCarouselScroll}
                >
                  {/* Existing review data and looping behaviour are preserved. */}
                  <div
                    className={`infinity-marquee-scroller-inner-track${shouldLoopReviews ? "" : " marquee-static-no-loop"
                      }`}
                    style={
                      shouldLoopReviews
                        ? { "--marquee-duration": `${marqueeDurationSeconds}s` }
                        : undefined
                    }
                  >
                    {marqueeReviews.map((review, idx) => (
                      <div
                        key={`review-ticker-${review.id}-${idx}`}
                        className="layout-review-node custom-card-scroller-node marquee-fixed-card"
                      >
                        <div className="layout-rev-header">
                          {review.profile_photo_url ? (
                            <img
                              src={review.profile_photo_url}
                              alt={`${review.author || "User"} profile`}
                              className="review-user-profile-photo"
                              style={{
                                width: "44px",
                                height: "44px",
                                borderRadius: "50%",
                                objectFit: "cover",
                                display: "block",
                                flexShrink: 0,
                              }}
                            />
                          ) : (
                            <div
                              className="review-user-avatar-placeholder global-standard-user-avatar-node"
                              style={{
                                width: "44px",
                                height: "44px",
                                borderRadius: "50%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              👤
                            </div>
                          )}

                          <div className="review-meta-author-box">
                            <strong>{review.author}</strong>
                            <span className="service-badge-meta">
                              {review.service_tag}
                            </span>
                          </div>

                          <div className="star-rating-badge-row">
                            {"⭐".repeat(
                              Number(review.rating) || 0
                            )}
                          </div>
                        </div>

                        <p className="review-text-body">
                          "{review.text}"
                        </p>

                        {/* 🆕 Photos the reviewer attached to this review */}
                        {Array.isArray(review.photos) && review.photos.length > 0 && (
                          <div className="review-card-photo-thumbnails-row">
                            {review.photos.slice(0, 4).map((photoUrl, photoIdx) => (
                              <img
                                key={`review-${review.id}-photo-${photoIdx}`}
                                src={photoUrl}
                                alt={`Review attachment ${photoIdx + 1}`}
                                className="review-card-photo-thumbnail"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReviewPhotoLightboxUrl(photoUrl);
                                }}
                              />
                            ))}
                            {review.photos.length > 4 && (
                              <div
                                className="review-card-photo-more-badge"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReviewPhotoLightboxUrl(review.photos[4]);
                                }}
                              >
                                +{review.photos.length - 4}
                              </div>
                            )}
                          </div>
                        )}

                        <small className="scroller-card-date-lbl">
                          {review.date || "Recent"}
                        </small>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  className="review-carousel-arrow review-carousel-arrow-right"
                  onClick={() => scrollReviewCard(1)}
                  aria-label="Next review"
                >
                  ›
                </button>
              </div>

              <div className="review-carousel-dots" aria-label="Review navigation">
                {reviewsList.map((review, index) => (
                  <button
                    key={`review-dot-${review.id}-${index}`}
                    type="button"
                    className={`review-carousel-dot ${activeReviewIndex === index ? "is-active" : ""}`}
                    onClick={() => goToReview(index)}
                    aria-label={`Show review ${index + 1}`}
                  />
                ))}
              </div>
            </>
          )}
      </section>

      {/* IN-LINE WRITE A REVIEW FORM PANEL */}
      {showWriteReviewInLine && (
        <section ref={reviewSectionRef} className="layout-card-block full-width-block inline-review-entry-form-wrapper animate-slide-down standard-page-alignment-form">
          <div className="inline-calendar-header-row">
            <h3>WRITE A CUSTOMER REVIEW</h3>
          </div>
          <form onSubmit={handleReviewFormSubmit} className="premium-form-layout inline-embedded-review-form-matrix">
            <div className="form-input-split-row complex-three-split-row">
              <div className="form-input-field-node">
                <label>Your Name</label>
                <input type="text" placeholder="Enter your full name" value={reviewForm.author} onChange={(e) => setReviewForm({ ...reviewForm, author: e.target.value })} required />
              </div>
              <div className="form-input-field-node">
                <label>Rating Score *</label>
                {/* 🆕 Interactive star picker — replaces the old dropdown.
                    All 5 stars start grey/unfilled (reviewForm.rating starts
                    empty). Clicking the Nth star from the left sets the
                    rating to N and fills stars 1..N gold. */}
                <div
                  className="star-rating-input-row"
                  role="radiogroup"
                  aria-label="Rating score"
                  onMouseLeave={() => setHoveredReviewStar(0)}
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const activeValue = hoveredReviewStar || Number(reviewForm.rating) || 0;
                    const isFilled = starValue <= activeValue;
                    return (
                      <button
                        type="button"
                        key={starValue}
                        role="radio"
                        aria-checked={Number(reviewForm.rating) === starValue}
                        aria-label={`${starValue} star${starValue > 1 ? "s" : ""}`}
                        className={`star-rating-input-btn${isFilled ? " is-filled" : ""}`}
                        onMouseEnter={() => setHoveredReviewStar(starValue)}
                        onFocus={() => setHoveredReviewStar(starValue)}
                        onBlur={() => setHoveredReviewStar(0)}
                        onClick={() => setReviewForm({ ...reviewForm, rating: String(starValue) })}
                      >
                        ★
                      </button>
                    );
                  })}
                  {reviewForm.rating && (
                    <span className="star-rating-value-hint">{reviewForm.rating}/5</span>
                  )}
                </div>
              </div>
              <div className="form-input-field-node">
                <label>Service Selected *</label>
                <select
                  value={reviewForm.service_tag}
                  onChange={(e) => setReviewForm({ ...reviewForm, service_tag: e.target.value })}
                  required
                >
                  {/* 🆕 Compulsory — placeholder is disabled so it can only
                      be "selected" by default, never re-chosen, forcing a
                      real pick before the form can submit. */}
                  <option value="" disabled>
                    {subOfferOptions.length === 0 ? "No packages listed" : "-- Select a package --"}
                  </option>
                  {subOfferOptions.map((offerName) => (
                    <option key={offerName} value={offerName}>
                      {offerName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-input-field-node">
              <label>Description (Compulsory Review Comments)</label>
              <textarea rows="4" placeholder="Write comments regarding the service received" value={reviewForm.text} onChange={(e) => setReviewForm({ ...reviewForm, text: e.target.value })} required></textarea>
            </div>

            {/* 🆕 REVIEW PHOTO UPLOAD */}
            <div className="form-input-field-node review-photo-upload-field-node">
              <label>Add Photos (optional)</label>
              <div className="review-photo-uploader-row">
                <button
                  type="button"
                  className={`review-photo-upload-trigger-btn${reviewPhotos.length >= MAX_REVIEW_PHOTOS ? " is-disabled" : ""
                    }`}
                  onClick={() => reviewPhotoInputRef.current && reviewPhotoInputRef.current.click()}
                  disabled={reviewSubmitting || reviewPhotos.length >= MAX_REVIEW_PHOTOS}
                >
                  📷 Add Photos
                </button>
                <input
                  id="reviewPhotoFileInput"
                  ref={reviewPhotoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden-file-input-node"
                  onChange={handleReviewPhotoSelect}
                  disabled={reviewSubmitting || reviewPhotos.length >= MAX_REVIEW_PHOTOS}
                />
                <span className="review-photo-count-hint">
                  {reviewPhotos.length}/{MAX_REVIEW_PHOTOS} photos
                </span>
              </div>

              {reviewPhotos.length > 0 && (
                <div className="review-photo-preview-grid">
                  {reviewPhotos.map((photo, idx) => (
                    <div key={photo.id} className="review-photo-preview-thumb-wrapper">
                      <img
                        src={photo.previewUrl}
                        alt={`Attachment ${idx + 1}`}
                        className="review-photo-preview-thumb"
                      />
                      {photo.uploading && (
                        <span className="review-photo-status-badge review-photo-uploading-badge">
                          Uploading...
                        </span>
                      )}
                      {photo.error && (
                        <span className="review-photo-status-badge review-photo-error-badge">
                          Failed
                        </span>
                      )}
                      <button
                        type="button"
                        className="review-photo-remove-btn"
                        onClick={() => removeReviewPhoto(photo.id)}
                        disabled={reviewSubmitting}
                        aria-label="Remove photo"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {reviewError && (
              <p style={{ color: "crimson" }}>
                {reviewError}
              </p>
            )}

            <div className="inline-form-buttons align-right-row">
              <button
                type="button"
                className="layout-view-all-btn close-inline-form-action-btn"
                onClick={() =>
                  setShowWriteReviewInLine(false)
                }
                disabled={reviewSubmitting}
              >
                ✕ Close Form
              </button>

              <button
                type="submit"
                className="add-review-action-trigger-btn compile-publish-cta-btn"
                disabled={reviewSubmitting}
              >
                {reviewSubmitting
                  ? "Submitting..."
                  : "Submit Review"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* FULL-WIDTH CONTACT FORM */}
      <section id="contactSectionBlock" className="layout-card-block premium-contact-section">
        <div className="contact-heading-area">
          <h2>Send an Enquiry</h2>
          <p className="form-helper-meta-desc">Send an enquiry request to lock in your booking slot.</p>
        </div>
        {isSubmitted ? (
          <div className="layout-success-state-banner">✨ Your message has been sent to the provider</div>
        ) : (
          <form onSubmit={handleEnquiryFormSubmit} className="premium-form-layout">
            <div className="form-input-split-row">
              <div className="form-input-field-node">
                <label>Your Name</label>
                <div className="enquiry-input-with-icon">
                  <FaRegUser aria-hidden="true" className="enquiry-input-icon" />
                  <input type="text" placeholder="Enter your name" value={enquiryFormData.customer_name} onChange={(e) => setEnquiryFormData({ ...enquiryFormData, customer_name: e.target.value })} required />
                </div>
              </div>
              <div className="form-input-field-node">
                <label>Phone Number</label>
                <div className="enquiry-input-with-icon">
                  <FaPhoneAlt aria-hidden="true" className="enquiry-input-icon" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="Enter your 10-digit phone number"
                    value={enquiryFormData.customer_phone}
                    onChange={handleCustomerPhoneChange}
                    onBlur={() => {
                      if (enquiryFormData.customer_phone.length > 0) {
                        validateCustomerPhone();
                      }
                    }}
                    required
                  />
                </div>
                {phoneError && (
                  <small
                    style={{
                      color: "crimson",
                      marginTop: "2px",
                    }}
                  >
                    {phoneError}
                  </small>
                )}
              </div>
            </div>
            <div className="form-input-field-node">
              <label>Message</label>
              <textarea rows="4" placeholder="Describe your bridal package needs..." value={enquiryFormData.message} onChange={(e) => setEnquiryFormData({ ...enquiryFormData, message: e.target.value })} required></textarea>
            </div>
            {enquiryError && (
              <p style={{ color: "crimson", marginTop: "-8px" }}>{enquiryError}</p>
            )}
            <div className="form-action-footer-row dual-action-row inline-form-buttons">
              <button type="button" className="whatsapp-action-cta-btn" onClick={triggerWhatsAppMessageSubmit}><FaWhatsapp aria-hidden="true" /><span>WhatsApp</span></button>
              <button type="submit" className="premium-form-submit-cta-btn" disabled={enquirySubmitting}>
                <FaPaperPlane aria-hidden="true" />
                <span>{enquirySubmitting ? "Sending..." : "Submit Enquiry"}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* LIGHTBOX OVERLAY */}
      {lightboxIndex !== null && (
        <div className="layout-lightbox-dimmer-overlay" onClick={() => setLightboxIndex(null)}>
          <button type="button" className="lightbox-close-trigger-x" onClick={() => setLightboxIndex(null)}>×</button>
          <button type="button" className="lightbox-nav-pointer-arrow arrow-left" onClick={(e) => { e.stopPropagation(); handlePrevImage(); }}>◀</button>
          <div className="lightbox-image-center-frame" onClick={(e) => e.stopPropagation()}>
            <img src={portfolioList?.[lightboxIndex]?.image_url} alt="View" />
          </div>
          <button type="button" className="lightbox-nav-pointer-arrow arrow-right" onClick={(e) => { e.stopPropagation(); handleNextImage(); }}>▶</button>
        </div>
      )}

      {/* 🆕 REVIEW PHOTO LIGHTBOX OVERLAY — independent of the portfolio
          lightbox above (its own state, no shared logic) so this feature
          can't interfere with the existing portfolio image viewer. */}
      {reviewPhotoLightboxUrl && (
        <div
          className="layout-lightbox-dimmer-overlay"
          onClick={() => setReviewPhotoLightboxUrl(null)}
        >
          <button
            type="button"
            className="lightbox-close-trigger-x"
            onClick={() => setReviewPhotoLightboxUrl(null)}
          >
            ×
          </button>
          <div className="lightbox-image-center-frame" onClick={(e) => e.stopPropagation()}>
            <img src={reviewPhotoLightboxUrl} alt="Review attachment" />
          </div>
        </div>
      )}


      {/* =========================================================
          BOTTOM BOOKING CTA — displayed immediately above Footer
          ========================================================= */}
      <section className="provider-bottom-booking-cta">
        <div className="provider-bottom-booking-cta-inner">
          <div className="provider-bottom-booking-icon">
            <FaCalendarAlt />
          </div>

          <div className="provider-bottom-booking-copy">
            <h3>
              Looking to book {displayName || "this service"}?
            </h3>
            <p>
              Send a booking request and get the best service experience.
            </p>
          </div>

          <button
            type="button"
            className="provider-bottom-booking-btn"
            disabled={!isProviderAvailable || !isSelectedServiceAvailable}
            onClick={() => {
              setShowCalendarInLine(true);
              setShowWriteReviewInLine(false);
              setExpandedReadOnlyDate(null);
              setSelectedBookingDate(null);
              setSelectedBookingTimes([]);
            }}
          >
            {isProviderAvailable && isSelectedServiceAvailable
              ? "Book Now"
              : "Service Unavailable"}
            <FaArrowRight />
          </button>
        </div>
      </section>

      {/* CHAT MODAL — direct conversation with this provider */}
      {/* Rendered through a portal into <body> so the page zoom can't push it
          under the navbar; the wrapper centres it in the middle of the screen. */}
      {showChatModal &&
        createPortal(
          <div className="pp-chat-modal-portal">
            <ChatModal
              providerId={provider?.id}
              userId={Number(localStorage.getItem("user_id"))}
              providerName={provider?.full_name}
              providerImage={provider?.profile_image || uiExtensions.profile_image}
              onClose={() => setShowChatModal(false)}
            />
          </div>,
          document.body
        )}

    </div>
  );
};

export default ProviderProfile;