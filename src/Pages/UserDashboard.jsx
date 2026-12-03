import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  FaCalendarAlt,
  FaChartPie,
  FaHeart,
  FaEdit,
  FaMapMarkerAlt,
  FaEye,
  FaUpload,
  FaTrashAlt,
  FaChevronLeft,
  FaChevronRight,
  FaWhatsapp,
  FaPhoneAlt,
  FaEnvelope,
  FaExchangeAlt,
  FaBan,
  FaThLarge,
  FaUserCircle,
  FaComments,
  FaCalendarCheck,
  FaConciergeBell,
  FaCog,
  FaTimes,
  FaSignOutAlt,
  FaCamera,
  FaImage,
} from "react-icons/fa";

import service1 from "../assets/Images/service1.jpeg";
// Provider-dashboard visual assets reused for the User Dashboard theme.
import nbWatermark from "../assets/nb-logo.jpeg";
import nbProfileFrame from "../assets/nb-profile-frame.png";
import nbLeafSprig from "../assets/nb-leaf-sprig.png";
import api from "../services/api";
import ChatPanel from "../Components/chat/ChatPanel";
import { showToast } from "../Components/Toast/toastBus";
import "./UserDashboard.css";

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

const getCategoryName = (service, provider, favorite) => {
  const directCategory =
    service?.category_name ??
    service?.category?.name ??
    (typeof service?.category === "string" ? service.category : null) ??
    favorite?.category_name ??
    favorite?.category?.name ??
    (typeof favorite?.category === "string" ? favorite.category : null) ??
    provider?.category_name ??
    provider?.category?.name ??
    (typeof provider?.category === "string" ? provider.category : null);

  if (String(directCategory || "").trim()) {
    return String(directCategory).trim();
  }

  const categoryId = Number(
    service?.category_id ??
    service?.category?.id ??
    favorite?.category_id ??
    favorite?.category?.id ??
    provider?.category_id ??
    provider?.category?.id ??
    0
  );

  return CATEGORY_MAP[categoryId] || "Uncategorized";
};

const normalizeAvailabilityFlag = (value, fallback = true) => {
  if (value === true || value === 1 || value === "1") return true;
  if (value === false || value === 0 || value === "0") return false;
  return fallback;
};

const BUSINESS_HOURS = Array.from({ length: 12 }, (_, index) => index * 2);

const formatHourSlotLabel = (hour) => {
  const start = Number(hour);
  const end = start + 2;
  const format = (value) => {
    const suffix = value >= 12 ? "PM" : "AM";
    const normalized = value % 12 || 12;
    return `${normalized}:00 ${suffix}`;
  };

  return `${format(start)} - ${format(end)}`;
};

// 🆕 Bookings (new, or a slot change) must start at least 24 hours from
// now — a slot inside that window is never selectable here, matching the
// same 24-hour cutoff the backend enforces for cancellations and now for
// booking/reschedule requests too.
const MIN_BOOKING_LEAD_TIME_MS = 24 * 60 * 60 * 1000;
const isSlotWithinLeadTime = (dateKey, hour) => {
  if (!dateKey) return false;
  const [year, month, day] = String(dateKey).split("-").map(Number);
  if (!year || !month || !day) return false;
  const slotDateTime = new Date(year, month - 1, day, Number(hour), 0, 0, 0);
  return slotDateTime.getTime() - Date.now() < MIN_BOOKING_LEAD_TIME_MS;
};

// 🆕 Formats a raw "HH:MM" / "HH:MM:SS" booking_time string (as stored in
// the DB / returned by the API) into a 12-hour clock label with AM/PM —
// e.g. "08:00:00" -> "8:00 AM" — so a customer's own booked slots are never
// shown as bare 24-hour digits anywhere on this dashboard.
const formatBookingTimeLabel = (rawTime) => {
  const timeString = String(rawTime || "");
  const [hourPart, minutePart] = timeString.split(":");
  const hour = parseInt(hourPart, 10);
  if (Number.isNaN(hour)) return timeString;
  const minute = (minutePart || "00").padStart(2, "0");
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minute} ${period}`;
};

// 🆕 Formats a raw "YYYY-MM-DD" booking_date (as stored in the DB / returned
// by the API) into a readable long-form label — e.g. "2026-08-19" ->
// "19 August 2026" — used anywhere a booking date is shown to the customer.
const formatBookingDateLabel = (rawDate) => {
  if (!rawDate) return "—";
  const dateOnly = String(rawDate).slice(0, 10);
  const [year, month, day] = dateOnly.split("-").map(Number);
  if (!year || !month || !day) return String(rawDate);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return String(rawDate);
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

// Compact version of the label above — "19 Aug" — used inside the small
// per-slot chips so a multi-date booking request stays readable.
const formatBookingDateShort = (rawDate) => {
  if (!rawDate) return "—";
  const dateOnly = String(rawDate).slice(0, 10);
  const [year, month, day] = dateOnly.split("-").map(Number);
  if (!year || !month || !day) return String(rawDate);
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return String(rawDate);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

// 🆕 Standardised full date + time label for timestamps (e.g. "Requested
// On") — e.g. "19 August 2026, 3:45 PM" — so every date shown anywhere on
// this dashboard uses the same day/long-month/year order instead of the
// browser's raw default locale format.
const formatFullDateTimeLabel = (rawTimestamp) => {
  if (!rawTimestamp) return "—";
  const date = new Date(rawTimestamp);
  if (Number.isNaN(date.getTime())) return String(rawTimestamp);
  const datePart = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timePart = date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${datePart}, ${timePart}`;
};

// 🆕 The most recent activity timestamp for a booking row — a reschedule
// (or provider accept/reject) touches `updated_at` without changing
// `created_at`, so sorting purely by created_at left moved/actioned
// bookings stuck wherever they were first created instead of floating to
// the top. Every "most recent first" list below sorts on this instead.
const getBookingActivityTimestamp = (booking) => {
  const stamp = booking?.updated_at || booking?.created_at;
  const time = new Date(stamp || 0).getTime();
  return Number.isNaN(time) ? 0 : time;
};

// 🆕 Same normalize+open pattern the provider dashboard's Enquiries section
// already uses for contacting a customer — mirrored here so the customer
// can WhatsApp/Call a provider straight from a booking's details.
const normalizePhoneForContact = (phone) => {
  const digits = String(phone || "").replace(/[^0-9]/g, "");
  return digits.length === 10 ? `91${digits}` : digits;
};

const openWhatsAppWithPhone = (phone) => {
  const digits = normalizePhoneForContact(phone);
  if (!digits) {
    window.alert("This provider's phone number isn't available.");
    return;
  }
  window.open(`https://wa.me/${digits}`, "_blank", "noopener,noreferrer");
};

const getISTTodayDateString = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
};

const getProviderDayAvailability = async (providerId) => {
  if (!providerId) {
    return {
      isUnavailableToday: false,
      busyHours: [],
    };
  }

  const today = getISTTodayDateString();

  const readCachedTodayHours = () => {
    try {
      const canonicalKey =
        `naaribazar_provider_availability_${providerId}`;
      const legacyKey =
        `naribazar_provider_availability_${providerId}`;

      const canonicalMap = JSON.parse(
        localStorage.getItem(canonicalKey) || "{}"
      );

      const legacyMap = JSON.parse(
        localStorage.getItem(legacyKey) || "{}"
      );

      const rawTodayHours =
        canonicalMap?.[today] ??
        legacyMap?.[today] ??
        [];

      return Array.isArray(rawTodayHours)
        ? [...new Set(rawTodayHours.map(Number))]
          .filter((hour) => BUSINESS_HOURS.includes(hour))
        : [];
    } catch {
      return [];
    }
  };

  try {
    const response = await api.get(
      `/availability/provider/${Number(providerId)}`
    );

    const backendMap =
      response.data?.data &&
        typeof response.data.data === "object" &&
        !Array.isArray(response.data.data)
        ? response.data.data
        : {};

    const backendTodayHours = Array.isArray(
      backendMap?.[today]
    )
      ? backendMap[today].map(Number)
      : [];

    // 🩹 FIX: this used to show ONLY the backend (booking-derived) hours for
    // today whenever the backend had any entry for today at all, ignoring
    // any hours the provider manually marked busy that same day — the same
    // "calendars out of sync" bug fixed in loadHistoryProviderAvailability
    // above. Now today's busy hours always merge both sources, matching the
    // Store Availability Calendar and the Provider Profile calendars.
    const cachedTodayHours = readCachedTodayHours();
    const todayBusyHours = Array.from(
      new Set([...cachedTodayHours, ...backendTodayHours].map(Number))
    ).sort((a, b) => a - b);

    const isUnavailableToday =
      BUSINESS_HOURS.every(
        (hour) => todayBusyHours.includes(hour)
      );

    return {
      isUnavailableToday,
      busyHours: todayBusyHours,
    };
  } catch (error) {
    console.error(
      `Unable to load provider availability ${providerId}:`,
      error
    );

    // Network fallback keeps existing same-browser behavior working.
    const todayBusyHours =
      readCachedTodayHours();

    return {
      isUnavailableToday:
        BUSINESS_HOURS.every(
          (hour) => todayBusyHours.includes(hour)
        ),
      busyHours: todayBusyHours,
    };
  }
};

const USER_DASHBOARD_SECTIONS = [
  { id: "dashboard", label: "Dashboard", icon: <FaThLarge /> },
  { id: "profile", label: "My Profile", icon: <FaUserCircle /> },
  { id: "messages", label: "Messages", icon: <FaComments /> },
  { id: "favorites", label: "My Favourites", icon: <FaHeart /> },
  { id: "bookings", label: "My Bookings", icon: <FaCalendarCheck /> },
  { id: "services", label: "Services Taken", icon: <FaConciergeBell /> },
  { id: "settings", label: "Settings", icon: <FaCog /> },
];

function UserDashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeSection, setActiveSection] = useState("dashboard");
  const [showSettingsMenu, setShowSettingsMenu] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  useEffect(() => {
    const openSection = location.state?.openSection;

    if (!openSection) return;

    if (
      openSection === "bookings" ||
      openSection === "services"
    ) {
      setActiveSection(openSection);
    }

    navigate(location.pathname, {
      replace: true,
      state: {},
    });
  }, [location.state, location.pathname, navigate]);
  const sectionRefs = useRef({});

  // Provider-dashboard style focus mode: selecting a user-dashboard section
  // opens that section as a centered card while the rest of the page is dimmed.
  const isFocusMode = activeSection !== "dashboard";
  const shouldHideWebsiteHeader = isFocusMode || showSettingsMenu || showLogoutConfirm;

  const handleSelectSection = (sectionId) => {
    if (sectionId === "settings") {
      setShowSettingsMenu((prev) => !prev);
      return;
    }

    setShowSettingsMenu(false);

    if (sectionId === "dashboard") {
      setActiveSection("dashboard");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    // The selected section is converted into a fixed, centered focus card by CSS.
    // Do not scroll the page here: scrolling was causing the dashboard navigation
    // to move into the middle of the screen behind the focused card.
    setActiveSection(sectionId);
  };

  const exitFocusMode = () => {
    setActiveSection("dashboard");
    setShowSettingsMenu(false);
  };

  const handleEditProfileFromSettings = () => {
    setShowSettingsMenu(false);
    setActiveSection("profile");
  };

  useEffect(() => {
    const body = document.body;
    const previousOverflow = body.style.overflow;

    if (shouldHideWebsiteHeader) {
      // Match the Provider Dashboard focus behaviour: hide the website header
      // completely while a dashboard section is open, so the header never
      // touches or overlaps the centered section.
      body.classList.add("nb-dashboard-section-focus-active");
      body.style.overflow = "hidden";
    } else {
      body.classList.remove("nb-dashboard-section-focus-active");
    }

    return () => {
      body.classList.remove("nb-dashboard-section-focus-active");
      body.style.overflow = previousOverflow;
    };
  }, [shouldHideWebsiteHeader]);

  const handleFocusBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      exitFocusMode();
    }
  };

  const sectionClassFor = (sectionId, extra = "") => {
    const base = `${extra} user-focus-section`.trim();
    if (!isFocusMode) return base;
    return `${base} ${activeSection === sectionId ? "is-focused" : "is-dimmed"}`;
  };

  const plainBlockClass = (extra = "") =>
    `${extra} ${isFocusMode ? "is-dimmed" : ""}`.trim();

  const initialUser = {
    full_name: "",
    email: "",
    phone: "",
    city: "",
    profile_image: "",
  };

  const [user, setUser] = useState(initialUser);
  const [selectedProfileImage, setSelectedProfileImage] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState("");
  const [uploadingProfileImage, setUploadingProfileImage] = useState(false);

  // Stores only the last saved/loaded profile values.
  // Profile Completion is calculated from this state so typing in the
  // Personal Details form does not change the percentage before Save.
  const [savedProfile, setSavedProfile] = useState(initialUser);

  const [saved, setSaved] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  const [showProfileView, setShowProfileView] = useState(false);
  const [showPhotoMenu, setShowPhotoMenu] = useState(false);
  const [showPhotoViewer, setShowPhotoViewer] = useState(false);
  const photoMenuRef = useRef(null);
  const fileInputRef = useRef(null);
  const [wishlistItems, setWishlistItems] = useState([]);

  // Horizontal carousel controls for the final three dashboard sections.
  const [dashboardCardsPerPage, setDashboardCardsPerPage] = useState(4);
  const [favoritesPage, setFavoritesPage] = useState(0);
  const [bookingRequestsPage, setBookingRequestsPage] = useState(0);

  // ============================================
  // MY BOOKING REQUESTS
  // ============================================
  // Keep this state declaration above the carousel calculations below.
  // React/JavaScript does not allow bookingRequests to be read before
  // this const is initialized.
  const [bookingRequests, setBookingRequests] = useState([]);
  const [bookingRequestsLoading, setBookingRequestsLoading] = useState(false);

  // ============================================
  // SERVICES TAKEN / BOOK AGAIN
  // ============================================
  const [serviceHistory, setServiceHistory] = useState([]);
  const [serviceHistoryLoading, setServiceHistoryLoading] = useState(false);

  // 🎠 Pages the "Services Taken" grid instead of scrolling it — exactly
  // `historyCardsPerPage` cards render per page (never a partial/cut-off
  // card), and the arrows step to the next/previous page.
  const [historyCardsPerPage, setHistoryCardsPerPage] = useState(4);
  const [historyPage, setHistoryPage] = useState(0);

  useEffect(() => {
    const computeDashboardCardsPerPage = () => {
      const width = window.innerWidth;
      if (width >= 1180) return 4;
      if (width >= 900) return 3;
      if (width >= 620) return 2;
      return 1;
    };

    const handleDashboardResize = () =>
      setDashboardCardsPerPage(computeDashboardCardsPerPage());
    handleDashboardResize();
    window.addEventListener("resize", handleDashboardResize);
    return () => window.removeEventListener("resize", handleDashboardResize);
  }, []);

  useEffect(() => {
    const computeCardsPerPage = () => {
      const width = window.innerWidth;
      if (width >= 1180) return 4;
      if (width >= 900) return 3;
      if (width >= 620) return 2;
      return 1;
    };

    const handleResize = () => setHistoryCardsPerPage(computeCardsPerPage());
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const historyTotalPages = Math.max(
    1,
    Math.ceil(serviceHistory.length / historyCardsPerPage)
  );

  // Keep the current page valid whenever the list length or page size changes
  useEffect(() => {
    setHistoryPage((prev) => Math.min(prev, historyTotalPages - 1));
  }, [historyTotalPages]);

  const canScrollHistoryLeft = historyPage > 0;
  const canScrollHistoryRight = historyPage < historyTotalPages - 1;

  const scrollServiceHistory = (direction) => {
    setHistoryPage((prev) =>
      Math.min(Math.max(prev + direction, 0), historyTotalPages - 1)
    );
  };

  const visibleServiceHistory = serviceHistory.slice(
    historyPage * historyCardsPerPage,
    historyPage * historyCardsPerPage + historyCardsPerPage
  );

  const favoritesTotalPages = Math.max(
    1,
    Math.ceil(wishlistItems.length / dashboardCardsPerPage)
  );
  const bookingRequestsTotalPages = Math.max(
    1,
    Math.ceil(bookingRequests.length / dashboardCardsPerPage)
  );
  const canScrollFavoritesLeft = favoritesPage > 0;
  const canScrollFavoritesRight = favoritesPage < favoritesTotalPages - 1;
  const canScrollBookingRequestsLeft = bookingRequestsPage > 0;
  const canScrollBookingRequestsRight =
    bookingRequestsPage < bookingRequestsTotalPages - 1;

  useEffect(() => {
    setFavoritesPage((prev) => Math.min(prev, favoritesTotalPages - 1));
  }, [favoritesTotalPages]);

  useEffect(() => {
    setBookingRequestsPage((prev) =>
      Math.min(prev, bookingRequestsTotalPages - 1)
    );
  }, [bookingRequestsTotalPages]);

  const visibleFavorites = wishlistItems.slice(
    favoritesPage * dashboardCardsPerPage,
    favoritesPage * dashboardCardsPerPage + dashboardCardsPerPage
  );
  const visibleBookingRequests = bookingRequests.slice(
    bookingRequestsPage * dashboardCardsPerPage,
    bookingRequestsPage * dashboardCardsPerPage + dashboardCardsPerPage
  );

  const scrollFavorites = (direction) => {
    setFavoritesPage((prev) =>
      Math.min(Math.max(prev + direction, 0), favoritesTotalPages - 1)
    );
  };

  const scrollBookingRequests = (direction) => {
    setBookingRequestsPage((prev) =>
      Math.min(Math.max(prev + direction, 0), bookingRequestsTotalPages - 1)
    );
  };

  const handleRemoveServiceHistoryCard = (item) => {
    if (!window.confirm("Remove this service from your history?")) return;
    setServiceHistory((prev) =>
      prev.filter((entry) => entry.id !== item.id)
    );
  };

  // ============================================
  // MY BOOKING REQUESTS — status + provider rejection reason
  // ============================================
  // Separate from "Services Taken" above (which only ever shows completed
  // bookings): this surfaces pending/confirmed/rejected requests so a
  // customer can see exactly where each request stands, and — when a
  // provider declines one — read the reason they gave.
  // 🆕 Group keys a provider decision (or reschedule decision) was just
  // detected on — shows a small "Updated" badge on that card until the
  // customer opens it, so it's noticeable even without the toast.
  const [recentlyUpdatedGroupKeys, setRecentlyUpdatedGroupKeys] = useState(() => new Set());
  // 🆕 Which booking request group's full "View Details" popup is open, if any.
  const [viewingBookingRequest, setViewingBookingRequest] = useState(null);
  // Which group is mid-submit for Cancel Booking / Delete, so their buttons
  // can show a busy state and can't be double-clicked.
  const [cancellingGroupKey, setCancellingGroupKey] = useState(null);
  const [deletingGroupKey, setDeletingGroupKey] = useState(null);
  // The specific booking row currently being rescheduled via "Change Slot"
  // (null when that flow isn't open). Reuses the same calendar modal as
  // "Book Again" below, in a single-slot "reschedule mode".
  const [rescheduleTarget, setRescheduleTarget] = useState(null);

  // 🆕 Notifies the customer the moment a provider accepts/rejects one of
  // their requests, or decides on a slot-change request — even if this
  // dashboard was already open when it happened (see the polling effect
  // below) or the customer simply comes back later. Persisted per-user in
  // localStorage so a status the customer has already been shown never
  // fires the same toast twice.
  const getSeenBookingStatusMap = (userId) => {
    try {
      return JSON.parse(localStorage.getItem(`nb_booking_seen_${userId}`) || "{}");
    } catch (error) {
      return {};
    }
  };

  const saveSeenBookingStatusMap = (userId, map) => {
    try {
      localStorage.setItem(`nb_booking_seen_${userId}`, JSON.stringify(map));
    } catch (error) {
      // localStorage can fail in private-browsing contexts — notifications
      // simply won't be de-duplicated across visits, nothing else breaks.
    }
  };

  const notifyBookingStatusChanges = (userId, rows) => {
    const seenMap = getSeenBookingStatusMap(userId);
    const nextSeenMap = { ...seenMap };
    let changed = false;
    const updatedGroupKeys = new Set();

    rows.forEach((booking) => {
      const bookingId = booking.id ?? booking.booking_id;
      if (bookingId === undefined || bookingId === null) return;
      const key = String(bookingId);

      const status = String(booking.booking_status || "").trim().toLowerCase();
      const rescheduleStatus = String(booking.reschedule_status || "").trim().toLowerCase();
      // A single fingerprint covering both the booking's own status and any
      // in-flight reschedule decision, so either kind of provider action
      // triggers its own one-time toast.
      const fingerprint = `${status}|${rescheduleStatus}|${booking.booking_date}|${booking.booking_time}`;

      const previous = seenMap[key];
      nextSeenMap[key] = fingerprint;

      if (previous === undefined) {
        // First time we've ever seen this booking — nothing to compare
        // against yet, so don't notify (avoids a wall of toasts the first
        // time a returning customer's bookings load).
        return;
      }

      if (previous === fingerprint) return;

      const [prevStatus, prevReschedule] = previous.split("|");
      const serviceLabel = booking.service_name || "your booking";
      const dateLabel = formatBookingDateLabel(booking.booking_date);
      const timeLabel = formatBookingTimeLabel(booking.booking_time);
      const groupKey = booking.booking_group_id || `single-${bookingId}`;

      if (status !== prevStatus) {
        if (status === "confirmed") {
          showToast(`${serviceLabel} on ${dateLabel} at ${timeLabel} was accepted by the provider.`, "success");
          updatedGroupKeys.add(groupKey);
          changed = true;
        } else if (status === "rejected") {
          showToast(`${serviceLabel} on ${dateLabel} at ${timeLabel} was declined by the provider.`, "error");
          updatedGroupKeys.add(groupKey);
          changed = true;
        }
      } else if (rescheduleStatus !== prevReschedule && prevReschedule === "pending") {
        if (rescheduleStatus === "" || rescheduleStatus === "null" || rescheduleStatus === "undefined") {
          showToast(`Your requested slot change for ${serviceLabel} was approved.`, "success");
        } else if (rescheduleStatus !== "pending") {
          showToast(`Your requested slot change for ${serviceLabel} was declined.`, "warning");
        }
        updatedGroupKeys.add(groupKey);
        changed = true;
      }
    });

    saveSeenBookingStatusMap(userId, nextSeenMap);

    if (changed && updatedGroupKeys.size > 0) {
      setRecentlyUpdatedGroupKeys((previous) => new Set([...previous, ...updatedGroupKeys]));
    }
  };

  const loadBookingRequests = async ({ silent = false } = {}) => {
    const userId = getLoggedInUserId();
    if (!userId) {
      setBookingRequests([]);
      return;
    }

    if (!silent) setBookingRequestsLoading(true);
    try {
      const response = await api.get(`/bookings/user/${userId}`);
      const rows = normalizeBookingRows(response.data);

      notifyBookingStatusChanges(userId, rows);

      // Group slots from the same request (shared booking_group_id) into
      // one card, the same way the provider dashboard does, so a
      // multi-slot request shows as a single status instead of several.
      // Completed bookings are included here too (as well as in "Services
      // Taken" below) so their Delete button — see canDelete — has
      // somewhere to live once there's nothing left to action on them.
      const groups = new Map();
      rows.forEach((booking) => {
        const status = String(booking?.booking_status ?? booking?.status ?? "").trim().toLowerCase();

        const groupKey = booking.booking_group_id || `single-${booking.id ?? booking.booking_id}`;
        if (!groups.has(groupKey)) {
          groups.set(groupKey, { groupKey, bookings: [] });
        }
        groups.get(groupKey).bookings.push({ ...booking, booking_status: status });
      });

      const groupedList = Array.from(groups.values())
        .map((group) => ({
          ...group,
          bookings: group.bookings.sort((a, b) =>
            String(a.booking_time || "").localeCompare(String(b.booking_time || ""))
          ),
        }))
        // 🆕 Most-recently-active request first — a provider's decision or
        // a slot change bumps a request back to the top instead of it
        // staying wherever it was originally created.
        .sort((a, b) => {
          const aLatest = Math.max(...a.bookings.map(getBookingActivityTimestamp));
          const bLatest = Math.max(...b.bookings.map(getBookingActivityTimestamp));
          return bLatest - aLatest;
        });

      setBookingRequests(groupedList);
    } catch (error) {
      console.error("Unable to load booking requests:", error);
      if (!silent) setBookingRequests([]);
    } finally {
      if (!silent) setBookingRequestsLoading(false);
    }
  };

  useEffect(() => {
    loadBookingRequests();

    const refreshBookingRequests = () => loadBookingRequests();
    window.addEventListener("bookingHistoryChange", refreshBookingRequests);
    window.addEventListener("authChange", refreshBookingRequests);

    // 🆕 Poll quietly in the background so a provider accepting/rejecting a
    // request — or approving/declining a slot-change request — shows up
    // (status pill + toast) on this dashboard without the customer having
    // to refresh the page.
    const pollTimer = window.setInterval(() => {
      loadBookingRequests({ silent: true });
    }, 15000);

    return () => {
      window.removeEventListener("bookingHistoryChange", refreshBookingRequests);
      window.removeEventListener("authChange", refreshBookingRequests);
      window.clearInterval(pollTimer);
    };
  }, []);

  // 🆕 Customer cancelling their own booking request. The backend re-checks
  // ownership and the 24-hour cut-off itself — this button (see canCancel /
  // isWithin24Hours above) just keeps the person from trying something the
  // server will reject anyway.
  const handleCancelBookingGroup = async (group) => {
    const userId = getLoggedInUserId();
    if (!userId) return;

    if (!window.confirm("Cancel this booking? This can't be undone.")) return;

    setCancellingGroupKey(group.groupKey);
    try {
      const hasRealGroupId = group.bookings[0]?.booking_group_id;
      if (hasRealGroupId) {
        await api.patch(`/bookings/group/${hasRealGroupId}/cancel-by-user`, { user_id: Number(userId) });
      } else {
        await api.patch(`/bookings/${group.bookings[0].id}/cancel-by-user`, { user_id: Number(userId) });
      }
      window.dispatchEvent(new Event("bookingHistoryChange"));
    } catch (error) {
      console.error("Unable to cancel booking:", error);
      window.alert(error.response?.data?.detail || "Unable to cancel this booking.");
    } finally {
      setCancellingGroupKey(null);
    }
  };

  // 🆕 Customer permanently removing a booking request from their list —
  // only reachable once every slot in it is rejected/completed/cancelled
  // (see canDelete above); the backend enforces the same rule.
  const handleDeleteBookingGroup = async (group) => {
    const userId = getLoggedInUserId();
    if (!userId) return;

    if (!window.confirm("Remove this booking from your list? Are you sure you want to delete?.")) return;

    setDeletingGroupKey(group.groupKey);
    try {
      const hasRealGroupId = group.bookings[0]?.booking_group_id;
      if (hasRealGroupId) {
        await api.delete(`/bookings/group/${hasRealGroupId}/by-user/${userId}`);
      } else {
        await api.delete(`/bookings/${group.bookings[0].id}/by-user/${userId}`);
      }
      window.dispatchEvent(new Event("bookingHistoryChange"));
    } catch (error) {
      console.error("Unable to delete booking:", error);
      window.alert(error.response?.data?.detail || "Unable to delete this booking.");
    } finally {
      setDeletingGroupKey(null);
    }
  };

  // 🆕 "Change Slot" — opens the same calendar modal used by "Book Again"
  // below, but in reschedule mode (see rescheduleTarget). Operates on every
  // still-active (pending/confirmed) slot in the request at once, so a
  // multi-slot booking can have all of its slots moved together instead of
  // one row at a time — and the customer picks exactly as many new slots as
  // they currently have active, all on a single day.
  const openRescheduleModal = async (group) => {
    const activeBookings = group.bookings.filter((booking) =>
      ["pending", "confirmed"].includes(String(booking.booking_status || "").toLowerCase())
    );
    if (activeBookings.length === 0) return;

    const first = activeBookings[0];
    setRescheduleTarget({
      groupKey: group.groupKey,
      groupId: first.booking_group_id || null,
      bookings: activeBookings,
    });
    setSelectedHistoryService({
      provider_id: first.provider_id,
      service_id: first.service_id,
      name: first.service_name,
      provider_name: first.provider_name,
    });
    setSelectedHistoryDate(null);
    setSelectedHistoryTimes([]);
    setHistoryCalendarDate(new Date());
    setShowHistoryCalendar(true);
    await loadHistoryProviderAvailability(first.provider_id);
  };

  const submitReschedule = async () => {
    const requiredCount = rescheduleTarget?.bookings?.length || 0;

    if (!rescheduleTarget || !selectedHistoryDate || selectedHistoryTimes.length === 0) {
      window.alert("Please select at least one new slot.");
      return;
    }

    const userId = getLoggedInUserId();
    if (!userId) {
      window.alert("Please log in as a user before changing this slot.");
      return;
    }

    setBookingAgainSubmitting(true);
    try {
      const newTimes = selectedHistoryTimes.map(
        (hour) => `${String(hour).padStart(2, "0")}:00:00`
      );

      let autoApplied;
      let addedNewSlots = false;
      if (rescheduleTarget.groupId && (requiredCount > 1 || newTimes.length > 1)) {
        // Multiple slots involved (either several being moved together, or
        // extra new slots being added on top) — use the group endpoint so
        // every affected/added row is handled in one atomic request.
        const response = await api.patch(
          `/bookings/group/${rescheduleTarget.groupId}/reschedule-request`,
          {
            user_id: Number(userId),
            new_date: selectedHistoryDate,
            new_times: newTimes,
          }
        );
        autoApplied = response.data?.auto_applied;
        addedNewSlots = Boolean(response.data?.added_new_slots);
      } else {
        // A single slot moving to a single new slot — the original
        // single-row endpoint still works fine here (and covers legacy
        // bookings with no group id).
        const response = await api.patch(
          `/bookings/${rescheduleTarget.bookings[0].id}/reschedule-request`,
          {
            user_id: Number(userId),
            new_date: selectedHistoryDate,
            new_time: newTimes[0],
          }
        );
        autoApplied = response.data?.auto_applied;
      }

      window.dispatchEvent(new Event("bookingHistoryChange"));
      closeHistoryCalendar();

      const extraNote = addedNewSlots
        ? " The extra slot(s) you added are now new pending booking requests."
        : "";
      window.alert(
        (autoApplied
          ? "Your slot has been updated."
          : "Slot change requested — you'll see it here once the provider responds.") + extraNote
      );
    } catch (error) {
      console.error("Reschedule failed:", error);
      window.alert(error.response?.data?.detail || "Unable to change this slot.");
    } finally {
      setBookingAgainSubmitting(false);
    }
  };

  const [selectedHistoryService, setSelectedHistoryService] = useState(null);
  const [showHistoryCalendar, setShowHistoryCalendar] = useState(false);
  const [historyAvailabilityMap, setHistoryAvailabilityMap] = useState({});
  const [historyAvailabilityLoading, setHistoryAvailabilityLoading] = useState(false);
  const [historyCalendarDate, setHistoryCalendarDate] = useState(() => new Date());
  const [selectedHistoryDate, setSelectedHistoryDate] = useState(null);
  // 🆕 Now an array — a customer can select several slots for one "Book
  // Again" request instead of only one.
  const [selectedHistoryTimes, setSelectedHistoryTimes] = useState([]);
  const [bookingAgainSubmitting, setBookingAgainSubmitting] = useState(false);
  const [bookingSuccessPopup, setBookingSuccessPopup] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;

    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyPosition = body.style.position;
    const previousBodyWidth = body.style.width;

    const isAnyPopupOpen =
      shouldHideWebsiteHeader ||
      showSupport ||
      showProfileView ||
      showPhotoMenu ||
      showPhotoViewer ||
      viewingBookingRequest !== null ||
      showHistoryCalendar ||
      bookingSuccessPopup;

    if (isAnyPopupOpen) {
      html.style.overflow = "hidden";
      body.style.overflow = "hidden";
      body.style.position = "fixed";
      body.style.width = "100%";

      body.classList.add("nb-dashboard-section-focus-active");
    } else {
      body.classList.remove("nb-dashboard-section-focus-active");
    }

    return () => {
      html.style.overflow = previousHtmlOverflow;
      body.style.overflow = previousBodyOverflow;
      body.style.position = previousBodyPosition;
      body.style.width = previousBodyWidth;

      body.classList.remove("nb-dashboard-section-focus-active");
    };
  }, [
    shouldHideWebsiteHeader,
    showSupport,
    showProfileView,
    showPhotoMenu,
    showPhotoViewer,
    viewingBookingRequest,
    showHistoryCalendar,
    bookingSuccessPopup,
  ]);

  const [lastUpdated, setLastUpdated] = useState(() =>
    new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  );

  // ============================================
  // LOAD LOGGED-IN USER FROM DATABASE
  // ============================================

  const getStoredLoggedInUser = () => {
    try {
      return JSON.parse(
        localStorage.getItem("user") || "null"
      );
    } catch (error) {
      console.error("Unable to read stored login data:", error);
      return null;
    }
  };

  const handleLogout = () => {
    // Show a confirmation popup first instead of logging out immediately.
    setShowSettingsMenu(false);
    setShowLogoutConfirm(true);
  };

  const handleConfirmLogout = () => {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("role");
    localStorage.removeItem("user");
    localStorage.removeItem("user_id");

    setShowLogoutConfirm(false);
    navigate("/login");
  };

  // 🆕 FIX: "removed photo comes back after navigating away and back".
  // Root cause: after Remove Photo, loadLoggedInUser() re-fetches the user
  // from the backend on every mount. If the backend's PUT /users/{id} with
  // an empty profile_image doesn't actually clear the stored file (many
  // multipart endpoints just ignore an empty value for a file field), the
  // very next GET /users/{id} still returns the OLD photo URL — which then
  // overwrites both React state AND localStorage("user"), so the header
  // icon (which reads localStorage("user")) shows the old photo again.
  // This flag is a purely client-side "the user explicitly removed their
  // photo" marker that survives navigation. Any freshly-fetched
  // profile_image is ignored (forced back to "") while this flag is set,
  // and it's the ONLY thing that clears it — a brand-new upload.
  const getProfilePhotoRemovedKey = (userId) =>
    `naaribazar_profile_photo_removed_${userId}`;

  const normalizeUser = (data, fallback = {}) => {
    const userData =
      data?.user ??
      data?.data ??
      data ??
      {};

    return {
      full_name:
        userData.full_name ??
        userData.name ??
        fallback.full_name ??
        localStorage.getItem("full_name") ??
        "",
      email:
        userData.email ??
        fallback.email ??
        "",
      phone:
        userData.phone ??
        userData.phone_number ??
        fallback.phone ??
        localStorage.getItem("phone") ??
        "",
      city:
        userData.city ??
        fallback.city ??
        "",
      profile_image:
        userData.profile_image ??
        userData.profile_image_url ??
        userData.image ??
        fallback.profile_image ??
        "",
    };
  };

  const loadLoggedInUser = async () => {
    const storedUser = getStoredLoggedInUser();

    const userId =
      storedUser?.id ??
      storedUser?.user_id ??
      localStorage.getItem("user_id");

    const storedPhone =
      storedUser?.phone ??
      storedUser?.phone_number ??
      localStorage.getItem("phone");

    // Show available login data immediately while the database request runs.
    if (storedUser || storedPhone) {
      const storedProfile = normalizeUser(
        storedUser || {},
        {
          phone: storedPhone || "",
        }
      );

      // 🆕 FIX: keep a removed photo hidden even in this immediate paint.
      if (
        localStorage.getItem(getProfilePhotoRemovedKey(userId)) === "true"
      ) {
        storedProfile.profile_image = "";
      }

      setUser(storedProfile);
      setSavedProfile(storedProfile);
      setProfileImagePreview(storedProfile.profile_image || "");
    }

    try {
      let response;

      if (userId) {
        // Expected backend endpoint:
        // GET /users/{user_id}
        response = await api.get(`/users/${userId}`);
      } else if (storedPhone) {
        // Fallback when the login response contains only the phone number.
        // Expected backend endpoint:
        // GET /users/phone/{phone}
        response = await api.get(
          `/users/phone/${encodeURIComponent(storedPhone)}`
        );
      } else {
        console.warn(
          "No logged-in user ID or phone number was found."
        );
        return;
      }

      const databaseUser = normalizeUser(
        response.data,
        storedUser || {}
      );

      // 🆕 FIX: don't let a stale backend value resurrect a removed photo.
      const photoWasRemoved =
        localStorage.getItem(getProfilePhotoRemovedKey(userId)) === "true";

      if (photoWasRemoved) {
        databaseUser.profile_image = "";
      }

      setUser(databaseUser);
      setSavedProfile(databaseUser);
      setProfileImagePreview(databaseUser.profile_image || "");

      // Keep the current database values available across page refreshes.
      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          ...(response.data?.user ||
            response.data?.data ||
            response.data ||
            {}),
          ...databaseUser,
          id:
            response.data?.user?.id ??
            response.data?.data?.id ??
            response.data?.id ??
            userId ??
            storedUser?.id ??
            null,
          profile_image: databaseUser.profile_image,
        })
      );

      window.dispatchEvent(new Event("authChange"));
    } catch (error) {
      console.error(
        "Unable to fetch logged-in user from database:",
        error.response?.data || error
      );

      // Keep showing stored login details if the database request fails.
      if (!storedUser && !storedPhone) {
        setUser(initialUser);
        setSavedProfile(initialUser);
      }
    }
  };

  useEffect(() => {
    loadLoggedInUser();
  }, []);

  // ============================================
  // CLOSE PHOTO MENU ON OUTSIDE CLICK
  // ============================================
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        photoMenuRef.current &&
        !photoMenuRef.current.contains(event.target)
      ) {
        setShowPhotoMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
      document.removeEventListener("touchstart", handleClickOutside);
    };
  }, []);

  // ============================================
  // SERVICES TAKEN / BOOK AGAIN
  // ============================================

  const normalizeBookingRows = (payload) => {
    if (Array.isArray(payload)) return payload;

    for (const key of [
      "data",
      "items",
      "results",
      "bookings",
      "booking_history",
      "history",
    ]) {
      if (Array.isArray(payload?.[key])) return payload[key];
    }

    return [];
  };

  const mapBookingToHistoryCard = (booking, index) => {
    const service =
      booking?.service ??
      booking?.service_details ??
      booking?.service_data ??
      {};
    const provider =
      booking?.provider ??
      booking?.provider_details ??
      booking?.provider_data ??
      {};

    const serviceId = Number(
      booking?.service_id ??
      service?.id ??
      service?.service_id ??
      0
    );

    const providerId = Number(
      booking?.provider_id ??
      service?.provider_id ??
      provider?.id ??
      provider?.provider_id ??
      0
    );

    const status = String(
      booking?.status ??
      booking?.booking_status ??
      booking?.service_status ??
      ""
    )
      .trim()
      .toLowerCase();

    return {
      ...booking,
      id:
        booking?.id ??
        booking?.booking_id ??
        `service-history-${serviceId || index}`,
      service_id: serviceId || null,
      provider_id: providerId || null,
      name:
        booking?.service_name ??
        booking?.custom_service_title ??
        service?.custom_service_title ??
        service?.service_name ??
        booking?.title ??
        service?.title ??
        "Service",
      provider_name:
        booking?.provider_name ??
        provider?.full_name ??
        provider?.name ??
        "Provider",
      category:
        booking?.category_name ??
        booking?.category ??
        getCategoryName(service, provider, booking),
      city:
        booking?.city ??
        provider?.city ??
        service?.city ??
        "Location not available",
      rating: Number(
        booking?.rating ??
        service?.rating ??
        service?.avg_rating ??
        provider?.avg_rating ??
        0
      ),
      image:
        booking?.image ??
        booking?.service_image ??
        service?.service_profile_image ??
        service?.image ??
        provider?.profile_image ??
        service1,
      price_min:
        booking?.price_min ??
        service?.price_min ??
        booking?.amount ??
        booking?.price ??
        null,
      price_max:
        booking?.price_max ??
        service?.price_max ??
        null,
      status,
      booking_date:
        booking?.booking_date ??
        booking?.service_date ??
        booking?.date ??
        booking?.appointment_date ??
        null,
    };
  };

  const loadServiceHistory = async () => {
    const userId = getLoggedInUserId();

    if (!userId) {
      setServiceHistory([]);
      return;
    }

    setServiceHistoryLoading(true);

    try {
      const response = await api.get(`/bookings/user/${userId}`);
      const rows = normalizeBookingRows(response.data);

      const normalized = rows
        .map(mapBookingToHistoryCard)
        .filter((item) => item.service_id || item.provider_id)
        .filter((item) => String(item.status).trim().toLowerCase() === "completed");

      setServiceHistory(normalized);
    } catch (error) {
      console.error("Unable to load completed service history:", error);
      setServiceHistory([]);
    } finally {
      setServiceHistoryLoading(false);
    }
  };

  const getHistoryDayStatus = (dateString) => {
    const busyHours = Array.isArray(historyAvailabilityMap?.[dateString])
      ? historyAvailabilityMap[dateString]
      : [];

    if (busyHours.length === 0) return "available";
    if (busyHours.length >= BUSINESS_HOURS.length) return "busy";
    return "partial";
  };

  const loadHistoryProviderAvailability = async (providerId) => {
    if (!providerId) {
      setHistoryAvailabilityMap({});
      return;
    }

    setHistoryAvailabilityLoading(true);

    const readCachedAvailability = () => {
      try {
        const canonical = JSON.parse(
          localStorage.getItem(
            `naaribazar_provider_availability_${providerId}`
          ) || "{}"
        );
        const legacy = JSON.parse(
          localStorage.getItem(
            `naribazar_provider_availability_${providerId}`
          ) || "{}"
        );

        return {
          ...(legacy && typeof legacy === "object" ? legacy : {}),
          ...(canonical && typeof canonical === "object" ? canonical : {}),
        };
      } catch {
        return {};
      }
    };

    try {
      const response = await api.get(
        `/availability/provider/${Number(providerId)}`
      );
      const backendMap =
        response.data?.data &&
          typeof response.data.data === "object" &&
          !Array.isArray(response.data.data)
          ? response.data.data
          : {};

      // 🩹 FIX: this used to show ONLY the backend (booking-derived) map when
      // it had any dates in it, completely ignoring the provider's manually
      // marked-busy hours (from their Store Availability Calendar) whenever
      // that happened. That let a slot the provider deliberately blocked off
      // still appear bookable here even though the Store Availability
      // Calendar and the Provider Profile's Check Availability / Book Now
      // calendar both correctly showed it as busy — the exact "calendars
      // out of sync" issue. Now it always merges both sources the same way
      // those two calendars do: a slot is busy if EITHER source says so.
      const manualMap = readCachedAvailability();
      const mergedMap = {};
      const allDateKeys = new Set([
        ...Object.keys(manualMap || {}),
        ...Object.keys(backendMap || {}),
      ]);
      allDateKeys.forEach((dateKey) => {
        const manualHours = Array.isArray(manualMap?.[dateKey])
          ? manualMap[dateKey]
          : [];
        const bookedHours = Array.isArray(backendMap?.[dateKey])
          ? backendMap[dateKey]
          : [];
        mergedMap[dateKey] = Array.from(
          new Set([...manualHours, ...bookedHours].map(Number))
        ).sort((a, b) => a - b);
      });

      setHistoryAvailabilityMap(mergedMap);
    } catch (error) {
      console.error(
        `Unable to load provider availability ${providerId}:`,
        error
      );
      setHistoryAvailabilityMap(readCachedAvailability());
    } finally {
      setHistoryAvailabilityLoading(false);
    }
  };

  const handleBookAgain = async (item) => {
    if (!item?.provider_id || !item?.service_id) {
      window.alert("Provider or service information is not available.");
      return;
    }

    setSelectedHistoryService(item);
    setSelectedHistoryDate(null);
    setSelectedHistoryTimes([]);
    setHistoryCalendarDate(new Date());
    setShowHistoryCalendar(true);
    await loadHistoryProviderAvailability(item.provider_id);
  };

  const submitBookAgain = async () => {
    if (!selectedHistoryService?.provider_id || !selectedHistoryService?.service_id || !selectedHistoryDate || selectedHistoryTimes.length === 0) {
      window.alert("Please select an available date and at least one time slot.");
      return;
    }

    const userId = getLoggedInUserId();
    if (!userId) {
      window.alert("Please log in as a user before booking.");
      return;
    }

    setBookingAgainSubmitting(true);
    try {
      await api.post("/bookings/", {
        user_id: Number(userId),
        provider_id: Number(selectedHistoryService.provider_id),
        service_id: Number(selectedHistoryService.service_id),
        booking_date: selectedHistoryDate,
        booking_times: selectedHistoryTimes.map(
          (hour) => `${String(hour).padStart(2, "0")}:00:00`
        ),
        amount: selectedHistoryService.price_min ? Number(selectedHistoryService.price_min) : null,
      });

      window.dispatchEvent(new Event("bookingHistoryChange"));
      closeHistoryCalendar();
      setBookingSuccessPopup(true);
    } catch (error) {
      console.error("Book Again failed:", error);
      window.alert(error.response?.data?.detail || "Unable to create the new booking.");
    } finally {
      setBookingAgainSubmitting(false);
    }
  };

  const closeHistoryCalendar = () => {
    setShowHistoryCalendar(false);
    setSelectedHistoryService(null);
    setSelectedHistoryDate(null);
    setSelectedHistoryTimes([]);
    setHistoryAvailabilityMap({});
    setRescheduleTarget(null);
  };

  useEffect(() => {
    loadServiceHistory();

    const refreshServiceHistory = () => loadServiceHistory();
    window.addEventListener("bookingHistoryChange", refreshServiceHistory);
    window.addEventListener("authChange", refreshServiceHistory);

    return () => {
      window.removeEventListener("bookingHistoryChange", refreshServiceHistory);
      window.removeEventListener("authChange", refreshServiceHistory);
    };
  }, []);

  // ============================================
  // LOAD FAVOURITES SAVED FROM EXPLORE
  // ============================================

  const getLoggedInUserId = () => {
    try {
      const storedUser = JSON.parse(
        localStorage.getItem("user") || "null"
      );

      const role =
        localStorage.getItem("role") ||
        storedUser?.role ||
        "";

      // Never use a provider id as a customer/user id.
      if (role === "provider") return null;

      const rawUserId =
        storedUser?.user_id ??
        localStorage.getItem("user_id") ??
        storedUser?.id ??
        null;

      const numericUserId = Number(rawUserId);

      return Number.isFinite(numericUserId) && numericUserId > 0
        ? numericUserId
        : null;
    } catch (error) {
      console.error("Unable to read logged-in user:", error);
      return null;
    }
  };

  const unwrapArray = (payload) => {
    if (Array.isArray(payload)) return payload;

    for (const key of [
      "data",
      "items",
      "results",
      "favorites",
      "favourites",
    ]) {
      if (Array.isArray(payload?.[key])) {
        return payload[key];
      }
    }

    return [];
  };

  const loadFavorites = async () => {
    const userId = getLoggedInUserId();

    if (!userId) {
      setWishlistItems([]);
      return;
    }

    try {
      const favoritesResponse = await api.get(
        `/favorites/user/${userId}`
      );

      const favoriteRows = unwrapArray(
        favoritesResponse.data
      );

      const favoriteCards = await Promise.all(
        favoriteRows.map(async (favorite, index) => {
          const serviceId = Number(
            favorite.service_id ??
            favorite.service?.id ??
            favorite.service_details?.id ??
            0
          );

          if (!serviceId) return null;

          // Always fetch the latest service row from the database.
          // This is important because the provider may have changed
          // is_item_available after the user originally added the favorite.
          let service = null;
          let isServiceDeleted = false;

          try {
            const serviceResponse = await api.get(
              `/services/${serviceId}`
            );

            service =
              serviceResponse.data?.data ??
              serviceResponse.data ??
              null;
          } catch (serviceError) {
            console.error(
              `Unable to load favourite service ${serviceId}:`,
              serviceError
            );

            // IMPORTANT:
            // Never remove an already-saved favourite just because the service
            // was deleted together with the provider account. Keep the card and
            // show "Service No Longer Available" instead.
            if (
              serviceError.response?.status === 404 ||
              serviceError.response?.status === 410
            ) {
              isServiceDeleted = true;
            }

            // Keep whatever information was already saved with the favourite.
            service =
              favorite.service ??
              favorite.service_details ??
              null;
          }

          const providerId = Number(
            service?.provider_id ??
            service?.provider?.id ??
            favorite.provider_id ??
            0
          );

          // Always fetch the latest provider row too, so provider.is_available
          // is never taken from an old/stale favorite object.
          let provider = null;
          let isProviderDeleted = false;

          if (providerId) {
            try {
              const providerResponse = await api.get(
                `/providers/${providerId}`
              );

              provider =
                providerResponse.data?.data ??
                providerResponse.data ??
                null;
            } catch (providerError) {
              console.error(
                `Unable to load provider ${providerId}:`,
                providerError
              );

              // Keep the favourite card when the provider account no longer
              // exists. The card becomes locked and clearly shows that the
              // service is no longer available.
              if (
                providerError.response?.status === 404 ||
                providerError.response?.status === 410
              ) {
                isProviderDeleted = true;
              }

              provider =
                favorite.provider ??
                service?.provider ??
                null;
            }
          }

          const serviceIsAvailable = isServiceDeleted
            ? false
            : normalizeAvailabilityFlag(
              service?.is_item_available,
              true
            );

          const providerIsAvailable = isProviderDeleted
            ? false
            : normalizeAvailabilityFlag(
              provider?.is_available,
              true
            );

          // Provider verification status (set by admin). If the admin has
          // rejected an already-verified provider, any service card the
          // user previously saved must turn into a locked/greyed card.
          const providerStatus = isProviderDeleted
            ? "deleted"
            : provider?.status ?? null;

          const isProviderRejected =
            providerStatus === "rejected";

          const isServiceNoLongerAvailable =
            isProviderDeleted || isServiceDeleted;

          const {
            isUnavailableToday,
          } = isServiceNoLongerAvailable
              ? { isUnavailableToday: false }
              : await getProviderDayAvailability(
                providerId
              );

          const currentlyAvailable =
            !isServiceNoLongerAvailable &&
            !isProviderRejected &&
            serviceIsAvailable &&
            providerIsAvailable &&
            !isUnavailableToday;

          const availabilityLabel = isServiceNoLongerAvailable
            ? "Service No Longer Available"
            : isProviderRejected
              ? "Service Temporarily Unavailable"
              : !serviceIsAvailable || !providerIsAvailable
                ? "⏸ Service Paused"
                : isUnavailableToday
                  ? "✕ Unavailable Today"
                  : currentlyAvailable
                    ? "✓ Available"
                    : "✕ Not Available";

          let priceMin =
            favorite.price_min ??
            service?.price_min ??
            null;

          let priceMax =
            favorite.price_max ??
            service?.price_max ??
            null;

          if (
            !isServiceDeleted &&
            priceMin == null &&
            priceMax == null
          ) {
            try {
              const offersResponse = await api.get(
                `/offers/service/${serviceId}`
              );

              const offers = unwrapArray(
                offersResponse.data
              );

              const firstOffer = offers[0] ?? null;

              priceMin =
                firstOffer?.price_min ??
                firstOffer?.price ??
                null;

              priceMax =
                firstOffer?.price_max ??
                null;
            } catch (offerError) {
              console.error(
                `Unable to load favourite price for service ${serviceId}:`,
                offerError
              );
            }
          }

          return {
            id:
              favorite.id ??
              favorite.favorite_id ??
              `favorite-${serviceId}-${index}`,
            favorite_id:
              favorite.favorite_id ??
              favorite.id ??
              null,
            service_id: serviceId,
            provider_id: providerId || null,
            name:
              service?.custom_service_title ??
              service?.service_name ??
              favorite.service_name ??
              "Service",
            category: getCategoryName(
              service,
              provider,
              favorite
            ),
            city:
              provider?.city ??
              service?.city ??
              favorite.city ??
              "Location not available",
            rating: Number(
              service?.rating ??
              service?.avg_rating ??
              provider?.avg_rating ??
              favorite.rating ??
              0
            ),
            image:
              service?.service_profile_image ??
              service?.image ??
              provider?.profile_image ??
              favorite.image ??
              service1,
            price_min:
              priceMin != null ? Number(priceMin) : null,
            price_max:
              priceMax != null ? Number(priceMax) : null,

            // Latest service/provider status + provider's day calendar status.
            service_is_available: serviceIsAvailable,
            provider_is_available: providerIsAvailable,
            is_unavailable_today: isUnavailableToday,
            is_available: currentlyAvailable,
            availability_label: availabilityLabel,

            // Provider verification status. Drives the locked/greyed-out
            // "Service Temporarily Unavailable" card state until the admin
            // marks the provider as verified/approved again.
            provider_status: providerStatus,
            is_provider_rejected: isProviderRejected,
            is_provider_deleted: isProviderDeleted,
            is_service_deleted: isServiceDeleted,
          };
        })
      );

      // A provider/service delete may also remove its favorite DB row by
      // cascade. In that case, preserve only the previously cached card when
      // the related provider/service truly no longer exists. Normal unfavorites
      // are NOT restored because their provider/service still exists.
      let cachedFavorites = [];

      try {
        const cachedPayload = JSON.parse(
          localStorage.getItem("wishlistServices") || "[]"
        );

        cachedFavorites = Array.isArray(cachedPayload)
          ? cachedPayload
          : [];
      } catch {
        cachedFavorites = [];
      }

      const liveFavoriteServiceIds = new Set(
        favoriteRows
          .map((favorite) =>
            Number(
              favorite.service_id ??
              favorite.service?.id ??
              favorite.service_details?.id ??
              0
            )
          )
          .filter(Boolean)
      );

      const deletedCachedCards = await Promise.all(
        cachedFavorites
          .filter(
            (cachedItem) =>
              cachedItem?.service_id &&
              !liveFavoriteServiceIds.has(
                Number(cachedItem.service_id)
              )
          )
          .map(async (cachedItem) => {
            const cachedServiceId = Number(
              cachedItem.service_id || 0
            );

            const cachedProviderId = Number(
              cachedItem.provider_id || 0
            );

            let providerDeleted =
              Boolean(cachedItem.is_provider_deleted);

            let serviceDeleted =
              Boolean(cachedItem.is_service_deleted);

            if (!providerDeleted && cachedProviderId) {
              try {
                await api.get(
                  `/providers/${cachedProviderId}`
                );
              } catch (providerError) {
                if (
                  providerError.response?.status === 404 ||
                  providerError.response?.status === 410
                ) {
                  providerDeleted = true;
                }
              }
            }

            if (
              !providerDeleted &&
              !serviceDeleted &&
              cachedServiceId
            ) {
              try {
                await api.get(
                  `/services/${cachedServiceId}`
                );
              } catch (serviceError) {
                if (
                  serviceError.response?.status === 404 ||
                  serviceError.response?.status === 410
                ) {
                  serviceDeleted = true;
                }
              }
            }

            if (!providerDeleted && !serviceDeleted) {
              return null;
            }

            return {
              ...cachedItem,
              is_available: false,
              service_is_available: false,
              provider_is_available: false,
              is_unavailable_today: false,
              availability_label:
                "Service No Longer Available",
              provider_status: providerDeleted
                ? "deleted"
                : cachedItem.provider_status,
              is_provider_rejected: false,
              is_provider_deleted: providerDeleted,
              is_service_deleted: serviceDeleted,
            };
          })
      );

      const normalizedFavorites = [
        ...favoriteCards.filter(Boolean),
        ...deletedCachedCards.filter(Boolean),
      ].filter(
        (item, index, array) =>
          index ===
          array.findIndex(
            (currentItem) =>
              Number(currentItem.service_id) ===
              Number(item.service_id)
          )
      );

      // Provider-profile saved services are displayed in the same My Favourite
      // cards. This removes the separate Service Listings section while keeping
      // the existing provider-profile save flow working.
      let dashboardSavedCards = [];
      try {
        const dashboardPayload = JSON.parse(
          localStorage.getItem("providerDashboardServices") || "[]"
        );
        dashboardSavedCards = Array.isArray(dashboardPayload)
          ? dashboardPayload.map((item, index) => ({
            id: item.id ?? `dashboard-favourite-${item.service_id ?? index}`,
            favorite_id: null,
            service_id: Number(item.service_id ?? item.id ?? 0),
            provider_id: Number(item.provider_id ?? 0) || null,
            name: item.name ?? item.service_name ?? item.title ?? "Service",
            category: item.category ?? item.category_name ?? "Uncategorized",
            city: item.city ?? "Location not available",
            rating: Number(item.rating ?? 0),
            image: item.image ?? service1,
            price_min: item.price_min ?? item.price ?? null,
            price_max: item.price_max ?? null,
            is_available: normalizeAvailabilityFlag(item.is_available, true),
            availability_label: item.availability_label ?? "✓ Available",
            provider_status: item.provider_status ?? null,
            is_provider_rejected: Boolean(item.is_provider_rejected),
            is_provider_deleted: Boolean(item.is_provider_deleted),
            is_service_deleted: Boolean(item.is_service_deleted),
            is_unavailable_today: Boolean(item.is_unavailable_today),
            service_is_available: normalizeAvailabilityFlag(item.service_is_available, true),
            provider_is_available: normalizeAvailabilityFlag(item.provider_is_available, true),
            _fromDashboardSave: true,
          }))
          : [];
      } catch (dashboardError) {
        console.error("Unable to load provider-profile saved services:", dashboardError);
        dashboardSavedCards = [];
      }

      const combinedFavorites = [
        ...normalizedFavorites,
        ...dashboardSavedCards,
      ].filter(
        (item, index, array) =>
          item.service_id &&
          index ===
          array.findIndex(
            (currentItem) =>
              Number(currentItem.service_id) === Number(item.service_id)
          )
      );

      setWishlistItems(combinedFavorites);

      localStorage.setItem(
        "wishlistServices",
        JSON.stringify(normalizedFavorites)
      );
    } catch (error) {
      console.error("Unable to load favourites:", error);

      try {
        const cachedFavorites = JSON.parse(
          localStorage.getItem("wishlistServices") || "[]"
        );

        setWishlistItems(
          Array.isArray(cachedFavorites)
            ? cachedFavorites
            : []
        );
      } catch {
        setWishlistItems([]);
      }
    }
  };

  useEffect(() => {
    loadFavorites();

    const refreshFavorites = () => loadFavorites();

    const favoritesStatusRefreshTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadFavorites();
      }
    }, 5000);

    window.addEventListener(
      "favoritesChange",
      refreshFavorites
    );
    window.addEventListener(
      "authChange",
      refreshFavorites
    );

    const refreshAvailability = (event) => {
      if (
        !event?.key ||
        event.key.startsWith("naaribazar_provider_availability_") ||
        event.key.startsWith("naribazar_provider_availability_")
      ) {
        loadFavorites();
      }
    };

    const refreshSameTabAvailability = () => {
      loadFavorites();
    };

    window.addEventListener(
      "storage",
      refreshAvailability
    );

    window.addEventListener(
      "naaribazar-availability-updated",
      refreshSameTabAvailability
    );

    return () => {
      window.clearInterval(favoritesStatusRefreshTimer);

      window.removeEventListener(
        "favoritesChange",
        refreshFavorites
      );
      window.removeEventListener(
        "authChange",
        refreshFavorites
      );
      window.removeEventListener(
        "storage",
        refreshAvailability
      );
      window.removeEventListener(
        "naaribazar-availability-updated",
        refreshSameTabAvailability
      );
    };
  }, []);

  // ============================================
  // PERSONAL DETAILS
  // ============================================

  const handleChange = (event) => {
    const { name, value } = event.target;

    setUser((previousUser) => ({
      ...previousUser,
      [name]: value,
    }));

    setSaved(false);
  };

  // ============================================
  // PROFILE PICTURE
  // ============================================

  const uploadProfileImage = async (file) => {
    const storedUser = getStoredLoggedInUser();

    const userId =
      storedUser?.id ??
      storedUser?.user_id ??
      localStorage.getItem("user_id");

    if (!userId) {
      window.alert("Unable to find your user account.");
      return;
    }

    setUploadingProfileImage(true);

    try {
      const formData = new FormData();
      formData.append("profile_image", file);

      const response = await api.put(
        `/users/${userId}`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const updatedUser = normalizeUser(
        response.data,
        user
      );

      const finalProfileImage =
        updatedUser.profile_image ||
        profileImagePreview ||
        "";

      const finalUser = {
        ...user,
        ...updatedUser,
        profile_image: finalProfileImage,
      };

      setUser(finalUser);
      setSavedProfile(finalUser);
      setProfileImagePreview(finalProfileImage);
      setSelectedProfileImage(null);

      // 🆕 FIX: a fresh upload is the only thing allowed to clear the
      // "removed" flag — from now on, background re-fetches may show
      // whatever photo the backend has again.
      localStorage.removeItem(getProfilePhotoRemovedKey(userId));

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          ...finalUser,
          id: userId,
        })
      );

      window.dispatchEvent(new Event("authChange"));
    } catch (error) {
      console.error(
        "Unable to update profile picture:",
        error.response?.data || error
      );

      setProfileImagePreview(
        savedProfile.profile_image || ""
      );
      setSelectedProfileImage(null);

      window.alert(
        error.response?.data?.detail ||
        error.response?.data?.message ||
        "Unable to update profile picture."
      );
    } finally {
      setUploadingProfileImage(false);
    }
  };

  const handleRemoveProfileImage = async () => {
    const storedUser = getStoredLoggedInUser();

    const userId =
      storedUser?.id ??
      storedUser?.user_id ??
      localStorage.getItem("user_id");

    if (!userId) {
      window.alert("Unable to find your user account.");
      return;
    }

    setUploadingProfileImage(true);

    try {
      const formData = new FormData();
      formData.append("profile_image", "");

      const response = await api.put(
        `/users/${userId}`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const updatedUser = normalizeUser(
        response.data,
        user
      );

      const finalUser = {
        ...user,
        ...updatedUser,
        profile_image: "",
      };

      setUser(finalUser);
      setSavedProfile(finalUser);
      setProfileImagePreview("");
      setSelectedProfileImage(null);

      // 🆕 FIX: mark the photo as explicitly removed by the user. This is
      // what keeps loadLoggedInUser() from resurrecting the old photo on
      // the next visit if the backend didn't actually clear its stored
      // file for this empty-value PUT. Only a brand-new upload clears it.
      localStorage.setItem(getProfilePhotoRemovedKey(userId), "true");

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          ...finalUser,
          id: userId,
          profile_image: "",
        })
      );

      window.dispatchEvent(new Event("authChange"));
    } catch (error) {
      console.error(
        "Unable to remove profile picture:",
        error.response?.data || error
      );

      window.alert(
        error.response?.data?.detail ||
        error.response?.data?.message ||
        "Unable to remove profile picture."
      );
    } finally {
      setUploadingProfileImage(false);
    }
  };

  const handleProfileImageChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
    ];

    if (!allowedTypes.includes(file.type)) {
      window.alert(
        "Only PNG, JPG, and JPEG images are allowed."
      );
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      window.alert(
        "Profile image must be smaller than 5MB."
      );
      event.target.value = "";
      return;
    }

    const previewUrl = URL.createObjectURL(file);

    setSelectedProfileImage(file);
    setProfileImagePreview(previewUrl);

    uploadProfileImage(file);

    event.target.value = "";
  };

  const handleSave = async (event) => {
    event.preventDefault();

    const storedUser = getStoredLoggedInUser();
    const userId =
      storedUser?.id ??
      storedUser?.user_id ??
      localStorage.getItem("user_id");

    if (!userId) {
      window.alert("Unable to find your user account.");
      return;
    }

    try {
      const formData = new FormData();

      formData.append("full_name", user.full_name || "");
      formData.append("email", user.email || "");
      formData.append("city", user.city || "");

      const response = await api.put(
        `/users/${userId}`,
        formData,
        {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        }
      );

      const updatedUser = normalizeUser(
        response.data,
        user
      );

      const finalUser = {
        ...user,
        ...updatedUser,
      };

      setUser(finalUser);
      setSavedProfile(finalUser);

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          ...finalUser,
          id: Number(userId),
        })
      );

      setSaved(true);

      setLastUpdated(
        new Date().toLocaleDateString("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      );

      window.dispatchEvent(new Event("authChange"));

      window.alert("Profile updated successfully.");
    } catch (error) {
      console.error(
        "Unable to update profile:",
        error.response?.data || error
      );

      window.alert(
        error.response?.data?.detail ||
        error.response?.data?.message ||
        "Unable to update profile."
      );
    }
  };

  const handleReset = () => {
    setUser({
      ...savedProfile,
    });

    setSaved(false);
  };

  // ============================================
  // PROFILE COMPLETION
  // ============================================

  const profileFields = [
    savedProfile.full_name,
    savedProfile.email,
    savedProfile.phone,
    savedProfile.city,
  ];

  const completedFields = profileFields.filter(
    (field) => String(field || "").trim() !== ""
  ).length;

  const completion = Math.round(
    (completedFields / profileFields.length) * 100
  );

  // ============================================
  // REMOVE WISHLIST ITEM
  // ============================================

  const removeWishlistItem = async (item) => {
    const userId = getLoggedInUserId();
    const serviceId = Number(item?.service_id);

    if (!serviceId) {
      alert("Unable to remove this favourite.");
      return;
    }

    try {
      // Provider Profile saves are mirrored into this section through the
      // dashboard list. Remove that local entry as well when the card is removed.
      try {
        const dashboardServices = JSON.parse(
          localStorage.getItem("providerDashboardServices") || "[]"
        );
        const updatedDashboardServices = Array.isArray(dashboardServices)
          ? dashboardServices.filter(
            (service) => Number(service.service_id ?? service.id) !== serviceId
          )
          : [];
        localStorage.setItem(
          "providerDashboardServices",
          JSON.stringify(updatedDashboardServices)
        );
      } catch (dashboardError) {
        console.error("Unable to update provider-profile saved services:", dashboardError);
      }

      if (userId) {
        try {
          await api.delete(`/favorites/${userId}/${serviceId}`);
        } catch (favoriteError) {
          // Local Provider Profile saves do not have a backend favourite row.
          // Only ignore a missing favourite; surface other API errors.
          if (![404, 405].includes(favoriteError.response?.status)) {
            throw favoriteError;
          }
        }
      }

      const updatedWishlist = wishlistItems.filter(
        (favorite) => Number(favorite.service_id) !== serviceId
      );

      setWishlistItems(updatedWishlist);

      localStorage.setItem(
        "wishlistServices",
        JSON.stringify(updatedWishlist)
      );

      window.dispatchEvent(
        new Event("favoritesChange")
      );
    } catch (error) {
      console.error("Unable to remove favourite:", error);
      alert(
        error.response?.data?.detail ||
        error.response?.data?.message ||
        "Unable to remove this favourite."
      );
    }
  };

  const openProviderProfile = (service) => {
    if (!service.provider_id || !service.service_id) {
      console.error(
        "Provider or service ID is missing:",
        service
      );
      return;
    }

    navigate(
      `/provider-profile/${service.provider_id}?service=${service.service_id}`
    );
  };

  const formatServicePrice = (service) => {
    const min = service.price_min;
    const max = service.price_max;

    if (min == null && max == null) {
      return "Price on request";
    }

    if (min != null && max != null && Number(min) !== Number(max)) {
      return `₹${Number(min).toLocaleString("en-IN")} – ₹${Number(
        max
      ).toLocaleString("en-IN")}`;
    }

    const price = min ?? max;
    return `₹${Number(price).toLocaleString("en-IN")}`;
  };

  const avatarLetter =
    user.full_name
      ?.trim()
      .charAt(0)
      .toUpperCase() || "U";

  return (
    <div className={`user-dashboard ${isFocusMode ? "nb-user-focus-mode" : ""}`}>
      <div className="dashboard-wrapper">
        {isFocusMode && (
          <div
            className="nb-user-focus-backdrop"
            onMouseDown={handleFocusBackdropClick}
            aria-hidden="true"
          />
        )}
        {/* ============================
            WELCOME BANNER
        ============================ */}

        <section
          id="user-section-dashboard"
          className={plainBlockClass("dashboard-banner nb-user-hero dashboard-section-anchor")}
        >
          <div className="nb-user-hero-profile">
            <div className="avatar-wrapper nb-user-avatar-wrapper" ref={photoMenuRef}>
              <img
                className="nb-user-profile-frame"
                src={nbProfileFrame}
                alt=""
                aria-hidden="true"
              />

              <div className="avatar nb-user-avatar">
                {profileImagePreview ? (
                  <img
                    src={profileImagePreview}
                    alt={`${user.full_name || "User"} profile`}
                  />
                ) : (
                  avatarLetter
                )}
              </div>

              <input
                id="profile-image-input"
                ref={fileInputRef}
                className="profile-image-input"
                type="file"
                accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                onChange={handleProfileImageChange}
                disabled={uploadingProfileImage}
              />

              <button
                type="button"
                className="avatar-edit-btn nb-user-avatar-edit"
                aria-label="Profile photo options"
                aria-expanded={showPhotoMenu}
                onClick={() => setShowPhotoMenu((prev) => !prev)}
                disabled={uploadingProfileImage}
              >
                <FaCamera />
              </button>

              {showPhotoMenu && (
                <div className="avatar-menu" role="menu">
                  <div className="avatar-menu-header">
                    <strong>Profile photo</strong>
                    <button
                      type="button"
                      className="avatar-menu-close"
                      aria-label="Close"
                      onClick={() => setShowPhotoMenu(false)}
                    >
                      <FaTimes />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={!profileImagePreview}
                    onClick={() => {
                      setShowPhotoMenu(false);
                      setShowProfileView(true);
                    }}
                  >
                    <FaEye /> View photo
                  </button>

                  <button
                    type="button"
                    disabled={uploadingProfileImage}
                    onClick={() => {
                      setShowPhotoMenu(false);
                      fileInputRef.current?.click();
                    }}
                  >
                    <FaImage /> {profileImagePreview ? "Change photo" : "Upload photo"}
                  </button>

                  <button
                    type="button"
                    className="avatar-menu-danger"
                    disabled={!profileImagePreview || uploadingProfileImage}
                    onClick={() => {
                      setShowPhotoMenu(false);
                      handleRemoveProfileImage();
                    }}
                  >
                    <FaTrashAlt /> Remove photo
                  </button>
                </div>
              )}
            </div>

            <div className="provider-welcome-copy nb-user-hero-copy">
              <span className="provider-welcome-kicker">Welcome back,</span>
              <h1>{user.full_name || "NariBazar User"}</h1>
              <p>Discover trusted women-led services and manage your bookings with NariBazar.</p>
            </div>
          </div>
        </section>

        {/* ============================
            HORIZONTAL USER DASHBOARD NAVIGATION
        ============================ */}
        <nav className="nb-user-section-nav" aria-label="User dashboard sections">
          {USER_DASHBOARD_SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className={`nb-user-section-nav-item ${activeSection === section.id ? "is-active" : ""
                }`}
              onClick={() => handleSelectSection(section.id)}
              aria-label={section.label}
              aria-current={activeSection === section.id ? "page" : undefined}
              title={section.label}
            >
              <span className="nb-user-section-nav-icon" aria-hidden="true">
                {section.icon}
              </span>
              <span>{section.label}</span>
            </button>
          ))}
        </nav>

        {isFocusMode && (
          <button
            type="button"
            className="nb-user-focus-exit"
            onClick={exitFocusMode}
            aria-label="Close focused section"
            title="Close"
          >
            <FaTimes />
          </button>
        )}

        {/* ============================
            PROFILE COMPLETION
        ============================ */}

        <div className={plainBlockClass("profile-progress-card dashboard-art-card")}>
          <img className="nb-user-leaf nb-user-leaf-progress" src={nbLeafSprig} alt="" aria-hidden="true" />
          <div className="profile-progress-heading">
            <FaChartPie />

            <div>
              <h3>Profile Completion</h3>
              <p>{completion}% complete</p>
            </div>
          </div>

          <div className="profile-progress-track">
            <span
              className="profile-progress-fill"
              style={{ width: `${completion}%` }}
            />
          </div>

          <div className="profile-progress-footer">
            <p className="profile-last-updated">
              <FaCalendarAlt />
              <span>Last updated: {lastUpdated}</span>
            </p>

            <button
              type="button"
              className="complete-profile-btn"
              onClick={() =>
                document
                  .querySelector(".details-card")
                  ?.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                  })
              }
            >
              Complete Profile →
            </button>
          </div>
        </div>

        {/* ============================
            PERSONAL DETAILS + MESSAGES
            (side-by-side: details on the left, chat on the right,
            both halves the same height)
        ============================ */}

        <div className="user-top-split-row">

          {/* ============================
            PERSONAL DETAILS
        ============================ */}

          <div
            id="user-section-profile"
            className={sectionClassFor("profile", "details-card dashboard-section-anchor")}
            ref={(node) => { sectionRefs.current.profile = node; }}
          >
            <div className="card-header">
              <h2>Personal Details</h2>

            </div>

            <form onSubmit={handleSave}>
              <div className="form-group">
                <label>Full Name</label>

                <input
                  type="text"
                  name="full_name"
                  value={user.full_name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                />

                <small>
                  You can update your full name.
                </small>
              </div>

              <div className="form-group">
                <label>Email Address</label>

                <input
                  type="email"
                  name="email"
                  value={user.email}
                  onChange={handleChange}
                  placeholder="Enter your email"
                />

                <small>
                  This email will be used for
                  notifications and account updates.
                </small>
              </div>

              <div className="form-group">
                <label>Phone Number</label>

                <input
                  type="text"
                  value={user.phone}
                  disabled
                />

                <small>
                  Phone number is used for login and
                  cannot be edited.
                </small>
              </div>

              <div className="form-group">
                <label>City</label>

                <input
                  type="text"
                  name="city"
                  value={user.city}
                  onChange={handleChange}
                  placeholder="Enter your city"
                />
              </div>

              <div className="button-group">
                <button
                  type="submit"
                  className="save-btn"
                >
                  Save Changes
                </button>

                <button
                  type="button"
                  className="reset-btn"
                  onClick={handleReset}
                >
                  Reset
                </button>
              </div>

              {saved && (
                <div className="success-message">
                  Profile updated successfully ✅
                </div>
              )}
            </form>
          </div>

          {/* ============================
            MESSAGES (Chat with Providers)
        ============================ */}

          <div
            id="user-section-messages"
            className={sectionClassFor("messages", "details-card nb-chat-details-card dashboard-section-anchor")}
            ref={(node) => { sectionRefs.current.messages = node; }}
          >
            <div className="card-header">
              <h2>Messages</h2>
            </div>

            <div className="messages-chat-shell">
              <img
                className="messages-logo-watermark"
                src={nbWatermark}
                alt=""
                aria-hidden="true"
              />

              <ChatPanel
                role="user"
                currentId={Number(localStorage.getItem("user_id")) || null}
              />
            </div>
          </div>

        </div>

        {/* ============================
            MY FAVOURITES
        ============================ */}

        <div
          id="user-section-favorites"
          className={sectionClassFor("favorites", "wishlist-dashboard-section dashboard-section-anchor")}
          ref={(node) => { sectionRefs.current.favorites = node; }}
        >
          <div className="wishlist-dashboard-header">
            <h2>
              <FaHeart />
              My Favourite
            </h2>

            <span>
              {wishlistItems.length} Saved
            </span>
          </div>

          {wishlistItems.length === 0 ? (
            <div className="wishlist-empty">
              No favourite services yet ❤️
            </div>
          ) : (
            <div className="dashboard-horizontal-carousel">
              <button
                type="button"
                className="dashboard-horizontal-arrow"
                onClick={() => scrollFavorites(-1)}
                disabled={!canScrollFavoritesLeft}
                aria-label="Show previous favourite services"
              >
                <FaChevronLeft />
              </button>

              <div
                className="wishlist-dashboard-grid dashboard-horizontal-grid"
                style={{
                  gridTemplateColumns: `repeat(${dashboardCardsPerPage}, minmax(0, 1fr))`,
                }}
              >
                {visibleFavorites.map((item) => {
                  const isNoLongerAvailable =
                    item.is_provider_deleted ||
                    item.is_service_deleted;

                  const isLocked =
                    item.is_provider_rejected ||
                    isNoLongerAvailable;

                  return (
                    <div
                      className={
                        isLocked
                          ? "wishlist-dashboard-card wishlist-dashboard-card--locked"
                          : "wishlist-dashboard-card"
                      }
                      key={item.id}
                      role={isLocked ? undefined : "button"}
                      tabIndex={isLocked ? undefined : 0}
                      aria-disabled={isLocked || undefined}
                      onClick={() => {
                        if (isLocked) return;
                        openProviderProfile(item);
                      }}
                      onKeyDown={(event) => {
                        if (isLocked) return;
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          openProviderProfile(item);
                        }
                      }}
                    >
                      <img
                        src={item.image || service1}
                        alt={item.name || "Service"}
                        onError={(event) => {
                          event.currentTarget.src =
                            service1;
                        }}
                      />

                      <div className="wishlist-dashboard-content">
                        <h3>
                          {item.name || "Service"}
                        </h3>

                        <p>
                          {item.category ||
                            "Uncategorized"}
                        </p>

                        <div className="wishlist-dashboard-location">
                          <FaMapMarkerAlt />

                          {item.city ||
                            "Location not available"}
                        </div>

                        {isLocked ? (
                          <div className="wishlist-dashboard-unavailable-badge">
                            {isNoLongerAvailable
                              ? "Service No Longer Available"
                              : "Service Temporarily Unavailable"}
                          </div>
                        ) : (
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              width: "fit-content",
                              marginTop: "10px",
                              marginBottom: "10px",
                              padding: "5px 10px",
                              borderRadius: "999px",
                              fontSize: "12px",
                              fontWeight: "700",
                              background: item.is_available
                                ? "#ecfdf5"
                                : "#fef2f2",
                              color: item.is_available
                                ? "#047857"
                                : "#b91c1c",
                              border: item.is_available
                                ? "1px solid #a7f3d0"
                                : "1px solid #fecaca",
                            }}
                          >
                            {item.availability_label ||
                              (item.is_available
                                ? "✓ Available"
                                : "✕ Not Available")}
                          </div>
                        )}

                        <div className="wishlist-dashboard-bottom">
                          <div>
                            ⭐ {item.rating || 0}
                          </div>

                          <div>
                            {formatServicePrice(item)}
                          </div>
                        </div>

                        <button
                          type="button"
                          className="wishlist-remove-btn"
                          onClick={(event) => {
                            event.stopPropagation();
                            removeWishlistItem(item);
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="dashboard-horizontal-arrow"
                onClick={() => scrollFavorites(1)}
                disabled={!canScrollFavoritesRight}
                aria-label="Show next favourite services"
              >
                <FaChevronRight />
              </button>
            </div>
          )}
        </div>

        {/* ============================
            MY BOOKING REQUESTS — status + provider rejection reason
        ============================ */}

        <div
          id="user-section-bookings"
          className={sectionClassFor("bookings", "service-history-dashboard-section dashboard-section-anchor")}
          ref={(node) => { sectionRefs.current.bookings = node; }}
        >
          <div className="service-history-dashboard-header">
            <div>
              <span className="service-history-eyebrow">REQUEST STATUS</span>
              <h2>
                <FaCalendarAlt />
                My Booking Requests
              </h2>
            </div>
            <span className="service-history-count-pill">
              {bookingRequests.length} Active
            </span>
          </div>

          {bookingRequestsLoading ? (
            <div className="service-history-empty-state">
              <div className="service-history-loader" />
              <h3>Loading your bookings...</h3>
              <p>Fetching the latest status from your providers.</p>
            </div>
          ) : bookingRequests.length === 0 ? (
            <div className="service-history-empty-state">
              <div className="service-history-empty-icon">📋</div>
              <h3>No pending or active booking requests</h3>
              <p>Requests you send to providers will show their live status here.</p>
            </div>
          ) : (
            <div className="dashboard-horizontal-carousel dashboard-booking-carousel">
              <button
                type="button"
                className="dashboard-horizontal-arrow"
                onClick={() => scrollBookingRequests(-1)}
                disabled={!canScrollBookingRequestsLeft}
                aria-label="Show previous booking requests"
              >
                <FaChevronLeft />
              </button>

              <div
                className="my-booking-requests-list dashboard-horizontal-grid"
                style={{
                  gridTemplateColumns: `repeat(${dashboardCardsPerPage}, minmax(0, 1fr))`,
                }}
              >
                {visibleBookingRequests.map((group) => {
                  const firstBooking = group.bookings[0];
                  const statuses = new Set(group.bookings.map((b) => b.booking_status));
                  const commonStatus = statuses.size === 1 ? [...statuses][0] : "mixed";
                  const STATUS_LABELS = {
                    pending: "Pending",
                    confirmed: "Confirmed",
                    rejected: "Rejected",
                    cancelled: "Cancelled",
                    completed: "Completed",
                    mixed: "Mixed",
                  };
                  const rejectionReason =
                    commonStatus === "rejected"
                      ? (group.bookings.find((b) => b.rejection_reason)?.rejection_reason || "")
                      : "";
                  // 🆕 Dynamic delete: once every slot in the request is done
                  // (rejected/completed/cancelled) there's nothing left to act
                  // on, so the customer can clear it off their list.
                  const canDelete = group.bookings.every((b) =>
                    ["rejected", "completed", "cancelled"].includes(b.booking_status)
                  );
                  const hasActiveSlot = group.bookings.some(
                    (b) => b.booking_status === "pending" || b.booking_status === "confirmed"
                  );
                  // Cancelling/rescheduling only make sense while the request
                  // is still live, and are blocked within 24 hours of the
                  // earliest slot (mirrors the backend's own 24-hour rule).
                  const earliestSlotDate = hasActiveSlot
                    ? new Date(
                      Math.min(
                        ...group.bookings
                          .filter((b) => b.booking_status === "pending" || b.booking_status === "confirmed")
                          .map((b) => new Date(`${b.booking_date}T${b.booking_time || "00:00:00"}`).getTime())
                      )
                    )
                    : null;
                  const hoursUntilSlot = earliestSlotDate
                    ? (earliestSlotDate.getTime() - Date.now()) / (1000 * 60 * 60)
                    : null;
                  const isWithin24Hours = hoursUntilSlot !== null && hoursUntilSlot < 24;
                  const canCancel = hasActiveSlot;
                  const pendingReschedule = group.bookings.find((b) => b.reschedule_status === "pending");
                  const isCancellingGroup = cancellingGroupKey === group.groupKey;
                  const isDeletingGroup = deletingGroupKey === group.groupKey;
                  // 🆕 A "Change Slot" moves only one row in the group, which can
                  // land it on a different date than its siblings — show each
                  // chip's own date whenever the group no longer shares one.
                  const uniqueDates = [...new Set(group.bookings.map((b) => b.booking_date))];
                  const hasSingleDate = uniqueDates.length <= 1;
                  const wasRecentlyUpdated = recentlyUpdatedGroupKeys.has(group.groupKey);

                  return (
                    <div className="my-booking-request-card" key={group.groupKey}>
                      <div className="my-booking-request-main">
                        <strong>
                          {firstBooking.service_name || firstBooking.custom_service_title || "Service"}
                          {wasRecentlyUpdated && (
                            <span className="my-booking-request-updated-badge">Updated</span>
                          )}
                        </strong>
                        <span>
                          {firstBooking.provider_name || "Provider"}
                        </span>
                        <small>
                          {hasSingleDate ? formatBookingDateLabel(uniqueDates[0]) : "Multiple dates"}
                        </small>
                        <div className="my-booking-request-slot-chips">
                          {group.bookings.map((booking, idx) => (
                            <span className="my-booking-request-slot-chip" key={booking.id ?? idx}>
                              {hasSingleDate
                                ? formatBookingTimeLabel(booking.booking_time)
                                : `${formatBookingDateShort(booking.booking_date)} · ${formatBookingTimeLabel(booking.booking_time)}`}
                            </span>
                          ))}
                        </div>
                        {rejectionReason && (
                          <p className="my-booking-request-rejection-note">
                            <strong>Provider's reason:</strong> {rejectionReason}
                          </p>
                        )}
                        {pendingReschedule && (
                          <p className="my-booking-request-reschedule-note">
                            <strong>Slot change requested:</strong>{" "}
                            {formatBookingDateLabel(pendingReschedule.reschedule_requested_date)} at{" "}
                            {formatBookingTimeLabel(pendingReschedule.reschedule_requested_time)} — waiting
                            for the provider's approval.
                          </p>
                        )}
                        <div className="my-booking-request-actions-row">
                          <button
                            type="button"
                            className="my-booking-request-view-details-btn"
                            onClick={() => {
                              setViewingBookingRequest(group.groupKey);
                              setRecentlyUpdatedGroupKeys((previous) => {
                                if (!previous.has(group.groupKey)) return previous;
                                const next = new Set(previous);
                                next.delete(group.groupKey);
                                return next;
                              });
                            }}
                          >
                            <FaEye className="booking-btn-icon" />
                            View Details
                          </button>
                          {canCancel && !pendingReschedule && (
                            <button
                              type="button"
                              className="my-booking-request-change-slot-btn"
                              onClick={() => openRescheduleModal(group)}
                              disabled={isWithin24Hours}
                              title={
                                isWithin24Hours
                                  ? "Slots can't be changed within 24 hours of the booking"
                                  : "Change the slot for this booking"
                              }
                            >
                              <FaExchangeAlt className="booking-btn-icon" />
                              Change Slot
                            </button>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              className="my-booking-request-cancel-btn"
                              onClick={() => handleCancelBookingGroup(group)}
                              disabled={isWithin24Hours || isCancellingGroup}
                              title={
                                isWithin24Hours
                                  ? "Bookings can't be cancelled within 24 hours of the slot"
                                  : "Cancel this booking"
                              }
                            >
                              <FaBan className="booking-btn-icon" />
                              {isCancellingGroup ? "Cancelling..." : "Cancel Booking"}
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="my-booking-request-delete-btn"
                              onClick={() => handleDeleteBookingGroup(group)}
                              disabled={isDeletingGroup}
                              title="Remove this booking from your list"
                            >
                              <FaTrashAlt className="booking-btn-icon" />
                              {isDeletingGroup ? "Deleting..." : "Delete"}
                            </button>
                          )}
                        </div>
                        {canCancel && isWithin24Hours && (
                          <p className="my-booking-request-24h-note">
                            Cancelling and slot changes are disabled within 24 hours of the booking.
                          </p>
                        )}
                      </div>
                      <span className={`my-booking-request-status status-${commonStatus}`}>
                        {STATUS_LABELS[commonStatus] || commonStatus}
                      </span>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="dashboard-horizontal-arrow"
                onClick={() => scrollBookingRequests(1)}
                disabled={!canScrollBookingRequestsRight}
                aria-label="Show next booking requests"
              >
                <FaChevronRight />
              </button>
            </div>
          )}
        </div>

        {/* ============================
            SERVICES TAKEN / BOOK AGAIN
        ============================ */}

        <div
          id="user-section-services"
          className={sectionClassFor("services", "service-history-dashboard-section dashboard-section-anchor")}
          ref={(node) => { sectionRefs.current.services = node; }}
        >
          <div className="service-history-dashboard-header">
            <div>
              <span className="service-history-eyebrow">YOUR SERVICE HISTORY</span>
              <h2>
                <FaCalendarAlt />
                Services Taken
              </h2>
            </div>

            <span className="service-history-count-pill">
              {serviceHistory.length} Taken
            </span>
          </div>

          {serviceHistoryLoading ? (
            <div className="service-history-empty-state">
              <div className="service-history-loader" />
              <h3>Loading your services...</h3>
              <p>Fetching your previous bookings.</p>
            </div>
          ) : serviceHistory.length === 0 ? (
            <div className="service-history-empty-state">
              <div className="service-history-empty-icon">📅</div>
              <h3>No services taken yet</h3>
              <p>
                Services you complete will appear here with a quick Book Again
                option.
              </p>
            </div>
          ) : (
            <div className="service-history-carousel-wrap">
              <button
                type="button"
                className="service-history-arrow-btn service-history-arrow-left"
                onClick={() => scrollServiceHistory(-1)}
                disabled={!canScrollHistoryLeft}
                aria-label="Scroll services taken left"
              >
                <FaChevronLeft />
              </button>

              <div
                className="service-history-dashboard-grid"
                style={{
                  gridTemplateColumns: `repeat(${historyCardsPerPage}, 1fr)`,
                }}
              >
                {visibleServiceHistory.map((item) => (
                  <article
                    className="service-history-dashboard-card service-history-card-clickable"
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => openProviderProfile(item)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openProviderProfile(item);
                      }
                    }}
                  >
                    <div className="service-history-image-wrap">
                      <img
                        src={item.image || service1}
                        alt={item.name || "Service"}
                        onError={(event) => {
                          event.currentTarget.src = service1;
                        }}
                      />

                      <button
                        type="button"
                        className="service-history-delete-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveServiceHistoryCard(item);
                        }}
                        aria-label="Remove from service history"
                      >
                        <FaTrashAlt />
                      </button>
                    </div>

                    <div className="service-history-dashboard-content">
                      <h3>{item.name || "Service"}</h3>

                      <span className="service-history-category-pill">
                        {item.category || "Uncategorized"}
                      </span>

                      <div className="service-history-location">
                        <FaMapMarkerAlt />
                        <span>{item.city || "Location not available"}</span>
                      </div>

                      <div className="service-history-status-pill">
                        ✓ Service Taken
                      </div>

                      <div className="service-history-bottom-row">
                        <span className="service-history-rating">
                          ⭐ {Number(item.rating || 0).toFixed(0)}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="service-history-book-again-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleBookAgain(item);
                        }}
                      >
                        Book Again
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <button
                type="button"
                className="service-history-arrow-btn service-history-arrow-right"
                onClick={() => scrollServiceHistory(1)}
                disabled={!canScrollHistoryRight}
                aria-label="Scroll services taken right"
              >
                <FaChevronRight />
              </button>
            </div>
          )}
        </div>

        {showSettingsMenu && (
          <div
            className="user-settings-menu-overlay"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setShowSettingsMenu(false);
              }
            }}
          >
            <div className="user-settings-menu-card" role="dialog" aria-label="Settings">
              <button
                type="button"
                className="user-settings-menu-option user-settings-menu-edit"
                onClick={handleEditProfileFromSettings}
              >
                <FaEdit />
                <span>Edit Profile</span>
              </button>

              <button
                type="button"
                className="user-settings-menu-option user-settings-menu-logout"
                onClick={handleLogout}
              >
                <FaSignOutAlt />
                <span>Logout</span>
              </button>
            </div>
          </div>
        )}

        {showLogoutConfirm && (
          <div
            className="user-logout-confirm-overlay"
            role="presentation"
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setShowLogoutConfirm(false);
              }
            }}
          >
            <div
              className="user-logout-confirm-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="user-logout-confirm-title"
            >
              <div className="user-logout-confirm-icon">
                <FaSignOutAlt />
              </div>

              <h3 id="user-logout-confirm-title">Logout?</h3>
              <p>Are you sure you want to logout from your NariBazar account?</p>

              <div className="user-logout-confirm-actions">
                <button
                  type="button"
                  className="user-logout-cancel-btn"
                  onClick={() => setShowLogoutConfirm(false)}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="user-logout-confirm-btn"
                  onClick={handleConfirmLogout}
                >
                  <FaSignOutAlt />
                  Logout
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================
            BOOK AGAIN — PROVIDER AVAILABILITY CALENDAR
        ============================ */}

        {showHistoryCalendar && selectedHistoryService && (() => {
          // 🆕 How many new slots this reschedule needs (one per active slot
          // being moved), and which hours on the currently-viewed day are
          // already held by this same request — those should stay pickable
          // instead of showing as "busy", since changing the slot is the
          // whole point of this flow.
          const rescheduleSlotsNeeded = rescheduleTarget?.bookings?.length || 0;
          const ownHoursOnSelectedDate = rescheduleTarget
            ? rescheduleTarget.bookings
              .filter((booking) => booking.booking_date === selectedHistoryDate)
              .map((booking) => Number(String(booking.booking_time).split(":")[0]))
            : [];

          return (
            <div
              className="booking-calendar-modal-overlay"
              onClick={closeHistoryCalendar}
            >
              <div
                className="booking-calendar-modal"
                onClick={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className="booking-calendar-modal-close"
                  onClick={closeHistoryCalendar}
                  aria-label="Close booking calendar"
                >
                  ✕
                </button>

                <h2>{rescheduleTarget ? "Change Slot" : "Book Service"}</h2>
                <p className="booking-calendar-subtitle">
                  {selectedHistoryService.name || "Selected service"} · with{" "}
                  {selectedHistoryService.provider_name || "Provider"}
                </p>
                {rescheduleTarget && (
                  <p className="booking-calendar-subtitle" style={{ marginTop: "-6px" }}>
                    Currently:{" "}
                    {rescheduleTarget.bookings
                      .map(
                        (booking) =>
                          `${formatBookingDateLabel(booking.booking_date)} at ${formatBookingTimeLabel(
                            booking.booking_time
                          )}`
                      )
                      .join(", ")}
                  </p>
                )}

                <div className="booking-calendar-panel">
                  <div className="booking-calendar-navigation">
                    <button
                      type="button"
                      className="booking-calendar-nav-arrow"
                      onClick={() => {
                        const today = new Date();
                        const previousMonth = new Date(
                          historyCalendarDate.getFullYear(),
                          historyCalendarDate.getMonth() - 1,
                          1
                        );
                        const currentMonth = new Date(
                          today.getFullYear(),
                          today.getMonth(),
                          1
                        );

                        if (previousMonth < currentMonth) return;

                        setHistoryCalendarDate(previousMonth);
                        setSelectedHistoryDate(null);
                        setSelectedHistoryTimes([]);
                      }}
                      aria-label="Previous month"
                    >
                      ◀
                    </button>

                    <strong>
                      {historyCalendarDate.toLocaleString("default", {
                        month: "long",
                      })}{" "}
                      {historyCalendarDate.getFullYear()}
                    </strong>

                    <button
                      type="button"
                      className="booking-calendar-nav-arrow"
                      onClick={() =>
                        setHistoryCalendarDate(
                          new Date(
                            historyCalendarDate.getFullYear(),
                            historyCalendarDate.getMonth() + 1,
                            1
                          )
                        )
                      }
                      aria-label="Next month"
                    >
                      ▶
                    </button>
                  </div>

                  <div className="booking-calendar-weekdays">
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                      (day) => (
                        <span key={day}>{day}</span>
                      )
                    )}
                  </div>

                  <div className="booking-calendar-days">
                    {(() => {
                      const year = historyCalendarDate.getFullYear();
                      const month = historyCalendarDate.getMonth();
                      const firstDay = new Date(year, month, 1).getDay();
                      const offset = firstDay === 0 ? 6 : firstDay - 1;
                      const totalDays = new Date(
                        year,
                        month + 1,
                        0
                      ).getDate();

                      const today = new Date();
                      today.setHours(0, 0, 0, 0);

                      return [
                        ...Array.from({ length: offset }, (_, index) => (
                          <div
                            key={`booking-history-empty-${index}`}
                            className="booking-calendar-day booking-calendar-day--blank"
                          />
                        )),
                        ...Array.from(
                          { length: totalDays },
                          (_, index) => {
                            const day = index + 1;
                            const dateKey = `${year}-${String(
                              month + 1
                            ).padStart(2, "0")}-${String(day).padStart(
                              2,
                              "0"
                            )}`;

                            const cellDate = new Date(year, month, day);
                            cellDate.setHours(0, 0, 0, 0);

                            const isPast = cellDate < today;
                            const selected =
                              selectedHistoryDate === dateKey;
                            const dayStatus = getHistoryDayStatus(dateKey);

                            return (
                              <button
                                type="button"
                                key={dateKey}
                                disabled={isPast || bookingAgainSubmitting}
                                className={`booking-calendar-day ${isPast
                                  ? "is-past"
                                  : selected
                                    ? "is-selected"
                                    : dayStatus === "busy"
                                      ? "is-busy-day"
                                      : dayStatus === "partial"
                                        ? "is-partial-day"
                                        : "is-available-day"
                                  }`}
                                onClick={() => {
                                  if (isPast) return;
                                  setSelectedHistoryDate(dateKey);
                                  setSelectedHistoryTimes([]);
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
                                {day}
                              </button>
                            );
                          }
                        ),
                      ];
                    })()}
                  </div>
                </div>

                {selectedHistoryDate && (
                  <div className="booking-slots-section">
                    <h3>
                      Available slots ·{" "}
                      {new Date(
                        selectedHistoryDate + "T00:00:00"
                      ).toLocaleDateString("default", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </h3>
                    <p className="booking-slots-hint">
                      {rescheduleTarget
                        ? "Tap the new slot(s) you'd like to move this booking to — pick just one or as many as you like. Your current slots stay pickable too, and any you don't replace simply keep their original time."
                        : "Tap a slot to select it — you can pick more than one."}
                    </p>

                    <div className="booking-slots-grid">
                      {BUSINESS_HOURS.map((hour) => {
                        // 🆕 A slot this same reschedule request already holds
                        // on this day is never treated as "busy" here — it's
                        // being changed, so it must stay selectable (including
                        // re-selecting it as one of the new slots).
                        const isOwnCurrentSlot = ownHoursOnSelectedDate.includes(Number(hour));
                        const busy =
                          !isOwnCurrentSlot &&
                          (historyAvailabilityMap?.[selectedHistoryDate] || [])
                            .map(Number)
                            .includes(Number(hour));
                        // A slot already held by this same booking is being
                        // moved *away from*, not booked fresh, so the 24-hour
                        // lead-time rule doesn't need to block re-picking it.
                        const withinLeadTime =
                          !isOwnCurrentSlot && isSlotWithinLeadTime(selectedHistoryDate, hour);

                        const selected = selectedHistoryTimes.includes(hour);

                        return (
                          <button
                            type="button"
                            key={hour}
                            disabled={busy || withinLeadTime || bookingAgainSubmitting}
                            onClick={() =>
                              setSelectedHistoryTimes((previous) =>
                                previous.includes(hour)
                                  ? previous.filter((h) => h !== hour)
                                  : [...previous, hour].sort((a, b) => a - b)
                              )
                            }
                            className={`booking-slot-button ${busy ? "is-busy" : ""
                              } ${withinLeadTime ? "is-lead-time-blocked" : ""} ${selected ? "is-selected" : ""
                              } ${isOwnCurrentSlot ? "is-own-current-slot" : ""}`}
                            title={
                              isOwnCurrentSlot
                                ? "One of your current slots for this booking"
                                : withinLeadTime
                                  ? "Bookings must be made at least 24 hours in advance"
                                  : undefined
                            }
                          >
                            {formatHourSlotLabel(hour)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 🆕 "Next section" showing exactly which slot(s) are currently
                  selected, each with its own Remove Slot button — so a
                  customer can see and undo their choice without having to
                  find and re-tap the same button in the grid above. */}
                {selectedHistoryTimes.length > 0 && selectedHistoryDate && (
                  <div className="booking-selected-slots-section">
                    <h3>{rescheduleTarget ? `New Slot${rescheduleSlotsNeeded > 1 ? "s" : ""}` : "Selected Slots"}</h3>
                    <div className="booking-selected-slots-list">
                      {selectedHistoryTimes.map((hour) => (
                        <div className="booking-selected-slot-chip" key={hour}>
                          <span className="booking-selected-slot-chip-label">
                            {formatBookingDateShort(selectedHistoryDate)} ·{" "}
                            {formatHourSlotLabel(hour)}
                          </span>
                          <button
                            type="button"
                            className="booking-selected-slot-remove"
                            disabled={bookingAgainSubmitting}
                            onClick={() =>
                              setSelectedHistoryTimes((previous) =>
                                previous.filter((h) => h !== hour)
                              )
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

                {selectedHistoryTimes.length > 0 && (
                  <button
                    type="button"
                    className="booking-calendar-confirm-btn"
                    onClick={rescheduleTarget ? submitReschedule : submitBookAgain}
                    disabled={bookingAgainSubmitting}
                  >
                    {rescheduleTarget
                      ? (bookingAgainSubmitting
                        ? "Requesting Slot Change..."
                        : `Confirm New Slot${selectedHistoryTimes.length > 1 ? "s" : ""} (${selectedHistoryTimes.length} selected)`)
                      : (bookingAgainSubmitting
                        ? "Creating Booking..."
                        : `Confirm Booking Request (${selectedHistoryTimes.length} slot${selectedHistoryTimes.length > 1 ? "s" : ""
                        })`)}
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {bookingSuccessPopup && (
          <div
            className="booking-success-overlay"
            onClick={() => setBookingSuccessPopup(false)}
          >
            <div
              className="booking-success-popup"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="booking-success-icon">✓</div>
              <h3>Booking Request Sent</h3>
              <p>
                Your booking request has been created successfully.
                <br />
                Status: <strong>Pending</strong>.
              </p>
              <button
                type="button"
                onClick={() => setBookingSuccessPopup(false)}
              >
                OK
              </button>
            </div>
          </div>
        )}

        {/* ============================
            QUICK ACTION
        ============================ */}

        <div className="quick-actions">
          <div className="action-buttons">
            <button
              type="button"
              className="action-btn"
              onClick={() =>
                setShowSupport(true)
              }
            >
              Contact Support
            </button>

            <button
              type="button"
              className="logout-btn"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>

          {viewingBookingRequest && (() => {
            // 🆕 Re-derive from the live bookingRequests state (keyed by
            // groupKey) every render instead of a frozen snapshot taken when
            // the modal opened, so an accept/reject/reschedule that lands
            // while this popup is open shows up immediately instead of the
            // stale data it had at open-time.
            const group = bookingRequests.find((g) => g.groupKey === viewingBookingRequest);
            if (!group) return null;
            const firstBooking = group.bookings[0];
            const statuses = new Set(group.bookings.map((b) => b.booking_status));
            const commonStatus = statuses.size === 1 ? [...statuses][0] : "mixed";
            const STATUS_LABELS = {
              pending: "Pending",
              confirmed: "Confirmed",
              rejected: "Rejected",
              cancelled: "Cancelled",
              completed: "Completed",
              mixed: "Mixed",
            };
            const rejectionReason =
              commonStatus === "rejected"
                ? (group.bookings.find((b) => b.rejection_reason)?.rejection_reason || "")
                : "";
            const uniqueDates = [...new Set(group.bookings.map((b) => b.booking_date))];
            const hasSingleDate = uniqueDates.length <= 1;

            return (
              <div
                className="booking-request-details-modal-overlay"
                onClick={() => setViewingBookingRequest(null)}
              >
                <div
                  className="booking-request-details-card"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="close-btn"
                    onClick={() => setViewingBookingRequest(null)}
                  >
                    ✕
                  </button>

                  <h2>Booking Request Details</h2>

                  <div className="booking-request-details-grid">
                    <div className="booking-request-details-field">
                      <span className="booking-request-details-label">Service</span>
                      <span className="booking-request-details-value">
                        {firstBooking.service_name || firstBooking.custom_service_title || "Service"}
                      </span>
                    </div>
                    <div className="booking-request-details-field">
                      <span className="booking-request-details-label">Provider</span>
                      <span className="booking-request-details-value">
                        {firstBooking.provider_name || "Provider"}
                      </span>
                    </div>
                    <div className="booking-request-details-field">
                      <span className="booking-request-details-label">Date</span>
                      <span className="booking-request-details-value">
                        {hasSingleDate ? formatBookingDateLabel(uniqueDates[0]) : "Multiple dates"}
                      </span>
                    </div>
                    <div className="booking-request-details-field">
                      <span className="booking-request-details-label">Status</span>
                      <span className={`my-booking-request-status status-${commonStatus}`}>
                        {STATUS_LABELS[commonStatus] || commonStatus}
                      </span>
                    </div>
                    {firstBooking.created_at && (
                      <div className="booking-request-details-field">
                        <span className="booking-request-details-label">Requested On</span>
                        <span className="booking-request-details-value">
                          {formatFullDateTimeLabel(firstBooking.created_at)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="booking-request-details-slots-section">
                    <span className="booking-request-details-label">Time Slot(s)</span>
                    <div className="booking-request-details-slot-chips">
                      {group.bookings.map((booking, idx) => (
                        <span className="my-booking-request-slot-chip" key={booking.id ?? idx}>
                          {hasSingleDate
                            ? formatBookingTimeLabel(booking.booking_time)
                            : `${formatBookingDateShort(booking.booking_date)} · ${formatBookingTimeLabel(booking.booking_time)}`}
                        </span>
                      ))}
                    </div>
                  </div>

                  {rejectionReason && (
                    <div className="booking-request-details-field" style={{ marginTop: "12px" }}>
                      <span className="booking-request-details-label">Provider's Reason</span>
                      <p className="my-booking-request-rejection-note">
                        {rejectionReason}
                      </p>
                    </div>
                  )}

                  {group.bookings.find((b) => b.reschedule_status === "pending") && (() => {
                    const pending = group.bookings.find((b) => b.reschedule_status === "pending");
                    return (
                      <div className="booking-request-details-field" style={{ marginTop: "12px" }}>
                        <span className="booking-request-details-label">Slot Change Requested</span>
                        <p className="my-booking-request-reschedule-note">
                          {formatBookingDateLabel(pending.reschedule_requested_date)} at{" "}
                          {formatBookingTimeLabel(pending.reschedule_requested_time)} — waiting for the
                          provider's approval.
                        </p>
                      </div>
                    );
                  })()}

                  {(firstBooking.provider_phone || firstBooking.provider_email) && (
                    <div className="booking-request-details-field" style={{ marginTop: "12px" }}>
                      <span className="booking-request-details-label">Contact Provider</span>
                      <div className="enquiry-contact-actions" aria-label="Contact provider">
                        {firstBooking.provider_phone && (
                          <>
                            <button
                              type="button"
                              className="enquiry-contact-btn whatsapp-contact-btn"
                              onClick={() => openWhatsAppWithPhone(firstBooking.provider_phone)}
                              aria-label={`Open WhatsApp for ${firstBooking.provider_name || "provider"}`}
                              title="WhatsApp provider"
                            >
                              <FaWhatsapp />
                            </button>
                            <a
                              className="enquiry-contact-btn phone-contact-btn"
                              href={`tel:${firstBooking.provider_phone}`}
                              aria-label={`Call ${firstBooking.provider_name || "provider"}`}
                              title="Call provider"
                            >
                              <FaPhoneAlt />
                            </a>
                          </>
                        )}
                        {/* 🆕 Email contact option, alongside WhatsApp/Call */}
                        {firstBooking.provider_email && (
                          <a
                            className="enquiry-contact-btn email-contact-btn"
                            href={`mailto:${firstBooking.provider_email}`}
                            aria-label={`Email ${firstBooking.provider_name || "provider"}`}
                            title="Email provider"
                          >
                            <FaEnvelope />
                          </a>
                        )}
                      </div>
                    </div>
                  )}

                  {firstBooking.provider_id && firstBooking.service_id && (
                    <button
                      type="button"
                      className="visit-service-profile-btn"
                      onClick={() => {
                        setViewingBookingRequest(null);
                        openProviderProfile({
                          provider_id: firstBooking.provider_id,
                          service_id: firstBooking.service_id,
                        });
                      }}
                    >
                      Visit Service Profile
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {showSupport && (
            <div className="support-modal">
              <div className="support-card">
                <button
                  type="button"
                  className="close-btn"
                  onClick={() =>
                    setShowSupport(false)
                  }
                >
                  ✕
                </button>

                <h2>Customer Support</h2>

                <p>
                  Our team is happy to assist you.
                </p>

                <div className="support-item">
                  <strong>Support Email</strong>
                  <span>
                    support@naribazar.in
                  </span>
                </div>

                <div className="support-item">
                  <strong>
                    Business Enquiries
                  </strong>
                  <span>
                    info@naribazar.in
                  </span>
                </div>

                <div className="support-item">
                  <strong>Customer Care</strong>
                  <span>
                    +91 9490594867
                  </span>
                </div>

                <div className="support-item">
                  <strong>
                    Corporate Office
                  </strong>

                  <span>
                    8th Floor, Vaishnavi&apos;s
                    Cynosure,
                    <br />
                    2-48/5/6,
                    <br />
                    Gachibowli Road, Opp. RTTC,
                    <br />
                    Telecom Nagar, Hyderabad,
                    <br />
                    Telangana - 500032
                  </span>
                </div>
              </div>
            </div>
          )}

          {showProfileView && (
            <div className="profile-view-modal">
              <div className="profile-view-card">
                <button
                  type="button"
                  className="close-btn"
                  onClick={() =>
                    setShowProfileView(false)
                  }
                >
                  ✕
                </button>

                <div className="profile-view-avatar">
                  {profileImagePreview ? (
                    <img
                      src={profileImagePreview}
                      alt={`${user.full_name || "User"} profile`}
                    />
                  ) : (
                    avatarLetter
                  )}
                </div>

                <h2>{user.full_name || "Your Profile"}</h2>

                <div className="profile-view-details">
                  <div className="profile-view-item">
                    <strong>Email</strong>
                    <span>{user.email || "—"}</span>
                  </div>

                  <div className="profile-view-item">
                    <strong>Phone</strong>
                    <span>{user.phone || "—"}</span>
                  </div>

                  <div className="profile-view-item">
                    <strong>City</strong>
                    <span>{user.city || "—"}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {showPhotoViewer && profileImagePreview && (
          <div
            className="photo-viewer-overlay"
            onClick={() => setShowPhotoViewer(false)}
          >
            <button
              type="button"
              className="photo-viewer-close"
              onClick={() => setShowPhotoViewer(false)}
              aria-label="Close"
            >
              ✕
            </button>

            <img
              src={profileImagePreview}
              alt={`${user.full_name || "User"} profile`}
              className="photo-viewer-image"
              onClick={(event) => event.stopPropagation()}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default UserDashboard;