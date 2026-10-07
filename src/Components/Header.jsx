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
} from "react-icons/fa";

import LogoRevealOverlay from "./LogoRevealOverlay";
import { showToast } from "./Toast/toastBus";
import { CATEGORY_MAP, MAIN_CATEGORIES } from "../constants/categories";
import api from "../services/api";
import "./Header.css";

// Flattened list of every category/subcategory name for the header's
// search dropdown, each tagged with its type so the dropdown can label it.
const ALL_CATEGORY_SUGGESTIONS = Array.from(
  new Set(Object.values(CATEGORY_MAP))
).map((name) => ({
  label: name,
  type: MAIN_CATEGORIES.includes(name) ? "Category" : "Subcategory",
}));

// Same client-side "photo removed" marker the User Dashboard uses.
// Keeps a removed photo hidden even if the backend still returns the old URL.
const getUserPhotoRemovedKey = (userId) =>
  `naaribazar_profile_photo_removed_${userId}`;

const Header = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Provider profile photo management options should appear
  // ONLY on the Provider Dashboard.
  const isProviderDashboard =
    location.pathname === "/provider-dashboard";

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

  const [
    showProviderPhotoMenu,
    setShowProviderPhotoMenu,
  ] = useState(false);

  const [
    showProviderPhotoViewer,
    setShowProviderPhotoViewer,
  ] = useState(false);

  const [
    uploadingProviderProfileImage,
    setUploadingProviderProfileImage,
  ] = useState(false);

  const [showUserPhotoMenu, setShowUserPhotoMenu] = useState(false);
  const [showUserPhotoViewer, setShowUserPhotoViewer] = useState(false);

  const [scrolled, setScrolled] = useState(false);

  const [commandOpen, setCommandOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [
    showHeaderSuggestions,
    setShowHeaderSuggestions,
  ] = useState(false);

  const [
    headerSearchItems,
    setHeaderSearchItems,
  ] = useState([]);

  // Vertical sliding category placeholder
  const [placeholderIndex, setPlaceholderIndex] =
    useState(0);

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  // Logo animation
  const [showLogoAnim, setShowLogoAnim] =
    useState(false);

  const searchRef = useRef(null);
  const profileRef = useRef(null);
  const providerProfileInputRef = useRef(null);
  const userProfileInputRef = useRef(null);
  const notificationRef = useRef(null);

  const recognitionRef = useRef(null);

  const [isListening, setIsListening] =
    useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  /* =========================
   CLOSE NOTIFICATIONS WHEN
   CLICKING OUTSIDE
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

    document.addEventListener(
      "mousedown",
      handleNotificationOutsideClick
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleNotificationOutsideClick
      );
    };
  }, [showNotifications]);
  /* =========================
     VOICE SEARCH
  ========================= */
  const handleVoiceSearch = () => {
    const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showToast(
        "Voice search is not supported in this browser. Please use Google Chrome.",
        "warning"
      );
      return;
    }

    // Stop listening if already active
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const recognition =
      new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      const voiceText =
        event.results[0][0].transcript
          .trim()
          .toLowerCase();

      console.log(
        "Voice command:",
        voiceText
      );

      // LOGIN
      if (
        voiceText === "login" ||
        voiceText.includes("log in") ||
        voiceText.includes("login")
      ) {
        setQuery("");
        navigate("/login");
        return;
      }

      // REGISTRATION
      if (
        voiceText === "register" ||
        voiceText.includes("registration") ||
        voiceText.includes("register") ||
        voiceText.includes("sign up") ||
        voiceText.includes("signup")
      ) {
        setQuery("");

        navigate("/login", {
          state: {
            openRegister: true,
          },
        });

        return;
      }

      // NORMAL SEARCH
      setQuery(voiceText);
    };

    recognition.onerror = (event) => {
      console.error(
        "Voice search error:",
        event.error
      );

      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current =
      recognition;

    recognition.start();
  };

  /* =========================
     SEARCH
  ========================= */
  const handleSearch = (overrideValue) => {
    const value =
      (overrideValue ?? query)
        .trim()
        .toLowerCase();

    if (!value) return;

    setQuery("");
    setShowHeaderSuggestions(false);

    // LOGIN
    if (
      value === "login" ||
      value.includes("log in")
    ) {
      navigate("/login");
      return;
    }

    // REGISTER
    if (
      value === "register" ||
      value.includes("registration") ||
      value.includes("sign up") ||
      value.includes("signup")
    ) {
      navigate("/login", {
        state: {
          openRegister: true,
        },
      });

      return;
    }

    // NORMAL SEARCH
    navigate(
      `/explore?search=${encodeURIComponent(
        value
      )}`
    );
  };

  /* =========================
     HEADER SEARCH SUGGESTIONS
  ========================= */
  useEffect(() => {
    api
      .get("/services/")
      .then((r) => {
        const data = Array.isArray(r.data)
          ? r.data
          : (
            r.data?.items ||
            r.data?.services ||
            []
          );

        setHeaderSearchItems(data);
      })
      .catch(() => { });
  }, []);

  const headerSuggestions = useMemo(() => {
    const cleanQuery =
      query.trim().toLowerCase();

    if (cleanQuery.length < 2) {
      return [];
    }

    const dynamic =
      headerSearchItems
        .flatMap((x) => [
          x.name,
          x.title,
          x.service_name,
          x.provider_name,
          x.category,
        ])
        .filter(Boolean)
        .map((label) => ({
          label,
          type: "",
        }));

    return Array.from(
      new Map(
        [
          ...dynamic,
          ...ALL_CATEGORY_SUGGESTIONS,
        ]
          .filter((x) =>
            x.label
              .toLowerCase()
              .includes(cleanQuery)
          )
          .map((x) => [
            x.label.toLowerCase(),
            x,
          ])
      ).values()
    ).slice(0, 7);
  }, [
    query,
    headerSearchItems,
  ]);

  /* =========================
     ANIMATED SEARCH PLACEHOLDER
  ========================= */
  useEffect(() => {
    const categories =
      MAIN_CATEGORIES || [];

    if (categories.length === 0) {
      return undefined;
    }

    const interval =
      setInterval(() => {
        setPlaceholderIndex(
          (prev) =>
            (prev + 1) %
            categories.length
        );
      }, 2800);

    return () =>
      clearInterval(interval);
  }, []);

  /* =========================
     AUTH SYNC
  ========================= */
  useEffect(() => {
    const syncAuth = () => {
      setIsLoggedIn(
        localStorage.getItem(
          "isLoggedIn"
        ) === "true"
      );

      setRole(
        localStorage.getItem("role")
      );

      try {
        const storedUser =
          JSON.parse(
            localStorage.getItem(
              "user"
            ) || "null"
          );

        if (
          localStorage.getItem(
            "role"
          ) === "provider"
        ) {
          const providerId =
            localStorage.getItem(
              "provider_id"
            );

          setProviderName(
            storedUser?.full_name ||
            storedUser?.provider_name ||
            "Provider"
          );

          if (providerId) {
            api
              .get(
                `/providers/${providerId}`
              )
              .then((response) => {
                const provider =
                  response.data?.provider ||
                  response.data?.data ||
                  response.data ||
                  {};

                setProfileImage(
                  provider?.profile_image ||
                  ""
                );

                setProviderName(
                  provider?.full_name ||
                  storedUser?.full_name ||
                  "Provider"
                );
              })
              .catch(() => {
                setProfileImage(
                  storedUser?.profile_image ||
                  ""
                );
              });
          } else {
            setProfileImage(
              storedUser?.profile_image ||
              ""
            );
          }
        } else {
          setProviderName("");

          const userId =
            localStorage.getItem("user_id") ||
            storedUser?.id;

          if (userId) {
            api
              .get(`/users/${userId}`)
              .then((response) => {
                const user =
                  response.data?.user ||
                  response.data?.data ||
                  response.data ||
                  {};

                // If the user removed their photo, never let a stale
                // backend value bring it back.
                if (
                  localStorage.getItem(
                    getUserPhotoRemovedKey(userId)
                  ) === "true"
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
                setProfileImage(
                  storedUser?.profile_image ||
                  ""
                );
              });
          } else {
            setProfileImage(
              storedUser?.profile_image ||
              ""
            );
          }
        }
      } catch {
        setProfileImage("");
        setProviderName("");
      }
    };

    syncAuth();

    window.addEventListener(
      "storage",
      syncAuth
    );

    window.addEventListener(
      "authChange",
      syncAuth
    );

    return () => {
      window.removeEventListener(
        "storage",
        syncAuth
      );

      window.removeEventListener(
        "authChange",
        syncAuth
      );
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
      const storedUser = JSON.parse(
        localStorage.getItem("user") || "null"
      );

      let notificationUrl = "";
      let unreadUrl = "";

      if (role === "provider") {
        const providerId =
          localStorage.getItem("provider_id") ||
          storedUser?.provider_id ||
          storedUser?.id;

        if (!providerId) {
          console.log(
            "NOTIFICATION ERROR: Provider ID not found"
          );
          return;
        }

        notificationUrl =
          `/notifications/provider/${providerId}`;

        unreadUrl =
          `/notifications/provider/${providerId}/unread-count`;

        console.log(
          "Loading provider notifications:",
          providerId
        );

      } else if (role === "user") {
        const userId =
          localStorage.getItem("user_id") ||
          storedUser?.user_id ||
          storedUser?.id;

        if (!userId) {
          console.log(
            "NOTIFICATION ERROR: User ID not found"
          );
          return;
        }

        notificationUrl =
          `/notifications/user/${userId}`;

        unreadUrl =
          `/notifications/user/${userId}/unread-count`;

        console.log(
          "Loading user notifications:",
          userId
        );

      } else {
        console.log(
          "NOTIFICATION ERROR: Unknown role:",
          role
        );
        return;
      }

      const [
        notificationsResponse,
        unreadResponse,
      ] = await Promise.all([
        api.get(notificationUrl),
        api.get(unreadUrl),
      ]);

      console.log(
        "NOTIFICATION API RESPONSE:",
        notificationsResponse.data
      );

      console.log(
        "UNREAD API RESPONSE:",
        unreadResponse.data
      );

      const loadedNotifications =
        Array.isArray(notificationsResponse.data)
          ? notificationsResponse.data
          : [];

      setNotifications(loadedNotifications);

      setUnreadNotificationCount(
        Number(
          unreadResponse.data?.unread_count || 0
        )
      );

    } catch (error) {
      console.error(
        "Unable to load notifications:",
        error.response?.status,
        error.response?.data || error.message
      );

      setNotifications([]);
      setUnreadNotificationCount(0);
    }
  }, [isLoggedIn, role]);


  /* LOAD NOTIFICATIONS WHEN LOGIN / ROLE CHANGES */

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);


  /* AUTO REFRESH EVERY 5 SECONDS */

  useEffect(() => {
    if (!isLoggedIn || !role) {
      return;
    }

    const notificationInterval = setInterval(() => {
      loadNotifications();
    }, 5000);

    return () => {
      clearInterval(notificationInterval);
    };
  }, [
    isLoggedIn,
    role,
    loadNotifications,
  ]);
  /* =========================
     CLOSE PROVIDER PHOTO MENU
     WHEN LEAVING DASHBOARD
  ========================= */
  useEffect(() => {
    if (!isProviderDashboard) {
      setShowProviderPhotoMenu(false);
      setShowProviderPhotoViewer(false);
    }
  }, [isProviderDashboard]);

  /* =========================
     SCROLL EFFECT
  ========================= */
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(
        window.scrollY > 60
      );
    };

    window.addEventListener(
      "scroll",
      handleScroll
    );

    return () => {
      window.removeEventListener(
        "scroll",
        handleScroll
      );
    };
  }, []);

  /* =========================
     KEYBOARD SHORTCUTS
  ========================= */
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ctrl + K
      if (
        e.ctrlKey &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        setCommandOpen(true);
      }

      // Escape
      if (e.key === "Escape") {
        setCommandOpen(false);
        setMobileMenuOpen(false);
        setShowProviderPhotoMenu(false);
        setShowProviderPhotoViewer(false);
      }
    };

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, []);

  /* =========================
     BODY SCROLL LOCK
  ========================= */
  useEffect(() => {
    document.body.style.overflow =
      mobileMenuOpen
        ? "hidden"
        : "";

    return () => {
      document.body.style.overflow =
        "";
    };
  }, [mobileMenuOpen]);

  /* =========================
   ALL NOTIFICATIONS SCROLL LOCK
========================= */
  const handleDeleteNotification = async (notificationId) => {
    try {
      await api.delete(
        `/notifications/${notificationId}`
      );

      setNotifications((previous) =>
        previous.filter(
          (notification) =>
            notification.id !== notificationId
        )
      );

      const deletedNotification =
        notifications.find(
          (notification) =>
            notification.id === notificationId
        );

      if (
        deletedNotification &&
        !deletedNotification.is_read
      ) {
        setUnreadNotificationCount(
          (previous) =>
            Math.max(0, previous - 1)
        );
      }

    } catch (error) {
      console.error(
        "Unable to delete notification:",
        error.response?.data || error
      );

      showToast(
        "Unable to delete notification.",
        "error"
      );
    }
  };
  /* =========================
     USER HEADER PROFILE PHOTO
     User photo options are available
     ONLY on User Dashboard.
  ========================= */

  const getUserId = () =>
    localStorage.getItem("user_id") ||
    JSON.parse(localStorage.getItem("user") || "null")?.id;

  const handleUserProfileImageChange = async (event) => {
    const file = event.target.files?.[0];

    event.target.value = "";

    if (!file) return;

    if (!["image/png", "image/jpeg"].includes(file.type)) {
      showToast(
        "Only PNG, JPG, and JPEG images are allowed.",
        "warning"
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast(
        "Profile image must be smaller than 5MB.",
        "warning"
      );
      return;
    }

    const userId = getUserId();

    if (!userId || role !== "user") {
      showToast(
        "Unable to find your user account.",
        "warning"
      );
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setProfileImage(previewUrl);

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

      const updatedUser =
        response.data?.user ||
        response.data?.data ||
        response.data ||
        {};

      const finalImage =
        updatedUser.profile_image ||
        updatedUser.profile_image_url ||
        updatedUser.image ||
        updatedUser.avatar ||
        updatedUser.avatar_url ||
        previewUrl;

      setProfileImage(finalImage);

      // A fresh upload clears the "removed" marker
      localStorage.removeItem(getUserPhotoRemovedKey(userId));

      const storedUser = JSON.parse(
        localStorage.getItem("user") || "null"
      );

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          id: userId,
          profile_image: finalImage,
        })
      );

      window.dispatchEvent(new Event("authChange"));

      showToast(
        "Profile photo updated successfully.",
        "success"
      );
    } catch (error) {
      console.error(
        "Unable to update user profile picture:",
        error.response?.data || error
      );

      setProfileImage("");

      showToast(
        error.response?.data?.detail ||
        error.response?.data?.message ||
        "Unable to update profile picture.",
        "error"
      );
    }
  };

  const handleRemoveUserProfileImage = async () => {
    const userId = getUserId();

    if (!userId || role !== "user") {
      showToast(
        "Unable to find your user account.",
        "warning"
      );
      return;
    }

    if (!profileImage) return;

    if (!window.confirm("Remove your profile photo?")) {
      return;
    }

    try {
      const formData = new FormData();
      formData.append("profile_image", "");

      await api.put(`/users/${userId}`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setProfileImage("");

      // Mark as removed so stale backend data can't bring it back
      localStorage.setItem(getUserPhotoRemovedKey(userId), "true");

      const storedUser = JSON.parse(
        localStorage.getItem("user") || "null"
      );

      localStorage.setItem(
        "user",
        JSON.stringify({
          ...(storedUser || {}),
          id: userId,
          profile_image: "",
        })
      );

      window.dispatchEvent(new Event("authChange"));

      showToast(
        "Profile photo removed.",
        "success"
      );
    } catch (error) {
      console.error(
        "Unable to remove user profile picture:",
        error.response?.data || error
      );

      showToast(
        error.response?.data?.detail ||
        error.response?.data?.message ||
        "Unable to remove profile picture.",
        "error"
      );
    }
  };

  /* =========================
     PROVIDER HEADER PROFILE PHOTO
     Provider photo options are available
     ONLY on Provider Dashboard.
  ========================= */

  const getProviderId = () =>
    localStorage.getItem(
      "provider_id"
    );

  const handleProviderProfileImageChange =
    async (event) => {
      const file =
        event.target.files?.[0];

      event.target.value = "";

      if (!file) return;

      if (
        ![
          "image/png",
          "image/jpeg",
        ].includes(file.type)
      ) {
        showToast(
          "Only PNG, JPG, and JPEG images are allowed.",
          "warning"
        );

        return;
      }

      if (
        file.size >
        5 * 1024 * 1024
      ) {
        showToast(
          "Profile image must be smaller than 5MB.",
          "warning"
        );

        return;
      }

      const providerId =
        getProviderId();

      if (
        !providerId ||
        role !== "provider"
      ) {
        showToast(
          "Unable to find your provider account.",
          "warning"
        );

        return;
      }

      const previewUrl =
        URL.createObjectURL(file);

      setProfileImage(
        previewUrl
      );

      setUploadingProviderProfileImage(
        true
      );

      try {
        const formData =
          new FormData();

        formData.append(
          "file",
          file
        );
        formData.append(
          "folder",
          "images/profiles"
        );

        const uploadResponse =
          await api.post(
            "/upload",
            formData,
            {
              headers: {
                "Content-Type":
                  "multipart/form-data",
              },
            }
          );

        const uploadedUrl =
          uploadResponse.data?.url;

        if (!uploadedUrl) {
          throw new Error(
            "Image URL was not returned by the server."
          );
        }

        const providerResponse =
          await api.put(
            `/providers/${providerId}`,
            {
              profile_image:
                uploadedUrl,
            }
          );

        const updatedProvider =
          providerResponse.data
            ?.provider ||
          providerResponse.data
            ?.data ||
          providerResponse.data ||
          {};

        const finalImage =
          updatedProvider.profile_image ||
          uploadedUrl;

        setProfileImage(
          finalImage
        );

        setProviderName(
          updatedProvider.full_name ||
          providerName ||
          "Provider"
        );

        const storedUser =
          JSON.parse(
            localStorage.getItem(
              "user"
            ) || "null"
          );

        localStorage.setItem(
          "user",
          JSON.stringify({
            ...(storedUser || {}),
            id: providerId,
            profile_image:
              finalImage,
            full_name:
              updatedProvider.full_name ||
              providerName ||
              storedUser?.full_name ||
              "Provider",
          })
        );

        window.dispatchEvent(
          new Event("authChange")
        );

        // Tell Provider Dashboard to show the new photo immediately
        window.dispatchEvent(
          new CustomEvent("provider-profile-photo-changed", {
            detail: { profile_image: finalImage },
          })
        );

        showToast(
          "Profile photo updated successfully.",
          "success"
        );
      } catch (error) {
        console.error(
          "Unable to update provider profile picture:",
          error.response?.data ||
          error
        );

        setProfileImage("");

        showToast(
          error.response?.data?.detail ||
          error.response?.data
            ?.message ||
          "Unable to update profile picture. Please try again.",
          "error"
        );
      } finally {
        setUploadingProviderProfileImage(
          false
        );
        setShowProviderPhotoMenu(false);
      }
    };

  const handleRemoveProviderProfileImage =
    async () => {
      const providerId =
        getProviderId();

      if (
        !providerId ||
        role !== "provider"
      ) {
        showToast(
          "Unable to find your provider account.",
          "warning"
        );

        return;
      }

      if (!profileImage) return;

      if (
        !window.confirm(
          "Remove your profile photo?"
        )
      ) {
        return;
      }

      setUploadingProviderProfileImage(
        true
      );

      try {
        const response =
          await api.put(
            `/providers/${providerId}`,
            {
              profile_image: "",
            }
          );

        const updatedProvider =
          response.data?.provider ||
          response.data?.data ||
          response.data ||
          {};

        setProfileImage("");

        const storedUser =
          JSON.parse(
            localStorage.getItem(
              "user"
            ) || "null"
          );

        localStorage.setItem(
          "user",
          JSON.stringify({
            ...(storedUser || {}),
            id: providerId,
            profile_image: "",
            full_name:
              updatedProvider.full_name ||
              providerName ||
              storedUser?.full_name ||
              "Provider",
          })
        );

        window.dispatchEvent(
          new Event("authChange")
        );

        // Tell Provider Dashboard to remove the photo immediately
        window.dispatchEvent(
          new CustomEvent("provider-profile-photo-changed", {
            detail: { profile_image: "" },
          })
        );

        showToast(
          "Profile photo removed.",
          "success"
        );
      } catch (error) {
        console.error(
          "Unable to remove provider profile picture:",
          error.response?.data ||
          error
        );

        showToast(
          error.response?.data?.detail ||
          error.response?.data
            ?.message ||
          "Unable to remove profile picture. Please try again.",
          "error"
        );
      } finally {
        setUploadingProviderProfileImage(
          false
        );
      }
    };
  /* =========================
     CLOSE PROFILE MENU WHEN
     CLICKING OUTSIDE
  ========================= */
  useEffect(() => {
    if (
      !showProviderPhotoMenu ||
      !isProviderDashboard ||
      role !== "provider"
    ) {
      return undefined;
    }

    const handleOutsidePointerDown = (event) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setShowProviderPhotoMenu(false);
      }
    };

    document.addEventListener(
      "pointerdown",
      handleOutsidePointerDown
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsidePointerDown
      );
    };
  }, [showProviderPhotoMenu, isProviderDashboard, role]);
  /* =========================
   CLOSE USER PROFILE MENU
   WHEN CLICKING OUTSIDE
========================= */
  useEffect(() => {
    if (!showUserPhotoMenu || role !== "user") {
      return undefined;
    }

    const handleUserProfileOutsideClick = (event) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setShowUserPhotoMenu(false);
      }
    };

    document.addEventListener(
      "pointerdown",
      handleUserProfileOutsideClick
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleUserProfileOutsideClick
      );
    };
  }, [showUserPhotoMenu, role]);
  /* =========================
     PROFILE CLICK
  ========================= */
  const handleProviderProfileClick = () => {
    if (role === "provider") {
      // Provider can manage photo ONLY
      // on Provider Dashboard.
      if (isProviderDashboard) {
        setShowProviderPhotoMenu(
          (previous) =>
            !previous
        );
      } else {
        // On all other pages,
        // clicking provider profile goes
        // to Provider Dashboard.
        navigate(
          "/provider-dashboard"
        );
      }

      return;
    }

    if (role === "user") {
      if (location.pathname === "/user-dashboard") {
        setShowUserPhotoMenu(
          (previous) => !previous
        );
      } else {
        navigate("/user-dashboard");
      }

      return;
    }

    handleDashboard();
  };

  /* =========================
     NOTIFICATION CLICK
  ========================= */

  const handleNotificationClick = async (notification) => {
    try {
      // Mark notification as read
      if (!notification.is_read) {
        await api.patch(
          `/notifications/${notification.id}/read`
        );

        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notification.id
              ? {
                ...item,
                is_read: true,
              }
              : item
          )
        );

        setUnreadNotificationCount((prev) =>
          Math.max(0, prev - 1)
        );
      }

      // Close notification popup
      setShowNotifications(false);

      // =========================
      // PROVIDER
      // =========================
      if (
        role === "provider" &&
        notification.type === "NEW_BOOKING"
      ) {
        navigate("/provider-dashboard", {
          state: {
            openSection: "bookings",
          },
        });

        return;
      }

      // =========================
      // USER - BOOKING ACCEPTED
      // =========================
      if (
        role === "user" &&
        notification.type === "BOOKING_ACCEPTED"
      ) {
        navigate("/user-dashboard", {
          state: {
            openSection: "bookings",
          },
        });

        return;
      }

      // =========================
      // USER - BOOKING COMPLETED
      // =========================
      if (
        role === "user" &&
        notification.type === "BOOKING_COMPLETED"
      ) {
        navigate("/user-dashboard", {
          state: {
            openSection: "services",
          },
        });

        return;
      }

    } catch (error) {
      console.error(
        "Unable to open notification:",
        error.response?.data || error
      );
    }
  };

  /* =========================
     DASHBOARD
  ========================= */
  const handleDashboard = () => {
    if (!isLoggedIn) {
      showToast(
        "Login to view your profile",
        "warning"
      );

      navigate("/login");

      return;
    }

    if (role === "provider") {
      navigate(
        "/provider-dashboard"
      );
    } else {
      navigate(
        "/user-dashboard"
      );
    }
  };



  /* =========================
     LOGOUT
  ========================= */
  const handleLogout = () => {
    localStorage.removeItem(
      "isLoggedIn"
    );

    localStorage.removeItem(
      "role"
    );

    setIsLoggedIn(false);
    setRole(null);

    setProfileImage("");
    setProviderName("");

    navigate("/login");
  };

  /* =========================
     COMMAND PALETTE
  ========================= */
  const handleCommandClick = (
    path
  ) => {
    setCommandOpen(false);
    setQuery("");
    navigate(path);
  };

  /* =========================
     LOGO ANIMATION
  ========================= */
  const handleLogoClick = (e) => {
    e.preventDefault();

    if (showLogoAnim) return;

    setShowLogoAnim(true);
  };

  const handleLogoAnimationClose =
    () => {
      setShowLogoAnim(false);
      navigate("/");
    };

  /* =========================
     MOBILE MENU
  ========================= */
  const toggleMobileMenu = () => {
    setMobileMenuOpen(
      (prev) => !prev
    );
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* =====================================================
          HEADER
      ===================================================== */}
      <header
        className={`header ${scrolled
          ? "scrolled"
          : ""
          }`}
      >
        {/* =================================================
            LOGO
        ================================================= */}
        <div className="logo">
          <Link
            to="/"
            className="logo-link"
            onClick={handleLogoClick}
            aria-label="NariBazar Home"
          >
            <img
              src={Logo}
              alt="NariBazar Logo"
            />

            <h4 className="logo-text">
              <span className="nari">
                Nari
              </span>

              <span className="bazar">
                Bazar
              </span>
            </h4>
          </Link>
        </div>

        {/* =================================================
            DESKTOP NAVIGATION
        ================================================= */}
        <nav className="nav-links">
          <Link
            to="/"
            className={
              isActive("/")
                ? "active"
                : ""
            }
          >
            Home
          </Link>

          <Link
            to="/explore"
            className={
              isActive(
                "/explore"
              )
                ? "active"
                : ""
            }
          >
            Explore
          </Link>

          <Link
            to="/about"
            className={
              isActive(
                "/about"
              )
                ? "active"
                : ""
            }
          >
            About
          </Link>

          <Link
            to="/contact"
            className={
              isActive(
                "/contact"
              )
                ? "active"
                : ""
            }
          >
            Contact
          </Link>
        </nav>

        {/* =================================================
            RIGHT ACTIONS
        ================================================= */}
        <div className="nav-actions">
          {/* SEARCH */}
          <div
            ref={searchRef}
            className="search-container active"
          >
            <FaSearch
              className="search-icon"
              onClick={() =>
                handleSearch()
              }
            />

            <div className="search-input-wrapper">
              <input
                type="text"
                placeholder=""
                value={query}
                autoComplete="off"
                onChange={(e) => {
                  setQuery(
                    e.target.value
                  );

                  setShowHeaderSuggestions(
                    true
                  );
                }}
                onFocus={() =>
                  setShowHeaderSuggestions(
                    true
                  )
                }
                onBlur={() => {
                  setTimeout(
                    () =>
                      setShowHeaderSuggestions(
                        false
                      ),
                    150
                  );
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter"
                  ) {
                    e.preventDefault();

                    e.stopPropagation();

                    if (
                      query.trim()
                    ) {
                      handleSearch();
                    }
                  }

                  if (
                    e.key === "Escape"
                  ) {
                    setQuery("");

                    setShowHeaderSuggestions(
                      false
                    );
                  }
                }}
              />

              {/* Vertical sliding category names */}
              {!query &&
                MAIN_CATEGORIES.length >
                0 && (
                  <div
                    className="search-placeholder-slider"
                    aria-hidden="true"
                  >
                    <span
                      key={
                        placeholderIndex
                      }
                      className="search-placeholder-item"
                    >
                      Search for{" "}
                      {
                        MAIN_CATEGORIES[
                        placeholderIndex
                        ]
                      }
                    </span>
                  </div>
                )}
            </div>

            {showHeaderSuggestions &&
              headerSuggestions.length >
              0 && (
                <ul className="header-search-suggestions">
                  {headerSuggestions.map(
                    (
                      suggestion
                    ) => (
                      <li
                        key={`${suggestion.type}-${suggestion.label}`}
                      >
                        <button
                          type="button"
                          onMouseDown={(
                            e
                          ) =>
                            e.preventDefault()
                          }
                          onClick={() =>
                            handleSearch(
                              suggestion.label
                            )
                          }
                        >
                          <FaSearch className="suggestion-icon" />

                          <span className="suggestion-label">
                            {
                              suggestion.label
                            }
                          </span>
                        </button>
                      </li>
                    )
                  )}
                </ul>
              )}

            <button
              type="button"
              className={`mic-button ${isListening
                ? "listening"
                : ""
                }`}
              onClick={
                handleVoiceSearch
              }
              title="Voice Search"
              aria-label="Voice Search"
            >
              <FaMicrophone className="mic-icon" />
            </button>

            {query && (
              <FaTimes
                className="close-icon"
                onClick={() => {
                  if (
                    recognitionRef.current &&
                    isListening
                  ) {
                    recognitionRef.current.stop();
                  }

                  setQuery("");

                  setShowHeaderSuggestions(
                    false
                  );
                }}
              />
            )}
          </div>

          {/* NOTIFICATION WRAPPER */}
          <div
            ref={notificationRef}
            className="notification-wrapper"
          >
            {/* NOTIFICATIONS */}
            {isLoggedIn && (
              <button
                type="button"
                className="notification-button"
                onClick={() =>
                  setShowNotifications(
                    (prev) => !prev
                  )
                }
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
                                localStorage.getItem(
                                  "provider_id"
                                );

                              if (!providerId) return;

                              await api.patch(
                                `/notifications/provider/${providerId}/read-all`
                              );

                            } else if (role === "user") {
                              const userId =
                                localStorage.getItem(
                                  "user_id"
                                );

                              if (!userId) return;

                              await api.patch(
                                `/notifications/user/${userId}/read-all`
                              );
                            }

                            setNotifications((prev) =>
                              prev.map(
                                (notification) => ({
                                  ...notification,
                                  is_read: true,
                                })
                              )
                            );

                            setUnreadNotificationCount(0);

                          } catch (error) {
                            console.error(
                              "Unable to mark notifications as read:",
                              error.response?.data ||
                              error
                            );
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

                    notifications.map(
                      (notification) => (

                        <div
                          key={notification.id}
                          className={`notification-item ${notification.is_read
                            ? "read"
                            : "unread"
                            }`}
                          onClick={() =>
                            handleNotificationClick(notification)
                          }
                        >

                          <div className="notification-icon">
                            <FaBell />
                          </div>


                          <div className="notification-content">

                            <strong>
                              {notification.title}
                            </strong>

                            <p>
                              {notification.message}
                            </p>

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

                                handleDeleteNotification(
                                  notification.id
                                );
                              }}
                            >
                              <FaTrashAlt />
                            </button>

                          </div>

                        </div>
                      )
                    )
                  )}

                </div>

              </div>
            )}
          </div>




          {/* ===============================================
              LOGIN / PROFILE
          =============================================== */}
          {!isLoggedIn ? (
            <button
              className="login-btn"
              onClick={() =>
                navigate("/login")
              }
            >
              Login
            </button>
          ) : (
            <div
              ref={profileRef}
              className="profile-menu"
            >
              {/* 
                PROVIDER FILE INPUT
                Exists ONLY on Provider Dashboard.
              */}
              {role === "provider" &&
                isProviderDashboard && (
                  <input
                    ref={
                      providerProfileInputRef
                    }
                    className="provider-header-profile-input"
                    type="file"
                    accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                    onChange={
                      handleProviderProfileImageChange
                    }
                    disabled={
                      uploadingProviderProfileImage
                    }
                  />
                )}

              {/* PROFILE IMAGE */}
              {profileImage ? (
                <button
                  type="button"
                  className="header-profile-photo-button"
                  onClick={
                    handleProviderProfileClick
                  }
                  aria-label={
                    role ===
                      "provider" &&
                      isProviderDashboard
                      ? "Manage provider profile photo"
                      : "Open profile"
                  }
                  disabled={
                    uploadingProviderProfileImage
                  }
                >
                  <img
                    src={profileImage}
                    alt={`${providerName ||
                      "User"
                      } profile`}
                    className="profile-icon profile-icon-image"
                  />
                </button>
              ) : (
                <button
                  type="button"
                  className="header-profile-icon-button"
                  onClick={
                    handleProviderProfileClick
                  }
                  aria-label={
                    role ===
                      "provider" &&
                      isProviderDashboard
                      ? "Manage provider profile photo"
                      : "Open profile"
                  }
                  disabled={
                    uploadingProviderProfileImage
                  }
                >
                  <FaUserCircle className="profile-icon" />
                </button>
              )}

              {/* 
                PROVIDER PHOTO MENU
                ONLY ON PROVIDER DASHBOARD
              */}
              {role === "provider" &&
                isProviderDashboard &&
                showProviderPhotoMenu && (
                  <div className="provider-header-photo-menu">

                    {/* VIEW PHOTO */}
                    <button
                      type="button"
                      disabled={
                        !profileImage ||
                        uploadingProviderProfileImage
                      }
                      onClick={() => {
                        setShowProviderPhotoMenu(
                          false
                        );

                        setShowProviderPhotoViewer(
                          true
                        );
                      }}
                    >
                      <FaEye />

                      <span>
                        View photo
                      </span>
                    </button>

                    {/* UPLOAD PHOTO */}
                    <button
                      type="button"
                      disabled={
                        uploadingProviderProfileImage
                      }
                      onClick={() =>
                        providerProfileInputRef.current?.click()
                      }
                    >
                      <FaUpload />

                      <span>
                        {uploadingProviderProfileImage
                          ? "Updating..."
                          : "Upload photo"}
                      </span>
                    </button>

                    {/* REMOVE PHOTO */}
                    <button
                      type="button"
                      className="provider-header-photo-danger"
                      disabled={
                        !profileImage ||
                        uploadingProviderProfileImage
                      }
                      onClick={() => {
                        setShowProviderPhotoMenu(
                          false
                        );

                        handleRemoveProviderProfileImage();
                      }}
                    >
                      <FaTrashAlt />

                      <span>
                        Remove photo
                      </span>
                    </button>

                  </div>
                )}

              {/*
                USER FILE INPUT
                Exists ONLY on User Dashboard.
              */}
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

              {/*
                USER PHOTO MENU
                ONLY ON USER DASHBOARD
              */}
              {role === "user" &&
                location.pathname === "/user-dashboard" &&
                showUserPhotoMenu && (
                  <div className="provider-header-photo-menu">

                    {/* VIEW PHOTO */}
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

                    {/* UPLOAD PHOTO */}
                    <button
                      type="button"
                      onClick={() =>
                        userProfileInputRef.current?.click()
                      }
                    >
                      <FaUpload />
                      <span>Upload photo</span>
                    </button>

                    {/* REMOVE PHOTO */}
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

                  </div>
                )}
            </div>
          )}
        </div>

        {/* =================================================
    MOBILE HEADER ACTIONS
================================================= */}
        <div className="mobile-header-actions">

          {/* =================================================
      ANIMATED HAMBURGER
  ================================================= */}
          <button
            className={`hamburger-btn ${mobileMenuOpen
              ? "is-open"
              : ""
              }`}
            onClick={
              toggleMobileMenu
            }
            aria-label={
              mobileMenuOpen
                ? "Close menu"
                : "Open menu"
            }
            aria-expanded={
              mobileMenuOpen
            }
            type="button"
          >
            <span className="hamburger-line line-one" />

            <span className="hamburger-line line-two" />

            <span className="hamburger-line line-three" />
          </button>

        </div>

      </header >

      {/* ===============================================
          PROVIDER PHOTO VIEWER
          ONLY AVAILABLE ON PROVIDER DASHBOARD
      =============================================== */}
      {
        role === "provider" &&
        isProviderDashboard &&
        showProviderPhotoViewer &&
        profileImage && (
          <div
            className="provider-header-photo-viewer-overlay"
            onClick={() =>
              setShowProviderPhotoViewer(
                false
              )
            }
            role="dialog"
            aria-modal="true"
            aria-label="Provider profile photo"
          >
            <div
              className="provider-header-photo-viewer-image-wrap"
              onClick={(event) =>
                event.stopPropagation()
              }
            >
              <img
                src={profileImage}
                alt={`${providerName ||
                  "Provider"
                  } profile`}
                className="provider-header-photo-viewer-image"
              />

              <button
                type="button"
                className="provider-header-photo-viewer-close"
                onClick={() =>
                  setShowProviderPhotoViewer(
                    false
                  )
                }
                aria-label="Close profile photo viewer"
              >
                <FaTimes />
              </button>
            </div>
          </div>
        )
      }

      {
        role === "user" &&
        location.pathname === "/user-dashboard" &&
        showUserPhotoViewer &&
        profileImage &&
        createPortal(
          <div
            className="photo-viewer-overlay"
            onClick={() =>
              setShowUserPhotoViewer(false)
            }
            role="dialog"
            aria-modal="true"
            aria-label="User profile photo"
          >
            <div
              onClick={(event) =>
                event.stopPropagation()
              }
            >
              <img
                src={profileImage}
                alt="User profile"
                className="photo-viewer-image"
              />

              <button
                type="button"
                className="photo-viewer-close"
                onClick={() =>
                  setShowUserPhotoViewer(false)
                }
                aria-label="Close profile photo viewer"
              >
                <FaTimes />
              </button>
            </div>
          </div>,
          document.body
        )
      }

      {/* =====================================================
          MOBILE GLASS MENU
      ===================================================== */}
      <div
        className={`mobile-nav-container ${mobileMenuOpen
          ? "open"
          : ""
          }`}
      >
        {/* BLURRED BACKGROUND */}
        <div
          className="mobile-nav-overlay"
          onClick={
            closeMobileMenu
          }
        />

        {/* GLASS MENU */}
        <nav
          className="mobile-nav-menu"
          aria-hidden={
            !mobileMenuOpen
          }
        >
          {/* MENU HEADER */}
          <div className="mobile-menu-header">
            <div className="mobile-menu-brand">
              <img
                src={Logo}
                alt=""
              />

              <span>
                Nari
                <span>
                  Bazar
                </span>
              </span>
            </div>

            <button
              className="mobile-nav-close"
              onClick={
                closeMobileMenu
              }
              aria-label="Close menu"
              type="button"
            >
              <FaTimes />
            </button>
          </div>

          {/* LINKS */}
          <div className="mobile-nav-links">

            <Link
              to="/"
              className={
                isActive("/")
                  ? "active"
                  : ""
              }
              onClick={
                closeMobileMenu
              }
            >
              <span className="mobile-link-icon">
              </span>

              <span>
                Home
              </span>
            </Link>

            <Link
              to="/explore"
              className={
                isActive(
                  "/explore"
                )
                  ? "active"
                  : ""
              }
              onClick={
                closeMobileMenu
              }
            >
              <span className="mobile-link-icon">
              </span>

              <span>
                Explore
              </span>
            </Link>

            <Link
              to="/about"
              className={
                isActive(
                  "/about"
                )
                  ? "active"
                  : ""
              }
              onClick={
                closeMobileMenu
              }
            >
              <span className="mobile-link-icon">
              </span>

              <span>
                About
              </span>
            </Link>

            <Link
              to="/contact"
              className={
                isActive(
                  "/contact"
                )
                  ? "active"
                  : ""
              }
              onClick={
                closeMobileMenu
              }
            >
              <span className="mobile-link-icon">
              </span>

              <span>
                Contact
              </span>
            </Link>
          </div>

          {/* ACTIONS */}
          <div className="mobile-nav-actions">

            {!isLoggedIn ? (
              <button
                className="mobile-login-btn"
                onClick={() => {
                  navigate(
                    "/login"
                  );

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
              className={`mobile-dashboard-btn ${!isLoggedIn
                ? "disabled"
                : ""
                }`}
              aria-disabled={
                !isLoggedIn
              }
              onClick={() => {
                handleDashboard();

                closeMobileMenu();
              }}
              type="button"
            >
              Dashboard
            </button>
          </div>

          {/* MENU FOOTER */}
          <div className="mobile-menu-footer">
            <span>
              Discover. Connect. Grow.
            </span>
          </div>
        </nav>
      </div>

      {/* =====================================================
          COMMAND PALETTE
      ===================================================== */}
      {
        commandOpen && (
          <div
            className="command-overlay"
            onClick={() =>
              setCommandOpen(false)
            }
          >
            <div
              className="command-box"
              onClick={(e) =>
                e.stopPropagation()
              }
            >
              <input
                autoFocus
                value={query}
                onChange={(e) =>
                  setQuery(
                    e.target.value
                  )
                }
                placeholder="Search categories..."
              />

              <div className="command-results">

                <div
                  onClick={() =>
                    handleCommandClick(
                      "/explore/beauty"
                    )
                  }
                >
                  Beauty & Wellness
                </div>

                <div
                  onClick={() =>
                    handleCommandClick(
                      "/explore/mehndi"
                    )
                  }
                >
                  Mehndi & Bridal
                </div>

                <div
                  onClick={() =>
                    handleCommandClick(
                      "/explore/fashion"
                    )
                  }
                >
                  Fashion
                </div>

                <div
                  onClick={() =>
                    handleCommandClick(
                      "/explore/yoga"
                    )
                  }
                >
                  Yoga & Fitness
                </div>

                <div
                  onClick={() =>
                    handleCommandClick(
                      "/explore/education"
                    )
                  }
                >
                  Education
                </div>

              </div>
            </div>
          </div>
        )
      }

      {/* =====================================================
          CINEMATIC LOGO ANIMATION
      ===================================================== */}
      <LogoRevealOverlay
        visible={showLogoAnim}
        onClose={
          handleLogoAnimationClose
        }
      />
    </>
  );
};

export default Header;