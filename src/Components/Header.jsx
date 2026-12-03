import {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate, useLocation } from "react-router-dom";
const Logo = "/image/logo2.jpeg";

import {
  FaSearch,
  FaUserCircle,
  FaTimes,
  FaMicrophone,
  FaBell,
  FaEye,
  FaUpload,
  FaTrashAlt,
  FaSignOutAlt,
  FaChevronDown,
  FaAngleRight,
  FaHistory,
} from "react-icons/fa";

import LogoRevealOverlay from "./LogoRevealOverlay";
import { showToast } from "./Toast/toastBus";
import { MAIN_CATEGORIES } from "../constants/categories";
import api from "../services/api";
import "./Header.css";

/* =========================================================
   NAVIGATION AND SECTIONS CONFIGURATION
========================================================= */
const BASE_NAV_MENU_ITEMS = [
  {
    name: "Home",
    path: "/",
    isMegaMenu: false,
    sections: [
      { id: "browse-categories", label: "Browse Categories" },
      { id: "recommended-services", label: "Recommended Services" },
      { id: "category-services", label: "Find for Your Need" },
      { id: "why-choose", label: "Why Choose Us" },
      { id: "how-it-works", label: "How It Works" },
    ],
  },
  {
    name: "Explore",
    path: "/explore",
    isMegaMenu: true,
    categories: [
      { label: "Beauty & Wellness", slug: "beauty-wellness" },
      { label: "Mehendi & Bridal", slug: "mehendi-bridal" },
      { label: "Tailoring & Fashion", slug: "tailoring-fashion" },
      { label: "Food & Catering", slug: "food-catering" },
      { label: "Education & Tutoring", slug: "education-tutoring" },
      { label: "Yoga & Fitness", slug: "yoga-fitness" },
      { label: "Home Services", slug: "home-services" },
      { label: "Arts & Crafts", slug: "arts-crafts" },
      { label: "Hospitality", slug: "hospitality" },
      { label: "House Cleaning", slug: "house-cleaning" },
      { label: "Others", slug: "others" },
    ],
  },
  {
    name: "About",
    path: "/about",
    isMegaMenu: false,
    sections: [
      { id: "why-naribazar", label: "Why NariBazar" },
      { id: "about-naribazar", label: "About NariBazar" },
      { id: "faq", label: "Frequently Asked Questions (FAQ)" },
    ],
  },
  {
    name: "Contact",
    path: "/contact",
    isMegaMenu: false,
    sections: [
      { id: "get-in-touch", label: "GET IN TOUCH" },
      { id: "women-led-marketplace", label: "OUR WOMEN-LED MARKETPLACE" },
    ],
  },
];

/* =========================================================
   EXPLORE DROPDOWN CATEGORIES (DYNAMIC)
   The list above is only the fallback. Real categories come from the
   backend, so a category added from the Admin panel shows up here
   automatically.
========================================================= */
const DEFAULT_EXPLORE_CATEGORIES =
  BASE_NAV_MENU_ITEMS.find((item) => item.name === "Explore")?.categories || [];

const slugifyCategory = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const buildExploreCategories = (rawList) => {
  const knownSlugs = new Map(
    DEFAULT_EXPLORE_CATEGORIES.map((c) => [c.label.toLowerCase(), c.slug])
  );
  const seen = new Set();
  const items = [];

  rawList.forEach((category) => {
    const label = String(
      category?.name ?? category?.category_name ?? category?.title ?? ""
    ).trim();
    if (!label) return;

    const key = label.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);

    items.push({
      label,
      slug: knownSlugs.get(key) || slugifyCategory(category?.slug || label),
    });
  });

  // "Others" must always stay last, same as the Explore page.
  return [
    ...items.filter((c) => c.label.toLowerCase() !== "others"),
    ...items.filter((c) => c.label.toLowerCase() === "others"),
  ];
};

// Normalises the different shapes the backend can answer with.
const unwrapList = (payload, keys = []) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  return [];
};

const getUserPhotoRemovedKey = (userId) =>
  `naaribazar_profile_photo_removed_${userId}`;

/* =========================================================
   SEARCH HISTORY (saved in this browser only, per account)
   Guests share one list; each logged-in user/provider gets their own.
========================================================= */
const SEARCH_HISTORY_PREFIX = "naribazar_search_history_";
const SEARCH_HISTORY_LIMIT = 20;

const getSearchHistoryKey = () => {
  try {
    if (localStorage.getItem("isLoggedIn") !== "true") {
      return `${SEARCH_HISTORY_PREFIX}guest`;
    }
    const storedUser = JSON.parse(localStorage.getItem("user") || "null");
    const accountRole = localStorage.getItem("role") || "user";
    const accountId =
      localStorage.getItem(
        accountRole === "provider" ? "provider_id" : "user_id"
      ) ||
      storedUser?.id ||
      "account";
    return `${SEARCH_HISTORY_PREFIX}${accountRole}_${accountId}`;
  } catch {
    return `${SEARCH_HISTORY_PREFIX}guest`;
  }
};

const readSearchHistory = () => {
  try {
    const parsed = JSON.parse(
      localStorage.getItem(getSearchHistoryKey()) || "[]"
    );
    return Array.isArray(parsed)
      ? parsed
          .filter((item) => typeof item === "string" && item.trim())
          .slice(0, SEARCH_HISTORY_LIMIT)
      : [];
  } catch {
    return [];
  }
};

const writeSearchHistory = (list) => {
  try {
    localStorage.setItem(getSearchHistoryKey(), JSON.stringify(list));
  } catch {
    // Storage blocked or full: history just won't persist.
  }
};

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const isProviderDashboard = location.pathname === "/provider-dashboard";

  const isActive = (path) =>
    path === "/"
      ? location.pathname === "/"
      : location.pathname.startsWith(path);

  /* =========================
     STATE
  ========================= */
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [role, setRole] = useState(null);
  const [profileImage, setProfileImage] = useState("");
  const [providerName, setProviderName] = useState("");

  const [showProviderPhotoMenu, setShowProviderPhotoMenu] = useState(false);
  const [showProviderPhotoViewer, setShowProviderPhotoViewer] = useState(false);
  const [uploadingProviderProfileImage, setUploadingProviderProfileImage] = useState(false);

  const [showUserPhotoMenu, setShowUserPhotoMenu] = useState(false);
  const [showUserPhotoViewer, setShowUserPhotoViewer] = useState(false);
  const [showAdminLogoutMenu, setShowAdminLogoutMenu] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const [scrolled, setScrolled] = useState(false);

  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [showHeaderSuggestions, setShowHeaderSuggestions] = useState(false);
  const [searchHistory, setSearchHistory] = useState(() => readSearchHistory());
  // Live data used ONLY for suggestions. It is built from the same data the
  // Explore page shows (approved providers' services + admin categories and
  // subcategories), so every suggestion leads to real service cards.
  const [headerSearchData, setHeaderSearchData] = useState({
    services: [],
    providers: [],
    subcategories: [],
  });

  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileExpandedSection, setMobileExpandedSection] = useState(null);

  const [showLogoAnim, setShowLogoAnim] = useState(false);

  const [exploreCategories, setExploreCategories] = useState(
    DEFAULT_EXPLORE_CATEGORIES
  );

  const searchRef = useRef(null);
  const profileRef = useRef(null);
  const providerProfileInputRef = useRef(null);
  const userProfileInputRef = useRef(null);
  const notificationRef = useRef(null);

  const recognitionRef = useRef(null);
  const logoAnimationTimerRef = useRef(null);

  const [isListening, setIsListening] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);

  /* =====================================================
     BULLETPROOF SECTION SCROLL WITH RETRY & OFFSET
  ===================================================== */
  const scrollToSectionWithOffset = (sectionId) => {
    let attempts = 0;
    const maxAttempts = 20;

    const interval = setInterval(() => {
      attempts++;
      const element = document.getElementById(sectionId);
      if (element) {
        clearInterval(interval);
        const headerOffset = 105;
        const elementPosition = element.getBoundingClientRect().top;
        const offsetPosition =
          elementPosition + window.pageYOffset - headerOffset;

        window.scrollTo({
          top: offsetPosition,
          behavior: "smooth",
        });
      } else if (attempts >= maxAttempts) {
        clearInterval(interval);
      }
    }, 100);
  };

  const handleSectionNavigation = (path, sectionId) => {
    setMobileMenuOpen(false);
    setMobileExpandedSection(null);

    if (location.pathname === path) {
      scrollToSectionWithOffset(sectionId);
      window.history.pushState(null, "", `${path}#${sectionId}`);
    } else {
      navigate(`${path}#${sectionId}`);
    }
  };

  const handleCategoryNavigation = (slug, label) => {
    setMobileMenuOpen(false);
    setMobileExpandedSection(null);
    navigate(`/explore?category=${encodeURIComponent(slug || label)}`);
  };

  /* =========================
     EXPLORE DROPDOWN: LOAD CATEGORIES FROM BACKEND
     Reloads when the Admin panel adds / renames / deletes a category.
  ========================= */
  const loadExploreCategories = useCallback(async () => {
    try {
      const response = await api.get("/categories/");
      const payload = response.data?.data ?? response.data;
      const list = Array.isArray(payload)
        ? payload
        : payload?.items ?? payload?.results ?? payload?.categories ?? [];

      const built = buildExploreCategories(Array.isArray(list) ? list : []);
      if (built.length > 0) setExploreCategories(built);
    } catch {
      // Keep the current / fallback list if the API is unavailable.
    }
  }, []);

  useEffect(() => {
    loadExploreCategories();
    window.addEventListener("categoriesChange", loadExploreCategories);
    return () => {
      window.removeEventListener("categoriesChange", loadExploreCategories);
    };
  }, [loadExploreCategories]);

  const NAV_MENU_ITEMS = useMemo(
    () =>
      BASE_NAV_MENU_ITEMS.map((item) =>
        item.name === "Explore"
          ? { ...item, categories: exploreCategories }
          : item
      ),
    [exploreCategories]
  );

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace("#", "");
      scrollToSectionWithOffset(targetId);
    }
  }, [location.pathname, location.hash]);

  /* =========================
     CLOSE NOTIFICATIONS OUTSIDE CLICK
  ========================= */
  useEffect(() => {
    const handleNotificationOutsideClick = (event) => {
      if (
        showNotifications &&
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setShowNotifications(false);
      }
    };

    document.addEventListener("mousedown", handleNotificationOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleNotificationOutsideClick);
    };
  }, [showNotifications]);

  /* =========================
     SEARCH HISTORY
  ========================= */
  useEffect(() => {
    // Reload when the account changes (login / logout) or another tab edits it.
    const syncSearchHistory = () => setSearchHistory(readSearchHistory());
    syncSearchHistory();
    window.addEventListener("authChange", syncSearchHistory);
    window.addEventListener("storage", syncSearchHistory);
    return () => {
      window.removeEventListener("authChange", syncSearchHistory);
      window.removeEventListener("storage", syncSearchHistory);
    };
  }, []);

  const saveSearchToHistory = useCallback((term) => {
    const clean = String(term || "").trim();
    if (!clean) return;

    const next = [
      clean,
      ...readSearchHistory().filter(
        (item) => item.toLowerCase() !== clean.toLowerCase()
      ),
    ].slice(0, SEARCH_HISTORY_LIMIT);

    writeSearchHistory(next);
    setSearchHistory(next);
  }, []);

  const removeSearchHistoryItem = useCallback((term) => {
    const next = readSearchHistory().filter((item) => item !== term);
    writeSearchHistory(next);
    setSearchHistory(next);
  }, []);

  const clearSearchHistory = useCallback(() => {
    writeSearchHistory([]);
    setSearchHistory([]);
  }, []);

  /* =========================
     SEARCH
  ========================= */
  const handleSearch = useCallback((overrideValue) => {
    const value = (overrideValue ?? query).trim().toLowerCase();
    if (!value) return;

    saveSearchToHistory(overrideValue ?? query);

    setQuery("");
    setShowHeaderSuggestions(false);

    if (value === "login" || value.includes("log in")) {
      navigate("/login");
      return;
    }

    if (
      value === "register" ||
      value.includes("registration") ||
      value.includes("sign up") ||
      value.includes("signup")
    ) {
      navigate("/login", { state: { openRegister: true } });
      return;
    }

    // Typing / choosing an exact category name behaves exactly like
    // clicking that category in the Explore dropdown.
    const matchedCategory = exploreCategories.find(
      (category) =>
        category.label.toLowerCase() === value ||
        category.slug === slugifyCategory(value)
    );

    if (matchedCategory) {
      navigate(
        `/explore?category=${encodeURIComponent(
          matchedCategory.slug || matchedCategory.label
        )}`
      );
      return;
    }

    navigate(`/explore?search=${encodeURIComponent(value)}`);
  }, [query, navigate, exploreCategories, saveSearchToHistory]);

  /* =========================
     VOICE SEARCH (AUTO-REDIRECT ON PAUSE)
  ========================= */
  const handleVoiceSearch = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showToast(
        "Voice search is not supported in this browser. Please use Google Chrome.",
        "warning"
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      const voiceText = event.results[0][0].transcript.trim().toLowerCase();

      if (voiceText === "login" || voiceText.includes("log in")) {
        setQuery("");
        navigate("/login");
        return;
      }

      if (
        voiceText === "register" ||
        voiceText.includes("registration") ||
        voiceText.includes("sign up") ||
        voiceText.includes("signup")
      ) {
        setQuery("");
        navigate("/login", { state: { openRegister: true } });
        return;
      }

      setQuery(voiceText);
      handleSearch(voiceText);
    };

    recognition.onerror = (event) => {
      console.error("Voice search error:", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  /* =========================
     HEADER SEARCH SUGGESTIONS
     Only things that exist on the Explore page are suggested:
     categories, subcategories, service titles and provider names of
     APPROVED providers.
  ========================= */
  const loadHeaderSearchData = useCallback(async () => {
    const [providersRes, servicesRes, subcategoriesRes] =
      await Promise.allSettled([
        api.get("/providers/"),
        api.get("/services/"),
        api.get("/subcategories/"),
      ]);

    const providers =
      providersRes.status === "fulfilled"
        ? unwrapList(providersRes.value.data, ["items", "results", "providers"])
        : null;

    const services =
      servicesRes.status === "fulfilled"
        ? unwrapList(servicesRes.value.data, ["items", "results", "services"])
        : [];

    const subcategories =
      subcategoriesRes.status === "fulfilled"
        ? unwrapList(subcategoriesRes.value.data, ["items", "results"])
        : [];

    // Explore only shows approved providers, so suggest only those.
    const approvedProviders = providers
      ? providers.filter(
          (provider) =>
            String(provider?.status || "").trim().toLowerCase() === "approved"
        )
      : null;

    const approvedIds = approvedProviders
      ? new Set(approvedProviders.map((provider) => Number(provider.id)))
      : null;

    const visibleServices = services.filter(
      (service) =>
        !approvedIds || approvedIds.has(Number(service.provider_id))
    );

    setHeaderSearchData({
      // Both the service title and the service name are suggested. For
      // services under "Others" the service name is the category name the
      // provider typed while registering.
      services: visibleServices
        .flatMap((service) => [
          service.custom_service_title,
          service.service_name,
        ])
        .map((value) => String(value || "").trim())
        .filter(Boolean),
      providers: (approvedProviders || [])
        .map((provider) => String(provider.full_name || "").trim())
        .filter(Boolean),
      subcategories: subcategories
        .map((item) => String(item?.name || "").trim())
        .filter(Boolean),
    });
  }, []);

  useEffect(() => {
    loadHeaderSearchData();
    window.addEventListener("categoriesChange", loadHeaderSearchData);
    return () => {
      window.removeEventListener("categoriesChange", loadHeaderSearchData);
    };
  }, [loadHeaderSearchData]);

  const headerSuggestions = useMemo(() => {
    const cleanQuery = query.trim().toLowerCase();
    if (cleanQuery.length < 2) return [];

    const pool = [
      ...exploreCategories.map((category) => ({
        label: category.label,
        type: "Category",
      })),
      ...headerSearchData.subcategories.map((label) => ({
        label,
        type: "Subcategory",
      })),
      ...headerSearchData.services.map((label) => ({
        label,
        type: "Service",
      })),
      ...headerSearchData.providers.map((label) => ({
        label,
        type: "Provider",
      })),
    ];

    return Array.from(
      new Map(
        pool
          .filter((item) => item.label.toLowerCase().includes(cleanQuery))
          .map((item) => [item.label.toLowerCase(), item])
      ).values()
    ).slice(0, 7);
  }, [query, headerSearchData, exploreCategories]);

  /* =========================
     ANIMATED PLACEHOLDER
  ========================= */
  useEffect(() => {
    const categories = MAIN_CATEGORIES || [];
    if (categories.length === 0) return undefined;

    const interval = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % categories.length);
    }, 2800);

    return () => clearInterval(interval);
  }, []);

  /* =========================
     AUTH SYNC
  ========================= */
  useEffect(() => {
    const syncAuth = () => {
      setIsLoggedIn(localStorage.getItem("isLoggedIn") === "true");
      setRole(localStorage.getItem("role"));

      try {
        const storedUser = JSON.parse(localStorage.getItem("user") || "null");

        if (localStorage.getItem("role") === "provider") {
          const providerId = localStorage.getItem("provider_id");
          setProviderName(
            storedUser?.full_name || storedUser?.provider_name || "Provider"
          );

          if (providerId) {
            api
              .get(`/providers/${providerId}`)
              .then((response) => {
                const provider =
                  response.data?.provider ||
                  response.data?.data ||
                  response.data ||
                  {};
                setProfileImage(provider?.profile_image || "");
                setProviderName(
                  provider?.full_name || storedUser?.full_name || "Provider"
                );
              })
              .catch(() => {
                setProfileImage(storedUser?.profile_image || "");
              });
          } else {
            setProfileImage(storedUser?.profile_image || "");
          }
        } else {
          setProviderName("");
          const userId = localStorage.getItem("user_id") || storedUser?.id;

          if (userId) {
            api
              .get(`/users/${userId}`)
              .then((response) => {
                const user =
                  response.data?.user ||
                  response.data?.data ||
                  response.data ||
                  {};

                if (
                  localStorage.getItem(getUserPhotoRemovedKey(userId)) === "true"
                ) {
                  setProfileImage("");
                  return;
                }

                setProfileImage(
                  user?.profile_image ||
                    user?.profile_image_url ||
                    user?.image ||
                    user?.avatar ||
                    user?.avatar_url ||
                    storedUser?.profile_image ||
                    ""
                );
              })
              .catch(() => {
                setProfileImage(storedUser?.profile_image || "");
              });
          } else {
            setProfileImage(storedUser?.profile_image || "");
          }
        }
      } catch {
        setProfileImage("");
        setProviderName("");
      }
    };

    syncAuth();
    window.addEventListener("storage", syncAuth);
    window.addEventListener("authChange", syncAuth);

    return () => {
      window.removeEventListener("storage", syncAuth);
      window.removeEventListener("authChange", syncAuth);
    };
  }, []);

  /* =========================
     NOTIFICATIONS
  ========================= */
  const loadNotifications = useCallback(async () => {
    if (!isLoggedIn || !role) {
      setNotifications([]);
      setUnreadNotificationCount(0);
      return;
    }

    try {
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      let notificationUrl = "";
      let unreadUrl = "";

      if (role === "provider") {
        const providerId =
          localStorage.getItem("provider_id") ||
          storedUser?.provider_id ||
          storedUser?.id;
        if (!providerId) return;

        notificationUrl = `/notifications/provider/${providerId}`;
        unreadUrl = `/notifications/provider/${providerId}/unread-count`;
      } else if (role === "user") {
        const userId =
          localStorage.getItem("user_id") ||
          storedUser?.user_id ||
          storedUser?.id;
        if (!userId) return;

        notificationUrl = `/notifications/user/${userId}`;
        unreadUrl = `/notifications/user/${userId}/unread-count`;
      } else if (role === "admin") {
        notificationUrl = "/notifications/admin";
        unreadUrl = "/notifications/admin/unread-count";
      } else {
        return;
      }

      const [notificationsResponse, unreadResponse] = await Promise.all([
        api.get(notificationUrl),
        api.get(unreadUrl),
      ]);

      const loadedNotifications = Array.isArray(notificationsResponse.data)
        ? notificationsResponse.data
        : [];

      setNotifications(loadedNotifications);
      setUnreadNotificationCount(
        Number(unreadResponse.data?.unread_count || 0)
      );
    } catch (error) {
      setNotifications([]);
      setUnreadNotificationCount(0);
    }
  }, [isLoggedIn, role]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!isLoggedIn || !role) return;
    const notificationInterval = setInterval(() => {
      loadNotifications();
    }, 5000);

    return () => clearInterval(notificationInterval);
  }, [isLoggedIn, role, loadNotifications]);

  useEffect(() => {
    if (!isProviderDashboard) {
      setShowProviderPhotoMenu(false);
      setShowProviderPhotoViewer(false);
      setShowAdminLogoutMenu(false);
    }
  }, [isProviderDashboard]);

  /* =========================
     SCROLL EFFECT & KEYBOARD
  ========================= */
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 60);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen(true);
      }
      if (e.key === "Escape") {
        setCommandOpen(false);
        setMobileMenuOpen(false);
        setShowProviderPhotoMenu(false);
        setShowProviderPhotoViewer(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  /* =========================
     BODY SCROLL LOCK
  ========================= */
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  const handleDeleteNotification = async (notificationId) => {
    try {
      await api.delete(`/notifications/${notificationId}`);
      setNotifications((previous) =>
        previous.filter((n) => n.id !== notificationId)
      );
      const deletedNotification = notifications.find(
        (n) => n.id === notificationId
      );
      if (deletedNotification && !deletedNotification.is_read) {
        setUnreadNotificationCount((previous) => Math.max(0, previous - 1));
      }
    } catch (error) {
      showToast("Unable to delete notification.", "error");
    }
  };

  /* =========================
     USER PROFILE PHOTO HANDLERS
  ========================= */
  const getUserId = () =>
    localStorage.getItem("user_id") ||
    JSON.parse(localStorage.getItem("user") || "null")?.id;

  const handleUserProfileImageChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!["image/png", "image/jpeg"].includes(file.type)) {
      showToast("Only PNG, JPG, and JPEG images are allowed.", "warning");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast("Profile image must be smaller than 5MB.", "warning");
      return;
    }

    const userId = getUserId();
    if (!userId || role !== "user") {
      showToast("Unable to find your user account.", "warning");
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setProfileImage(previewUrl);

    try {
      const formData = new FormData();
      formData.append("profile_image", file);

      const response = await api.put(`/users/${userId}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const updatedUser =
        response.data?.user || response.data?.data || response.data || {};
      const finalImage =
        updatedUser.profile_image ||
        updatedUser.profile_image_url ||
        updatedUser.image ||
        updatedUser.avatar ||
        updatedUser.avatar_url ||
        previewUrl;

      setProfileImage(finalImage);
      localStorage.removeItem(getUserPhotoRemovedKey(userId));

      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          id: userId,
          profile_image: finalImage,
        })
      );

      window.dispatchEvent(new Event("authChange"));
      showToast("Profile photo updated successfully.", "success");
    } catch (error) {
      setProfileImage("");
      showToast(
        error.response?.data?.detail || "Unable to update profile picture.",
        "error"
      );
    }
  };

  const handleRemoveUserProfileImage = async () => {
    const userId = getUserId();
    if (!userId || role !== "user") return;
    if (!profileImage) return;

    if (!window.confirm("Remove your profile photo?")) return;

    try {
      const formData = new FormData();
      formData.append("profile_image", "");

      await api.put(`/users/${userId}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setProfileImage("");
      localStorage.setItem(getUserPhotoRemovedKey(userId), "true");

      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          id: userId,
          profile_image: "",
        })
      );

      window.dispatchEvent(new Event("authChange"));
      showToast("Profile photo removed.", "success");
    } catch (error) {
      showToast("Unable to remove profile picture.", "error");
    }
  };

  /* =========================
     PROVIDER PROFILE PHOTO HANDLERS
  ========================= */
  const getProviderId = () => localStorage.getItem("provider_id");

  const handleProviderProfileImageChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!["image/png", "image/jpeg"].includes(file.type)) {
      showToast("Only PNG, JPG, and JPEG images are allowed.", "warning");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast("Profile image must be smaller than 5MB.", "warning");
      return;
    }

    const providerId = getProviderId();
    if (!providerId || role !== "provider") return;

    const previewUrl = URL.createObjectURL(file);
    setProfileImage(previewUrl);
    setUploadingProviderProfileImage(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "images/profiles");

      const uploadResponse = await api.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const uploadedUrl = uploadResponse.data?.url;
      if (!uploadedUrl) throw new Error("Image URL was not returned.");

      const providerResponse = await api.put(`/providers/${providerId}`, {
        profile_image: uploadedUrl,
      });

      const updatedProvider =
        providerResponse.data?.provider ||
        providerResponse.data?.data ||
        providerResponse.data ||
        {};

      const finalImage = updatedProvider.profile_image || uploadedUrl;
      setProfileImage(finalImage);
      setProviderName(
        updatedProvider.full_name || providerName || "Provider"
      );

      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          id: providerId,
          profile_image: finalImage,
          full_name: updatedProvider.full_name || providerName || "Provider",
        })
      );

      window.dispatchEvent(new Event("authChange"));
      window.dispatchEvent(
        new CustomEvent("provider-profile-photo-changed", {
          detail: { profile_image: finalImage },
        })
      );

      showToast("Profile photo updated successfully.", "success");
    } catch (error) {
      setProfileImage("");
      showToast("Unable to update profile picture.", "error");
    } finally {
      setUploadingProviderProfileImage(false);
      setShowProviderPhotoMenu(false);
    }
  };

  const handleRemoveProviderProfileImage = async () => {
    const providerId = getProviderId();
    if (!providerId || role !== "provider") return;
    if (!profileImage) return;

    if (!window.confirm("Remove your profile photo?")) return;

    setUploadingProviderProfileImage(true);

    try {
      const response = await api.put(`/providers/${providerId}`, {
        profile_image: "",
      });

      const updatedProvider =
        response.data?.provider ||
        response.data?.data ||
        response.data ||
        {};

      setProfileImage("");
      const storedUser = JSON.parse(localStorage.getItem("user") || "null");
      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          id: providerId,
          profile_image: "",
          full_name: updatedProvider.full_name || providerName || "Provider",
        })
      );

      window.dispatchEvent(new Event("authChange"));
      window.dispatchEvent(
        new CustomEvent("provider-profile-photo-changed", {
          detail: { profile_image: "" },
        })
      );

      showToast("Profile photo removed.", "success");
    } catch (error) {
      showToast("Unable to remove profile picture.", "error");
    } finally {
      setUploadingProviderProfileImage(false);
    }
  };

  /* =========================
     CLICK OUTSIDE HANDLERS
  ========================= */
  useEffect(() => {
    if (!showProviderPhotoMenu || !isProviderDashboard || role !== "provider") {
      return undefined;
    }

    const handleOutsidePointerDown = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowProviderPhotoMenu(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointerDown);
    };
  }, [showProviderPhotoMenu, isProviderDashboard, role]);

  useEffect(() => {
    if (!showUserPhotoMenu || role !== "user") return undefined;

    const handleUserProfileOutsideClick = (event) => {
      if (profileRef.current && !profileRef.current.contains(event.target)) {
        setShowUserPhotoMenu(false);
      }
    };

    document.addEventListener("pointerdown", handleUserProfileOutsideClick);
    return () => {
      document.removeEventListener("pointerdown", handleUserProfileOutsideClick);
    };
  }, [showUserPhotoMenu, role]);

  /* =========================
     PROFILE CLICK
  ========================= */
  const handleProviderProfileClick = () => {
    if (role === "provider") {
      if (isProviderDashboard) {
        setShowProviderPhotoMenu((previous) => !previous);
      } else {
        navigate("/provider-dashboard");
      }
      return;
    }

    if (role === "user") {
      if (location.pathname === "/user-dashboard") {
        setShowUserPhotoMenu((previous) => !previous);
      } else {
        navigate("/user-dashboard");
      }
      return;
    }

    if (role === "admin") {
      setShowAdminLogoutMenu((previous) => !previous);
      return;
    }

    handleDashboard();
  };

  /* =========================
     NOTIFICATION CLICK
  ========================= */
  const handleNotificationClick = async (notification) => {
    // Admin: open the provider (and service) this notification is about.
    // Redirect first so it works even if marking as read fails.
    if (
      role === "admin" &&
      String(notification.type || "").startsWith("ADMIN_")
    ) {
      setShowNotifications(false);

      navigate("/admin-dashboard", {
        state: notification.target_provider_id
          ? {
              openProviderId: notification.target_provider_id,
              openServiceId: notification.target_service_id || null,
            }
          : null,
      });

      if (!notification.is_read) {
        api
          .patch(`/notifications/${notification.id}/read`)
          .then(() => {
            setNotifications((prev) =>
              prev.map((item) =>
                item.id === notification.id ? { ...item, is_read: true } : item
              )
            );
            setUnreadNotificationCount((prev) => Math.max(0, prev - 1));
          })
          .catch((error) => {
            console.error("Unable to mark notification as read:", error);
          });
      }
      return;
    }

    try {
      if (!notification.is_read) {
        await api.patch(`/notifications/${notification.id}/read`);
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notification.id ? { ...item, is_read: true } : item
          )
        );
        setUnreadNotificationCount((prev) => Math.max(0, prev - 1));
      }

      setShowNotifications(false);

      if (role === "provider" && notification.type === "NEW_BOOKING") {
        navigate("/provider-dashboard", { state: { openSection: "bookings" } });
        return;
      }

      if (role === "user" && notification.type === "BOOKING_ACCEPTED") {
        navigate("/user-dashboard", { state: { openSection: "bookings" } });
        return;
      }

      if (role === "user" && notification.type === "BOOKING_COMPLETED") {
        navigate("/user-dashboard", { state: { openSection: "services" } });
        return;
      }
    } catch (error) {
      console.error("Unable to open notification:", error);
    }
  };

  /* =========================
     DASHBOARD & LOGOUT
  ========================= */
  const handleDashboard = () => {
    if (!isLoggedIn) {
      showToast("Login to view your profile", "warning");
      navigate("/login");
      return;
    }

    if (role === "provider") {
      navigate("/provider-dashboard");
    } else {
      navigate("/user-dashboard");
    }
  };

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const confirmLogout = () => {
    localStorage.removeItem("isLoggedIn");
    localStorage.removeItem("role");

    setIsLoggedIn(false);
    setRole(null);
    setProfileImage("");
    setProviderName("");
    setShowLogoutConfirm(false);

    navigate("/login");
  };

  /* =========================
     COMMAND PALETTE & LOGO ANIMATION
  ========================= */
  const handleCommandClick = (path) => {
    setCommandOpen(false);
    setQuery("");
    navigate(path);
  };

  const handleLogoClick = (e) => {
    e.preventDefault();
    if (showLogoAnim) return;

    setShowLogoAnim(true);
    if (logoAnimationTimerRef.current) {
      window.clearTimeout(logoAnimationTimerRef.current);
    }

    logoAnimationTimerRef.current = window.setTimeout(() => {
      setShowLogoAnim(false);
      navigate("/");
      logoAnimationTimerRef.current = null;
    }, 10000);
  };

  const handleLogoAnimationClose = () => {
    if (logoAnimationTimerRef.current) {
      window.clearTimeout(logoAnimationTimerRef.current);
      logoAnimationTimerRef.current = null;
    }
    setShowLogoAnim(false);
    navigate("/");
  };

  useEffect(() => {
    return () => {
      if (logoAnimationTimerRef.current) {
        window.clearTimeout(logoAnimationTimerRef.current);
      }
    };
  }, []);

  /* =========================
     MOBILE MENU
  ========================= */
  const toggleMobileMenu = () => {
    setMobileMenuOpen((prev) => !prev);
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    setMobileExpandedSection(null);
  };

  const toggleMobileSubsections = (menuName) => {
    setMobileExpandedSection((prev) => (prev === menuName ? null : menuName));
  };

  return (
    <>
      {/* =====================================================
          HEADER
      ===================================================== */}
      <header className={`header ${scrolled ? "scrolled" : ""}`}>
        {/* LOGO */}
        <div className="logo">
          <Link
            to="/"
            className="logo-link"
            onClick={handleLogoClick}
            aria-label="NariBazar Home"
          >
            <img src={Logo} alt="NariBazar Logo" />
            <h4 className="logo-text">
              <span className="nari">Nari</span>
              <span className="bazar">Bazar</span>
            </h4>
          </Link>
        </div>

        {/* =================================================
            DESKTOP NAV WITH UNIFIED ARROW BULLETS
        ================================================= */}
        <nav className="nav-links">
          {NAV_MENU_ITEMS.map((item) => (
            <div key={item.name} className="nav-item-container">
              <Link
                to={item.path}
                className={`nav-main-link ${isActive(item.path) ? "active" : ""}`}
              >
                <span>{item.name}</span>
                {(item.sections?.length > 0 || item.categories?.length > 0) && (
                  <FaChevronDown className="nav-arrow-icon" />
                )}
              </Link>

              {/* EXPLORE MEGA DROPDOWN (2-3 COLUMNS WITH ARROW BULLETS) */}
              {item.isMegaMenu && item.categories?.length > 0 && (
                <div className="nav-hover-dropdown explore-mega-dropdown">
                  <div className="nav-dropdown-header">
                    <span>EXPLORE CATEGORIES</span>
                  </div>
                  <div className="explore-categories-grid">
                    {item.categories.map((cat) => (
                      <button
                        key={cat.slug}
                        type="button"
                        className="mega-category-btn"
                        onClick={() =>
                          handleCategoryNavigation(cat.slug, cat.label)
                        }
                      >
                        <FaAngleRight className="nav-dropdown-bullet" />
                        <span>{cat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* STANDARD SECTIONS DROPDOWN (HOME, ABOUT, CONTACT) */}
              {!item.isMegaMenu && item.sections?.length > 0 && (
                <div className="nav-hover-dropdown">
                  <div className="nav-dropdown-header">
                    {item.name} Sections
                  </div>
                  <ul className="nav-dropdown-list">
                    {item.sections.map((sec) => (
                      <li key={sec.id}>
                        <button
                          type="button"
                          className="nav-dropdown-btn"
                          onClick={() =>
                            handleSectionNavigation(item.path, sec.id)
                          }
                        >
                          <FaAngleRight className="nav-dropdown-bullet" />
                          <span>{sec.label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}
        </nav>

        {/* RIGHT ACTIONS */}
        <div className="nav-actions">
          {/* SEARCH CONTAINER */}
          <div ref={searchRef} className="search-container active">
            <FaSearch className="search-icon" onClick={() => handleSearch()} />

            <div className="search-input-wrapper">
              <input
                type="text"
                placeholder=""
                value={query}
                autoComplete="off"
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowHeaderSuggestions(true);
                }}
                onFocus={() => setShowHeaderSuggestions(true)}
                onBlur={() => {
                  setTimeout(() => setShowHeaderSuggestions(false), 150);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.stopPropagation();
                    if (query.trim()) handleSearch();
                  }
                  if (e.key === "Escape") {
                    setQuery("");
                    setShowHeaderSuggestions(false);
                  }
                }}
              />

              {!query && MAIN_CATEGORIES.length > 0 && (
                <div className="search-placeholder-slider" aria-hidden="true">
                  <span
                    key={placeholderIndex}
                    className="search-placeholder-item"
                  >
                    Search for {MAIN_CATEGORIES[placeholderIndex]}
                  </span>
                </div>
              )}
            </div>

            {showHeaderSuggestions && headerSuggestions.length > 0 && (
              <ul className="header-search-suggestions">
                {headerSuggestions.map((suggestion) => (
                  <li key={`${suggestion.type}-${suggestion.label}`}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSearch(suggestion.label)}
                    >
                      <FaSearch className="suggestion-icon" />
                      <span className="suggestion-label">
                        {suggestion.label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {/* SEARCH HISTORY: shown when the box is focused and empty */}
            {showHeaderSuggestions &&
              !query.trim() &&
              searchHistory.length > 0 && (
                <div className="header-search-history">
                  <div className="search-history-header">
                    <span>Recent searches</span>
                    <button
                      type="button"
                      className="search-history-clear"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={clearSearchHistory}
                    >
                      Clear all
                    </button>
                  </div>

                  <ul className="search-history-list">
                    {searchHistory.map((item) => (
                      <li key={item} className="search-history-item">
                        <button
                          type="button"
                          className="search-history-select"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => handleSearch(item)}
                        >
                          <FaHistory className="search-history-icon" />
                          <span className="search-history-label">{item}</span>
                        </button>
                        <button
                          type="button"
                          className="search-history-remove"
                          aria-label={`Remove ${item} from recent searches`}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => removeSearchHistoryItem(item)}
                        >
                          <FaTimes />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            <button
              type="button"
              className={`mic-button ${isListening ? "listening" : ""}`}
              onClick={handleVoiceSearch}
              title="Voice Search"
              aria-label="Voice Search"
            >
              <FaMicrophone className="mic-icon" />
            </button>

            {query && (
              <FaTimes
                className="close-icon"
                onClick={() => {
                  if (recognitionRef.current && isListening) {
                    recognitionRef.current.stop();
                  }
                  setQuery("");
                  setShowHeaderSuggestions(false);
                }}
              />
            )}
          </div>

          {/* NOTIFICATION WRAPPER */}
          <div ref={notificationRef} className="notification-wrapper">
            {isLoggedIn && (
              <button
                type="button"
                className="notification-button"
                onClick={() => setShowNotifications((prev) => !prev)}
                aria-label="Notifications"
              >
                <FaBell />
                {unreadNotificationCount > 0 && (
                  <span className="notification-badge">
                    {unreadNotificationCount > 99
                      ? "99+"
                      : unreadNotificationCount}
                  </span>
                )}
              </button>
            )}

            {/* NOTIFICATION POPUP */}
            {showNotifications && (
              <div className="notification-popup">
                <div className="notification-popup-header">
                  <div>
                    <h3>Notifications</h3>
                    <span>
                      {unreadNotificationCount > 0
                        ? `${unreadNotificationCount} unread`
                        : "All caught up"}
                    </span>
                  </div>

                  <div className="notification-popup-header-actions">
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        className="mark-all-read-btn"
                        onClick={async () => {
                          try {
                            if (role === "provider") {
                              const providerId =
                                localStorage.getItem("provider_id");
                              if (!providerId) return;
                              await api.patch(
                                `/notifications/provider/${providerId}/read-all`
                              );
                            } else if (role === "user") {
                              const userId = localStorage.getItem("user_id");
                              if (!userId) return;
                              await api.patch(
                                `/notifications/user/${userId}/read-all`
                              );
                            } else if (role === "admin") {
                              await api.patch("/notifications/admin/read-all");
                            }

                            setNotifications((prev) =>
                              prev.map((n) => ({ ...n, is_read: true }))
                            );
                            setUnreadNotificationCount(0);
                          } catch (error) {
                            console.error("Unable to mark all read:", error);
                          }
                        }}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                </div>

                <div className="notification-list">
                  {notifications.length === 0 ? (
                    <div className="notification-empty">
                      <FaBell />
                      <p>No notifications yet</p>
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <div
                        key={notification.id}
                        className={`notification-item ${
                          notification.is_read ? "read" : "unread"
                        }`}
                        onClick={() => handleNotificationClick(notification)}
                      >
                        <div className="notification-icon">
                          <FaBell />
                        </div>

                        <div className="notification-content">
                          <strong>{notification.title}</strong>
                          <p>{notification.message}</p>
                          <span>
                            {notification.created_at
                              ? new Date(
                                  notification.created_at
                                ).toLocaleString()
                              : ""}
                          </span>
                        </div>

                        <div className="notification-item-actions">
                          {!notification.is_read && (
                            <span className="notification-unread-dot" />
                          )}

                          <button
                            type="button"
                            className="notification-delete-button"
                            title="Delete notification"
                            aria-label="Delete notification"
                            onClick={(event) => {
                              event.stopPropagation();
                              handleDeleteNotification(notification.id);
                            }}
                          >
                            <FaTrashAlt />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* LOGIN / PROFILE */}
          {!isLoggedIn ? (
            <button className="login-btn" onClick={() => navigate("/login")}>
              Login
            </button>
          ) : (
            <div ref={profileRef} className="profile-menu">
              {role === "provider" && isProviderDashboard && (
                <input
                  ref={providerProfileInputRef}
                  className="provider-header-profile-input"
                  type="file"
                  accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                  onChange={handleProviderProfileImageChange}
                  disabled={uploadingProviderProfileImage}
                />
              )}

              {profileImage ? (
                <button
                  type="button"
                  className="header-profile-photo-button"
                  onClick={handleProviderProfileClick}
                  aria-label="Open profile"
                  disabled={uploadingProviderProfileImage}
                >
                  <img
                    src={profileImage}
                    alt={`${providerName || "User"} profile`}
                    className="profile-icon profile-icon-image"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  className="header-profile-icon-button"
                  onClick={handleProviderProfileClick}
                  aria-label="Open profile"
                  disabled={uploadingProviderProfileImage}
                >
                  <FaUserCircle className="profile-icon" />
                </button>
              )}

              {/* PROVIDER PHOTO MENU */}
              {role === "provider" &&
                isProviderDashboard &&
                showProviderPhotoMenu && (
                  <div className="provider-header-photo-menu">
                    <button
                      type="button"
                      disabled={
                        !profileImage || uploadingProviderProfileImage
                      }
                      onClick={() => {
                        setShowProviderPhotoMenu(false);
                        setShowProviderPhotoViewer(true);
                      }}
                    >
                      <FaEye />
                      <span>View photo</span>
                    </button>

                    <button
                      type="button"
                      disabled={uploadingProviderProfileImage}
                      onClick={() => providerProfileInputRef.current?.click()}
                    >
                      <FaUpload />
                      <span>
                        {uploadingProviderProfileImage
                          ? "Updating..."
                          : "Upload photo"}
                      </span>
                    </button>

                    <button
                      type="button"
                      className="provider-header-photo-danger"
                      disabled={
                        !profileImage || uploadingProviderProfileImage
                      }
                      onClick={() => {
                        setShowProviderPhotoMenu(false);
                        handleRemoveProviderProfileImage();
                      }}
                    >
                      <FaTrashAlt />
                      <span>Remove photo</span>
                    </button>

                    <button
                      type="button"
                      className="header-profile-logout"
                      onClick={() => {
                        setShowProviderPhotoMenu(false);
                        handleLogout();
                      }}
                    >
                      <FaSignOutAlt />
                      <span>Logout</span>
                    </button>
                  </div>
                )}

              {/* USER PHOTO MENU */}
              {role === "user" &&
                location.pathname === "/user-dashboard" && (
                  <input
                    ref={userProfileInputRef}
                    className="provider-header-profile-input"
                    type="file"
                    accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                    onChange={handleUserProfileImageChange}
                  />
                )}

              {role === "user" &&
                location.pathname === "/user-dashboard" &&
                showUserPhotoMenu && (
                  <div className="provider-header-photo-menu">
                    <button
                      type="button"
                      disabled={!profileImage}
                      onClick={() => {
                        setShowUserPhotoMenu(false);
                        setShowUserPhotoViewer(true);
                      }}
                    >
                      <FaEye />
                      <span>View photo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => userProfileInputRef.current?.click()}
                    >
                      <FaUpload />
                      <span>Upload photo</span>
                    </button>

                    <button
                      type="button"
                      className="provider-header-photo-danger"
                      disabled={!profileImage}
                      onClick={() => {
                        setShowUserPhotoMenu(false);
                        handleRemoveUserProfileImage();
                      }}
                    >
                      <FaTrashAlt />
                      <span>Remove photo</span>
                    </button>

                    <button
                      type="button"
                      className="header-profile-logout"
                      onClick={() => {
                        setShowUserPhotoMenu(false);
                        handleLogout();
                      }}
                    >
                      <FaSignOutAlt />
                      <span>Logout</span>
                    </button>
                  </div>
                )}

              {role === "admin" && showAdminLogoutMenu && (
                <div className="provider-header-photo-menu">
                  <button
                    type="button"
                    className="header-profile-logout"
                    onClick={() => {
                      setShowAdminLogoutMenu(false);
                      handleLogout();
                    }}
                  >
                    <FaSignOutAlt />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* MOBILE HAMBURGER BUTTON */}
        <div className="mobile-header-actions">
          <button
            className={`hamburger-btn ${mobileMenuOpen ? "is-open" : ""}`}
            onClick={toggleMobileMenu}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            type="button"
          >
            <span className="hamburger-line line-one" />
            <span className="hamburger-line line-two" />
            <span className="hamburger-line line-three" />
          </button>
        </div>
      </header>

      {/* LOGOUT CONFIRMATION POPUP */}
      {showLogoutConfirm && (
        <div
          className="logout-confirm-overlay"
          onClick={() => setShowLogoutConfirm(false)}
        >
          <div
            className="logout-confirm-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
          >
            <h3 id="logout-confirm-title">Logout?</h3>
            <p>Are you sure you want to logout?</p>

            <div className="logout-confirm-actions">
              <button
                type="button"
                className="logout-cancel-btn"
                onClick={() => setShowLogoutConfirm(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="logout-confirm-btn"
                onClick={confirmLogout}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHOTO VIEWERS */}
      {role === "provider" &&
        isProviderDashboard &&
        showProviderPhotoViewer &&
        profileImage && (
          <div
            className="provider-header-photo-viewer-overlay"
            onClick={() => setShowProviderPhotoViewer(false)}
            role="dialog"
            aria-modal="true"
          >
            <div
              className="provider-header-photo-viewer-image-wrap"
              onClick={(event) => event.stopPropagation()}
            >
              <img
                src={profileImage}
                alt={`${providerName || "Provider"} profile`}
                className="provider-header-photo-viewer-image"
              />
              <button
                type="button"
                className="provider-header-photo-viewer-close"
                onClick={() => setShowProviderPhotoViewer(false)}
              >
                <FaTimes />
              </button>
            </div>
          </div>
        )}

      {role === "user" &&
        location.pathname === "/user-dashboard" &&
        showUserPhotoViewer &&
        profileImage &&
        createPortal(
          <div
            className="photo-viewer-overlay"
            onClick={() => setShowUserPhotoViewer(false)}
            role="dialog"
            aria-modal="true"
          >
            <div onClick={(event) => event.stopPropagation()}>
              <img
                src={profileImage}
                alt="User profile"
                className="photo-viewer-image"
              />
              <button
                type="button"
                className="photo-viewer-close"
                onClick={() => setShowUserPhotoViewer(false)}
              >
                <FaTimes />
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* MOBILE MENU WITH ACCORDION SECTIONS & CATEGORIES */}
      <div className={`mobile-nav-container ${mobileMenuOpen ? "open" : ""}`}>
        <div className="mobile-nav-overlay" onClick={closeMobileMenu} />

        <nav className="mobile-nav-menu" aria-hidden={!mobileMenuOpen}>
          <div className="mobile-menu-header">
            <div className="mobile-menu-brand">
              <img src={Logo} alt="" />
              <span>
                Nari<span>Bazar</span>
              </span>
            </div>

            <button
              className="mobile-nav-close"
              onClick={closeMobileMenu}
              aria-label="Close menu"
              type="button"
            >
              <FaTimes />
            </button>
          </div>

          <div className="mobile-nav-links">
            {NAV_MENU_ITEMS.map((item) => {
              const isExpanded = mobileExpandedSection === item.name;
              const hasSubItems =
                (item.sections && item.sections.length > 0) ||
                (item.categories && item.categories.length > 0);

              return (
                <div key={item.name} className="mobile-nav-item-block">
                  <div className="mobile-nav-item-row">
                    <Link
                      to={item.path}
                      className={`mobile-link-main ${
                        isActive(item.path) ? "active" : ""
                      }`}
                      onClick={closeMobileMenu}
                    >
                      <span>{item.name}</span>
                    </Link>

                    {hasSubItems && (
                      <button
                        type="button"
                        className={`mobile-accordion-toggle ${
                          isExpanded ? "open" : ""
                        }`}
                        onClick={() => toggleMobileSubsections(item.name)}
                        aria-label={`Toggle ${item.name} sections`}
                      >
                        <FaChevronDown />
                      </button>
                    )}
                  </div>

                  {/* ACCORDION CONTENT */}
                  {isExpanded && (
                    <div className="mobile-subsections-list">
                      {/* EXPLORE CATEGORIES WITH ARROW */}
                      {item.isMegaMenu &&
                        item.categories?.map((cat) => (
                          <button
                            key={cat.slug}
                            type="button"
                            className="mobile-subsection-btn"
                            onClick={() =>
                              handleCategoryNavigation(cat.slug, cat.label)
                            }
                          >
                            <FaAngleRight />
                            <span>{cat.label}</span>
                          </button>
                        ))}

                      {/* STANDARD SECTIONS WITH ARROW */}
                      {!item.isMegaMenu &&
                        item.sections?.map((sec) => (
                          <button
                            key={sec.id}
                            type="button"
                            className="mobile-subsection-btn"
                            onClick={() =>
                              handleSectionNavigation(item.path, sec.id)
                            }
                          >
                            <FaAngleRight />
                            <span>{sec.label}</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mobile-nav-actions">
            {!isLoggedIn ? (
              <button
                className="mobile-login-btn"
                onClick={() => {
                  navigate("/login");
                  closeMobileMenu();
                }}
                type="button"
              >
                Login
              </button>
            ) : (
              <button
                className="mobile-logout-btn"
                onClick={() => {
                  handleLogout();
                  closeMobileMenu();
                }}
                type="button"
              >
                Logout
              </button>
            )}

            <button
              className={`mobile-dashboard-btn ${
                !isLoggedIn ? "disabled" : ""
              }`}
              aria-disabled={!isLoggedIn}
              onClick={() => {
                handleDashboard();
                closeMobileMenu();
              }}
              type="button"
            >
              Dashboard
            </button>
          </div>

          <div className="mobile-menu-footer">
            <span>Discover. Connect. Grow.</span>
          </div>
        </nav>
      </div>

      {/* COMMAND PALETTE */}
      {commandOpen && (
        <div className="command-overlay" onClick={() => setCommandOpen(false)}>
          <div className="command-box" onClick={(e) => e.stopPropagation()}>
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search categories..."
            />
            <div className="command-results">
              {exploreCategories
                .filter(
                  (category) =>
                    !query.trim() ||
                    category.label
                      .toLowerCase()
                      .includes(query.trim().toLowerCase())
                )
                .map((category) => (
                  <div
                    key={category.slug}
                    onClick={() =>
                      handleCommandClick(
                        `/explore?category=${encodeURIComponent(
                          category.slug || category.label
                        )}`
                      )
                    }
                  >
                    {category.label}
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* CINEMATIC LOGO ANIMATION */}
      <LogoRevealOverlay
        visible={showLogoAnim}
        onClose={handleLogoAnimationClose}
      />
    </>
  );
};

export default Header;