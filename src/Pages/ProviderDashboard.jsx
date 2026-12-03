import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  FaWhatsapp, FaPhoneAlt, FaEnvelope, FaHourglassHalf, FaCheckCircle, FaCheckDouble,
  FaTimesCircle, FaCheck, FaTrash, FaBan, FaEye,
  FaThLarge, FaConciergeBell, FaCalendarCheck, FaComments, FaInbox,
  FaRegCalendarAlt, FaUserCircle, FaCog, FaTimes, FaChevronLeft, FaChevronRight,
  FaStar, FaShieldAlt, FaPlus, FaPen, FaUser, FaMapMarkerAlt, FaMobileAlt, FaMapPin, FaSignOutAlt
} from 'react-icons/fa';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import ChatPanel from '../Components/chat/ChatPanel';
import { showToast } from '../Components/Toast/toastBus';
import nbWatermark from '../assets/nb-logo.jpeg';             // NariBazar logo background for Messages
import nbHeroBanner from '../assets/nb-hero-banner.png';     // woman illustration + "Your Skills Create Opportunities"
import nbLeafSprig from '../assets/nb-leaf-sprig.png';       // reusable leaf decoration
import nbProfileFrame from '../assets/nb-profile-frame.png';
import './ProviderDashboard.css';                   // 👉 background artwork is referenced from the CSS

// --- 🇮🇳 IST (Indian Standard Time) helper ---
// Returns today's date as a "YYYY-MM-DD" string computed from real IST (Asia/Kolkata),
// independent of the device/browser's local timezone.
const getISTTodayDateString = () => {
  const istNow = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const y = istNow.getFullYear();
  const m = String(istNow.getMonth() + 1).padStart(2, "0");
  const d = String(istNow.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// --- Format a backend (UTC) timestamp as an IST date + time, e.g.
// "5 October 2026, 3:45 PM IST". The API sends naive UTC datetimes, so a
// missing timezone is treated as UTC before converting.
const formatISTDateTime = (value) => {
  if (!value) return '';
  const raw = String(value);
  const iso = /(Z|[+-]\d{2}:?\d{2})$/.test(raw) ? raw : `${raw}Z`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const datePart = date.toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
  const timePart = date
    .toLocaleTimeString('en-IN', {
      hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata',
    })
    .toUpperCase();
  return `${datePart}, ${timePart} IST`;
};

// Contact details shown when an account has been deleted by the admin.
const ADMIN_CONTACT_DETAILS = {
  phone: '+91 94905 94867',
  whatsapp: '+91 94905 94867',
  emails: ['info@naribazar.in', 'support@naribazar.in'],
  address: "8th Floor, Vaishnavi's Cynosure, Gachibowli Road, Hyderabad, Telangana - 500032",
};

// Redirection targets for each contact row in the deleted-account notice.
const ADMIN_CONTACT_LINKS = {
  phone: `tel:${ADMIN_CONTACT_DETAILS.phone.replace(/\s/g, '')}`,
  whatsapp: `https://wa.me/${ADMIN_CONTACT_DETAILS.whatsapp.replace(/\D/g, '')}`,
  address: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADMIN_CONTACT_DETAILS.address)}`,
};

// --- Stable client-side ids for brand-new (not-yet-saved) sub-offer rows ---
let clientOfferIdCounter = 0;
const generateClientOfferId = () => {
  clientOfferIdCounter += 1;
  return `new-${Date.now()}-${clientOfferIdCounter}`;
};

// Keep Provider Dashboard service subcategories exactly aligned with Explore.
// The provider first chooses a category, then only the subcategories belonging
// to that category are shown for selection.
const EXPLORE_SUBCATEGORY_MAP = {
  "Beauty & Wellness": [
    "Home parlour",
    "Threading",
    "Waxing",
    "Facials",
    "Skincare",
  ],
  "Mehendi & Bridal": [
    "Bridal mehndi",
    "Party mehndi",
    "Arabic designs",
  ],
  "Tailoring & Fashion": [
    "Blouse stitching",
    "Alterations",
    "Custom clothing",
  ],
  "Food & Catering": [
    "Tiffin services",
    "Homemade pickles",
    "Catering for events",
  ],
  "Education & Tutoring": [
    "School subject tuition",
    "Spoken English",
    "Computer basics",
  ],
  "Yoga & Fitness": [
    "Home yoga sessions",
    "Diet counselling",
    "Aerobics",
  ],
  "Home Services": [
    "Cleaning",
    "Cooking",
    "Babysitting",
    "Elderly care",
  ],
  "Arts & Crafts": [
    "Handmade jewellery",
    "Pottery",
    "Painting classes",
  ],
  "Hospitality": [
    "Elderly Care & Assistance",
    "Guest/Visitor Assistance",
    "Home Hospitality Assistance",
  ],
};

const getExploreSubcategories = (categoryName) => {
  const key = Object.keys(EXPLORE_SUBCATEGORY_MAP).find(
    (name) => name.trim().toLowerCase() === String(categoryName || "").trim().toLowerCase()
  );

  return key ? EXPLORE_SUBCATEGORY_MAP[key] : [];
};

// --- Top taskbar sections. Each id maps to a real section rendered below. ---
const DASHBOARD_SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', icon: <FaThLarge /> },
  { id: 'services', label: 'My Services', icon: <FaConciergeBell /> },
  { id: 'bookings', label: 'My Bookings', icon: <FaCalendarCheck /> },
  { id: 'messages', label: 'Messages', icon: <FaComments /> },
  { id: 'enquiries', label: 'Enquiries', icon: <FaInbox /> },
  { id: 'availability', label: 'Availability', icon: <FaRegCalendarAlt /> },
  { id: 'profile', label: 'My Profile', icon: <FaUserCircle /> },
  { id: 'settings', label: 'Settings', icon: <FaCog /> },
];

function ProviderDashboard() {
  const navigate = useNavigate();
  const location = useLocation();

  // Keep provider approval status strictly synchronized with the backend.
  const normalizeProviderStatus = (value) => {
    const normalized = String(value || "").trim().toLowerCase();
    if (normalized === "approved") return "approved";
    if (normalized === "rejected") return "rejected";
    return "pending";
  };

  const extractProviderPayload = (response) =>
    response?.data?.provider ??
    response?.data?.data ??
    response?.data ??
    {};

  // Keep one canonical provider id throughout the dashboard. Older login
  // data can leave a stale provider_id value in localStorage, so also check
  // the stored provider object before using the legacy fallback.
  const getLoggedInProviderId = () => {
    try {
      const storedProvider = JSON.parse(
        localStorage.getItem("provider") || "null"
      );

      const rawProviderId =
        storedProvider?.id ??
        storedProvider?.provider_id ??
        localStorage.getItem("provider_id") ??
        null;

      const numericProviderId = Number(rawProviderId);

      return Number.isFinite(numericProviderId) && numericProviderId > 0
        ? numericProviderId
        : null;
    } catch (error) {
      console.error("Unable to read logged-in provider:", error);
      return null;
    }
  };

  // --- 1. Core Profile Details State Stack ---
  const [profileForm, setProfileForm] = useState({
    id: null,
    full_name: "",
    phone: "",
    email: "",
    city: "",
    pin_code: "",
    category_id: null,
    bio: "",
    service_description: "",
    id_document_url: "",
    status: "pending",
    rejection_reason: "",
    is_available: true
  });
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [tempProfileForm, setTempProfileForm] = useState({});
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isEmailChangeNoticeOpen, setIsEmailChangeNoticeOpen] = useState(false);
  const [isPhoneChangeNoticeOpen, setIsPhoneChangeNoticeOpen] = useState(false);

  // --- NEW UI STATE (presentation only) ---
  // Which taskbar section is currently spotlighted. "dashboard" = normal view.
  const [activeSection, setActiveSection] = useState('dashboard');
  useEffect(() => {
    const openSection = location.state?.openSection;

    if (!openSection) return;

    if (openSection === "bookings") {
      setActiveSection("bookings");

      window.setTimeout(() => {
        sectionRefs.current.bookings?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }, 100);
    }

    navigate(location.pathname, {
      replace: true,
      state: {},
    });
  }, [location.state, location.pathname, navigate]);
  const sectionRefs = useRef({});
  const servicesScrollerRef = useRef(null);
  const bookingsScrollerRef = useRef(null);
  const allBookingsScrollerRef = useRef(null);
  // "View All" bookings popup.
  const [isAllBookingsModalOpen, setIsAllBookingsModalOpen] = useState(false);
  // The hero avatar hides itself if a stored photo URL 404s, so a dead link
  // never renders as a broken-image icon.
  const [hasAvatarError, setHasAvatarError] = useState(false);

  // --- 2. Dynamic Repositories Data Arrays ---
  const [services, setServices] = useState([]);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isEditingService, setIsEditingService] = useState(false);
  const [activeServiceId, setActiveServiceId] = useState(null);
  // Clicking a service card opens its full details in a centered popup.
  const [isServiceMoreModalOpen, setIsServiceMoreModalOpen] = useState(false);
  const [moreService, setMoreService] = useState(null);

  // Enquiries are navigated service-group first.
  const [enquiryView, setEnquiryView] = useState("groups"); // groups | all | details
  const [selectedEnquiryService, setSelectedEnquiryService] = useState(null);
  const [locallyReadEnquiryIds, setLocallyReadEnquiryIds] = useState(() => {
    try {
      const providerId = getLoggedInProviderId();
      const saved = localStorage.getItem(
        `nb_provider_read_enquiries_${providerId}`
      );

      return new Set(JSON.parse(saved || "[]"));
    } catch (error) {
      return new Set();
    }
  });

  // Manage Services filter tabs.
  const [serviceStatusFilter, setServiceStatusFilter] = useState("all");

  const [dbCategoriesList, setDbCategoriesList] = useState([]);
  const [categoriesFull, setCategoriesFull] = useState([]);

  // Subcategories are loaded from the backend for the currently selected category.
  const [subcategoriesList, setSubcategoriesList] = useState([]);
  const [modalSubcategoryId, setModalSubcategoryId] = useState("");
  const [modalSubcategoryNames, setModalSubcategoryNames] = useState([]);
  const [isModalSubcategoryDropdownOpen, setIsModalSubcategoryDropdownOpen] = useState(false);

  // "Add manually" support, same behaviour (and same storage key) as the
  // Register page so custom sub-categories are shared between both screens.
  const [customSubcategories, setCustomSubcategories] = useState(() => {
    try {
      const saved = localStorage.getItem("naribazar_custom_subcategories");
      const parsed = saved ? JSON.parse(saved) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      console.error("Failed to load custom sub-categories:", error);
      return {};
    }
  });
  const [showAddSubcategoryInput, setShowAddSubcategoryInput] = useState(false);
  const [newSubcategoryText, setNewSubcategoryText] = useState('');
  const [activeSubcategoryIndex, setActiveSubcategoryIndex] = useState(0);

  // Form Field Trackers
  const [modalServiceName, setModalServiceName] = useState('');
  const [modalServiceBio, setModalServiceBio] = useState('');
  const [modalServiceExperience, setModalServiceExperience] = useState('');
  const [modalCustomServiceTitle, setModalCustomServiceTitle] = useState('');
  const [modalServiceProfileImage, setModalServiceProfileImage] = useState('');
  // Per-service availability, optional certificate images and preserved service mode.
  const [modalIsAvailable, setModalIsAvailable] = useState(true);
  const [modalServiceCertificates, setModalServiceCertificates] = useState([]);
  const [modalCertificateFileNames, setModalCertificateFileNames] = useState({});
  const [modalServiceMode, setModalServiceMode] = useState(null);
  const [isServiceCertUploading, setIsServiceCertUploading] = useState(false);
  const [isProfileCategoryOthersVisible, setIsProfileCategoryOthersVisible] = useState(false);
  const [profileCustomCategoryValue, setProfileCustomCategoryValue] = useState('');

  // Singleton Portfolio Repositories
  const [modalPortfolioUrlInput, setModalPortfolioUrlInput] = useState('');
  const [modalPortfolioImages, setModalPortfolioImages] = useState([]);
  const [modalNewPortfolioUrls, setModalNewPortfolioUrls] = useState([]);
  const [modalOriginalPortfolioRecords, setModalOriginalPortfolioRecords] = useState([]);

  // --- 3. Dynamic Sub-Offers Matrix Configurations ---
  const [modalOffers, setModalOffers] = useState([
    { id: generateClientOfferId(), offer_name: '', price_min: '', price_max: '' }
  ]);
  const [isSavingService, setIsSavingService] = useState(false);

  // --- 4. Customer Enquiries + Bookings ---
  const [enquiries, setEnquiries] = useState([]);
  const [providerBookings, setProviderBookings] = useState([]);
  const [providerBookingsLoading, setProviderBookingsLoading] = useState(false);
  const BOOKING_VISIBLE_LIMIT = 4;
  const [bookingActionId, setBookingActionId] = useState(null);
  const [bookingDeletingId, setBookingDeletingId] = useState(null);
  const [rejectingGroupKey, setRejectingGroupKey] = useState(null);
  const [rejectReasonDraft, setRejectReasonDraft] = useState('');
  const [bookingRejectingId, setBookingRejectingId] = useState(null);
  const [viewingBookingGroup, setViewingBookingGroup] = useState(null);
  const [viewingRejectionGroup, setViewingRejectionGroup] = useState(null);
  const [recentlyUpdatedProviderGroupKeys, setRecentlyUpdatedProviderGroupKeys] = useState(() => new Set());
  const [reschedulingBookingId, setReschedulingBookingId] = useState(null);

  const getBookingActivityTimestamp = (booking) => {
    const stamp = booking?.updated_at || booking?.created_at;
    const time = new Date(stamp || 0).getTime();
    return Number.isNaN(time) ? 0 : time;
  };

  const groupedProviderBookings = useMemo(() => {
    const groups = new Map();

    providerBookings.forEach((booking) => {
      const groupKey = booking.booking_group_id || `single-${booking.id}`;
      if (!groups.has(groupKey)) {
        groups.set(groupKey, {
          groupKey,
          groupId: booking.booking_group_id || null,
          bookings: [],
        });
      }
      groups.get(groupKey).bookings.push(booking);
    });

    return Array.from(groups.values())
      .map((group) => ({
        ...group,
        bookings: group.bookings.sort((a, b) =>
          String(a.booking_time).localeCompare(String(b.booking_time))
        ),
      }))
      .sort((a, b) => {
        const aLatest = Math.max(...a.bookings.map(getBookingActivityTimestamp));
        const bLatest = Math.max(...b.bookings.map(getBookingActivityTimestamp));
        return bLatest - aLatest;
      });
  }, [providerBookings]);

  const bookedHoursFromBookings = useMemo(() => {
    const map = {};
    providerBookings.forEach((booking) => {
      const status = String(booking.booking_status || "").toLowerCase();
      if (status !== "pending" && status !== "confirmed") return;
      if (!booking.booking_date || !booking.booking_time) return;

      const hour = parseInt(String(booking.booking_time).slice(0, 2), 10);
      if (Number.isNaN(hour)) return;

      const existing = map[booking.booking_date] || [];
      if (!existing.includes(hour)) {
        map[booking.booking_date] = [...existing, hour].sort((a, b) => a - b);
      }
    });
    return map;
  }, [providerBookings]);

  // --- 5. Calendar Parameters ---
  const BUSINESS_HOURS = Array.from({ length: 12 }, (_, i) => i * 2);
  const formatHourSlotLabel = (h) => {
    const toClock = (hr) => {
      const normalized = hr % 24;
      const period = normalized >= 12 ? "PM" : "AM";
      const display = normalized % 12 === 0 ? 12 : normalized % 12;
      return `${display}:00 ${period}`;
    };
    return `${toClock(h)} - ${toClock(h + 2)}`;
  };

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

  const formatBookingDateLabel = (rawDate) => {
    if (!rawDate) return "—";
    const dateOnly = String(rawDate).slice(0, 10);
    const [year, month, day] = dateOnly.split("-").map(Number);
    if (!year || !month || !day) return String(rawDate);
    const date = new Date(year, month - 1, day);
    if (Number.isNaN(date.getTime())) return String(rawDate);
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  };

  const formatBookingDateShort = (rawDate) => {
    if (!rawDate) return "—";
    const dateOnly = String(rawDate).slice(0, 10);
    const [year, month, day] = dateOnly.split("-").map(Number);
    if (!year || !month || !day) return String(rawDate);
    const date = new Date(year, month - 1, day);
    if (Number.isNaN(date.getTime())) return String(rawDate);
    return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };

  const formatFullDateTimeLabel = (rawTimestamp) => {
    if (!rawTimestamp) return "—";
    const date = new Date(rawTimestamp);
    if (Number.isNaN(date.getTime())) return String(rawTimestamp);
    const datePart = date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    const timePart = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    return `${datePart}, ${timePart}`;
  };

  // 📅 Provider-specific calendar availability (local) + backend-derived busy hours.
  const [busyHoursMap, setBusyHoursMap] = useState({});
  const [backendBusyHoursMap, setBackendBusyHoursMap] = useState({});

  const loadBackendAvailability = async (providerId = profileForm.id) => {
    if (!providerId) return;
    try {
      const res = await api.get(`/availability/provider/${Number(providerId)}`);
      setBackendBusyHoursMap(res.data?.data || {});
    } catch (error) {
      console.error("Failed to load provider availability:", error);
    }
  };

  const getAvailabilityStorageKey = (providerId = profileForm.id) =>
    providerId ? `naaribazar_provider_availability_${providerId}` : null;

  const getLegacyAvailabilityStorageKey = (providerId = profileForm.id) =>
    providerId ? `naribazar_provider_availability_${providerId}` : null;

  const saveAvailabilityMap = async (nextMap) => {
    const storageKey = getAvailabilityStorageKey();
    if (!storageKey) return;

    try {
      localStorage.setItem(storageKey, JSON.stringify(nextMap));
      window.dispatchEvent(
        new CustomEvent("naaribazar-availability-updated", {
          detail: { providerId: Number(profileForm.id), map: nextMap },
        })
      );
    } catch (error) {
      console.error("Failed to save calendar availability locally:", error);
    }

    if (profileForm.id) {
      try {
        await api.put(`/availability/provider/${profileForm.id}`, {
          busy_hours: nextMap,
        });
      } catch (err) {
        console.error("Failed to sync availability to server:", err);
      }
    }
  };

  useEffect(() => {
    if (!profileForm.id) return;

    const storageKey = getAvailabilityStorageKey(profileForm.id);
    const legacyStorageKey = getLegacyAvailabilityStorageKey(profileForm.id);

    try {
      const canonicalSaved = localStorage.getItem(storageKey);
      const legacySaved = localStorage.getItem(legacyStorageKey);
      const saved = canonicalSaved || legacySaved;

      if (!saved) {
        setBusyHoursMap({});
        return;
      }

      const parsed = JSON.parse(saved);
      const normalized =
        parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};

      setBusyHoursMap(normalized);

      if (!canonicalSaved && legacySaved) {
        localStorage.setItem(storageKey, JSON.stringify(normalized));
      }
    } catch (error) {
      console.error("Failed to load saved calendar availability:", error);
      setBusyHoursMap({});
    }
  }, [profileForm.id]);

  useEffect(() => {
    if (!profileForm.id) return undefined;

    const storageKey = getAvailabilityStorageKey(profileForm.id);
    const legacyStorageKey = getLegacyAvailabilityStorageKey(profileForm.id);

    const handleStorageChange = (event) => {
      if (event.key !== storageKey && event.key !== legacyStorageKey) return;

      try {
        const parsed = event.newValue ? JSON.parse(event.newValue) : {};
        setBusyHoursMap(
          parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}
        );
      } catch (error) {
        console.error("Failed to sync availability from another tab:", error);
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [profileForm.id]);

  const [selectedEditDate, setSelectedEditDate] = useState(null);
  // Unsaved slot edits for the date open in the hourly editor: { date, hours }.
  // Nothing is written to busyHoursMap / localStorage until "Done" is clicked.
  const [hourlyDraft, setHourlyDraft] = useState(null);
  // The date heading in the slot editor toggles an in-popup calendar view.
  const [isHourlyCalendarOpen, setIsHourlyCalendarOpen] = useState(false);
  const [hourlyCalendarMonth, setHourlyCalendarMonth] = useState(() => new Date());

  const [currentCalendarMonth, setCurrentCalendarMonth] = useState(() => {
    const [y, m] = getISTTodayDateString().split("-");
    return new Date(Number(y), Number(m) - 1, 1);
  });
  const [isDeleteAccountModalOpen, setIsDeleteAccountModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  // Set when the admin has deleted this provider's account (15-day recovery window).
  const [adminDeletionNotice, setAdminDeletionNotice] = useState(null);
  // =========================================================
  // LOCK PAGE SCROLL WHEN DELETE / LOGOUT MODAL IS OPEN
  // =========================================================
    // =========================================================
  // LOCK PAGE SCROLL WHEN ANY FULL-SCREEN MODAL IS OPEN
  // =========================================================
  useEffect(() => {
    const isAnyModalOpen =
      isDeleteAccountModalOpen ||
      isLogoutModalOpen ||
      rejectingGroupKey !== null ||
      viewingBookingGroup !== null ||
      viewingRejectionGroup !== null;

    if (!isAnyModalOpen) {
      return;
    }

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [
    isDeleteAccountModalOpen,
    isLogoutModalOpen,
    rejectingGroupKey,
    viewingBookingGroup,
    viewingRejectionGroup
  ]);
  const [, forceIstClockTick] = useState(0);

  useEffect(() => {
    let lastSeenISTDate = getISTTodayDateString();
    const intervalId = setInterval(() => {
      const nowISTDate = getISTTodayDateString();
      if (nowISTDate !== lastSeenISTDate) {
        lastSeenISTDate = nowISTDate;
        forceIstClockTick((tick) => tick + 1);
      }
    }, 60 * 1000);
    return () => clearInterval(intervalId);
  }, []);

  // --- Auth Guard + Real Profile Fetch ---
  useEffect(() => {
    const role = localStorage.getItem('role');
    const providerId = getLoggedInProviderId();

    if (role !== 'provider' || !providerId) {
      showToast('Please login as a service provider to view your dashboard.', 'warning');
      navigate('/login');
      return;
    }

    setIsProfileLoading(true);
    api.get(`/providers/${providerId}`)
      .then(res => {
        const providerData = extractProviderPayload(res);

        const canonicalProviderId =
          providerData?.id ??
          providerData?.provider_id ??
          providerId;

        if (canonicalProviderId) {
          localStorage.setItem("provider_id", String(canonicalProviderId));
        }

        setProfileForm(prev => ({
          ...prev,
          ...providerData,
          status: normalizeProviderStatus(providerData.status),
          rejection_reason:
            normalizeProviderStatus(providerData.status) === "rejected"
              ? (providerData.rejection_reason || "")
              : "",
        }));
      })
      .catch(err => {
        console.error('Failed to load provider profile:', err);

        const redirectToLogin = () => {
          showToast('Could not load your profile. Please login again.', 'error');
          navigate('/login');
        };

        // A deleted account is hidden from the normal profile endpoint (404).
        // Check the account endpoint so we can tell the provider why.
        if (err?.response?.status !== 404) {
          redirectToLogin();
          return;
        }

        return api.get(`/providers/account/${providerId}`)
          .then(accountRes => {
            const account = accountRes?.data?.data ?? accountRes?.data ?? {};
            if (account.deletion_requested_at) {
              setAdminDeletionNotice({
                deletedAt: account.deletion_requested_at,
                recoverUntil: account.permanent_delete_at,
              });
            } else {
              redirectToLogin();
            }
          })
          .catch(accountErr => {
            console.error('Failed to check account status:', accountErr);
            redirectToLogin();
          });
      })
      .finally(() => setIsProfileLoading(false));
  }, [navigate]);

  // --- Categories ---
  const loadCategories = () => {
    return api.get('/categories/')
      .then(res => {
        const responseData = res.data;
        const categoryData = Array.isArray(responseData)
          ? responseData
          : Array.isArray(responseData?.data)
            ? responseData.data
            : Array.isArray(responseData?.categories)
              ? responseData.categories
              : Array.isArray(responseData?.items)
                ? responseData.items
                : Array.isArray(responseData?.results)
                  ? responseData.results
                  : Array.isArray(responseData?.data?.categories)
                    ? responseData.data.categories
                    : [];

        const normalizedCategories = categoryData
          .map((category) => ({
            ...category,
            id: category.id ?? category.category_id,
            name: String(
              category.name ?? category.category_name ?? category.title ?? ''
            ).trim(),
          }))
          .filter((category) => category.id != null && category.name)
          .filter((category, index, list) =>
            list.findIndex(
              (item) =>
                String(item.id) === String(category.id) ||
                item.name.toLowerCase() === category.name.toLowerCase()
            ) === index
          );

        setCategoriesFull(normalizedCategories);
        setDbCategoriesList(normalizedCategories.map((category) => category.name));
      })
      .catch(err => {
        console.error('Failed to load categories:', err);
      });
  };

  useEffect(() => {
    loadCategories();
  }, []);

  // Close the service subcategory picker when the user clicks outside it.
  useEffect(() => {
    const handleOutsideSubcategoryClick = (event) => {
      if (!event.target.closest(".dashboard-subcategory-picker")) {
        setIsModalSubcategoryDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideSubcategoryClick);
    return () => document.removeEventListener("mousedown", handleOutsideSubcategoryClick);
  }, []);

  // Persist provider-added sub-categories so they appear again next time.
  useEffect(() => {
    try {
      localStorage.setItem(
        "naribazar_custom_subcategories",
        JSON.stringify(customSubcategories)
      );
    } catch (error) {
      console.error("Failed to save custom sub-categories:", error);
    }
  }, [customSubcategories]);

  const loadSubcategoriesForCategory = async (categoryId) => {
    if (!categoryId) {
      setSubcategoriesList([]);
      return [];
    }

    try {
      const response = await api.get(`/subcategories/category/${categoryId}`);
      const rows = Array.isArray(response.data)
        ? response.data
        : (response.data?.data || []);

      setSubcategoriesList(rows);
      return rows;
    } catch (error) {
      console.error("Failed to load subcategories:", error);
      setSubcategoriesList([]);
      return [];
    }
  };

  const normalizeAvailabilityFlag = (value, fallback = true) => {
    if (value === true || value === 1 || value === "1") return true;
    if (value === false || value === 0 || value === "0") return false;
    return fallback;
  };

  const loadServices = (providerId) => {
    api.get(`/services/provider/${providerId}`)
      .then(async (res) => {
        const rawServices = res.data;
        const withPortfolios = await Promise.all(
          rawServices.map(async (svc) => {
            try {
              const [portRes, offersRes, reviewsRes] = await Promise.all([
                api.get(`/portfolio/service/${svc.id}`),
                api.get(`/offers/service/${svc.id}`),
                api.get(`/reviews/service/${svc.id}`),
              ]);

              const reviewsPayload = reviewsRes.data?.data || [];

              return {
                ...svc,
                is_item_available: normalizeAvailabilityFlag(svc.is_item_available, true),
                portfolio_images: (portRes.data?.data || []).map((item) => item.image_url),
                portfolio_records: portRes.data?.data || [],
                offers: Array.isArray(offersRes.data?.data ?? offersRes.data)
                  ? (offersRes.data?.data ?? offersRes.data)
                  : [],
                reviews: Array.isArray(reviewsPayload) ? reviewsPayload : [],
                review_summary: {
                  average_rating: Number(reviewsRes.data?.summary?.average_rating || 0),
                  total_reviews: Number(reviewsRes.data?.summary?.total_reviews || 0),
                },
              };
            } catch (err) {
              console.error(`Failed to load portfolio/offers for service ${svc.id}:`, err);
              return {
                ...svc,
                is_item_available: normalizeAvailabilityFlag(svc.is_item_available, true),
                portfolio_images: [],
                portfolio_records: [],
                offers: [],
                reviews: [],
                review_summary: { average_rating: 0, total_reviews: 0 },
              };
            }
          })
        );
        setServices(withPortfolios);
      })
      .catch(err => console.error('Failed to load services:', err));
  };

  const getSeenProviderBookingMap = (providerId) => {
    try {
      return JSON.parse(localStorage.getItem(`nb_provider_booking_seen_${providerId}`) || "{}");
    } catch (error) {
      return {};
    }
  };

  const saveSeenProviderBookingMap = (providerId, map) => {
    try {
      localStorage.setItem(`nb_provider_booking_seen_${providerId}`, JSON.stringify(map));
    } catch (error) {
      // storage unavailable — notifications simply aren't de-duplicated
    }
  };

  const notifyProviderBookingChanges = (providerId, rows) => {
    const seenMap = getSeenProviderBookingMap(providerId);
    const nextSeenMap = { ...seenMap };
    const updatedGroupKeys = new Set();

    rows.forEach((booking) => {
      const bookingId = booking.id ?? booking.booking_id;
      if (bookingId === undefined || bookingId === null) return;
      const key = String(bookingId);

      const status = String(booking.booking_status || "").trim().toLowerCase();
      const rescheduleStatus = String(booking.reschedule_status || "").trim().toLowerCase();
      const fingerprint = `${status}|${rescheduleStatus}`;

      const previous = seenMap[key];
      nextSeenMap[key] = fingerprint;

      const groupKey = booking.booking_group_id || `single-${bookingId}`;
      const serviceLabel = booking.service_name || "A service";
      const customerLabel = booking.customer_name || "a customer";
      const dateLabel = formatBookingDateLabel(booking.booking_date);
      const timeLabel = formatBookingTimeLabel(booking.booking_time);

      if (previous === undefined) {
        if (status === "pending") updatedGroupKeys.add(groupKey);
        return;
      }

      if (previous === fingerprint) return;

      const [prevStatus, prevReschedule] = previous.split("|");

      if (status === "pending" && prevStatus !== "pending") {
        showToast(`New booking request from ${customerLabel} for ${serviceLabel}.`, "info");
        updatedGroupKeys.add(groupKey);
      } else if (rescheduleStatus === "pending" && prevReschedule !== "pending") {
        showToast(`${customerLabel} requested a new slot for ${serviceLabel} — ${dateLabel} at ${timeLabel}.`, "info");
        updatedGroupKeys.add(groupKey);
      }
    });

    saveSeenProviderBookingMap(providerId, nextSeenMap);

    if (updatedGroupKeys.size > 0) {
      setRecentlyUpdatedProviderGroupKeys((previous) => new Set([...previous, ...updatedGroupKeys]));
    }
  };

  const loadProviderBookings = async (providerId = getLoggedInProviderId(), { silent = false } = {}) => {
    if (!providerId) {
      setProviderBookings([]);
      return;
    }

    if (!silent) setProviderBookingsLoading(true);
    try {
      const response = await api.get(`/bookings/provider/${providerId}`);
      const rows = Array.isArray(response.data) ? response.data : [];
      notifyProviderBookingChanges(providerId, rows);
      setProviderBookings(rows);
    } catch (error) {
      console.error("Failed to load bookings:", error);
      if (!silent) setProviderBookings([]);
    } finally {
      if (!silent) setProviderBookingsLoading(false);
    }
  };

  const updateBookingStatus = async (booking, action) => {
    const providerId = Number(getLoggedInProviderId());
    if (!providerId || !booking?.id) return;

    setBookingActionId(booking.id);
    try {
      await api.patch(`/bookings/${booking.id}/${action}`, { provider_id: providerId });
      await Promise.all([loadProviderBookings(providerId), loadBackendAvailability(providerId)]);
      showToast(action === "complete" ? "Booking marked as completed." : "Booking confirmed.", "success");
    } catch (error) {
      console.error(`Unable to ${action} booking:`, error);
      showToast(error.response?.data?.detail || "Unable to update booking.", "error");
    } finally {
      setBookingActionId(null);
    }
  };

  const updateGroupBookingStatus = async (group, action) => {
    const providerId = Number(getLoggedInProviderId());
    if (!providerId) return;

    const eligibleStatus = action === "confirm" ? "pending" : "confirmed";
    const eligibleBookings = group.bookings.filter(
      (booking) => String(booking.booking_status || "").toLowerCase() === eligibleStatus
    );
    if (eligibleBookings.length === 0) return;

    setBookingActionId(group.groupKey);
    try {
      for (const booking of eligibleBookings) {
        // eslint-disable-next-line no-await-in-loop
        await api.patch(`/bookings/${booking.id}/${action}`, { provider_id: providerId });
      }
      await Promise.all([loadProviderBookings(providerId), loadBackendAvailability(providerId)]);
      showToast(action === "complete" ? "Booking marked as completed." : "Booking confirmed.", "success");
    } catch (error) {
      console.error(`Unable to ${action} booking group:`, error);
      showToast(error.response?.data?.detail || "Unable to update booking.", "error");
    } finally {
      setBookingActionId(null);
    }
  };

  const openRejectReasonBox = (group) => {
    setRejectingGroupKey(group.groupKey);
    setRejectReasonDraft('');
  };

  const closeRejectReasonBox = () => {
    setRejectingGroupKey(null);
    setRejectReasonDraft('');
  };

  const submitGroupRejection = async (group) => {
    const providerId = Number(getLoggedInProviderId());
    if (!providerId) return;

    const reason = rejectReasonDraft.trim();

    const eligibleBookings = group.bookings.filter((booking) => {
      const status = String(booking.booking_status || "").toLowerCase();
      return status === "pending" || status === "confirmed";
    });
    if (eligibleBookings.length === 0) {
      closeRejectReasonBox();
      return;
    }

    setBookingRejectingId(group.groupKey);
    try {
      for (const booking of eligibleBookings) {
        // eslint-disable-next-line no-await-in-loop
        await api.patch(`/bookings/${booking.id}/reject`, { provider_id: providerId, reason });
      }
      await Promise.all([loadProviderBookings(providerId), loadBackendAvailability(providerId)]);
      showToast("Booking rejected. The customer will see your reason on their dashboard.", "success");
      closeRejectReasonBox();
    } catch (error) {
      console.error("Unable to reject booking group:", error);
      showToast(error.response?.data?.detail || "Unable to reject this booking.", "error");
    } finally {
      setBookingRejectingId(null);
    }
  };

  const decideReschedule = async (group, decision) => {
    const providerId = Number(getLoggedInProviderId());
    if (!providerId) return;

    const pendingBookings = group.bookings.filter((b) => b.reschedule_status === "pending");
    if (pendingBookings.length === 0) return;

    setReschedulingBookingId(group.groupKey);
    try {
      if (group.groupId && pendingBookings.length > 1) {
        await api.patch(`/bookings/group/${group.groupId}/reschedule-decision`, {
          provider_id: providerId,
          decision,
        });
      } else {
        await api.patch(`/bookings/${pendingBookings[0].id}/reschedule-decision`, {
          provider_id: providerId,
          decision,
        });
      }
      await Promise.all([loadProviderBookings(providerId), loadBackendAvailability(providerId)]);
      showToast(
        decision === "approve"
          ? "Slot change approved."
          : "Slot change declined — the original booking stays as it was.",
        "success"
      );
    } catch (error) {
      console.error("Unable to record reschedule decision:", error);
      showToast(error.response?.data?.detail || "Unable to update this request.", "error");
    } finally {
      setReschedulingBookingId(null);
    }
  };

  const deleteBookingRequest = async (group) => {
    const providerId = Number(getLoggedInProviderId());
    if (!providerId) return;

    const confirmText =
      group.bookings.length > 1
        ? `Delete this booking request and all ${group.bookings.length} of its slots? This cannot be undone.`
        : "Delete this booking request? Are you sure you want to delete it?";
    if (!window.confirm(confirmText)) return;

    setBookingDeletingId(group.groupKey);
    try {
      if (group.groupId) {
        await api.delete(`/bookings/group/${group.groupId}`, { params: { provider_id: providerId } });
      } else {
        await api.delete(`/bookings/${group.bookings[0].id}`, { params: { provider_id: providerId } });
      }
      await Promise.all([loadProviderBookings(providerId), loadBackendAvailability(providerId)]);
      showToast("Booking request deleted.", "success");
    } catch (error) {
      console.error("Unable to delete booking:", error);
      showToast(error.response?.data?.detail || "Unable to delete booking.", "error");
    } finally {
      setBookingDeletingId(null);
    }
  };

  useEffect(() => {
    const providerId = getLoggedInProviderId();
    if (!providerId) return;

    loadServices(providerId);

    api.get(`/enquiries/provider/${providerId}`)
      .then(res => setEnquiries(res.data))
      .catch(err => console.error('Failed to load enquiries:', err));

    loadProviderBookings(providerId);
    loadBackendAvailability(providerId);
  }, [profileForm.id]);

  useEffect(() => {
    const providerId = getLoggedInProviderId();
    if (!providerId) return undefined;

    const pollTimer = window.setInterval(() => {
      loadProviderBookings(providerId, { silent: true });
      loadBackendAvailability(providerId);
    }, 15000);

    return () => window.clearInterval(pollTimer);
  }, [profileForm.id]);

  useEffect(() => {
    const providerId = getLoggedInProviderId();
    if (!providerId) return undefined;

    const refreshProviderDashboardData = () => {
      api.get(`/providers/${providerId}`)
        .then((res) => {
          const providerData = extractProviderPayload(res);

          setProfileForm((previous) => ({
            ...previous,
            ...providerData,
            status: normalizeProviderStatus(providerData.status),
            rejection_reason:
              normalizeProviderStatus(providerData.status) === "rejected"
                ? (providerData.rejection_reason || "")
                : "",
          }));
          // A freshly uploaded photo should be retried even if the old URL failed.
          setHasAvatarError(false);
        })
        .catch((err) => console.error('Failed to refresh provider profile:', err));

      loadServices(providerId);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshProviderDashboardData();
      }
    };

    const handleStorageUpdate = (event) => {
      if (event.key !== 'provider_profile_updated_at') return;

      try {
        const update = JSON.parse(event.newValue || '{}');
        if (Number(update.provider_id) === Number(providerId)) {
          refreshProviderDashboardData();
        }
      } catch (error) {
        console.error('Unable to read provider update notification:', error);
      }
    };

    const handleSameTabUpdate = (event) => {
      if (Number(event.detail?.providerId) === Number(providerId)) {
        refreshProviderDashboardData();
      }
    };

    window.addEventListener('focus', refreshProviderDashboardData);
    window.addEventListener('storage', handleStorageUpdate);
    window.addEventListener('provider-profile-updated', handleSameTabUpdate);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('focus', refreshProviderDashboardData);
      window.removeEventListener('storage', handleStorageUpdate);
      window.removeEventListener('provider-profile-updated', handleSameTabUpdate);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // --- 🖼️ PROVIDER PROFILE PHOTO ---
  // profileForm is spread from the full /providers/:id response, so whichever
  // column your backend stores the uploaded photo in is picked up here with no
  // extra request and no hardcoded image. If none of these exist, the hero
  // falls back to the provider's own initials.
  const providerPhotoUrl =
    profileForm.profile_image ||
    profileForm.profile_photo ||
    profileForm.profile_image_url ||
    profileForm.profile_photo_url ||
    profileForm.photo_url ||
    profileForm.avatar_url ||
    profileForm.image_url ||
    "";

  const providerInitials = (profileForm.full_name || "NariBazar Provider")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

  // --- 📊 DYNAMIC LIVE METRICS ---
  const allProviderReviews = services.reduce((acc, currentService) => {
    if (currentService.reviews && Array.isArray(currentService.reviews)) {
      return [...acc, ...currentService.reviews];
    }
    return acc;
  }, []);

  const totalProviderReviewsCount = allProviderReviews.length;

  const totalReviewsRatingSum = allProviderReviews.reduce((sum, review) => sum + (review.rating || 0), 0);
  const averageReviewRatingScore = allProviderReviews.length > 0
    ? (totalReviewsRatingSum / allProviderReviews.length).toFixed(1)
    : "0.0";

  // --- Real Image Upload Helper ---
  const uploadImageToServer = async (file) => {
    const formData = new FormData();
    formData.append("file", file);

    const res = await api.post("/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    return res.data.url;
  };

  const handleProcessSingleImageSelection = async (e, targetImageStateSetter) => {
    const rawFiles = e.target.files;
    if (!rawFiles || rawFiles.length === 0) return;
    const file = rawFiles[0];
    const previewUrl = URL.createObjectURL(file);
    targetImageStateSetter(previewUrl);
    e.target.value = '';

    try {
      const uploadedUrl = await uploadImageToServer(file);
      targetImageStateSetter(uploadedUrl);
    } catch (err) {
      console.error('Image upload failed:', err);
      showToast('Could not upload this image. Please try again.', 'error');
      targetImageStateSetter('');
    }
  };

  const handleProcessLocalGallerySelection = async (e, targetImageStateSetter) => {
    const rawFileList = e.target.files;
    if (!rawFileList || rawFileList.length === 0) return;
    const files = Array.from(rawFileList);
    e.target.value = '';

    const uploadResults = await Promise.allSettled(files.map(uploadImageToServer));
    const uploadedUrls = uploadResults.filter(r => r.status === 'fulfilled').map(r => r.value);

    const failedCount = uploadResults.length - uploadedUrls.length;
    if (failedCount > 0) {
      showToast(`${failedCount} image(s) failed to upload and were skipped.`, 'warning');
    }

    targetImageStateSetter(prev => {
      const current = prev || [];
      const remainingSlots = Math.max(0, 12 - current.length);
      const acceptedUrls = uploadedUrls.slice(0, remainingSlots);

      if (uploadedUrls.length > acceptedUrls.length) {
        showToast('Portfolio limit is 12 images. Extra images were skipped.', 'warning');
      }

      setModalNewPortfolioUrls(previous => [...previous, ...acceptedUrls]);
      return [...current, ...acceptedUrls];
    });
  };

  // --- Core Personal Profiles Managers ---
  const openEditProfileModal = () => {
    setTempProfileForm({ ...profileForm });
    setIsProfileCategoryOthersVisible(false);
    setProfileCustomCategoryValue('');
    setIsProfileModalOpen(true);
  };

  const handleProfileInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setTempProfileForm(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleProfileFormSubmit = (e) => {
    e.preventDefault();

    const fullName = (tempProfileForm.full_name || '').trim();
    const phone = (tempProfileForm.phone || '').trim();
    const city = (tempProfileForm.city || '').trim();
    const pinCode = (tempProfileForm.pin_code || '').trim();

    if (!fullName) {
      showToast('Please enter your full name.', 'warning');
      return;
    }

    if (!/^\d{10}$/.test(phone)) {
      showToast('Phone number must contain exactly 10 digits.', 'warning');
      return;
    }

    if (!city) {
      showToast('Please enter your city.', 'warning');
      return;
    }

    if (!/^\d{6}$/.test(pinCode)) {
      showToast('PIN code must contain exactly 6 digits.', 'warning');
      return;
    }

    api.put(`/providers/${profileForm.id}`, {
      full_name: fullName,
      phone,
      city,
      pin_code: pinCode,
    })
      .then(res => {
        const updatedProvider = res.data?.provider || res.data || {};
        setProfileForm(prev => ({
          ...prev,
          ...updatedProvider,
          full_name: fullName,
          phone,
          city,
          pin_code: pinCode,
        }));
        setIsProfileModalOpen(false);
      })
      .catch(err => {
        console.error('Failed to update profile:', err);
        showToast('Could not save profile changes. Please try again.', 'error');
      });
  };

  // --- Dynamic Inventory Controllers ---
  const persistServiceAvailability = (service, nextAvailable) => {
    return api.put(`/services/${service.id}`, {
      category_id: service.category_id,
      subcategory_id: service.subcategory_id ?? null,
      sub_categories: getServiceSubcategoryNames(service),
      service_name: service.service_name,
      custom_service_title: service.custom_service_title,
      service_bio: service.service_bio,
      experience: service.experience || null,
      service_profile_image: service.service_profile_image,
      is_item_available: Boolean(nextAvailable),
      service_mode: service.service_mode,
    });
  };

  /**
   * Master availability switch, now driven by the "Available / Not available"
   * options in the My Availability card as well as by any toggle control.
   * Same API + cascade behaviour as before — extracted so more than one
   * control can call it.
   */
  const updateProviderAvailability = (nextValue) => {
    if (!profileForm.id) return;
    if (Boolean(profileForm.is_available) === Boolean(nextValue)) return;

    const previousServices = services;

    setProfileForm(prev => ({ ...prev, is_available: nextValue }));
    setServices(prev => prev.map(s => ({ ...s, is_item_available: nextValue })));

    api.put(`/providers/${profileForm.id}`, { is_available: nextValue })
      .then(() => {
        previousServices.forEach(service => {
          persistServiceAvailability(service, nextValue).catch(err =>
            console.error(`Failed to ${nextValue ? "resume" : "pause"} service ${service.id}:`, err)
          );
        });
        showToast(
          nextValue ? "You're available and accepting customers." : "You're marked as not available.",
          "success"
        );
      })
      .catch(err => {
        console.error('Failed to update availability:', err);
        setProfileForm(prev => ({ ...prev, is_available: !nextValue }));
        setServices(previousServices);
        showToast('Could not update booking status. Please try again.', 'error');
      });
  };

  const handleToggleIndividualServiceAvailability = async (serviceId, nextAvailable) => {
    const service = services.find((item) => Number(item.id) === Number(serviceId));
    if (!service) return;

    const previousAvailable = normalizeAvailabilityFlag(service.is_item_available, true);

    setServices((previousServices) =>
      previousServices.map((item) =>
        Number(item.id) === Number(serviceId)
          ? { ...item, is_item_available: Boolean(nextAvailable) }
          : item
      )
    );

    try {
      await persistServiceAvailability(service, nextAvailable);

      const providerId =
        service.provider_id || profileForm.id || getLoggedInProviderId();

      if (providerId) {
        loadServices(providerId);
      }
    } catch (err) {
      console.error("Failed to update service availability:", err);

      setServices((previousServices) =>
        previousServices.map((item) =>
          Number(item.id) === Number(serviceId)
            ? { ...item, is_item_available: previousAvailable }
            : item
        )
      );

      showToast("Could not update service status. Please try again.", "error");
    }
  };

  const openAddServiceModal = () => {
    loadCategories();

    setIsEditingService(false);
    setActiveServiceId(null);
    setModalServiceName('');
    setModalSubcategoryId('');
    setModalSubcategoryNames([]);
    setIsModalSubcategoryDropdownOpen(false);
    setShowAddSubcategoryInput(false);
    setNewSubcategoryText('');
    setActiveSubcategoryIndex(0);
    setSubcategoriesList([]);
    setModalCustomServiceTitle('');
    setModalServiceBio('');
    setModalServiceExperience('');
    setModalServiceProfileImage('');
    setModalIsAvailable(true);
    setModalServiceCertificates([]);
    setModalCertificateFileNames({});
    setModalServiceMode(null);
    setModalPortfolioImages([]);
    setModalNewPortfolioUrls([]);
    setModalOriginalPortfolioRecords([]);
    setModalOffers([{ id: generateClientOfferId(), offer_name: '', price_min: '', price_max: '' }]);
    setIsServiceModalOpen(true);
  };

  const getServiceSubcategoryNames = (service) => {
    const raw =
      service?.sub_categories ??
      service?.subcategories ??
      service?.subcategory_names ??
      [];

    if (!Array.isArray(raw)) return [];

    return raw
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          return String(item.name ?? item.subcategory_name ?? '').trim();
        }
        return '';
      })
      .filter(Boolean);
  };

  const openEditServiceModal = async (service) => {
    loadCategories();

    setIsEditingService(true);
    setActiveServiceId(service.id);
    setModalServiceName(service.service_name);
    setIsModalSubcategoryDropdownOpen(false);
    setShowAddSubcategoryInput(false);
    setNewSubcategoryText('');
    setActiveSubcategoryIndex(0);

    let loadedSubcategories = [];
    if (service.category_id) {
      loadedSubcategories = await loadSubcategoriesForCategory(service.category_id);
    } else {
      setSubcategoriesList([]);
    }

    const registeredSubcategoryNames = getServiceSubcategoryNames(service);

    // If an older service was saved before the multi-selection field existed,
    // recover its single legacy subcategory by its id when possible.
    const legacySubcategoryName =
      loadedSubcategories.find(
        (row) => Number(row.id) === Number(service.subcategory_id)
      )?.name ||
      service.subcategory?.name ||
      "";

    const rawSavedNames = registeredSubcategoryNames.length
      ? registeredSubcategoryNames
      : legacySubcategoryName
        ? [legacySubcategoryName]
        : [];

    // Keep every saved sub-category (preset ones and any custom ones added
    // during registration or "Add manually") so editing never drops them.
    const selectedNames = rawSavedNames.filter(
      (name, index) =>
        rawSavedNames.findIndex(
          (other) => other.trim().toLowerCase() === name.trim().toLowerCase()
        ) === index
    );

    setModalSubcategoryNames(selectedNames);

    const matchingRegisteredRows = selectedNames
      .map((name) =>
        loadedSubcategories.find(
          (row) => String(row.name || '').trim().toLowerCase() === name.toLowerCase()
        )
      )
      .filter(Boolean);

    const firstMatchingId =
      matchingRegisteredRows[0]?.id ??
      service.subcategory_id ??
      null;

    setModalSubcategoryId(
      firstMatchingId !== null && firstMatchingId !== undefined
        ? String(firstMatchingId)
        : ''
    );

    setModalCustomServiceTitle(service.custom_service_title || '');
    setModalServiceBio(service.service_bio || '');
    setModalServiceExperience(service.experience || '');
    setModalServiceProfileImage(service.service_profile_image || '');
    setModalIsAvailable(normalizeAvailabilityFlag(service.is_item_available, true));
    setModalServiceCertificates(
      Array.isArray(service.certificates) ? service.certificates.filter(Boolean) : []
    );
    setModalCertificateFileNames({});
    setModalServiceMode(service.service_mode ?? null);
    setModalPortfolioImages(service.portfolio_images || []);
    setModalNewPortfolioUrls([]);
    setModalOriginalPortfolioRecords(service.portfolio_records || []);
    setModalOffers((service.offers || []).map(o => ({ ...o })));
    setIsServiceModalOpen(true);
  };

  /**
   * Clicking a service card opens that service in a centered popup.
   * Sub-offers are re-fetched first so the popup never shows a stale list.
   */
  const openServiceDetails = async (service) => {
    try {
      const offersRes = await api.get(`/offers/service/${service.id}`);
      const latestOffersPayload = offersRes.data?.data ?? offersRes.data;
      const latestOffers = Array.isArray(latestOffersPayload)
        ? latestOffersPayload
        : (service.offers || []);

      setMoreService({ ...service, offers: latestOffers });
    } catch (err) {
      console.error(`Failed to refresh sub-offers for service ${service.id}:`, err);
      setMoreService(service);
    }
    setIsServiceMoreModalOpen(true);
  };

  const handleCategoryDropdownSelection = (e) => {
    const selectedCategoryName = e.target.value;

    setModalServiceName(selectedCategoryName);
    setModalSubcategoryId('');
    setModalSubcategoryNames([]);
    setIsModalSubcategoryDropdownOpen(false);
    setShowAddSubcategoryInput(false);
    setNewSubcategoryText('');
    setActiveSubcategoryIndex(0);

    const matchedCategory = categoriesFull.find(
      (category) => category.name === selectedCategoryName
    );

    if (matchedCategory?.id) {
      // This backend request is only used to resolve the legacy subcategory_id.
      // The visible options always come from the exact Explore mapping above.
      loadSubcategoriesForCategory(matchedCategory.id);
    } else {
      setSubcategoriesList([]);
    }
  };

  const toggleModalSubcategory = (subcategoryName) => {
    const normalizedName = String(subcategoryName || '').trim().toLowerCase();

    setModalSubcategoryNames((previous) => {
      const alreadySelected = previous.some(
        (name) => name.trim().toLowerCase() === normalizedName
      );

      const nextNames = alreadySelected
        ? previous.filter((name) => name.trim().toLowerCase() !== normalizedName)
        : [...previous, subcategoryName];

      const firstSelectedRow = subcategoriesList.find((subcategory) =>
        nextNames.some(
          (name) =>
            String(subcategory.name || '').trim().toLowerCase() ===
            String(name || '').trim().toLowerCase()
        )
      );

      setModalSubcategoryId(firstSelectedRow?.id ? String(firstSelectedRow.id) : '');
      return nextNames;
    });
  };

  // Preset (Explore/Register) options + custom ones for the chosen category,
  // plus anything already selected so saved custom values stay visible.
  const getModalSubcategoryOptions = () => {
    const categoryKey = String(modalServiceName || '').trim().toLowerCase();
    const customKey = Object.keys(customSubcategories || {}).find(
      (name) => name.trim().toLowerCase() === categoryKey
    );
    const customOptions = customKey && Array.isArray(customSubcategories[customKey])
      ? customSubcategories[customKey]
      : [];

    const seen = new Set();
    const merged = [];
    [
      ...getExploreSubcategories(modalServiceName),
      ...subcategoriesList.map((item) => item?.name).filter(Boolean),
      ...customOptions,
      ...modalSubcategoryNames,
    ].forEach((name) => {
      const trimmed = String(name || '').trim();
      const key = trimmed.toLowerCase();
      if (!trimmed || seen.has(key)) return;
      seen.add(key);
      merged.push(trimmed);
    });
    return merged;
  };

  const isModalSubcategorySelected = (name) =>
    modalSubcategoryNames.some(
      (selected) => selected.trim().toLowerCase() === String(name).trim().toLowerCase()
    );

  const handleAddModalSubcategory = () => {
    const trimmed = newSubcategoryText.trim();
    if (!trimmed || !modalServiceName) return;

    const alreadyListed = getModalSubcategoryOptions().some(
      (name) => name.toLowerCase() === trimmed.toLowerCase()
    );

    if (!alreadyListed) {
      setCustomSubcategories((previous) => ({
        ...previous,
        [modalServiceName]: [...(previous[modalServiceName] || []), trimmed],
      }));
    }

    if (!isModalSubcategorySelected(trimmed)) {
      toggleModalSubcategory(trimmed);
    }

    setNewSubcategoryText('');
    setShowAddSubcategoryInput(false);
  };

  const handleCancelAddModalSubcategory = () => {
    setNewSubcategoryText('');
    setShowAddSubcategoryInput(false);
  };

  const openAddSubcategoryRow = () => {
    setShowAddSubcategoryInput(true);
    setNewSubcategoryText('');
    setIsModalSubcategoryDropdownOpen(false);
    setActiveSubcategoryIndex(0);
  };

  const handleSubcategoryTriggerKeyDown = (event) => {
    if (!modalServiceName) return;
    const options = getModalSubcategoryOptions();
    const totalOptions = options.length + 1; // + "Add manually"

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsModalSubcategoryDropdownOpen(true);
      setActiveSubcategoryIndex((previous) => (previous + 1) % totalOptions);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setIsModalSubcategoryDropdownOpen(true);
      setActiveSubcategoryIndex((previous) => (previous - 1 + totalOptions) % totalOptions);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsModalSubcategoryDropdownOpen(false);
      setActiveSubcategoryIndex(0);
    } else if ((event.key === 'Enter' || event.key === ' ') && isModalSubcategoryDropdownOpen) {
      event.preventDefault();
      if (activeSubcategoryIndex === options.length) {
        openAddSubcategoryRow();
        return;
      }
      const picked = options[activeSubcategoryIndex];
      if (picked) toggleModalSubcategory(picked);
    }
  };

  // --- Service certificates (optional, image files) ----------------------
  const uploadFileToFolder = async (file, folder) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const res = await api.post("/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });

    return res.data?.secure_url || res.data?.url;
  };

  // Certificates are stored publicly so they can be shown on the provider
  // profile. Same flow as registration: choose several files, list them, and
  // allow each one to be removed.
  const MAX_SERVICE_CERTIFICATES = 5;

  const handleServiceCertificateSelection = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const imageFiles = files.filter((file) => String(file.type || '').startsWith('image/'));
    if (imageFiles.length !== files.length) {
      showToast('Only image files (JPG, JPEG or PNG) can be added as certificates.', 'warning');
    }

    const remainingSlots = Math.max(0, MAX_SERVICE_CERTIFICATES - modalServiceCertificates.length);
    if (remainingSlots === 0) {
      showToast(`You can add up to ${MAX_SERVICE_CERTIFICATES} certificates per service.`, 'warning');
      return;
    }

    const filesToUpload = imageFiles.slice(0, remainingSlots);
    if (imageFiles.length > filesToUpload.length) {
      showToast(`Only ${MAX_SERVICE_CERTIFICATES} certificates are allowed. Extra images were skipped.`, 'warning');
    }
    if (filesToUpload.length === 0) return;

    setIsServiceCertUploading(true);
    try {
      const results = await Promise.allSettled(
        filesToUpload.map((file) => uploadFileToFolder(file, 'images/certificates'))
      );

      const uploaded = [];
      results.forEach((result, index) => {
        if (result.status === 'fulfilled' && result.value) {
          uploaded.push({ url: result.value, name: filesToUpload[index].name });
        }
      });

      if (uploaded.length < filesToUpload.length) {
        showToast(`${filesToUpload.length - uploaded.length} certificate(s) failed to upload.`, 'warning');
      }

      setModalServiceCertificates((previous) =>
        [...previous, ...uploaded.map((item) => item.url)].slice(0, MAX_SERVICE_CERTIFICATES)
      );
      setModalCertificateFileNames((previous) => ({
        ...previous,
        ...Object.fromEntries(uploaded.map((item) => [item.url, item.name])),
      }));
    } finally {
      setIsServiceCertUploading(false);
    }
  };

  const handleRemoveServiceCertificate = (index) => {
    setModalServiceCertificates((previous) => previous.filter((_, i) => i !== index));
  };

  const handleOfferFieldChange = (index, field, value) => {
    const updated = [...modalOffers];
    updated[index][field] = value;
    setModalOffers(updated);
  };

  const addMoreOffersInForm = () => {
    if (modalOffers.length >= 20) return;
    setModalOffers([...modalOffers, { id: generateClientOfferId(), offer_name: '', price_min: '', price_max: '' }]);
  };

  const removeOfferFieldFromForm = (index) => {
    if (modalOffers.length === 1) return;
    setModalOffers(modalOffers.filter((_, i) => i !== index));
  };

  const handleRemovePortfolioImageInForm = (index) => {
    const removedUrl = modalPortfolioImages[index];
    setModalPortfolioImages(modalPortfolioImages.filter((_, i) => i !== index));
    setModalNewPortfolioUrls(prev => prev.filter(url => url !== removedUrl));
  };

  const handlePublishServicesForm = (e) => {
    e.preventDefault();

    if (isSavingService) return;

    const finalizedCategoryName = modalServiceName.trim();

    if (!modalServiceName) {
      showToast("Please select a Category Name.", "warning");
      return;
    }

    if (modalSubcategoryNames.length === 0) {
      showToast("Please select at least one Subcategory.", "warning");
      return;
    }

    if (!modalServiceProfileImage) {
      showToast("Please select a Service Profile Cover Image.", "warning");
      return;
    }
    if (!modalCustomServiceTitle.trim()) {
      showToast("Please enter a Service Title.", "warning");
      return;
    }
    if (!modalServiceBio.trim()) {
      showToast("Please enter a Service Description.", "warning");
      return;
    }
    if (modalPortfolioImages.length === 0) {
      showToast("Please add at least 1 Service Portfolio Sample image.", "warning");
      return;
    }
    if (
      modalOffers.length === 0 ||
      modalOffers.some(
        (o) => !o.offer_name || !o.offer_name.trim() || o.price_min === '' || o.price_max === ''
      )
    ) {
      showToast("Please fill in at least 1 complete Sub-Offer Package (title, min price, and max price).", "warning");
      return;
    }

    const matchedCategory = categoriesFull.find(c => c.name === finalizedCategoryName);

    const payload = {
      category_id: matchedCategory ? matchedCategory.id : null,
      subcategory_id: modalSubcategoryId ? Number(modalSubcategoryId) : null,
      sub_categories: modalSubcategoryNames,
      service_name: finalizedCategoryName,
      custom_service_title: modalCustomServiceTitle.trim(),
      service_bio: modalServiceBio.trim(),
      experience: modalServiceExperience.trim() || null,
      service_profile_image: modalServiceProfileImage,
      is_item_available: Boolean(modalIsAvailable),
      service_mode: modalServiceMode,
      certificates: modalServiceCertificates,
    };

    const savePortfolioImages = (serviceId) => {
      const availableOriginals = modalOriginalPortfolioRecords.map(r => ({ ...r }));

      const takeOriginalByUrl = (url) => {
        const idx = availableOriginals.findIndex(r => r.image_url === url);
        if (idx === -1) return null;
        return availableOriginals.splice(idx, 1)[0];
      };

      const ops = modalPortfolioImages.map((img, idx) => {
        const original = takeOriginalByUrl(img);

        if (original) {
          if (original.sort_order === idx) return null;
          return api.put(`/portfolio/${original.id}`, { sort_order: idx })
            .catch(err => console.error('Failed to update portfolio image order:', err));
        }

        return api.post('/portfolio/upload', { service_id: serviceId, image_url: img, sort_order: idx })
          .catch(err => console.error('Failed to save portfolio image:', err));
      }).filter(Boolean);

      const deleteOps = availableOriginals.map(r =>
        api.delete(`/portfolio/${r.id}`)
          .catch(err => console.error('Failed to delete removed portfolio image:', err))
      );

      return Promise.all([...ops, ...deleteOps]);
    };

    const saveOffers = (serviceId) => {
      const existingService = services.find(s => s.id === serviceId);
      const existingOffers = existingService?.offers || [];
      const existingOfferIds = new Set(existingOffers.map(o => String(o.id)));

      const currentFormOfferIds = new Set(
        modalOffers.filter(o => existingOfferIds.has(String(o.id))).map(o => String(o.id))
      );

      const offersToDelete = existingOffers.filter(o => !currentFormOfferIds.has(String(o.id)));
      const offersToUpdate = modalOffers.filter(o => existingOfferIds.has(String(o.id)));
      const offersToCreate = modalOffers.filter(o => !existingOfferIds.has(String(o.id)));

      const deleteOps = offersToDelete.map(o => api.delete(`/offers/${o.id}`));

      const updateOps = offersToUpdate.map(o =>
        api.put(`/offers/${o.id}`, {
          offer_name: o.offer_name.trim(),
          price_min: o.price_min === '' ? null : Number(o.price_min),
          price_max: o.price_max === '' ? null : Number(o.price_max),
        })
      );

      const createOps = offersToCreate.map(o =>
        api.post('/offers/', {
          service_id: serviceId,
          offer_name: o.offer_name.trim(),
          price_min: o.price_min === '' ? null : Number(o.price_min),
          price_max: o.price_max === '' ? null : Number(o.price_max),
        })
      );

      return Promise.all([...deleteOps, ...updateOps, ...createOps]);
    };

    const providerId = getLoggedInProviderId();

    setIsSavingService(true);

    const request = isEditingService
      ? api.put(`/services/${activeServiceId}`, payload)
      : api.post('/services/', { ...payload, provider_id: providerId });

    request
      .then((res) => {
        const savedServiceId = isEditingService ? activeServiceId : res.data.data.id;
        return Promise.all([
          savePortfolioImages(savedServiceId),
          saveOffers(savedServiceId),
        ]);
      })
      .then(() => {
        loadServices(providerId);
        setModalNewPortfolioUrls([]);
        setModalOriginalPortfolioRecords([]);
        setIsServiceModalOpen(false);
        showToast(
          isEditingService ? 'Service updated successfully.' : 'Service published successfully.',
          'success'
        );
      })
      .catch(err => {
        console.error('Failed to save service:', err);
        showToast('Could not save this service. Please check the details and try again.', 'error');
      })
      .finally(() => {
        setIsSavingService(false);
      });
  };

  const handleDeleteService = (id) => {
    if (window.confirm("Are you sure you want to remove this service?")) {
      api.delete(`/services/${id}`)
        .then(() => setServices(services.filter(s => s.id !== id)))
        .catch(err => {
          console.error('Failed to delete service:', err);
          showToast('Could not delete this service. Please try again.', 'error');
        });
    }
  };

  const getEffectiveBusyHoursForDate = (dateString) => {
    const manual = busyHoursMap[dateString] || [];
    const booked = backendBusyHoursMap[dateString] || bookedHoursFromBookings[dateString] || [];
    return Array.from(new Set([...manual, ...booked].map(Number))).sort((a, b) => a - b);
  };

  const getDayAvailabilityStatus = (dateString) => {
    const busyHoursForDay = getEffectiveBusyHoursForDate(dateString);
    if (busyHoursForDay.length === 0) return "available";
    if (busyHoursForDay.length >= BUSINESS_HOURS.length) return "busy";
    return "partial";
  };

  // Busy hours currently shown in the hourly editor: the unsaved draft for this
  // date if there is one, otherwise what is already saved.
  const getEditorBusyHours = (dateString) =>
    hourlyDraft && hourlyDraft.date === dateString
      ? hourlyDraft.hours
      : (busyHoursMap[dateString] || []);

  // Save availability immediately whenever a slot is changed, so no separate
  // confirmation button is needed and edits are retained when the modal closes.
  const saveHourlyAvailability = (dateString, hours) => {
    const normalizedHours = [...new Set(hours)].sort((a, b) => a - b);
    setBusyHoursMap((prev) => {
      const updated = { ...prev };
      if (normalizedHours.length === 0) {
        delete updated[dateString];
      } else {
        updated[dateString] = normalizedHours;
      }
      saveAvailabilityMap(updated);
      return updated;
    });
    setHourlyDraft({ date: dateString, hours: normalizedHours });
  };

  const toggleHourBusyStatus = (dateString, hour) => {
    const realBookedHours = backendBusyHoursMap[dateString] || bookedHoursFromBookings[dateString] || [];
    if (realBookedHours.includes(hour)) {
      showToast("This slot is held by a real booking — manage it from Service Bookings below.", "info");
      return;
    }

    const existing = getEditorBusyHours(dateString);
    const nextHours = existing.includes(hour)
      ? existing.filter((h) => h !== hour)
      : [...existing, hour].sort((a, b) => a - b);
    saveHourlyAvailability(dateString, nextHours);
  };

  const markWholeDayBusy = (dateString) => {
    saveHourlyAvailability(dateString, [...BUSINESS_HOURS]);
  };

  const markWholeDayAvailable = (dateString) => {
    saveHourlyAvailability(dateString, []);
  };

  const commitHourlyDraft = () => {
    setHourlyDraft(null);
    setSelectedEditDate(null);
  };

  // Discard unsaved edits / close the calendar view whenever the editor closes without Done.
  useEffect(() => {
    if (!selectedEditDate) {
      setHourlyDraft(null);
      setIsHourlyCalendarOpen(false);
    }
  }, [selectedEditDate]);

  // Clicking the date in the slot editor opens the full calendar inside the popup
  // (no overlap with the slots); picking a date brings the slots back for that date.
  const openHourlyDatePicker = () => {
    if (!isHourlyCalendarOpen) {
      const [y, m] = (selectedEditDate || getISTTodayDateString()).split("-").map(Number);
      setHourlyCalendarMonth(new Date(y, m - 1, 1));
    }
    setIsHourlyCalendarOpen((open) => !open);
  };

  const handleHourlyDatePicked = (picked) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(picked)) return;
    if (picked < getISTTodayDateString()) return; // past dates stay locked
    setSelectedEditDate(picked);
    const [pickedYear, pickedMonth] = picked.split("-").map(Number);
    setCurrentCalendarMonth(new Date(pickedYear, pickedMonth - 1, 1));
    setIsHourlyCalendarOpen(false);
  };

  const renderHourlyCalendarDays = () => {
    const year = hourlyCalendarMonth.getFullYear();
    const month = hourlyCalendarMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    const todayISTString = getISTTodayDateString();
    const cells = [];

    const blankOffsets = firstDayIndex === 0 ? 6 : firstDayIndex - 1;
    for (let i = 0; i < blankOffsets; i++) {
      cells.push(<div key={`hc-blank-${i}`} className="calendar-day empty-cell"></div>);
    }
    for (let day = 1; day <= totalDaysInMonth; day++) {
      const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayStatus = getDayAvailabilityStatus(dayStr);
      const isPastDate = dayStr < todayISTString;

      let cls = "calendar-day actionable-day ";
      if (isPastDate) cls += "day-past-completed";
      else if (dayStatus === "busy") cls += "day-busy-red";
      else if (dayStatus === "partial") cls += "day-partial-orange";
      else cls += "day-available-green";
      if (dayStr === todayISTString) cls += " day-is-today";
      if (dayStr === selectedEditDate) cls += " day-selected-active";

      cells.push(
        <div
          key={dayStr}
          className={cls}
          onClick={() => handleHourlyDatePicked(dayStr)}
          title={isPastDate ? "Completed Date (Locked)" : "Click to view/edit this date's slots"}
        >
          {day}
        </div>
      );
    }
    return cells;
  };

  const renderCalendarDaysGrid = () => {
    const year = currentCalendarMonth.getFullYear();
    const month = currentCalendarMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDaysInMonth = new Date(year, month + 1, 0).getDate();
    const todayISTString = getISTTodayDateString();
    const gridCells = [];

    const blankOffsets = firstDayIndex === 0 ? 6 : firstDayIndex - 1;
    for (let i = 0; i < blankOffsets; i++) {
      gridCells.push(<div key={`blank-${i}`} className="calendar-day empty-cell"></div>);
    }
    for (let day = 1; day <= totalDaysInMonth; day++) {
      const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayStatus = getDayAvailabilityStatus(dayStr);
      const isPastDate = dayStr < todayISTString;
      const isToday = dayStr === todayISTString;

      let cellClassName = "calendar-day actionable-day ";
      if (isPastDate) cellClassName += "day-past-completed";
      else if (dayStatus === "busy") cellClassName += "day-busy-red";
      else if (dayStatus === "partial") cellClassName += "day-partial-orange";
      else cellClassName += "day-available-green";
      if (isToday) cellClassName += " day-is-today";

      gridCells.push(
        <div
          key={dayStr}
          className={cellClassName + (selectedEditDate === dayStr ? " day-selected-active" : "")}
          onClick={() => { if (!isPastDate) setSelectedEditDate(selectedEditDate === dayStr ? null : dayStr); }}
          title={isPastDate ? "Completed Date (Locked)" : "Click to view/edit hourly availability"}
        >
          {day}
        </div>
      );
    }
    return gridCells;
  };

  const currentMonthYearStringDisplay = currentCalendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const handleNavigateToPreviousMonth = () => setCurrentCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  const handleNavigateToNextMonth = () => setCurrentCalendarMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));

  const handleConfirmDeleteAccount = () => {
    api.delete(`/providers/${profileForm.id}`)
      .then(() => {
        localStorage.clear();
        window.location.href = "/";
      })
      .catch(err => {
        console.error('Failed to delete provider account:', err);
        showToast('Could not start account deletion. Please try again.', 'error');
      });
  };
  const handleLogoutAction = () => { setIsLogoutModalOpen(true); };
  const handleConfirmLogout = () => { localStorage.clear(); window.location.href = "/"; };

  // OK on the "account deleted by admin" popup: sign the provider out.
  // Admin-deleted notice: sign the provider out and return to the login page.
  const handleAdminDeletionLogout = () => {
    localStorage.clear();
    window.dispatchEvent(new Event('authChange'));
    window.location.href = '/login';
  };

  const providerApprovalStatus = normalizeProviderStatus(profileForm.status);

  const isEnquiryUnread = (enquiry) => {
    if (!enquiry) return false;
    if (locallyReadEnquiryIds.has(String(enquiry.id))) return false;
    if (typeof enquiry.is_read === "boolean") return !enquiry.is_read;
    if (typeof enquiry.read === "boolean") return !enquiry.read;
    if (typeof enquiry.isRead === "boolean") return !enquiry.isRead;
    const status = String(enquiry.status || enquiry.enquiry_status || "").trim().toLowerCase();
    if (["read", "contacted", "closed", "completed"].includes(status)) return false;
    if (["new", "unread"].includes(status)) return true;
    return true;
  };

  const getServiceEnquiries = (serviceId) =>
    enquiries.filter((e) => Number(e.service_id) === Number(serviceId));

  const getUnreadCountForService = (serviceId) =>
    getServiceEnquiries(serviceId).filter(isEnquiryUnread).length;

  const totalUnreadEnquiries = enquiries.filter(isEnquiryUnread).length;

  const openServiceEnquiries = (service) => {
    const idsToMarkRead = getServiceEnquiries(service.id)
      .filter(isEnquiryUnread)
      .map((enquiry) => String(enquiry.id));

    if (idsToMarkRead.length) {
      setLocallyReadEnquiryIds((previous) => {
        const next = new Set(previous);

        idsToMarkRead.forEach((id) => next.add(id));

        try {
          const providerId = getLoggedInProviderId();

          localStorage.setItem(
            `nb_provider_read_enquiries_${providerId}`,
            JSON.stringify([...next])
          );
        } catch (error) {
          console.error("Failed to save read enquiry state:", error);
        }

        return next;
      });
    }

    setSelectedEnquiryService(service);
    setEnquiryView("details");
  };

  const normalizeCustomerPhone = (phone) => {
    const digits = String(phone || "").replace(/[^0-9]/g, "");
    return digits.length === 10 ? `91${digits}` : digits;
  };

  const openWhatsAppForEnquiry = (phone) => {
    const digits = normalizeCustomerPhone(phone);
    if (!digits) {
      showToast("Customer phone number is not available for this enquiry.", "error");
      return;
    }
    window.open(`https://wa.me/${digits}`, "_blank", "noopener,noreferrer");
  };

  const filteredServices = services.filter((service) => {
    if (serviceStatusFilter === "all") return true;
    const isActive = normalizeAvailabilityFlag(service.is_item_available, true);
    return serviceStatusFilter === "active" ? isActive : !isActive;
  });

  // --- Taskbar focus helpers (presentation only) ---
  const isFocusMode = activeSection !== 'dashboard';

  const handleSelectSection = (sectionId) => {
    if (sectionId === 'dashboard') {
      setActiveSection('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setActiveSection(sectionId);
    window.setTimeout(() => {
      sectionRefs.current[sectionId]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const exitFocusMode = () => setActiveSection('dashboard');

  // =========================================================
// LOCK PAGE SCROLL WHEN ANY DASHBOARD POPUP / FOCUS SECTION
// IS OPEN
// =========================================================
useEffect(() => {
  const isAnyPopupOpen =
    isFocusMode ||
    isProfileModalOpen ||
    isEmailChangeNoticeOpen ||
    isPhoneChangeNoticeOpen ||
    isServiceModalOpen ||
    isServiceMoreModalOpen ||
    isAllBookingsModalOpen ||
    Boolean(selectedEnquiryService) ||
    isDeleteAccountModalOpen ||
    isLogoutModalOpen;

  if (!isAnyPopupOpen) return undefined;

  const previousBodyOverflow = document.body.style.overflow;
  const previousHtmlOverflow = document.documentElement.style.overflow;

  document.body.style.overflow = 'hidden';
  document.documentElement.style.overflow = 'hidden';

  return () => {
    document.body.style.overflow = previousBodyOverflow;
    document.documentElement.style.overflow = previousHtmlOverflow;
  };
}, [
  isFocusMode,
  isProfileModalOpen,
  isEmailChangeNoticeOpen,
  isPhoneChangeNoticeOpen,
  isServiceModalOpen,
  isServiceMoreModalOpen,
  isAllBookingsModalOpen,
  selectedEnquiryService,
  isDeleteAccountModalOpen,
  isLogoutModalOpen,
]);

  const handleFocusBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
      exitFocusMode();
    }
  };

  const sectionClassFor = (sectionId, extra = '') => {
    const base = `dashboard-card nb-section ${extra}`.trim();
    if (!isFocusMode) return base;
    return `${base} ${activeSection === sectionId ? 'is-focused' : 'is-dimmed'}`;
  };

  const plainBlockClass = (extra = '') =>
    `${extra} ${isFocusMode ? 'is-dimmed' : ''}`.trim();

  // --- My Services horizontal scroller ---
  const scrollServices = (direction) => {
    const node = servicesScrollerRef.current;
    if (!node) return;
    const card = node.querySelector('.nb-service-card');
    const step = card ? card.offsetWidth + 18 : 260;
    node.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  // --- Service Bookings horizontal scroller ---
  const scrollBookings = (direction) => {
    const node = bookingsScrollerRef.current;
    if (!node) return;
    const card = node.querySelector('.provider-booking-row');
    const step = card ? card.offsetWidth + 12 : 220;
    node.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const scrollAllBookings = (direction) => {
    const node = allBookingsScrollerRef.current;
    if (!node) return;
    const card = node.querySelector('.provider-booking-row');
    const step = card ? card.offsetWidth + 14 : 260;
    node.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  // --- One shared booking row renderer, used by the card and the View All popup ---
  const renderBookingGroupRow = (group) => {
    const STATUS_META = {
      pending: { label: "Pending", icon: <FaHourglassHalf /> },
      confirmed: { label: "Confirmed", icon: <FaCheckCircle /> },
      completed: { label: "Completed", icon: <FaCheckDouble /> },
      cancelled: { label: "Cancelled", icon: <FaTimesCircle /> },
      rejected: { label: "Rejected", icon: <FaBan /> },
    };

    const firstBooking = group.bookings[0];
    const bookingService =
      services.find(
        (service) => Number(service.id) === Number(firstBooking?.service_id)
      ) ||
      services.find((service) => {
        const bookingName = String(firstBooking?.service_name || "").trim().toLowerCase();
        const serviceName = String(service?.service_name || "").trim().toLowerCase();
        const customTitle = String(service?.custom_service_title || "").trim().toLowerCase();
        return bookingName && (bookingName === serviceName || bookingName === customTitle);
      });

    const bookingImage =
      firstBooking?.service_profile_image ||
      bookingService?.service_profile_image ||
      bookingService?.portfolio_images?.[0] ||
      bookingService?.portfolio_records?.[0]?.image_url ||
      "/1.jpeg";
    const statuses = new Set(group.bookings.map((b) => String(b.booking_status || "").toLowerCase()));
    const commonStatus = statuses.size === 1 ? [...statuses][0] : "mixed";
    const statusMeta = STATUS_META[commonStatus] || { label: "Mixed", icon: null };

    const hasPending = group.bookings.some((b) => String(b.booking_status || "").toLowerCase() === "pending");
    const hasConfirmed = group.bookings.some((b) => String(b.booking_status || "").toLowerCase() === "confirmed");
    const canReject = hasPending || hasConfirmed;
    // "Mark as Completed" unlocks from the day of the booking (IST) onwards.
    const todayIST = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    const confirmedBookingDates = group.bookings
      .filter((b) => String(b.booking_status || "").toLowerCase() === "confirmed")
      .map((b) => String(b.booking_date || "").slice(0, 10))
      .filter(Boolean)
      .sort();
    const isBookingDayReached =
      confirmedBookingDates.length === 0 || confirmedBookingDates[0] <= todayIST;
    const canDelete = commonStatus === "rejected" || commonStatus === "completed";

    const isActingOnGroup = bookingActionId === group.groupKey;
    const isRejectBoxOpen = rejectingGroupKey === group.groupKey;
    const isRejectingGroup = bookingRejectingId === group.groupKey;
    const isDeletingGroup = bookingDeletingId === group.groupKey;
    const rejectionReasonToShow =
      commonStatus === "rejected"
        ? (group.bookings.find((b) => b.rejection_reason)?.rejection_reason || "")
        : "";
    const pendingReschedules = group.bookings.filter((b) => b.reschedule_status === "pending");
    const pendingReschedule = pendingReschedules[0] || null;
    const isDecidingReschedule =
      pendingReschedules.length > 0 && reschedulingBookingId === group.groupKey;
    const uniqueDates = [...new Set(group.bookings.map((b) => b.booking_date))];
    const hasSingleDate = uniqueDates.length <= 1;
    const isNewlyUpdated = recentlyUpdatedProviderGroupKeys.has(group.groupKey);

    return (
      <div className="provider-booking-row" key={group.groupKey}>
        <div className="provider-booking-thumb">
          <img
            src={bookingImage}
            alt={firstBooking?.service_name || "Service"}
            onError={(event) => {
              if (event.currentTarget.dataset.fallbackApplied === "true") return;
              event.currentTarget.dataset.fallbackApplied = "true";
              const portfolioFallback =
                bookingService?.portfolio_images?.[0] ||
                bookingService?.portfolio_records?.[0]?.image_url;
              if (portfolioFallback && event.currentTarget.src !== portfolioFallback) {
                event.currentTarget.src = portfolioFallback;
              } else {
                event.currentTarget.src = "/1.jpeg";
              }
            }}
          />
        </div>
        <div className="provider-booking-main">
          <strong>
            {firstBooking.service_name || "Service"}
            {isNewlyUpdated && <span className="provider-booking-updated-badge">New</span>}
          </strong>
          <span>{firstBooking.customer_name || "Customer"}</span>
          <small>{hasSingleDate ? formatBookingDateLabel(uniqueDates[0]) : "Multiple dates"}</small>
          {pendingReschedule && (
            <div className="provider-booking-reschedule-note">
              <p>
                <strong>
                  Customer requested {pendingReschedules.length > 1 ? "slot changes" : "a slot change"}:
                </strong>
              </p>
              {pendingReschedules.map((booking) => (
                <p key={booking.id}>
                  {formatBookingTimeLabel(booking.booking_time)} →{" "}
                  {formatBookingDateLabel(booking.reschedule_requested_date)} at{" "}
                  {formatBookingTimeLabel(booking.reschedule_requested_time)}
                </p>
              ))}
              <div className="provider-booking-reschedule-actions">
                <button
                  type="button"
                  className="booking-confirm-btn"
                  disabled={isDecidingReschedule}
                  onClick={() => decideReschedule(group, "approve")}
                >
                  {isDecidingReschedule
                    ? "Updating..."
                    : `Approve${pendingReschedules.length > 1 ? ` All (${pendingReschedules.length})` : ""}`}
                </button>
                <button
                  type="button"
                  className="booking-delete-btn"
                  disabled={isDecidingReschedule}
                  onClick={() => decideReschedule(group, "decline")}
                >
                  {pendingReschedules.length > 1 ? "Decline All" : "Decline"}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="provider-booking-actions">
          <div className="provider-booking-meta-row">
            <div className="provider-booking-slot-chips">
              {group.bookings.map((booking) => (
                <span className="provider-booking-slot-chip" key={booking.id}>
                  {hasSingleDate
                    ? formatBookingTimeLabel(booking.booking_time)
                    : `${formatBookingDateShort(booking.booking_date)} · ${formatBookingTimeLabel(booking.booking_time)}`}
                </span>
              ))}
            </div>
            {commonStatus === "rejected" && rejectionReasonToShow ? (
  <button
    type="button"
    className="provider-booking-rejection-status-btn"
    onClick={() => setViewingRejectionGroup(group)}
    title="View rejection reason"
    aria-label="View rejection reason"
  >
    <span className={`provider-booking-status status-${commonStatus}`}>
      <span className="provider-booking-status-icon">{statusMeta.icon}</span>
      {statusMeta.label}
    </span>
  </button>
) : (
  <span className={`provider-booking-status status-${commonStatus}`}>
    <span className="provider-booking-status-icon">{statusMeta.icon}</span>
    {statusMeta.label}
  </span>
)}
          </div>
          {hasPending && (
            <button
              type="button"
              className="booking-confirm-btn"
              disabled={isActingOnGroup}
              onClick={() => updateGroupBookingStatus(group, "confirm")}
            >
              <FaCheck className="booking-btn-icon" />
              {isActingOnGroup ? "Updating..." : "Accept"}
            </button>
          )}
          {!hasPending && hasConfirmed && (
            <button
              type="button"
              className="booking-complete-btn"
              disabled={isActingOnGroup || !isBookingDayReached}
              title={isBookingDayReached ? undefined : "Available from the day of the booking"}
              onClick={() => updateGroupBookingStatus(group, "complete")}
            >
              <FaCheckDouble className="booking-btn-icon" />
              {isActingOnGroup ? "Updating..." : "Mark as Completed"}
            </button>
          )}
          {canReject && (
            <button
              type="button"
              className="booking-delete-btn"
              disabled={isRejectingGroup}
              onClick={() => (isRejectBoxOpen ? closeRejectReasonBox() : openRejectReasonBox(group))}
              title="Reject this booking request"
              aria-label="Reject booking request"
              aria-expanded={isRejectBoxOpen}
            >
              <FaBan className="booking-btn-icon" />
              Reject
            </button>
          )}
          <button
            type="button"
            className="booking-view-details-btn"
            onClick={() => {
              setViewingBookingGroup(group.groupKey);
              setRecentlyUpdatedProviderGroupKeys((previous) => {
                if (!previous.has(group.groupKey)) return previous;
                const next = new Set(previous);
                next.delete(group.groupKey);
                return next;
              });
            }}
            title="View booking details"
            aria-label="View booking details"
          >
            <FaEye className="booking-btn-icon" />
            View Details
          </button>
          {canDelete && (
            <button
              type="button"
              className="booking-remove-btn"
              disabled={isDeletingGroup}
              onClick={() => deleteBookingRequest(group)}
              title="Remove this booking from your list"
              aria-label="Delete booking request"
            >
              <FaTrash className="booking-btn-icon" />
              {isDeletingGroup ? "Deleting..." : "Delete"}
            </button>
          )}
        </div>

        {isRejectBoxOpen &&
  createPortal(
    <div
      className="modal-overlay"
      onClick={closeRejectReasonBox}
      role="presentation"
    >
      <div
        className="modal-container booking-reject-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`reject-booking-title-${group.groupKey}`}
      >
        <button
          type="button"
          className="btn-modal-close-x"
          onClick={closeRejectReasonBox}
          disabled={isRejectingGroup}
          aria-label="Close rejection popup"
        >
          <FaTimes />
        </button>

        <div className="booking-reject-modal-icon">
          <FaBan />
        </div>

        <h3
          id={`reject-booking-title-${group.groupKey}`}
          className="booking-reject-modal-title"
        >
          Reject this booking?
        </h3>

        <p className="booking-reject-modal-sub">
          Please provide a reason for rejecting this booking.
          <br />
          This is optional.
        </p>

        <textarea
          id={`reject-reason-${group.groupKey}`}
          className="booking-reject-reason-textarea booking-reject-modal-textarea"
          placeholder="Optional — let the customer know why you're declining this request..."
          value={rejectReasonDraft}
          onChange={(e) => setRejectReasonDraft(e.target.value)}
          disabled={isRejectingGroup}
          autoFocus
        />

        <div className="booking-reject-modal-counter">
          {rejectReasonDraft.length}/500
        </div>

        <div className="booking-reject-modal-actions">
          <button
            type="button"
            className="booking-reject-modal-cancel"
            disabled={isRejectingGroup}
            onClick={closeRejectReasonBox}
          >
            Cancel
          </button>

          <button
            type="button"
            className="booking-reject-confirm-btn"
            disabled={isRejectingGroup}
            onClick={() => submitGroupRejection(group)}
          >
            {isRejectingGroup ? "Rejecting..." : "Confirm Rejection"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )}
      </div>
    );
  };

  if (isProfileLoading) {
    return (
      <div className="dashboard-wrapper">
        <p className="caption" style={{ padding: '2rem', textAlign: 'center' }}>Loading your dashboard...</p>
      </div>
    );
  }

  // Admin-deleted account: the provider can log in, but only sees this notice.
  if (adminDeletionNotice) {
    const recoverUntilText = formatISTDateTime(adminDeletionNotice.recoverUntil);

    return (
      <div className="dashboard-wrapper">
        {createPortal(
          <div className="modal-overlay">
            <div
              className="modal-container text-center-modal-box admin-deleted-modal"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="admin-deleted-title"
            >
              <FaTimesCircle className="admin-deleted-icon" aria-hidden="true" />

              <h3 id="admin-deleted-title" className="admin-deleted-title">
                Your account has been Blocked by the Admin
              </h3>

              <p className="admin-deleted-message">
                For any queries,
                please reach the admin before{' '}
                {recoverUntilText ? <strong>{recoverUntilText}</strong> : 'the 15-day recovery period ends'}
                . After this date and time the account will no longer be recovered.
              </p>

              <div className="admin-deleted-contact">
                <div className="admin-deleted-contact-row">
                  <FaPhoneAlt aria-hidden="true" />
                  <a href={ADMIN_CONTACT_LINKS.phone}>{ADMIN_CONTACT_DETAILS.phone}</a>
                </div>
                <div className="admin-deleted-contact-row">
                  <FaWhatsapp aria-hidden="true" />
                  <a href={ADMIN_CONTACT_LINKS.whatsapp} target="_blank" rel="noopener noreferrer">
                    WhatsApp: {ADMIN_CONTACT_DETAILS.whatsapp}
                  </a>
                </div>
                {ADMIN_CONTACT_DETAILS.emails.map((email) => (
                  <div className="admin-deleted-contact-row" key={email}>
                    <FaEnvelope aria-hidden="true" />
                    <a href={`mailto:${email}`}>{email}</a>
                  </div>
                ))}
                <div className="admin-deleted-contact-row">
                  <FaMapMarkerAlt aria-hidden="true" />
                  <a href={ADMIN_CONTACT_LINKS.address} target="_blank" rel="noopener noreferrer">
                    {ADMIN_CONTACT_DETAILS.address}
                  </a>
                </div>
              </div>

              <div className="admin-deleted-actions">
                <button
                  type="button"
                  className="btn-primary admin-deleted-logout-btn"
                  onClick={handleAdminDeletionLogout}
                >
                  <FaSignOutAlt aria-hidden="true" />
                  Logout
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    );
  }

  return (
    <div className={`dashboard-wrapper ${isFocusMode ? 'nb-focus-mode' : ''}`}>

      {isFocusMode && (
        <div
          className="nb-focus-backdrop"
          onMouseDown={handleFocusBackdropClick}
          aria-hidden="true"
        />
      )}

      {/* ===== WELCOME HERO — framed provider photo left, illustration right ===== */}
      <section className={plainBlockClass('provider-welcome-hero')}>
        <div className="nb-hero-avatar-frame">

          {/* Purple circular profile frame */}
          <img
            className="nb-hero-frame-art"
            src={nbProfileFrame}
            alt=""
            aria-hidden="true"
          />

          {/* Provider profile photo */}
          <div className="nb-hero-avatar">
            {providerPhotoUrl && !hasAvatarError ? (
              <img
                src={providerPhotoUrl}
                alt={profileForm.full_name || "Provider profile"}
                onError={() => setHasAvatarError(true)}
              />
            ) : (
              <span className="nb-hero-initials">
                {providerInitials || "NB"}
              </span>
            )}
          </div>

        </div>

        <div className="provider-welcome-copy">
          <span className="provider-welcome-kicker">Welcome back,</span>
          <h1>{profileForm.full_name || "NariBazar Provider"}</h1>
          <p>Let's grow your business with NariBazar.</p>
        </div>

        <img className="nb-hero-art" src={nbHeroBanner} alt="" aria-hidden="true" />
      </section>

      {/* ===== TOP SECTION TASKBAR ===== */}
      <nav className="nb-taskbar" aria-label="Dashboard sections">
        {DASHBOARD_SECTIONS.map((section) => {
          const badge =
            section.id === 'enquiries' && totalUnreadEnquiries > 0
              ? totalUnreadEnquiries
              : null;
          return (
            <button
              key={section.id}
              type="button"
              className={`nb-taskbar-item ${activeSection === section.id ? 'is-active' : ''}`}
              onClick={() => handleSelectSection(section.id)}
              aria-pressed={activeSection === section.id}
            >
              <span className="nb-taskbar-icon">{section.icon}</span>
              <span className="nb-taskbar-label">{section.label}</span>
              {badge && <span className="nb-taskbar-badge">{badge}</span>}
            </button>
          );
        })}
      </nav>

      {isFocusMode && (
        <button
          type="button"
          className="nb-focus-exit"
          onClick={exitFocusMode}
          aria-label="Exit focused view"
          title="Exit focused view"
        >
          <FaTimes />
        </button>
      )}

      {/* ===== TOP SUMMARY STRIP ===== */}
      <section className={plainBlockClass('dashboard-top-management-grid provider-overview-grid')}>
        <div className="stat-box provider-stat-card">
          <div className="provider-stat-icon reviews-icon" aria-hidden="true"><FaStar /></div>
          <div className="provider-stat-copy">
            <p className="provider-stat-title">Total Reviews</p>
            <h3>{totalProviderReviewsCount}</h3>
            <span className="provider-stat-note">
              {totalProviderReviewsCount > 0 ? "Customer feedback received" : "No reviews yet"}
            </span>
          </div>
        </div>

        <div className="stat-box provider-stat-card">
          <div className="provider-stat-icon rating-icon" aria-hidden="true"><FaStar /></div>
          <div className="provider-stat-copy">
            <p className="provider-stat-title">Avg Review</p>
            <h3>{averageReviewRatingScore}</h3>
            <span className="provider-stat-note">
              {totalProviderReviewsCount > 0 ? "Based on your reviews" : "Be the first to get reviews"}
            </span>
          </div>
        </div>

        <div className={`status-card provider-stat-card provider-status-summary status-${providerApprovalStatus}`}>
          <img className="nb-leaf-decor nb-leaf-stat" src={nbLeafSprig} alt="" aria-hidden="true" />
          <div className="provider-stat-icon status-icon" aria-hidden="true"><FaShieldAlt /></div>

          <div className="provider-stat-copy provider-status-copy">
            <p className="provider-stat-title">Profile Status</p>

            {providerApprovalStatus === 'approved' && (
              <>
                <h3 className="profile-state-heading">Verified</h3>
                <span className="provider-stat-note">Your profile is live across NariBazar.</span>
              </>
            )}

            {providerApprovalStatus === 'pending' && (
              <>
                <h3 className="profile-state-heading pending-heading">Pending</h3>
                <span className="provider-stat-note">Waiting for admin approval.</span>
              </>
            )}

            {providerApprovalStatus === 'rejected' && (
              <>
                <h3 className="profile-state-heading rejected-heading">Rejected</h3>
                <span className="provider-stat-note rejection-status-reason">
                  {profileForm.rejection_reason || "Please review your profile details."}
                </span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* ===== MAIN TWO-COLUMN WORKSPACE ===== */}
      <div className="dashboard-layout-grid">

        {/* ---------- LEFT COLUMN ---------- */}
        <div className="left-column-stack">

          {/* PERSONAL DETAILS */}
          <section
            className={sectionClassFor('profile', 'personal-details-card')}
            ref={(node) => { sectionRefs.current.profile = node; }}
          >
            <div className="section-title-action-row">
              <h2>Personal Details</h2>
              <button type="button" className="btn-small-action btn-solid" onClick={openEditProfileModal}>
                <FaPen /> Edit Details
              </button>
            </div>

            <div className="nb-details-body">
              <div className="profile-details-display-fields">
                <div className="detail-display-row personal-detail-row">
                  <span className="detail-leading-icon" aria-hidden="true"><FaUser /></span>
                  <strong>Full Name</strong>
                  <span>{profileForm.full_name || "Not stated"}</span>
                </div>
                <div className="detail-display-row personal-detail-row">
                  <span className="detail-leading-icon" aria-hidden="true"><FaMobileAlt /></span>
                  <strong>Phone Number</strong>
                  <span>{profileForm.phone || "Not stated"}</span>
                </div>
                <div className="detail-display-row personal-detail-row">
                  <span className="detail-leading-icon" aria-hidden="true"><FaEnvelope /></span>
                  <strong>Email Address</strong>
                  <span>{profileForm.email || "Not stated"}</span>
                </div>
                <div className="detail-display-row personal-detail-row">
                  <span className="detail-leading-icon" aria-hidden="true"><FaMapMarkerAlt /></span>
                  <strong>Location</strong>
                  <span>{profileForm.city || "Not stated"}</span>
                </div>
                <div className="detail-display-row personal-detail-row">
                  <span className="detail-leading-icon" aria-hidden="true"><FaMapPin /></span>
                  <strong>PIN Code</strong>
                  <span>{profileForm.pin_code || "Not stated"}</span>
                </div>
              </div>

            </div>

          </section>

          {/* MY SERVICES — horizontal scroller */}
          <section
            className={sectionClassFor('services', 'services-dashboard-card')}
            ref={(node) => { sectionRefs.current.services = node; }}
          >
            <div className="services-section-header">
              <h2>My Services</h2>
              <button type="button" className="btn-primary" onClick={openAddServiceModal}>
                <FaPlus /> Add Service
              </button>
            </div>

            <div className="service-status-tabs" role="tablist" aria-label="Filter services by status">
              <button type="button" className={serviceStatusFilter === "all" ? "active" : ""} onClick={() => setServiceStatusFilter("all")}>
                All ({services.length})
              </button>
              <button type="button" className={serviceStatusFilter === "active" ? "active" : ""} onClick={() => setServiceStatusFilter("active")}>
                Active ({services.filter((s) => normalizeAvailabilityFlag(s.is_item_available, true)).length})
              </button>
              <button type="button" className={serviceStatusFilter === "paused" ? "active" : ""} onClick={() => setServiceStatusFilter("paused")}>
                Paused ({services.filter((s) => !normalizeAvailabilityFlag(s.is_item_available, true)).length})
              </button>
            </div>

            {services.length === 0 && (
              <p className="warning-text">Publish at least one service so customers can find you.</p>
            )}

            <div className="nb-service-rail">
              {filteredServices.length > 0 && (
                <button
                  type="button"
                  className="nb-rail-arrow nb-rail-arrow-left"
                  onClick={() => scrollServices(-1)}
                  aria-label="Scroll services left"
                >
                  <FaChevronLeft />
                </button>
              )}

              <div className="nb-service-scroller" ref={servicesScrollerRef}>
                {filteredServices.map((service) => {
                  const serviceTitle = service.custom_service_title || service.service_name || `Service ${service.id}`;
                  const isAvailable = normalizeAvailabilityFlag(service.is_item_available, true);

                  return (
                    <article
                      key={service.id}
                      className="nb-service-card"
                      role="button"
                      tabIndex={0}
                      onClick={() => openServiceDetails(service)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openServiceDetails(service);
                        }
                      }}
                      title="Open service details"
                    >
                      <div className="nb-service-cover">
                        <img src={service.service_profile_image || "/1.jpeg"} alt={serviceTitle} />
                      </div>

                      <h3 className="nb-service-title">{serviceTitle}</h3>
                      <span className="nb-service-category">{service.service_name}</span>

                      <div className="nb-service-status">
                        <span className={`nb-status-dot ${isAvailable ? 'is-active' : 'is-paused'}`}></span>
                        <span className={isAvailable ? 'status-active-green' : 'status-paused-red'}>
                          {isAvailable ? 'Active' : 'Paused'}
                        </span>

                        <label
                          className="checkbox-switch-container-label nb-service-switch"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isAvailable}
                            onChange={(e) =>
                              handleToggleIndividualServiceAvailability(service.id, e.target.checked)
                            }
                            className="native-hidden-checkbox"
                          />
                          <span className="custom-styled-toggle-box-indicator size-small"></span>
                        </label>
                      </div>

                      <div className="nb-service-actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="btn-service-action-edit"
                          onClick={() => openEditServiceModal(service)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn-service-action-edit"
                          onClick={() =>
                            navigate(`/provider-profile/${service.provider_id || profileForm.id}?service=${service.id}`)
                          }
                        >
                          View Profile
                        </button>
                        <button
                          type="button"
                          className="btn-service-action-delete"
                          onClick={() => handleDeleteService(service.id)}
                          aria-label={`Delete ${serviceTitle}`}
                        >
                          <FaTrash />
                        </button>
                      </div>
                    </article>
                  );
                })}

                {filteredServices.length === 0 && services.length > 0 && (
                  <div className="empty-filtered-services">No {serviceStatusFilter} services found.</div>
                )}
              </div>

              {filteredServices.length > 0 && (
                <button
                  type="button"
                  className="nb-rail-arrow nb-rail-arrow-right"
                  onClick={() => scrollServices(1)}
                  aria-label="Scroll services right"
                >
                  <FaChevronRight />
                </button>
              )}
            </div>
          </section>

          {/* SERVICE BOOKINGS */}
          <section
            className={sectionClassFor('bookings', 'provider-bookings-card')}
            ref={(node) => { sectionRefs.current.bookings = node; }}
          >
            <div className="section-title-action-row">
              <h2>Service Bookings</h2>
              <div className="nb-header-actions">
                <span className="booking-count-pill">{providerBookings.length} Total</span>
                {groupedProviderBookings.length > 0 && (
                  <button
                    type="button"
                    className="btn-small-action"
                    onClick={() => setIsAllBookingsModalOpen(true)}
                  >
                    View All
                  </button>
                )}
              </div>
            </div>

            {providerBookingsLoading ? (
              <p className="caption">Loading bookings...</p>
            ) : groupedProviderBookings.length === 0 ? (
              <div className="empty-enquiries"><p className="caption">No service bookings yet.</p></div>
            ) : (
              <div className="provider-booking-rail">
                {groupedProviderBookings.length > 0 && (
                  <button
                    type="button"
                    className="nb-rail-arrow nb-rail-arrow-left"
                    onClick={() => scrollBookings(-1)}
                    aria-label="Scroll bookings left"
                  >
                    <FaChevronLeft />
                  </button>
                )}

                <div className="provider-booking-list" ref={bookingsScrollerRef}>
                  {groupedProviderBookings.map((group) =>
                    renderBookingGroupRow(group)
                  )}
                </div>

                {groupedProviderBookings.length > 0 && (
                  <button
                    type="button"
                    className="nb-rail-arrow nb-rail-arrow-right"
                    onClick={() => scrollBookings(1)}
                    aria-label="Scroll bookings right"
                  >
                    <FaChevronRight />
                  </button>
                )}
              </div>
            )}
          </section>

        </div>

        {/* ---------- RIGHT COLUMN ---------- */}
        <div className="right-column">


          {/* MY AVAILABILITY */}
          <section
            className={sectionClassFor('availability', 'nb-availability-card')}
            ref={(node) => { sectionRefs.current.availability = node; }}
          >
            <div className="section-title-action-row">
              <h2>My Availability</h2>
              <button
                type="button"
                className="btn-small-action"
                onClick={() => setSelectedEditDate(getISTTodayDateString())}
              >
                Manage
              </button>
            </div>

            <div className="nb-availability-body">
              <div className="nb-calendar-panel">
                <div className="calendar-month-traversal-control-panel">
                  <button type="button" className="btn-calendar-nav-arrow" onClick={handleNavigateToPreviousMonth} aria-label="Previous month">
                    <FaChevronLeft />
                  </button>
                  <span className="calendar-active-month-heading-label">{currentMonthYearStringDisplay}</span>
                  <button type="button" className="btn-calendar-nav-arrow" onClick={handleNavigateToNextMonth} aria-label="Next month">
                    <FaChevronRight />
                  </button>
                </div>

                <div className="calendar-weekdays-grid">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                    <div key={day} className="weekday-label">{day}</div>
                  ))}
                </div>

                <div className="calendar-days-matrix-grid">{renderCalendarDaysGrid()}</div>

                <div className="calendar-legends-wrapper-row">
                  <span className="legend-item"><span className="legend-box label-completed"></span>Past</span>
                  <span className="legend-item"><span className="legend-box label-avail-green"></span>Free</span>
                  <span className="legend-item"><span className="legend-box label-partial-orange"></span>Partly busy</span>
                  <span className="legend-item"><span className="legend-box label-busy-red"></span>Busy</span>
                </div>
              </div>

              <div className="nb-availability-side">
                {/* Available / Not available — real, selectable options */}
                <div className="nb-availability-choices" role="radiogroup" aria-label="Booking availability">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={Boolean(profileForm.is_available)}
                    className={`nb-availability-option is-available ${profileForm.is_available ? 'is-selected' : ''}`}
                    onClick={() => updateProviderAvailability(true)}
                  >
                    <span className="nb-availability-dot"></span>
                    <span className="nb-availability-copy">
                      <strong>Available</strong>
                      <small>You are accepting customers</small>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={!profileForm.is_available}
                    className={`nb-availability-option is-unavailable ${!profileForm.is_available ? 'is-selected' : ''}`}
                    onClick={() => updateProviderAvailability(false)}
                  >
                    <span className="nb-availability-dot"></span>
                    <span className="nb-availability-copy">
                      <strong>Not available</strong>
                      <small>Not accepting customers</small>
                    </span>
                  </button>
                </div>

                <p className="calendar-hint-caption">
                  Tap any upcoming date to set its hourly slots.
                </p>
              </div>
            </div>
          </section>

          {/* MESSAGES */}
          <section
            className={`${sectionClassFor('messages', 'nb-chat-dashboard-card')} nb-normal-messages-section`}
            ref={(node) => { sectionRefs.current.messages = node; }}
          >
            <div className="section-title-action-row">
              <h2>Messages</h2>
            </div>

            <div className="nb-chat-stage">
              {/* Dedicated watermark layer — kept outside ChatPanel so the logo
                  cannot be hidden by ChatPanel's own background styles. */}
              <img
                className="nb-chat-watermark"
                src={nbWatermark}
                alt=""
                aria-hidden="true"
              />

              <div className="nb-chat-content-layer">
                <ChatPanel
                  role="provider"
                  currentId={Number(getLoggedInProviderId()) || null}
                />
              </div>
            </div>
          </section>

          {/* CUSTOMER ENQUIRIES */}
          <section
            className={sectionClassFor('enquiries', 'customer-enquiries-card')}
            ref={(node) => { sectionRefs.current.enquiries = node; }}
          >
            <div className="customer-enquiries-header">
              <h2>Customer Enquiries Received</h2>

              {services.length > 3 ? (
                <button
                  type="button"
                  className="enquiry-count-badge"
                  onClick={() => setEnquiryView(enquiryView === "all" ? "groups" : "all")}
                  aria-label={
                    enquiryView === "all"
                      ? "Show fewer enquiries"
                      : "View all enquiries"
                  }
                >
                  {enquiries.length}
                </button>
              ) : (
                <span className="enquiry-count-badge">
                  {enquiries.length}
                </span>
              )}
            </div>

            {services.length === 0 ? (
              <div className="empty-enquiries">
                <p className="caption">Add a service first to receive service-specific enquiries.</p>
              </div>
            ) : (
              <div className="enquiry-stack">
                {(enquiryView === "all" ? services : services.slice(0, 4)).map((service) => {
                  const title = service.custom_service_title || service.service_name || `Service ${service.id}`;
                  const unreadCount = getUnreadCountForService(service.id);
                  return (
                    <div key={`service-enquiries-${service.id}`} className="enquiry-service-group-row">
                      <div>
                        <button
                          type="button"
                          className="enquiry-service-name-btn"
                          onClick={() => openServiceEnquiries(service)}
                        >
                          {title}
                        </button>
                        {unreadCount > 0 && (
                          <span className="enquiry-unread-badge">{unreadCount} New</span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="enquiry-arrow-btn"
                        onClick={() => openServiceEnquiries(service)}
                        aria-label={`View ${title} enquiries`}
                      >
                        <FaChevronRight />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

        </div>
      </div>

      {/* SETTINGS ACTIONS — same horizontal line */}
      <section
        className={sectionClassFor('settings', 'nb-settings-footer-area')}
        ref={(node) => { sectionRefs.current.settings = node; }}
      >
        <div className="settings-footer-actions">
          <button
            type="button"
            className="settings-logout-btn"
            onClick={handleLogoutAction}
          >
            Log out
          </button>

          <button
            type="button"
            className="settings-delete-btn"
            onClick={() => setIsDeleteAccountModalOpen(true)}
          >
            Delete account
          </button>
        </div>
      </section>

      {/* =================================================================
          MODALS
          ================================================================= */}

      {/* SERVICE ENQUIRIES POPUP */}
      {selectedEnquiryService && (
        createPortal(
<div className="modal-overlay enquiry-service-modal-overlay" onClick={() => setSelectedEnquiryService(null)}>
          <div className="modal-container enquiry-service-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn-modal-close-x" onClick={() => setSelectedEnquiryService(null)} aria-label="Close service enquiries">
              <FaTimes />
            </button>
            <div className="enquiry-modal-heading">
              <div>
                <span className="enquiry-modal-kicker">Customer enquiries</span>
                <h3>{selectedEnquiryService.custom_service_title || selectedEnquiryService.service_name || `Service ${selectedEnquiryService.id}`}</h3>
              </div>
              <span className="enquiry-modal-count">{getServiceEnquiries(selectedEnquiryService.id).length} received</span>
            </div>
            <div className="enquiry-modal-list">
              {getServiceEnquiries(selectedEnquiryService.id).map((enquiry) => (
                <div key={enquiry.id} className="enquiry-row-item">
                  <div className="enquiry-row-main">
                    <div className="enquiry-meta">
                      <strong>{enquiry.customer_name}</strong>
                      {enquiry.customer_phone && <span className="phone-caption-tracker">{enquiry.customer_phone}</span>}
                    </div>
                    <p className="enquiry-msg">{enquiry.message}</p>
                  </div>
                  <div className="enquiry-contact-actions" aria-label="Contact customer">
                    <button type="button" className="enquiry-contact-btn whatsapp-contact-btn" onClick={() => openWhatsAppForEnquiry(enquiry.customer_phone)} aria-label={`Open WhatsApp for ${enquiry.customer_name || "customer"}`} title="WhatsApp customer" disabled={!normalizeCustomerPhone(enquiry.customer_phone)}>
                      <FaWhatsapp />
                    </button>
                    <a className={`enquiry-contact-btn phone-contact-btn ${!normalizeCustomerPhone(enquiry.customer_phone) ? "is-disabled" : ""}`} href={normalizeCustomerPhone(enquiry.customer_phone) ? `tel:${enquiry.customer_phone}` : undefined} aria-label={`Call ${enquiry.customer_name || "customer"}`} title="Call customer" onClick={(event) => { if (!normalizeCustomerPhone(enquiry.customer_phone)) event.preventDefault(); }}>
                      <FaPhoneAlt />
                    </a>
                  </div>
                </div>
              ))}
              {getServiceEnquiries(selectedEnquiryService.id).length === 0 && (
                <div className="empty-enquiries"><p className="caption">No enquiries received for this service yet.</p></div>
              )}
            </div>
          </div>
        </div>,
 document.body
)
      )}

      {/* SERVICE DETAILS POPUP (opened by clicking a service card) */}
      {isServiceMoreModalOpen && moreService && (
        createPortal(
<div className="modal-overlay" onClick={() => setIsServiceMoreModalOpen(false)}>
          <div className="modal-container service-more-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn-modal-close-x" onClick={() => setIsServiceMoreModalOpen(false)}>
              <FaTimes />
            </button>

            <div className="service-modal-head">
              <img
                src={moreService.service_profile_image || "/1.jpeg"}
                alt={moreService.custom_service_title || moreService.service_name}
                className="service-modal-cover"
              />
              <div>
                <h3>{moreService.custom_service_title || moreService.service_name}</h3>
                <span className="category-core-sub-caption">Category: {moreService.service_name}</span>
              </div>
            </div>

            <div className="modal-scrollable-content-body">
              <p className="service-desc-text-p">
                {moreService.service_bio || "No service description added yet."}
              </p>

              {moreService.experience && (
                <div
                  className="service-experience-display-card"
                  role="button"
                  tabIndex={0}
                  title="Open this service provider's profile experience"
                  onClick={() =>
                    navigate(
                      `/provider-profile/${moreService.provider_id || profileForm.id}?service=${moreService.id}#experience`
                    )
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      navigate(
                        `/provider-profile/${moreService.provider_id || profileForm.id}?service=${moreService.id}#experience`
                      );
                    }
                  }}
                >
                  <strong>Experience in this field</strong>
                  <p>{moreService.experience}</p>
                </div>
              )}

              {(moreService.certificates || []).length > 0 && (
                <div className="portfolio-row-view-container">
                  <strong className="field-group-desc-label">
                    Certificates ({moreService.certificates.length})
                  </strong>
                  <div className="photo-grid-accordion">
                    {moreService.certificates.map((img, idx) => (
                      <a
                        key={`${img}-${idx}`}
                        className="portfolio-thumb"
                        href={img}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <img src={img} alt={`Certificate ${idx + 1}`} />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="portfolio-row-view-container">
                <strong className="field-group-desc-label">
                  Portfolio samples ({(moreService.portfolio_images || []).length}/12)
                </strong>
                {(moreService.portfolio_images || []).length > 0 ? (
                  <div className="photo-grid-accordion">
                    {moreService.portfolio_images.map((img, idx) => (
                      <div key={idx} className="portfolio-thumb">
                        <img src={img} alt={`Portfolio sample ${idx + 1}`} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="caption">No portfolio images added yet.</p>
                )}
              </div>

              <div className="nested-sub-offers-table-wrapper">
                <table className="dashboard-nested-offers-data-table">
                  <thead>
                    <tr><th>Package</th><th>Price</th></tr>
                  </thead>
                  <tbody>
                    {(moreService.offers || []).map((offer, idx) => (
                      <tr key={offer.id || idx}>
                        <td>{offer.offer_name}</td>
                        <td>
                          ₹{parseFloat(offer.price_min || 0).toLocaleString("en-IN")} - ₹{parseFloat(offer.price_max || 0).toLocaleString("en-IN")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="modal-actions-wrapper">
              <button
                type="button"
                className="btn-small-cancel"
                onClick={() => setIsServiceMoreModalOpen(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => { setIsServiceMoreModalOpen(false); openEditServiceModal(moreService); }}
              >
                Edit this service
              </button>
            </div>
          </div>
        </div>,
 document.body
)
      )}

      {/* VIEW ALL BOOKINGS POPUP */}
      {isAllBookingsModalOpen && (
        createPortal(
<div className="modal-overlay" onClick={() => setIsAllBookingsModalOpen(false)}>
          <div className="modal-container all-bookings-modal" onClick={(e) => e.stopPropagation()}>
            <h3>All service bookings</h3>
            <p className="hourly-modal-subtext">
              {groupedProviderBookings.length} request{groupedProviderBookings.length === 1 ? '' : 's'} in total.
            </p>

            <div className="modal-scrollable-content-body all-bookings-scroll-area">
              <div className="provider-booking-rail all-bookings-rail">
                {groupedProviderBookings.length > 0 && (
                  <button
                    type="button"
                    className="nb-rail-arrow nb-rail-arrow-left"
                    onClick={() => scrollAllBookings(-1)}
                    aria-label="Previous service bookings"
                  >
                    <FaChevronLeft />
                  </button>
                )}

                <div className="provider-booking-list all-bookings-list" ref={allBookingsScrollerRef}>
                  {groupedProviderBookings.map((group) => renderBookingGroupRow(group))}
                </div>

                {groupedProviderBookings.length > 0 && (
                  <button
                    type="button"
                    className="nb-rail-arrow nb-rail-arrow-right"
                    onClick={() => scrollAllBookings(1)}
                    aria-label="Next service bookings"
                  >
                    <FaChevronRight />
                  </button>
                )}
              </div>

              {groupedProviderBookings.length === 0 && (
                <div className="empty-enquiries"><p className="caption">No service bookings yet.</p></div>
              )}
            </div>

          </div>
        </div>,
 document.body
)
      )}

      {/* MODAL 1: EDIT PROFILE */}
      {isProfileModalOpen && (
        createPortal(
<div
          className="modal-overlay"
          onClick={() => setIsProfileModalOpen(false)}
          role="presentation"
        >
          <div className="modal-container" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn-modal-close-x" onClick={() => setIsProfileModalOpen(false)}>
              <FaTimes />
            </button>
            <h3>Update storefront details</h3>
            <form onSubmit={handleProfileFormSubmit} className="modal-form-element">
              <div className="modal-input-block-container">
                <label>Full Name</label>
                <input
                  type="text"
                  name="full_name"
                  value={tempProfileForm.full_name || ""}
                  onChange={handleProfileInputChange}
                  required
                />
              </div>

              <div className="modal-input-block-container">
                <label>Phone Number</label>
                <input
                  type="tel"
                  name="phone"
                  value={tempProfileForm.phone || ""}
                  readOnly
                  onFocus={(e) => { e.target.blur(); setIsPhoneChangeNoticeOpen(true); }}
                  onClick={() => setIsPhoneChangeNoticeOpen(true)}
                  inputMode="numeric"
                  maxLength={10}
                  style={{ cursor: 'not-allowed', backgroundColor: '#f3f4f6' }}
                />
              </div>

              <div className="modal-input-block-container">
                <label>Email Address</label>
                <input
                  type="email"
                  name="email"
                  value={tempProfileForm.email || ""}
                  readOnly
                  onFocus={(e) => { e.target.blur(); setIsEmailChangeNoticeOpen(true); }}
                  onClick={() => setIsEmailChangeNoticeOpen(true)}
                  style={{ cursor: 'not-allowed', backgroundColor: '#f3f4f6' }}
                />
              </div>

              <div className="modal-input-block-container">
                <label>City Hub Location</label>
                <input
                  type="text"
                  name="city"
                  value={tempProfileForm.city || ""}
                  onChange={handleProfileInputChange}
                  required
                />
              </div>

              <div className="modal-input-block-container">
                <label>PIN Code</label>
                <input
                  type="text"
                  name="pin_code"
                  value={tempProfileForm.pin_code || ""}
                  onChange={handleProfileInputChange}
                  inputMode="numeric"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  required
                />
              </div>

              <div className="modal-actions-wrapper profile-edit-actions">
                <button type="button" className="btn-small-cancel" onClick={() => setIsProfileModalOpen(false)}>Discard</button>
                <button type="submit" className="btn-primary">Save profile</button>
              </div>
            </form>
          </div>
        </div>,
 document.body
)
      )}

      {/* PHONE NUMBER CHANGE NOTICE */}
      {isPhoneChangeNoticeOpen && (
        createPortal(
<div className="modal-overlay" onClick={() => setIsPhoneChangeNoticeOpen(false)}>
          <div className="modal-container text-center-modal-box" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn-modal-close-x" onClick={() => setIsPhoneChangeNoticeOpen(false)}>
              <FaTimes />
            </button>
            <h3 className="risk-header-title">Phone number can't be changed here</h3>
            <p className="risk-warning-body-text">
              Your phone number can't be changed from the provider dashboard directly.
              Only the admin can change it. Please contact the NariBazar team if you need to update it.
            </p>
            <div className="modal-actions-wrapper dual-grid-actions-wrapper">
              <button type="button" className="btn-small-cancel" onClick={() => setIsPhoneChangeNoticeOpen(false)}>Close</button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => { setIsPhoneChangeNoticeOpen(false); setIsProfileModalOpen(false); navigate('/contact'); }}
              >
                Contact NariBazar team
              </button>
            </div>
          </div>
        </div>,
 document.body
)
      )}

      {/* EMAIL CHANGE NOTICE */}
      {isEmailChangeNoticeOpen && (
        createPortal(
<div className="modal-overlay" onClick={() => setIsEmailChangeNoticeOpen(false)}>
          <div className="modal-container text-center-modal-box" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn-modal-close-x" onClick={() => setIsEmailChangeNoticeOpen(false)}>
              <FaTimes />
            </button>
            <h3 className="risk-header-title">Email can't be changed here</h3>
            <p className="risk-warning-body-text">
              Your email is verified and used for login, so it can't be changed from the dashboard directly.
              Please contact the NariBazar team if you need to update it.
            </p>
            <div className="modal-actions-wrapper dual-grid-actions-wrapper">
              <button type="button" className="btn-small-cancel" onClick={() => setIsEmailChangeNoticeOpen(false)}>Close</button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => { setIsEmailChangeNoticeOpen(false); setIsProfileModalOpen(false); navigate('/contact'); }}
              >
                Contact NariBazar team
              </button>
            </div>
          </div>
        </div>,
 document.body
)
      )}

      {/* MODAL 2: SERVICE GROUP EDITOR */}
      {isServiceModalOpen && (
        createPortal(
<div className="modal-overlay" onClick={() => setIsServiceModalOpen(false)}>
          <div className="modal-container multi-offer-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn-modal-close-x" onClick={() => setIsServiceModalOpen(false)}>
              <FaTimes />
            </button>

            <h3>{isEditingService ? 'Edit service' : 'Add a service'}</h3>

            <div className="modal-scrollable-content-body">
              <form onSubmit={handlePublishServicesForm} className="modal-form-element">

                <div className="modal-split-fields-grid">
                  <div className="modal-input-block-container modal-field-full">
                    <label>Category name *</label>
                    <select
                      value={modalServiceName}
                      onChange={handleCategoryDropdownSelection}
                      required
                      className="modal-select-field-element"
                    >
                      <option value="" disabled>-- Select a category --</option>
                      {dbCategoriesList
                        .filter((item) => item.trim().toLowerCase() !== 'others')
                        .map((item, idx) => <option key={idx} value={item}>{item}</option>)}
                      <option value="Others">Others ...</option>
                    </select>
                  </div>

                  <div className="modal-input-block-container modal-field-full">
                    <label>Subcategories *</label>

                    <div className="dashboard-subcategory-layout">
                      <div className="dashboard-subcategory-main">
                    <div className={`dashboard-subcategory-picker ${!modalServiceName ? 'is-disabled' : ''
                      }`}>
                      <button
                        type="button"
                        className="dashboard-subcategory-trigger"
                        disabled={!modalServiceName}
                        aria-haspopup="listbox"
                        aria-expanded={isModalSubcategoryDropdownOpen}
                        onClick={() => {
                          setIsModalSubcategoryDropdownOpen((open) => !open);
                          setActiveSubcategoryIndex(0);
                        }}
                        onKeyDown={handleSubcategoryTriggerKeyDown}
                      >
                        <span>
                          {modalSubcategoryNames.length > 0
                            ? `${modalSubcategoryNames.length} sub-categor${modalSubcategoryNames.length === 1 ? 'y' : 'ies'} selected`
                            : modalServiceName
                              ? 'Select sub-categories'
                              : 'Select category first'}
                        </span>
                        <span className="dashboard-subcategory-arrow">
                          {isModalSubcategoryDropdownOpen ? '⌃' : '⌄'}
                        </span>
                      </button>

                      {isModalSubcategoryDropdownOpen && modalServiceName && (
                        <div className="dashboard-subcategory-menu" role="listbox" aria-multiselectable="true">
                          {getModalSubcategoryOptions().map((subcategoryName, index) => {
                            const isSelected = isModalSubcategorySelected(subcategoryName);

                            return (
                              <button
                                type="button"
                                key={subcategoryName}
                                role="option"
                                aria-selected={isSelected}
                                className={`dashboard-subcategory-option ${isSelected ? 'selected' : ''} ${activeSubcategoryIndex === index ? 'keyboard-active' : ''}`}
                                onMouseEnter={() => setActiveSubcategoryIndex(index)}
                                onClick={() => toggleModalSubcategory(subcategoryName)}
                              >
                                <span>{subcategoryName}</span>
                                {isSelected && <span className="dashboard-subcategory-check">✓</span>}
                              </button>
                            );
                          })}

                          <button
                            type="button"
                            role="option"
                            aria-selected="false"
                            className={`dashboard-subcategory-option dashboard-subcategory-add-option ${activeSubcategoryIndex === getModalSubcategoryOptions().length ? 'keyboard-active' : ''}`}
                            onMouseEnter={() => setActiveSubcategoryIndex(getModalSubcategoryOptions().length)}
                            onClick={openAddSubcategoryRow}
                          >
                            <span>＋ Add manually</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {showAddSubcategoryInput && (
                      <div className="dashboard-subcategory-add-row">
                        <input
                          type="text"
                          autoFocus
                          className="dashboard-subcategory-add-input"
                          placeholder="Type a new sub-category"
                          value={newSubcategoryText}
                          onChange={(e) => setNewSubcategoryText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddModalSubcategory();
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              handleCancelAddModalSubcategory();
                            }
                          }}
                        />
                        <button
                          type="button"
                          className="dashboard-subcategory-add-cancel"
                          onClick={handleCancelAddModalSubcategory}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="dashboard-subcategory-add-confirm"
                          onClick={handleAddModalSubcategory}
                        >
                          Add
                        </button>
                      </div>
                    )}

                    <small className="dashboard-subcategory-help">
                      Choose one or more sub-categories for the selected category, or add your own.
                    </small>
                      </div>

                      <div className="dashboard-subcategory-side">
                    {modalSubcategoryNames.length > 0 ? (
                      <div className="dashboard-selected-subcategories">
                        <span className="dashboard-selected-subcategories-label">
                          Selected ({modalSubcategoryNames.length})
                        </span>
                        <div className="dashboard-selected-subcategory-list">
                          {modalSubcategoryNames.map((name) => (
                            <button
                              type="button"
                              key={name}
                              className="dashboard-selected-subcategory-chip"
                              onClick={() => toggleModalSubcategory(name)}
                              title={`Remove ${name}`}
                            >
                              <span>{name}</span>
                              <FaTimes aria-hidden="true" />
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="dashboard-selected-subcategories is-empty">
                        <span className="dashboard-selected-subcategories-label">
                          Selected (0)
                        </span>
                        <p className="dashboard-selected-empty">
                          No sub-categories selected yet.
                        </p>
                      </div>
                    )}
                      </div>
                    </div>
                  </div>

                  <div className="modal-input-block-container">
                    <label>Service cover image *</label>
                    <div className="single-photo-uploader-row">
                      {modalServiceProfileImage && (
                        <img src={modalServiceProfileImage} alt="Cover preview" className="single-photo-preview-thumbnail" />
                      )}
                      <button
                        type="button"
                        onClick={() => document.getElementById('serviceCategoryProfileCoverFileTrigger').click()}
                        className="btn-select-photo-trigger"
                      >
                        Select photo
                      </button>
                      <input
                        type="file"
                        id="serviceCategoryProfileCoverFileTrigger"
                        accept="image/*"
                        className="hidden-file-input"
                        onChange={(e) => handleProcessSingleImageSelection(e, setModalServiceProfileImage)}
                      />
                    </div>
                  </div>
                </div>

                <div className="modal-input-block-container service-title-input-block">
                  <label>Service title *</label>
                  <input
                    type="text"
                    placeholder="e.g., Royal Rajasthani Mehndi Studio"
                    value={modalCustomServiceTitle}
                    onChange={e => setModalCustomServiceTitle(e.target.value)}
                    required
                  />
                </div>

                <div className="modal-input-block-container">
                  <label>Service description *</label>
                  <textarea
                    placeholder="Describe what you offer, your experience and what's included..."
                    value={modalServiceBio}
                    onChange={e => setModalServiceBio(e.target.value)}
                    required
                    className="modal-textarea-fixed-height"
                  />
                </div>

                <div className="modal-input-block-container">
                  <label>Experience in this field <span className="optional-field-label">(Optional)</span></label>
                  <textarea
                    placeholder="Example: 5 years of experience in bridal mehendi and custom designs..."
                    value={modalServiceExperience}
                    onChange={e => setModalServiceExperience(e.target.value)}
                    className="modal-textarea-fixed-height service-experience-textarea"
                  />
                </div>

                <div className="modal-input-block-container">
                  <label className="portfolio-uploader-title-label">
                    Portfolio samples * ({modalPortfolioImages.length}/12)
                  </label>
                  <div className="modal-portfolio-preview-scroller-box">
                    {modalPortfolioImages.map((img, idx) => (
                      <div key={idx} className="portfolio-preview-thumb-wrapper">
                        <img src={img} alt={`Portfolio sample ${idx + 1}`} />
                        <button
                          type="button"
                          onClick={() => handleRemovePortfolioImageInForm(idx)}
                          className="btn-portfolio-remove-round"
                          aria-label={`Remove portfolio image ${idx + 1}`}
                        >
                          <FaTimes />
                        </button>
                      </div>
                    ))}

                    {modalPortfolioImages.length < 12 && (
                      <button
                        type="button"
                        className="portfolio-add-tile"
                        onClick={() => document.getElementById('categoryGridMultiFilesTrigger').click()}
                        aria-label="Add portfolio images"
                      >
                        <span className="portfolio-add-tile-icon">+</span>
                        <span className="portfolio-add-tile-text">Add</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="file"
                    id="categoryGridMultiFilesTrigger"
                    multiple
                    accept="image/*"
                    className="hidden-file-input"
                    onChange={(e) => handleProcessLocalGallerySelection(e, setModalPortfolioImages)}
                  />
                </div>

                {/* OPTIONAL CERTIFICATIONS — same section as provider registration (images only) */}
                <div className="svc-cert-section">
                  <div className="svc-cert-heading">
                    <strong className="svc-cert-title">
                      Professional Certifications
                      <span className="svc-cert-optional-badge">Optional</span>
                    </strong>
                    <p className="svc-cert-helper">
                      Add relevant certificates for this service if you have them. This is not required to publish the service.
                    </p>
                  </div>

                  <label
                    className={`svc-cert-upload-btn ${(isServiceCertUploading || modalServiceCertificates.length >= MAX_SERVICE_CERTIFICATES) ? 'is-disabled' : ''}`}
                  >
                    <span className="svc-cert-upload-icon" aria-hidden="true">📁</span>
                    <span className="svc-cert-upload-text">
                      <strong>
                        {isServiceCertUploading ? 'Uploading...' : 'Choose certification files'}
                      </strong>
                      <small>
                        JPG, JPEG or PNG • Multiple files allowed • Up to {MAX_SERVICE_CERTIFICATES}
                      </small>
                    </span>
                    <input
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png"
                      disabled={isServiceCertUploading || modalServiceCertificates.length >= MAX_SERVICE_CERTIFICATES}
                      onChange={handleServiceCertificateSelection}
                    />
                  </label>

                  {modalServiceCertificates.length > 0 && (
                    <div className="svc-cert-file-list">
                      {modalServiceCertificates.map((certificateUrl, index) => {
                        const certificateName =
                          modalCertificateFileNames[certificateUrl] || `Certificate ${index + 1}`;

                        return (
                          <div className="svc-cert-file-item" key={`${certificateUrl}-${index}`}>
                            <span className="svc-cert-file-icon" aria-hidden="true">✓</span>
                            <span className="svc-cert-file-name" title={certificateName}>
                              {certificateName}
                            </span>
                            <button
                              type="button"
                              className="svc-cert-remove-btn"
                              aria-label={`Remove ${certificateName}`}
                              onClick={() => handleRemoveServiceCertificate(index)}
                            >
                              ×
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className={`nb-service-form-availability ${modalIsAvailable ? 'state-active' : 'state-paused'}`}>
                  <div>
                    <strong className="booking-status-header">Service availability</strong>
                    <span className={`booking-status-subtext ${modalIsAvailable ? 'text-active-green' : 'text-paused-red'}`}>
                      {modalIsAvailable
                        ? 'Active — customers can book this service'
                        : 'Paused — customers cannot book this service'}
                    </span>
                  </div>
                  <label className="checkbox-switch-container-label">
                    <input
                      type="checkbox"
                      checked={Boolean(modalIsAvailable)}
                      onChange={(e) => setModalIsAvailable(e.target.checked)}
                      className="native-hidden-checkbox"
                    />
                    <span className="custom-styled-toggle-box-indicator"></span>
                  </label>
                </div>

                <div className="offers-fields-scroll-area">
                  <label className="portfolio-uploader-title-label">
                    Packages * (at least one)
                  </label>
                  {modalOffers.map((offer, index) => (
                    <div key={offer.id || index} className="offer-inputs-row-box">
                      <div className="offer-inputs-row-header-strip">
                        <h4>Package #{index + 1}</h4>
                        {modalOffers.length > 1 && (
                          <button type="button" className="remove-row-btn" onClick={() => removeOfferFieldFromForm(index)}>
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="modal-input-block-container">
                        <input
                          type="text"
                          placeholder="Package title"
                          value={offer.offer_name || ''}
                          onChange={e => handleOfferFieldChange(index, 'offer_name', e.target.value)}
                          required
                        />
                      </div>
                      <div className="price-inputs-split-row">
                        <input
                          type="number"
                          placeholder="Min price (₹)"
                          value={offer.price_min || ''}
                          onChange={e => handleOfferFieldChange(index, 'price_min', e.target.value)}
                          required
                        />
                        <input
                          type="number"
                          placeholder="Max price (₹)"
                          value={offer.price_max || ''}
                          onChange={e => handleOfferFieldChange(index, 'price_max', e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {modalOffers.length < 20 && (
                  <button type="button" className="btn-add-more-offers" onClick={addMoreOffersInForm}>
                    + Add another package ({modalOffers.length}/20)
                  </button>
                )}

                <div className="modal-actions-wrapper">
                  <button
                    type="button"
                    className="btn-small-cancel"
                    disabled={isSavingService}
                    onClick={() => setIsServiceModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary" disabled={isSavingService} aria-busy={isSavingService}>
                    {isSavingService ? 'Publishing...' : (isEditingService ? 'Save changes' : 'Publish service')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>,
 document.body
)
      )}

      {/* MODAL: HOURLY AVAILABILITY EDITOR */}
      {selectedEditDate && (
        createPortal(
<div className="modal-overlay" onClick={() => setSelectedEditDate(null)}>
          <div className="modal-container hourly-availability-modal" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="btn-modal-close-x" onClick={() => setSelectedEditDate(null)}>
              <FaTimes />
            </button>
            <h3>
              <button
                type="button"
                className="hourly-modal-date-btn"
                onClick={openHourlyDatePicker}
                title="Click to choose another date"
                aria-label="Choose another date"
                aria-expanded={isHourlyCalendarOpen}
              >
                <span>
                  {new Date(selectedEditDate + "T00:00:00").toLocaleDateString('en-US', { weekday: 'long' })}
                  {", "}
                  {new Date(selectedEditDate + "T00:00:00").toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                </span>
                <FaRegCalendarAlt aria-hidden="true" />
              </button>
            </h3>
            {isHourlyCalendarOpen ? (
              <div className="modal-scrollable-content-body">
                <div className="hourly-calendar-inline">
                  <p className="hourly-modal-subtext">Pick a date to view and edit its slots.</p>
                  <div className="calendar-month-traversal-control-panel">
                    <button
                      type="button"
                      className="btn-calendar-nav-arrow"
                      onClick={() => setHourlyCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
                      aria-label="Previous month"
                    >
                      <FaChevronLeft />
                    </button>
                    <span className="calendar-active-month-heading-label">
                      {hourlyCalendarMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </span>
                    <button
                      type="button"
                      className="btn-calendar-nav-arrow"
                      onClick={() => setHourlyCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
                      aria-label="Next month"
                    >
                      <FaChevronRight />
                    </button>
                  </div>
                  <div className="calendar-weekdays-grid">
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                      <div key={d} className="weekday-label">{d}</div>
                    ))}
                  </div>
                  <div className="calendar-days-matrix-grid">{renderHourlyCalendarDays()}</div>
                  <div className="calendar-legends-wrapper-row">
                    <span className="legend-item"><span className="legend-box label-completed"></span>Past</span>
                    <span className="legend-item"><span className="legend-box label-avail-green"></span>Free</span>
                    <span className="legend-item"><span className="legend-box label-partial-orange"></span>Partly busy</span>
                    <span className="legend-item"><span className="legend-box label-busy-red"></span>Busy</span>
                  </div>
                </div>
              </div>
            ) : (
              <>
            <p className="hourly-modal-subtext">
              Tap a slot to mark it busy or free. Customers can't book busy slots.
            </p>

            <div className="hourly-modal-quick-actions">
              <button type="button" className="btn-small-cancel" onClick={() => markWholeDayAvailable(selectedEditDate)}>
                Mark whole day free
              </button>
              <button type="button" className="btn-small-cancel hourly-mark-busy-btn" onClick={() => markWholeDayBusy(selectedEditDate)}>
                Mark whole day busy
              </button>
            </div>

            <div className="modal-scrollable-content-body">
              <div className="hourly-slots-grid">
                {BUSINESS_HOURS.map((hour) => {
                  const isReallyBooked = (bookedHoursFromBookings[selectedEditDate] || []).includes(hour);
                  const isManuallyBusy = getEditorBusyHours(selectedEditDate).includes(hour);
                  const isHourBusy = isReallyBooked || isManuallyBusy;
                  return (
                    <button
                      type="button"
                      key={hour}
                      disabled={isReallyBooked}
                      className={`hourly-slot-btn ${isHourBusy ? "hourly-slot-busy" : "hourly-slot-available"} ${isReallyBooked ? "hourly-slot-booked" : ""}`}
                      onClick={() => toggleHourBusyStatus(selectedEditDate, hour)}
                    >
                      <span className="hourly-slot-time-label">{formatHourSlotLabel(hour)}</span>
                      <span className="hourly-slot-status-label">
                        {isReallyBooked ? "Booked" : isHourBusy ? "Busy" : "Free"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

              </>
            )}

          </div>
        </div>,
 document.body
)
      )}

      {/* MODAL: VIEW BOOKING DETAILS */}
      {viewingBookingGroup && (() => {
        const group = groupedProviderBookings.find((g) => g.groupKey === viewingBookingGroup);
        if (!group) return null;
        const firstBooking = group.bookings[0];
        const statuses = new Set(group.bookings.map((b) => String(b.booking_status || "").toLowerCase()));
        const commonStatus = statuses.size === 1 ? [...statuses][0] : "mixed";
        const STATUS_LABELS = {
          pending: "Pending",
          confirmed: "Confirmed",
          completed: "Completed",
          cancelled: "Cancelled",
          rejected: "Rejected",
          mixed: "Mixed",
        };
        const STATUS_ICONS = {
          pending: <FaHourglassHalf />,
          confirmed: <FaCheckCircle />,
          completed: <FaCheckDouble />,
          cancelled: <FaTimesCircle />,
          rejected: <FaBan />,
          mixed: null,
        };
        const rejectionReason =
          commonStatus === "rejected"
            ? (group.bookings.find((b) => b.rejection_reason)?.rejection_reason || "")
            : "";
        const uniqueDates = [...new Set(group.bookings.map((b) => b.booking_date))];
        const hasSingleDate = uniqueDates.length <= 1;

        return (
          createPortal(
<div className="modal-overlay" onClick={() => setViewingBookingGroup(null)}>
            <div className="modal-container booking-details-modal" onClick={(e) => e.stopPropagation()}>
              <button type="button" className="btn-modal-close-x" onClick={() => setViewingBookingGroup(null)}>
                <FaTimes />
              </button>
              <h3>Booking request details</h3>

              <div className="modal-scrollable-content-body">
                <div className="booking-details-grid">
                  <div className="booking-details-field">
                    <span className="booking-details-label">Service</span>
                    <span className="booking-details-value">{firstBooking?.service_name || "Service"}</span>
                  </div>
                  <div className="booking-details-field">
                    <span className="booking-details-label">Customer</span>
                    <span className="booking-details-value">{firstBooking?.customer_name || "Customer"}</span>
                  </div>
                  <div className="booking-details-field">
                    <span className="booking-details-label">Date</span>
                    <span className="booking-details-value">
                      {hasSingleDate ? formatBookingDateLabel(uniqueDates[0]) : "Multiple dates"}
                    </span>
                  </div>
                  <div className="booking-details-field">
                    <span className="booking-details-label">Status</span>
                    <span className={`provider-booking-status status-${commonStatus}`}>
                      <span className="provider-booking-status-icon">{STATUS_ICONS[commonStatus]}</span>
                      {STATUS_LABELS[commonStatus] || commonStatus}
                    </span>
                  </div>
                  <div className="booking-details-field">
                    <span className="booking-details-label">Requested on</span>
                    <span className="booking-details-value">
                      {firstBooking?.created_at ? formatFullDateTimeLabel(firstBooking.created_at) : "—"}
                    </span>
                  </div>
                </div>

                <div className="booking-details-slots-section">
                  <span className="booking-details-label">
                    Time slots{hasSingleDate ? ` on ${formatBookingDateLabel(uniqueDates[0])}` : ""}
                  </span>
                  <div className="provider-booking-slot-chips">
                    {group.bookings.map((booking) => (
                      <span className="provider-booking-slot-chip" key={booking.id}>
                        {hasSingleDate
                          ? formatBookingTimeLabel(booking.booking_time)
                          : `${formatBookingDateShort(booking.booking_date)} · ${formatBookingTimeLabel(booking.booking_time)}`}
                      </span>
                    ))}
                  </div>
                </div>

                {rejectionReason && (
                  <div className="booking-details-field" style={{ marginTop: "16px" }}>
                    <span className="booking-details-label">Rejection reason</span>
                    <p className="provider-booking-rejection-note">{rejectionReason}</p>
                  </div>
                )}

                {(firstBooking?.customer_phone || firstBooking?.customer_email) && (
                  <div className="booking-details-field" style={{ marginTop: "16px" }}>
                    <span className="booking-details-label">Contact customer</span>
                    <div className="enquiry-contact-actions" aria-label="Contact customer">
                      {firstBooking?.customer_phone && (
                        <>
                          <button
                            type="button"
                            className="enquiry-contact-btn whatsapp-contact-btn"
                            onClick={() => openWhatsAppForEnquiry(firstBooking.customer_phone)}
                            aria-label={`Open WhatsApp for ${firstBooking.customer_name || "customer"}`}
                            title="WhatsApp customer"
                            disabled={!normalizeCustomerPhone(firstBooking.customer_phone)}
                          >
                            <FaWhatsapp />
                          </button>
                          <a
                            className={`enquiry-contact-btn phone-contact-btn ${!normalizeCustomerPhone(firstBooking.customer_phone) ? "is-disabled" : ""}`}
                            href={normalizeCustomerPhone(firstBooking.customer_phone) ? `tel:${firstBooking.customer_phone}` : undefined}
                            aria-label={`Call ${firstBooking.customer_name || "customer"}`}
                            title="Call customer"
                            onClick={(event) => {
                              if (!normalizeCustomerPhone(firstBooking.customer_phone)) event.preventDefault();
                            }}
                          >
                            <FaPhoneAlt />
                          </a>
                        </>
                      )}
                      {firstBooking?.customer_email && (
                        <a
                          className="enquiry-contact-btn email-contact-btn"
                          href={`mailto:${firstBooking.customer_email}`}
                          aria-label={`Email ${firstBooking.customer_name || "customer"}`}
                          title="Email customer"
                        >
                          <FaEnvelope />
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="modal-actions-wrapper">
                <button type="button" className="btn-primary" onClick={() => setViewingBookingGroup(null)}>Close</button>
              </div>
            </div>
          </div>,
 document.body
)
        );
      })()}

      {viewingRejectionGroup &&
  createPortal(
    <div
      className="modal-overlay"
      onClick={() => setViewingRejectionGroup(null)}
    >
      <div
        className="modal-container booking-rejection-view-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-rejection-reason-title"
      >
        <button
          type="button"
          className="btn-modal-close-x"
          onClick={() => setViewingRejectionGroup(null)}
          aria-label="Close rejection reason"
        >
          <FaTimes />
        </button>

        <div className="booking-rejection-view-icon">
          <FaBan />
        </div>

        <h3
          id="booking-rejection-reason-title"
          className="booking-rejection-view-title"
        >
          Rejection Reason
        </h3>

        <p className="booking-rejection-view-service">
          {viewingRejectionGroup.bookings?.[0]?.service_name || "Service"}
        </p>

        <div className="booking-rejection-view-reason">
          <strong>Your reason:</strong>
          <p>
            {viewingRejectionGroup.bookings?.find(
              (booking) => booking.rejection_reason
            )?.rejection_reason || "No reason provided."}
          </p>
        </div>

        <div className="booking-rejection-view-actions">
          <button
            type="button"
            className="booking-rejection-view-close"
            onClick={() => setViewingRejectionGroup(null)}
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  )}

      {/* MODAL 3: ACCOUNT DELETION */}
      {isDeleteAccountModalOpen &&
        createPortal(
          <div className="modal-overlay">
            <div className="modal-container text-center-modal-box">
              <button
                type="button"
                className="btn-modal-close-x"
                onClick={() => setIsDeleteAccountModalOpen(false)}
              >
                <FaTimes />
              </button>

              <h3 className="risk-header-title">Delete your account?</h3>

              <div className="modal-scrollable-content-body text-center-modal-box">
                <p className="risk-warning-body-text">
                  This starts the permanent deletion of your NariBazar data. It takes 30 days to complete.
                  You can stop it any time during that window by logging back into your account.
                </p>

                <div className="modal-actions-wrapper dual-grid-actions-wrapper">
                  <button
                    type="button"
                    className="btn-small-cancel"
                    onClick={() => setIsDeleteAccountModalOpen(false)}
                  >
                    Keep my account
                  </button>

                  <button
                    type="button"
                    className="btn-primary risk-delete-confirm-btn"
                    onClick={handleConfirmDeleteAccount}
                  >
                    Delete account
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )
      }

      {/* MODAL 4: LOGOUT */}
      {isLogoutModalOpen &&
        createPortal(
          <div className="modal-overlay">
            <div className="modal-container text-center-modal-box modal-logout-size-restriction">
              <button
                type="button"
                className="btn-modal-close-x"
                onClick={() => setIsLogoutModalOpen(false)}
              >
                <FaTimes />
              </button>

              <h3 className="risk-header-title">Log out?</h3>

              <p className="risk-warning-body-text">
                You'll need to sign in again to manage your storefront.
              </p>

              <div className="modal-actions-wrapper dual-grid-actions-wrapper logout-actions-grid-override">
                <button
                  type="button"
                  className="btn-disabled-secondary"
                  onClick={() => setIsLogoutModalOpen(false)}
                >
                  Stay signed in
                </button>

                <button
                  type="button"
                  className="btn-primary logout-confirm-color-override"
                  onClick={handleConfirmLogout}
                >
                  Log out
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      }

      {/* FOOTER */}
      <footer className={plainBlockClass('nb-dashboard-footer')}>
        <img className="nb-leaf-decor nb-leaf-footer-left" src={nbLeafSprig} alt="" aria-hidden="true" />
        <span>© {new Date().getFullYear()} NariBazar. All rights reserved.</span>
        <span className="nb-footer-tagline">Together we empower women ♥</span>
        <img className="nb-leaf-decor nb-leaf-footer-right" src={nbLeafSprig} alt="" aria-hidden="true" />
      </footer>
    </div>
  );
}

export default ProviderDashboard;