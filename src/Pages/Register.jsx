import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../services/api";
import { showToast } from "../Components/Toast/toastBus";
import {
  Mail,
  MailCheck,
  CheckCircle,
  ShieldCheck,
  User,
  Phone,
  MapPin,
  Hash,
  Briefcase,
  Lock,
  Eye,
  ChevronDown,
  ChevronUp,
  Info,
  AlertCircle,
  Search,
} from "lucide-react";
import "./Register.css";

// Custom closed-eye icon with eyelashes, used while the password is hidden.
function ClosedEye({ size = 19, strokeWidth = 1.8 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3.2 14.5C5.4 17 8.5 18.4 12 18.4s6.6-1.4 8.8-3.9"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.2 13.8 4.8 11.7M9.1 15.1 8.4 12.7M12 15.5v-2.6M14.9 15.1l.7-2.4M17.8 13.8l1.4-2.1"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}


// ---------------------------------------------------------------------
// Backend-connected registration build.
// Email OTP send/verify, user/provider registration, file uploads,
// service creation, portfolio uploads and offers are connected to the
// FastAPI backend through ../services/api.
// ---------------------------------------------------------------------

// Static replacement for the /categories/ API response.
const STATIC_CATEGORIES = [
  { id: 1, name: "Beauty & Wellness" },
  { id: 2, name: "Mehendi & Bridal" },
  { id: 3, name: "Tailoring & Fashion" },
  { id: 4, name: "Food & Catering" },
  { id: 5, name: "Education & Tutoring" },
  { id: 6, name: "Yoga & Fitness" },
  { id: 7, name: "Home Services" },
  { id: 8, name: "Arts & Crafts" },
  { id: 9, name: "Hospitality" },
  { id: 10, name: "Others" },
];

// A category typed in manually ("Others" -> Add) gets a temporary id like
// "custom-1712345". It is never saved as a new category: on submit the
// service is stored under "Others" and the typed name becomes its service name.
const CUSTOM_CATEGORY_PREFIX = "custom-";
const isCustomCategoryId = (id) =>
  String(id ?? "").startsWith(CUSTOM_CATEGORY_PREFIX);

// Step 4 — Identity Verification document types.
const ID_TYPE_OPTIONS = ["Aadhaar", "PAN Card", "Voter ID"];

// Portfolio upload cap + how many small preview thumbnails show per "page"
// (arrows step between pages — no scrolling).
const MAX_PORTFOLIO_IMAGES = 12;
const PORTFOLIO_THUMBS_PER_PAGE = 4;


// Sub-categories shown as chips once a Core Trade Skill Classification
// (category) is selected. Keyed by category NAME (not id) because real
// category ids come from the backend /categories/ endpoint and can differ
// from the static fallback ids above. Matching on name keeps this working
// regardless of what id the backend assigns.
const SUBCATEGORIES_MAP = {
  "Beauty & Wellness": ["Home parlour", "Threading", "Waxing", "Facials", "Skincare"],
  "Mehendi & Bridal": ["Bridal mehndi", "Party mehndi", "Arabic designs"],
  "Tailoring & Fashion": ["Blouse stitching", "Alterations", "Custom clothing"],
  "Food & Catering": ["Tiffin services", "Homemade pickles", "Catering for events"],
  "Education & Tutoring": ["School subject tuition", "Spoken English", "Computer basics"],
  "Yoga & Fitness": ["Home yoga sessions", "Diet counselling", "Aerobics"],
  "Home Services": ["Cleaning", "Cooking", "Babysitting", "Elderly care"],
  "Arts & Crafts": ["Handmade jewellery", "Pottery", "Painting classes"],
};

const sortCategoriesWithOthersLast = (items = []) => {
  return [...items].sort((a, b) => {
    const aName = String(a?.name || "").trim();
    const bName = String(b?.name || "").trim();

    const aIsOthers = aName.toLowerCase() === "others";
    const bIsOthers = bName.toLowerCase() === "others";

    if (aIsOthers && !bIsOthers) return 1;
    if (!aIsOthers && bIsOthers) return -1;

    return aName.localeCompare(bName, undefined, {
      sensitivity: "base",
    });
  });
};

// ---------------------------------------------------------------------
// Password rules — same rules for User and Provider registration.
// At least 8 characters, 1 uppercase, 1 lowercase, 1 number, 1 special.
// ---------------------------------------------------------------------

const PASSWORD_RULE_MESSAGE =
  "Password must have 8+ characters, uppercase, lowercase, number and special character";

const getPasswordChecks = (pw = "") => [
  { key: "length", label: "At least 8 characters", met: pw.length >= 8 },
  { key: "upper", label: "One uppercase letter (A-Z)", met: /[A-Z]/.test(pw) },
  { key: "lower", label: "One lowercase letter (a-z)", met: /[a-z]/.test(pw) },
  { key: "number", label: "One number (0-9)", met: /\d/.test(pw) },
  {
    key: "special",
    label: "One special character (@ # $ ! % etc.)",
    met: /[^A-Za-z0-9]/.test(pw),
  },
];

// One-line message shown in a popup the first time the user clicks the
// password box (so the card does not need a long checklist).
// Shown as bullet points in the "Password Requirements" popup.
const PASSWORD_INFO_MESSAGE = [
  "At least 8 characters",
  "One uppercase letter (A-Z)",
  "One lowercase letter (a-z)",
  "One number (0-9)",
  "One special character (@ # $ ! %)",
];

// Builds a short "what is missing" message, e.g.
// "At least one uppercase letter needed."
const getPasswordMissingMessage = (pw = "") => {
  const missing = [];

  if (pw.length < 8) missing.push("8 characters");
  if (!/[A-Z]/.test(pw)) missing.push("one uppercase letter");
  if (!/[a-z]/.test(pw)) missing.push("one lowercase letter");
  if (!/\d/.test(pw)) missing.push("one number");
  if (!/[^A-Za-z0-9]/.test(pw)) missing.push("one special character");

  if (missing.length === 0) return "";

  const list =
    missing.length === 1
      ? missing[0]
      : `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}`;

  return `At least ${list} needed.`;
};

// ---------------------------------------------------------------------
// Icon confirmation popup — used for moments that should stay on screen until
// the user acknowledges them (OTP Sent, Email Verified, Account Created),
// unlike toasts which auto-dismiss. Reuses the app's existing
// .popup-overlay / .confirm-popup glass theme; its extra styling
// (.icon-confirm-popup / .icon-popup-icon-wrap / etc.) lives in Register.css.
// ---------------------------------------------------------------------

const POPUP_ICONS = {
  mail: <MailCheck className="popup-icon" size={48} strokeWidth={1.8} />,
  verified: <ShieldCheck className="popup-icon" size={48} strokeWidth={1.8} />,
  success: <CheckCircle className="popup-icon" size={48} strokeWidth={1.8} />,
  info: <Info className="popup-icon" size={48} strokeWidth={1.8} />,
  warning: <AlertCircle className="popup-icon" size={48} strokeWidth={1.8} />,
};

function ConfirmPopup({
  icon = "success",
  title,
  message,
  buttonLabel = "OK",
  onClose,
}) {
  return (
    <div className="popup-overlay icon-popup-overlay">
      <div className="confirm-popup icon-confirm-popup svg-confirm-popup">
        <div className="icon-popup-icon-wrap svg-popup-icon-wrap">
          {POPUP_ICONS[icon] || POPUP_ICONS.success}
        </div>

        {title && <h3>{title}</h3>}

        {Array.isArray(message) ? (
          <ul className="popup-bullets">
            {message.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : (
          message && <p>{message}</p>
        )}

        <div className="popup-buttons icon-popup-buttons svg-popup-buttons">
          <button
            type="button"
            className="popup-confirm"
            onClick={onClose}
            autoFocus
          >
            {buttonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

function Register() {
  const [showConfirmPopup, setShowConfirmPopup] =
    useState(false);

  const [previewModal, setPreviewModal] = useState(null);

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [role] = useState(
    searchParams.get("role") === "provider"
      ? "provider"
      : "user"
  );

  const [otpSent, setOtpSent] = useState(false);
  const [step, setStep] = useState(1);

  const [otpStage, setOtpStage] = useState("idle");

  const [userOtpStage, setUserOtpStage] = useState("idle");

  const [packages, setPackages] = useState([
    {
      package_title: "",
      min_price: "",
      max_price: "",
    },
  ]);

  const [activeTab, setActiveTab] = useState("info");

  // ---------------- INPUT SANITIZERS ----------------

  const onlyAlpha = (value) =>
    value.replace(/[^a-zA-Z\s]/g, "");

  const onlyDigits = (value) =>
    value.replace(/\D/g, "");

  const onlyAlphaNumeric = (value) =>
    value.replace(/[^a-zA-Z0-9\s]/g, "");

  const maskEmail = (email) => {
    const [local, domain] = email.split("@");

    if (!local || !domain) return email;

    if (local.length <= 2) {
      return `${local[0]}***@${domain}`;
    }

    return `${local[0]}***${local[local.length - 1]}@${domain}`;
  };

  // ---------------- USER DATA ----------------

  const [userData, setUserData] = useState({
    full_name: "",
    phone: "",
    email: "",
    otp: "",
    password: "",
    confirm_password: "",
  });

  const [otpVerified, setOtpVerified] =
    useState(false);

  const [categories, setCategories] =
    useState(sortCategoriesWithOthersLast(STATIC_CATEGORIES));

  const [databaseSubcategories, setDatabaseSubcategories] = useState([]);

  // Custom sub-categories the provider types in themselves, keyed by
  // category name, e.g. { "Food & Catering": ["Live counters"] }.
  // These merge with SUBCATEGORIES_MAP for display so newly-added ones
  // show up as chips immediately for that category.
  const [
    customSubcategories,
    setCustomSubcategories,
  ] = useState(() => {
    try {
      const saved = localStorage.getItem("naribazar_custom_subcategories");
      return saved ? JSON.parse(saved) : {};
    } catch (error) {
      console.error("Failed to load custom sub-categories:", error);
      return {};
    }
  });

  // Persist provider-added sub-categories in the browser until the backend
  // team connects this to the database. This lets another provider on the
  // same browser see the manually-added option again.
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

  // "Others" -> manual new category input (Cancel / Add).
  // The new category is only kept in the form until registration is
  // submitted; then it is saved in the database (see handleRegister).
  const [showAddCategoryInput, setShowAddCategoryInput] = useState(false);
  const [newCategoryText, setNewCategoryText] = useState("");
  const [newCategoryError, setNewCategoryError] = useState("");

  const [
    showAddSubcategoryInput,
    setShowAddSubcategoryInput,
  ] = useState(false);

  const [
    newSubcategoryText,
    setNewSubcategoryText,
  ] = useState("");

  // Custom dropdown state + keyboard navigation
  const [openDropdown, setOpenDropdown] = useState(null);
  const [activeDropdownIndex, setActiveDropdownIndex] = useState(0);

  // Text typed in the Category / Sub-category search box.
  const [dropdownQuery, setDropdownQuery] = useState("");

  useEffect(() => {
    setDropdownQuery("");
  }, [openDropdown]);

  // Close Category/Sub-category dropdowns when clicking outside.
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (!event.target.closest(".custom-dropdown")) {
        setOpenDropdown(null);
        setActiveDropdownIndex(0);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  // The sub-category field sits lower in the scrolling card than Category,
  // so its menu used to open partly out of view. Scroll it into view on open.
  const subcategoryMenuRef = useRef(null);

  useEffect(() => {
    if (openDropdown === "subcategory" && subcategoryMenuRef.current) {
      subcategoryMenuRef.current.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [openDropdown]);

  // ---------------- PROVIDER DATA ----------------

  const [providerData, setProviderData] =
    useState({
      full_name: "",
      phone: "",
      email: "",
      city: "",
      pincode: "",

      otp_code: "",

      category: "",
      subcategories: [],

      branch_title: "",
      service_bio: "",

      cover_image: null,
      portfolio_images: [],
      certification_files: [],

      id_type: "",
      id_document: null,

      experience: "",

      password: "",
      confirm_password: "",
    });

  // Password helpers (provider Step 2 — shown after the email OTP is verified)
  const [showProviderPassword, setShowProviderPassword] = useState(false);
  const [showUserPassword, setShowUserPassword] = useState(false);
  const [showUserConfirm, setShowUserConfirm] = useState(false);

  // The "password requirements" popup opens only the first time the user
  // clicks the password box; after that it stays quiet.
  const [passwordInfoShown, setPasswordInfoShown] = useState(false);
  const [showProviderConfirm, setShowProviderConfirm] = useState(false);

  // ---------------- PROVIDER CARD SCROLL BUTTON ----------------
  // The provider card scrolls internally (overflow:auto). This floating
  // button scrolls it down while there is more content below, and flips to
  // "scroll up" once the bottom is reached.
  const providerCardRef = useRef(null);
  const [scrollBtn, setScrollBtn] = useState("hidden"); // hidden | down | up

  const updateScrollBtn = () => {
    const el = providerCardRef.current;
    if (!el) return;

    const overflowing = el.scrollHeight - el.clientHeight > 24;
    if (!overflowing) {
      setScrollBtn((prev) => (prev === "hidden" ? prev : "hidden"));
      return;
    }

    const atBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight <= 24;
    const next = atBottom ? "up" : "down";
    setScrollBtn((prev) => (prev === next ? prev : next));
  };

  useEffect(() => {
    updateScrollBtn();
  });

  useEffect(() => {
    window.addEventListener("resize", updateScrollBtn);
    return () => window.removeEventListener("resize", updateScrollBtn);
  }, []);

  const handleScrollBtnClick = () => {
    const el = providerCardRef.current;
    if (!el) return;

    if (scrollBtn === "up") {
      el.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      el.scrollBy({
        top: Math.max(el.clientHeight * 0.8, 160),
        behavior: "smooth",
      });
    }
  };

  const isPasswordValid = (pw = "") =>
    getPasswordChecks(pw).every((rule) => rule.met);

  // 0–4 score for the thin strength line under the password field.
  // Counts how many of the 5 rules are met (all 5 = full green bar).
  const passwordStrength = (pw = "") => {
    if (!pw) return 0;
    const metCount = getPasswordChecks(pw).filter((rule) => rule.met).length;
    if (metCount <= 2) return 1;
    if (metCount === 3) return 2;
    if (metCount === 4) return 3;
    return 4;
  };

  // ---------------- PORTFOLIO PREVIEW (Step 3) ----------------
  // Small thumbnail row, paged with arrows (no scrolling). Object URLs are
  // memoized against the file list and revoked on change/unmount to avoid
  // leaking blob URLs.
  const [portfolioPreviewPage, setPortfolioPreviewPage] = useState(0);

  // How many thumbnails fit in one row — matches the CSS breakpoints for
  // .portfolio-preview-track so the row never wraps to a second line.
  const [portfolioThumbsPerPage, setPortfolioThumbsPerPage] = useState(
    PORTFOLIO_THUMBS_PER_PAGE
  );

  useEffect(() => {
    const computeThumbsPerPage = () => {
      const width = window.innerWidth;
      if (width <= 420) return 2;
      if (width <= 600) return 3;
      return PORTFOLIO_THUMBS_PER_PAGE;
    };

    const handleResize = () =>
      setPortfolioThumbsPerPage(computeThumbsPerPage());

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const portfolioPreviewUrls = useMemo(
    () =>
      providerData.portfolio_images.map((file) =>
        URL.createObjectURL(file)
      ),
    [providerData.portfolio_images]
  );

  useEffect(() => {
    return () => {
      portfolioPreviewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [portfolioPreviewUrls]);

  const portfolioTotalPages = Math.max(
    1,
    Math.ceil(
      providerData.portfolio_images.length / portfolioThumbsPerPage
    )
  );

  useEffect(() => {
    setPortfolioPreviewPage((prev) =>
      Math.min(prev, portfolioTotalPages - 1)
    );
  }, [portfolioTotalPages]);

  const removePortfolioImage = (index) => {
    setProviderData((prev) => ({
      ...prev,
      portfolio_images: prev.portfolio_images.filter(
        (_, i) => i !== index
      ),
    }));
  };

  // ---------------- ERROR / TOUCHED TRACKING ----------------

  const [touched, setTouched] = useState({});
  const [triedNext, setTriedNext] =
    useState({});

  const markTouched = (field) => {
    setTouched((prev) => ({
      ...prev,
      [field]: true,
    }));
  };

  const addPackage = () => {
    setPackages([
      ...packages,
      {
        package_title: "",
        min_price: "",
        max_price: "",
      },
    ]);
  };

  const removePackage = (index) => {
    if (packages.length <= 1) return;
    setPackages((prev) => prev.filter((_, i) => i !== index));
  };

  // ==================================================================
  // VALIDATION HELPERS
  // ==================================================================

  const isOtpValid = (otp) =>
    /^\d{6}$/.test(otp.trim());

  const isEmailValid = (email) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      email.trim()
    );

  const isPincodeValid = (pincode) =>
    /^\d{6}$/.test(pincode.trim());

  // ---- USER FLOW ----

  const userStep1Errors = () => {
    const errs = {};

    if (!userData.full_name.trim()) {
      errs.full_name =
        "Full name is mandatory";
    }

    if (!userData.email.trim()) {
      errs.email =
        "Email address is mandatory";
    } else if (
      !isEmailValid(userData.email)
    ) {
      errs.email =
        "Enter a valid email address";
    }

    return errs;
  };

  // Password + confirm password rules for the user registration form.
  const userPasswordErrors = () => {
    const errs = {};

    if (!isPasswordValid(userData.password)) {
      errs.password = PASSWORD_RULE_MESSAGE;
    }

    if (!userData.confirm_password) {
      errs.confirm_password = "Please confirm your password";
    } else if (userData.confirm_password !== userData.password) {
      errs.confirm_password = "Passwords do not match";
    }

    return errs;
  };

  const userOtpErrors = () => {
    const errs = {};

    if (!userData.otp.trim()) {
      errs.otp = "OTP is mandatory";
    } else if (
      !isOtpValid(userData.otp)
    ) {
      errs.otp =
        "Enter a valid 6-digit OTP";
    }

    return errs;
  };

  const isUserBasicValid =
    Object.keys(userStep1Errors()).length ===
      0 &&
    Object.keys(userPasswordErrors()).length ===
      0;

  // ---- PROVIDER FLOW ----

  const step1Errors = () => {
    const errs = {};

    if (!providerData.full_name.trim()) {
      errs.full_name =
        "Full name is mandatory";
    }

    if (!providerData.phone.trim()) {
      errs.phone =
        "Phone number is mandatory";
    } else if (!/^\d{10}$/.test(providerData.phone.trim())) {
      errs.phone =
        "Enter a valid 10-digit phone number";
    }

    if (!providerData.email.trim()) {
      errs.email =
        "Email address is mandatory";
    } else if (
      !isEmailValid(providerData.email)
    ) {
      errs.email =
        "Enter a valid email address";
    }

    if (!providerData.city.trim()) {
      errs.city = "City is mandatory";
    }

    if (!providerData.pincode.trim()) {
      errs.pincode =
        "Pincode is mandatory";
    } else if (
      !isPincodeValid(
        providerData.pincode
      )
    ) {
      errs.pincode =
        "Enter a valid 6-digit pincode";
    }

    if (!isPasswordValid(providerData.password)) {
      errs.password = PASSWORD_RULE_MESSAGE;
    }

    if (!providerData.confirm_password) {
      errs.confirm_password =
        "Please confirm your password";
    } else if (
      providerData.confirm_password !== providerData.password
    ) {
      errs.confirm_password =
        "Passwords do not match";
    }

    return errs;
  };

  const step2Errors = () => {
    const errs = {};

    if (!otpVerified) {
      errs.otp_code =
        "OTP verification is mandatory";
    }

    return errs;
  };

  useEffect(() => {
    let cancelled = false;
    const loadSubcategories = async () => {
      if (!providerData.category || isCustomCategoryId(providerData.category)) {
        setDatabaseSubcategories([]);
        return;
      }
      try {
        const response = await api.get(`/subcategories/category/${providerData.category}`);
        const rows = Array.isArray(response.data) ? response.data : [];
        if (!cancelled) setDatabaseSubcategories(rows);
      } catch (error) {
        console.error("Subcategory loading error:", error);
        if (!cancelled) setDatabaseSubcategories([]);
      }
    };
    loadSubcategories();
    return () => { cancelled = true; };
  }, [providerData.category]);

  const getSelectedCategoryName = (categoryId) =>
    categories.find(
      (cat) => String(cat.id) === String(categoryId)
    )?.name;

  const isOthersSelected =
    String(getSelectedCategoryName(providerData.category) || "")
      .trim()
      .toLowerCase() === "others";

  // Show the "new category" input as soon as "Others" is chosen.
  useEffect(() => {
    setShowAddCategoryInput(isOthersSelected);
    if (!isOthersSelected) {
      setNewCategoryText("");
      setNewCategoryError("");
    }
  }, [isOthersSelected]);

  const handleCancelAddCategory = () => {
    setNewCategoryText("");
    setNewCategoryError("");
    setShowAddCategoryInput(false);
    setProviderData((prev) => ({
      ...prev,
      category: "",
      subcategories: [],
    }));
  };

  const handleAddCategory = () => {
    const name = newCategoryText.replace(/\s+/g, " ").trim();

    if (name.length < 2) {
      setNewCategoryError("Enter at least 2 characters");
      return;
    }

    if (!/^[A-Za-z0-9&\-,' ]+$/.test(name)) {
      setNewCategoryError(
        "Use only letters, numbers, spaces and & - , '"
      );
      return;
    }

    if (name.toLowerCase() === "others") {
      setNewCategoryError("Enter a specific category name");
      return;
    }

    // If the category already exists, just select it.
    const existing = categories.find(
      (cat) => cat.name.trim().toLowerCase() === name.toLowerCase()
    );

    if (existing) {
      setProviderData((prev) => ({
        ...prev,
        category: existing.id,
        subcategories: [],
      }));
      setNewCategoryText("");
      setNewCategoryError("");
      return;
    }

    const customId = `${CUSTOM_CATEGORY_PREFIX}${Date.now()}`;

    // Only one pending new category at a time.
    setCategories((prev) =>
      sortCategoriesWithOthersLast([
        ...prev.filter((cat) => !cat.isCustom),
        { id: customId, name, isCustom: true },
      ])
    );

    setProviderData((prev) => ({
      ...prev,
      category: customId,
      subcategories: [],
    }));

    setNewCategoryText("");
    setNewCategoryError("");
    markTouched("category");
  };

  const step3Errors = () => {
    const errs = {};

    if (!providerData.category) {
      errs.category =
        "Category is mandatory";
    }

    const selectedCategoryName =
      getSelectedCategoryName(
        providerData.category
      );

    if (
      String(selectedCategoryName || "").trim().toLowerCase() === "others"
    ) {
      errs.newCategory =
        "Add your new category name, or choose another category";
    }

    if (
      selectedCategoryName &&
      String(selectedCategoryName).trim().toLowerCase() !== "others" &&
      (!providerData.subcategories ||
        providerData.subcategories
          .length === 0)
    ) {
      errs.subcategories =
        "Select at least one sub-category";
    }

    if (!providerData.cover_image) {
      errs.cover_image =
        "Service profile image is mandatory";
    }

    if (
      !providerData.branch_title.trim()
    ) {
      errs.branch_title =
        "Service title is mandatory";
    }

    if (
      !providerData.service_bio.trim()
    ) {
      errs.service_bio =
        "Service description is mandatory";
    }

    if (
      !providerData.portfolio_images ||
      providerData.portfolio_images
        .length === 0
    ) {
      errs.portfolio_images =
        "At least one portfolio sample is mandatory";
    }

    packages.forEach((pkg, index) => {
      if (!pkg.package_title.trim()) {
        errs[`pkg_title_${index}`] =
          "Package title is mandatory";
      }

      if (!pkg.min_price) {
        errs[`pkg_min_${index}`] =
          "Min price is mandatory";
      }

      if (!pkg.max_price) {
        errs[`pkg_max_${index}`] =
          "Max price is mandatory";
      }

      if (
        pkg.min_price &&
        pkg.max_price &&
        Number(pkg.min_price) >
          Number(pkg.max_price)
      ) {
        errs[`pkg_range_${index}`] =
          "Min price cannot exceed max price";
      }
    });

    return errs;
  };

  const step4Errors = () => {
    const errs = {};

    // Experience is OPTIONAL - no validation error when it is left empty.

    if (!providerData.id_type) {
      errs.id_type =
        "ID type is mandatory";
    }

    if (!providerData.id_document) {
      errs.id_document =
        "ID document upload is mandatory";
    }

    return errs;
  };

  const getStepErrors = (stepNum) => {
    if (stepNum === 1)
      return step1Errors();

    if (stepNum === 2)
      return step2Errors();

    if (stepNum === 3)
      return step3Errors();

    if (stepNum === 4)
      return step4Errors();

    return {};
  };

  const isStepValid = (stepNum) =>
    Object.keys(
      getStepErrors(stepNum)
    ).length === 0;

  const shouldShowError = (field) =>
    touched[field] ||
    triedNext[step];

  const handleNextClick = (
    currentStep
  ) => {
    if (isStepValid(currentStep)) {
      setStep(currentStep + 1);

      setTriedNext((prev) => ({
        ...prev,
        [currentStep]: false,
      }));
    } else {
      setTriedNext((prev) => ({
        ...prev,
        [currentStep]: true,
      }));

      // Step 1 has the password: tell the user what is missing.
      if (
        currentStep === 1 &&
        !isPasswordValid(providerData.password)
      ) {
        showPasswordMissingPopup(providerData.password);
      }
    }
  };

  // ---------------- PREVIEW ----------------

  const openPreview = (kind) => {
    if (kind === "cover") {
      if (!providerData.cover_image)
        return;

      setPreviewModal({
        title: "Cover Image",
        kind: "image",
        urls: [
          URL.createObjectURL(
            providerData.cover_image
          ),
        ],
      });
    } else if (
      kind === "portfolio"
    ) {
      if (
        !providerData.portfolio_images
          .length
      )
        return;

      setPreviewModal({
        title: "Portfolio Samples",
        kind: "gallery",
        urls:
          providerData.portfolio_images.map(
            (f) =>
              URL.createObjectURL(f)
          ),
      });
    } else if (
      kind === "document"
    ) {
      if (!providerData.id_document)
        return;

      const isPdf =
        providerData.id_document.type ===
        "application/pdf";

      const rawUrl =
        URL.createObjectURL(
          providerData.id_document
        );

      setPreviewModal({
        title: `${
          providerData.id_type || "ID"
        } Document`,
        kind: isPdf
          ? "pdf"
          : "image",
        urls: [
          isPdf
            ? `${rawUrl}#toolbar=0&navpanes=0&scrollbar=0`
            : rawUrl,
        ],
      });
    }
  };

  const [otpTimer, setOtpTimer] =
    useState(0);

  const formatOtpTimer = (totalSeconds) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    if (seconds === 0) {
      return `${minutes} mins`;
    }

    return `${minutes} mins ${seconds} secs`;
  };

  const [submitting, setSubmitting] =
    useState(false);

  useEffect(() => {
    let interval;

    if (otpTimer > 0) {
      interval = setInterval(() => {
        setOtpTimer(
          (prev) => prev - 1
        );
      }, 1000);
    }

    return () =>
      clearInterval(interval);
  }, [otpTimer]);

  // Load categories from backend so categories added by admin
  // are reflected in provider registration.
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const response = await api.get(
          "/categories/"
        );

        const responseData = response.data;
        const raw = Array.isArray(responseData)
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

        const normalizedCategories = raw
          .map((category) => ({
            ...category,
            id: category.id ?? category.category_id,
            name: String(
              category.name ?? category.category_name ?? category.title ?? ""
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

        if (normalizedCategories.length > 0) {
          setCategories((previous) =>
            sortCategoriesWithOthersLast([
              ...normalizedCategories,
              ...previous.filter(
                (cat) =>
                  cat.isCustom &&
                  !normalizedCategories.some(
                    (item) =>
                      item.name.toLowerCase() === cat.name.toLowerCase()
                  )
              ),
            ])
          );
        }
      } catch (error) {
        console.error(
          "Category loading error:",
          error
        );

        // Keep STATIC_CATEGORIES as a safe UI fallback.
      }
    };

    loadCategories();
  }, []);

  // Upload one file using the backend /api/v1/upload endpoint.
  // The backend forwards the file directly to Cloudinary and returns the
  // secure Cloudinary URL. `folder` decides where the file is stored.
  const uploadFile = async (file, folder) => {
    if (!file) return null;

    if (!folder) {
      throw new Error("Upload folder is required.");
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const response = await api.post(
      "/upload",
      formData,
      {
        headers: {
          "Content-Type":
            "multipart/form-data",
        },
      }
    );

    const url =
      response.data?.secure_url ||
      response.data?.url;

    if (!url) {
      throw new Error(
        "Upload succeeded but Cloudinary file URL was not returned."
      );
    }

    return url;
  };

  // USER OTP

  const handleUserSendOtp = async () => {
    if (!isUserBasicValid) {
      setTouched((prev) => ({
        ...prev,
        full_name: true,
        email: true,
        user_password: true,
        user_confirm_password: true,
      }));

      // Tell the user what is missing in the password.
      if (!isPasswordValid(userData.password)) {
        showPasswordMissingPopup(userData.password);
      }

      return;
    }

    const cleanEmail =
      userData.email.trim().toLowerCase();

    try {
      const response = await api.post(
        "/auth/send-otp?register_as=user",
        {
          email: cleanEmail,
        }
      );

      const data = response.data || {};

      if (!data.success) {
        if (data.conflict_role === "provider") {
          showToast(
            data.message ||
              "You are already registered as a provider with this email. Please use a different email to register as a user.",
            "warning",
            4000,
            "warning"
          );
          return;
        }

        if (data.conflict_role === "user") {
          showToast(
            data.message ||
              "An account already exists with this email. Please login.",
            "warning",
            3200,
            "warning"
          );
          navigate("/login");
          return;
        }

        showToast(
          data.message ||
            "Unable to send OTP.",
          "error",
          3200,
          "error"
        );
        return;
      }

      setUserData((prev) => ({
        ...prev,
        email: cleanEmail,
        otp: "",
      }));

      setOtpSent(true);
      setUserOtpStage("sent");
      setOtpTimer(300);

      setIconPopup({
        icon: "mail",
        title: "OTP Sent",
        message:
          "We've sent a 6-digit NariBazar verification code to your email. Please check your inbox.",
      });
    } catch (error) {
      console.error(
        "User OTP send error:",
        error
      );

      showToast(
        error.response?.data?.detail ||
          error.response?.data?.message ||
          "Unable to send OTP.",
        "error",
        3200,
        "error"
      );
    }
  };

  const handleUserResendOtp = async () => {
    if (otpTimer > 0) return;

    const cleanEmail =
      userData.email.trim().toLowerCase();

    if (!isEmailValid(cleanEmail)) {
      showToast(
        "Please enter a valid email address.",
        "warning",
        3200,
        "warning"
      );
      return;
    }

    try {
      const response = await api.post(
        "/auth/send-otp?register_as=user",
        {
          email: cleanEmail,
        }
      );

      const data = response.data || {};

      if (!data.success) {
        if (data.conflict_role === "provider") {
          showToast(
            data.message ||
              "You are already registered as a provider with this email. Please use a different email to register as a user.",
            "warning",
            4000,
            "warning"
          );
          return;
        }

        if (data.conflict_role === "user") {
          showToast(
            data.message ||
              "An account already exists with this email. Please login.",
            "warning",
            3200,
            "warning"
          );
          navigate("/login");
          return;
        }

        showToast(
          data.message ||
            "Unable to resend OTP.",
          "error",
          3200,
          "error"
        );
        return;
      }

      setUserData((prev) => ({
        ...prev,
        otp: "",
      }));

      setUserOtpStage("sent");
      setOtpTimer(300);

      setIconPopup({
        icon: "mail",
        title: "OTP Sent",
        message:
          "A new 6-digit NariBazar verification code was sent to your email.",
      });
    } catch (error) {
      console.error(
        "User OTP resend error:",
        error
      );

      showToast(
        error.response?.data?.detail ||
          error.response?.data?.message ||
          "Unable to resend OTP.",
        "error",
        3200,
        "error"
      );
    }
  };

  // Step A — verify the email OTP only. The account is NOT created yet;
  // the password field unlocks after this succeeds.
  const handleUserVerifyOtp = async () => {
    const errs = userOtpErrors();

    if (Object.keys(errs).length > 0) {
      setTouched((prev) => ({ ...prev, otp: true }));
      return;
    }

    const cleanEmail = userData.email.trim().toLowerCase();
    const cleanOtp = userData.otp.replace(/\D/g, "").slice(0, 6);

    try {
      const verifyResponse = await api.post("/auth/verify-otp", {
        email: cleanEmail,
        otp: cleanOtp,
      });

      const verifyData = verifyResponse.data || {};

      if (!verifyData.success) {
        showToast(verifyData.message || "Invalid OTP.", "error", 3200, "invalid");
        return;
      }

      if (verifyData.role === "provider") {
        showToast(
          "You are already registered as a provider with this email. Please use a different email to register as a user.",
          "warning",
          4000,
          "warning"
        );
        return;
      }

      if (verifyData.role === "user") {
        showToast(
          "An account already exists with this email. Please login.",
          "warning",
          3200,
          "warning"
        );
        navigate("/login");
        return;
      }

      setUserOtpStage("verified");

      showToast(
        "Email verified. Click Create Account to finish.",
        "success",
        3200,
        "success"
      );
    } catch (error) {
      console.error("User OTP verification error:", error);

      const detail = error.response?.data?.detail;

      showToast(
        typeof detail === "string"
          ? detail
          : error.response?.data?.message || "OTP verification failed.",
        "error",
        3200,
        "error"
      );
    }
  };

  // Step B — create the account with the chosen password.
  const handleUserRegister = async () => {
    if (userOtpStage !== "verified") {
      showToast("Please verify your email OTP first.", "warning", 3200, "warning");
      return;
    }

    if (Object.keys(userPasswordErrors()).length > 0) {
      setTouched((prev) => ({
        ...prev,
        user_password: true,
        user_confirm_password: true,
      }));
      return;
    }

    const cleanEmail = userData.email.trim().toLowerCase();

    try {
      const registerResponse = await api.post("/users/register", {
        full_name: userData.full_name.trim(),
        phone: userData.phone.trim(),
        email: cleanEmail,
        // Hashed by the backend (bcrypt/argon2) — never store plain text.
        password: userData.password,
      });

      const registerData = registerResponse.data || {};

      if (registerData.success === false) {
        showToast(
          registerData.message || "Unable to register.",
          "error",
          3200,
          "error"
        );
        return;
      }

      setIconPopup({
        icon: "success",
        title: "Account Created",
        message:
          "Your NariBazar account has been created successfully. Please login to continue.",
        onOk: () => navigate("/login"),
      });
    } catch (error) {
      console.error("User registration error:", error);

      const detail = error.response?.data?.detail;

      showToast(
        typeof detail === "string"
          ? detail
          : error.response?.data?.message || "Registration failed.",
        "error",
        3200,
        "error"
      );
    }
  };

  // PROVIDER OTP

  const handleSendOtp = async () => {
    const cleanEmail =
      providerData.email
        .trim()
        .toLowerCase();

    if (!isEmailValid(cleanEmail)) {
      showToast(
        "Please enter a valid email address.",
        "warning",
        3200,
        "warning"
      );
      return;
    }

    try {
      const response = await api.post(
        "/auth/send-otp?register_as=provider",
        {
          email: cleanEmail,
        }
      );

      const data = response.data || {};

      if (!data.success) {
        if (data.conflict_role === "user") {
          showToast(
            data.message ||
              "You are already registered as a user with this email. Please use a different email to register as a provider.",
            "warning",
            4000,
            "warning"
          );
          return;
        }

        if (data.conflict_role === "provider") {
          showToast(
            data.message ||
              "An account already exists with this email. Please login.",
            "warning",
            3200,
            "warning"
          );
          navigate("/login");
          return;
        }

        showToast(
          data.message ||
            "Unable to send OTP.",
          "error",
          3200,
          "error"
        );
        return;
      }

      setProviderData((prev) => ({
        ...prev,
        email: cleanEmail,
        otp_code: "",
      }));

      setOtpVerified(false);
      setOtpStage("sent");
      setOtpTimer(300);

      setIconPopup({
        icon: "mail",
        title: "OTP Sent",
        message:
          "We've sent a 6-digit NariBazar verification code to your email. Please check your inbox.",
      });
    } catch (error) {
      console.error(
        "Provider OTP send error:",
        error
      );

      showToast(
        error.response?.data?.detail ||
          error.response?.data?.message ||
          "Unable to send OTP.",
        "error",
        3200,
        "error"
      );
    }
  };

  const handleResendOtp = async () => {
    if (otpTimer > 0) return;

    const cleanEmail =
      providerData.email
        .trim()
        .toLowerCase();

    if (!isEmailValid(cleanEmail)) {
      showToast(
        "Please enter a valid email address.",
        "warning",
        3200,
        "warning"
      );
      return;
    }

    try {
      const response = await api.post(
        "/auth/send-otp?register_as=provider",
        {
          email: cleanEmail,
        }
      );

      const data = response.data || {};

      if (!data.success) {
        if (data.conflict_role === "user") {
          showToast(
            data.message ||
              "You are already registered as a user with this email. Please use a different email to register as a provider.",
            "warning",
            4000,
            "warning"
          );
          return;
        }

        if (data.conflict_role === "provider") {
          showToast(
            data.message ||
              "An account already exists with this email. Please login.",
            "warning",
            3200,
            "warning"
          );
          navigate("/login");
          return;
        }

        showToast(
          data.message ||
            "Unable to resend OTP.",
          "error",
          3200,
          "error"
        );
        return;
      }

      setProviderData((prev) => ({
        ...prev,
        otp_code: "",
      }));

      setOtpVerified(false);
      setOtpStage("sent");
      setOtpTimer(300);

      setIconPopup({
        icon: "mail",
        title: "OTP Sent",
        message:
          "A new 6-digit NariBazar verification code was sent to your email.",
      });
    } catch (error) {
      console.error(
        "Provider OTP resend error:",
        error
      );

      showToast(
        error.response?.data?.detail ||
          error.response?.data?.message ||
          "Unable to resend OTP.",
        "error",
        3200,
        "error"
      );
    }
  };

  const handleVerifyOtp = async () => {
    const cleanEmail =
      providerData.email
        .trim()
        .toLowerCase();

    const cleanOtp =
      providerData.otp_code
        .replace(/\D/g, "")
        .slice(0, 6);

    if (cleanOtp.length !== 6) {
      showToast(
        "Please enter a valid 6-digit OTP.",
        "warning",
        3200,
        "warning"
      );
      return;
    }

    try {
      const response = await api.post(
        "/auth/verify-otp",
        {
          email: cleanEmail,
          otp: cleanOtp,
        }
      );

      const data = response.data || {};

      if (!data.success) {
        setOtpVerified(false);

        showToast(
          data.message ||
            "Invalid OTP.",
          "error",
          3200,
          "invalid"
        );
        return;
      }

      if (data.role === "user") {
        setOtpVerified(false);

        showToast(
          "You are already registered as a user with this email. Please use a different email to register as a provider.",
          "warning",
          4000,
          "warning"
        );
        return;
      }

      if (data.role === "provider") {
        setOtpVerified(false);

        showToast(
          "An account already exists with this email. Please login.",
          "warning",
          3200,
          "warning"
        );
        return;
      }

      setOtpVerified(true);
      setOtpStage("verified");

      setIconPopup({
        icon: "verified",
        title: "Email Verified",
        message:
          "Your email has been verified successfully. You can continue to the next step.",
      });
    } catch (error) {
      console.error(
        "Provider OTP verify error:",
        error
      );

      setOtpVerified(false);

      showToast(
        error.response?.data?.detail ||
          error.response?.data?.message ||
          "Unable to verify OTP.",
        "error",
        3200,
        "error"
      );
    }
  };

  // Complete provider registration:
  // 1. Upload cover image + ID document + portfolio images.
  // 2. Create provider.
  // 3. Create service.
  // 4. Save portfolio rows for the created service.
  // 5. Save package/offers for the created service.
  const handleProviderSubmit = async () => {
    if (submitting) return;

    if (!otpVerified) {
      showToast(
        "Please verify your email OTP first.",
        "warning",
        3200,
        "warning"
      );
      return;
    }

    setSubmitting(true);

    try {
      const cleanEmail =
        providerData.email
          .trim()
          .toLowerCase();

      const pendingCategory = categories.find(
        (cat) =>
          cat.isCustom &&
          String(cat.id) === String(providerData.category)
      );

      let categoryId = Number(
        providerData.category
      );

      if (!pendingCategory && !categoryId) {
        throw new Error(
          "Please select a valid category."
        );
      }

      // Upload required provider/service files first.
      //
      // Cloudinary folders:
      //   Service profile/cover image -> images/profiles
      //   Identity document           -> identity_documents
      //   Portfolio samples           -> images/portfolios
      //   Certifications              -> identity_documents
      const [
        coverImageUrl,
        idDocumentUrl,
      ] = await Promise.all([
        uploadFile(
          providerData.cover_image,
          "images/profiles"
        ),
        uploadFile(
          providerData.id_document,
          "identity_documents"
        ),
      ]);

      // Upload portfolio files to Cloudinary.
      const portfolioUrls = [];

      for (
        const file of
        providerData.portfolio_images
      ) {
        const url = await uploadFile(
          file,
          "images/portfolios"
        );

        portfolioUrls.push(url);
      }

      // Upload optional certification files to Cloudinary.
      // These are uploaded only after the required files succeed, and
      // before the provider record is created so the complete registration
      // flow can stop safely if an upload fails.
      const certificationUploads = [];

      for (
        const file of
        providerData.certification_files
      ) {
        const url = await uploadFile(
          file,
          "identity_documents"
        );

        certificationUploads.push({
          file_url: url,
          file_name: file.name,
        });
      }

      // A manually typed category ("Others" -> Add) is NOT created as a new
      // category. The service is saved under the real "Others" category and
      // the typed name is kept as the service name. So Explore, the header
      // Explore menu, category pills and filters show it ONLY under "Others".
      // Real (separate) categories are added by the Admin only.
      if (pendingCategory) {
        let othersCategory = categories.find(
          (cat) =>
            !cat.isCustom &&
            String(cat.name || "").trim().toLowerCase() === "others"
        );

        try {
          // Always use the real id from the database, not the static fallback.
          const listResponse = await api.get("/categories/");
          const payload = listResponse.data?.data ?? listResponse.data;
          const rows = Array.isArray(payload)
            ? payload
            : payload?.categories ?? payload?.items ?? payload?.results ?? [];

          const foundOthers = (Array.isArray(rows) ? rows : []).find(
            (item) =>
              String(item?.name ?? item?.category_name ?? "")
                .trim()
                .toLowerCase() === "others"
          );

          if (foundOthers) {
            othersCategory = {
              id: foundOthers.id ?? foundOthers.category_id,
              name: foundOthers.name ?? foundOthers.category_name,
            };
          }
        } catch (listError) {
          console.error("Unable to load categories for Others:", listError);
        }

        if (!othersCategory?.id) {
          throw new Error(
            "Unable to find the Others category. Please try again."
          );
        }

        categoryId = Number(othersCategory.id);
      }

      if (!categoryId) {
        throw new Error(
          "Please select a valid category."
        );
      }

      // Create provider.
      const providerResponse =
        await api.post(
          "/providers/register",
          {
            full_name:
              providerData.full_name.trim(),
            // Save the mobile number entered during provider registration.
            // Previously this was sent as null, so the dashboard had nothing to display.
            phone: providerData.phone.trim(),
            email: cleanEmail,
            city:
              providerData.city.trim(),
            pin_code:
              providerData.pincode.trim(),
            category_id: categoryId,
            bio:
              providerData.service_bio.trim(),
            service_description:
              providerData.service_bio.trim(),
            id_type:
              providerData.id_type,
            // Optional field: an empty value is saved as 0.
            experience_years:
              Number(providerData.experience) || 0,
            // Hashed by the backend (bcrypt/argon2) — never store plain text.
            password:
              providerData.password,
            id_document_url:
              idDocumentUrl,
            profile_image:
              coverImageUrl,
          }
        );

      const providerId =
        providerResponse.data
          ?.provider_id ??
        providerResponse.data
          ?.provider?.id ??
        providerResponse.data?.data?.id ??
        providerResponse.data?.id;

      if (!providerId) {
        throw new Error(
          "Provider was created but provider_id was not returned."
        );
      }

      // Client-side fallback for the provider dashboard.
      localStorage.setItem("provider_phone", providerData.phone.trim());

      const selectedCategory =
        categories.find(
          (cat) =>
            Number(cat.id) ===
            categoryId
        );

      // ServiceCreateSchema requires service_name.
      // Use the selected category name as the main service name,
      // while branch_title is stored as custom_service_title.
      // For a manually typed category the typed name is the service name
      // (the category itself stays "Others").
      const serviceName =
        pendingCategory?.name ||
        selectedCategory?.name ||
        providerData.branch_title.trim();

      // Save manually typed sub-categories in the database so they show in
      // Explore, the dashboard "Add service" form and the admin panel.
      const knownSubcategoryNames = new Set(
        [
          ...(SUBCATEGORIES_MAP[serviceName] || []),
          ...databaseSubcategories.map((item) => item.name),
        ].map((name) => String(name).trim().toLowerCase())
      );

      for (const subName of providerData.subcategories) {
        if (knownSubcategoryNames.has(String(subName).trim().toLowerCase())) {
          continue;
        }

        try {
          await api.post("/subcategories/", {
            category_id: categoryId,
            name: subName,
          });
        } catch (subError) {
          // "Already exists" is fine — the service still keeps the name.
          console.error("Sub-category save skipped:", subError);
        }
      }

      window.dispatchEvent(new Event("categoriesChange"));

      const serviceResponse =
        await api.post(
          "/services/",
          {
            provider_id:
              Number(providerId),
            category_id:
              categoryId,
            service_name:
              serviceName,
            custom_service_title:
              providerData.branch_title.trim(),
            sub_categories:
              providerData.subcategories,
            service_bio:
              providerData.service_bio.trim(),
            service_profile_image:
              coverImageUrl,
            is_item_available: true,
            service_mode: null,
          }
        );

      const serviceId =
        serviceResponse.data?.data?.id ??
        serviceResponse.data?.service_id ??
        serviceResponse.data?.service?.id ??
        serviceResponse.data?.id;

      if (!serviceId) {
        throw new Error(
          "Service was created but service id was not returned."
        );
      }

      // Save portfolio image records.
      for (
        let index = 0;
        index < portfolioUrls.length;
        index += 1
      ) {
        await api.post(
          "/portfolio/upload",
          {
            service_id:
              Number(serviceId),
            image_url:
              portfolioUrls[index],
            sort_order: index,
          }
        );
      }

      // Save certification records against the newly-created provider.
      // The files themselves are already stored in Cloudinary; this step
      // stores their secure URLs and original filenames in the database.
      for (
        const certification of
        certificationUploads
      ) {
        await api.post(
          `/providers/${Number(providerId)}/certifications`,
          certification
        );
      }

      // Save each pricing package as an Offer.
      for (
        const pkg of packages
      ) {
        await api.post(
          "/offers/",
          {
            service_id:
              Number(serviceId),
            offer_name:
              pkg.package_title.trim(),
            price_min:
              Number(pkg.min_price),
            price_max:
              Number(pkg.max_price),
          }
        );
      }

      setShowConfirmPopup(false);

      setIconPopup({
        icon: "success",
        title: "Account Created",
        message:
          "Your provider registration has been submitted successfully. Please login to continue.",
        onOk: () => navigate("/login"),
      });
    } catch (error) {
      console.error(
        "Provider registration error:",
        error
      );

      const detail =
        error.response?.data?.detail;

      let message =
        error.response?.data?.message ||
        error.message ||
        "Provider registration failed.";

      if (
        typeof detail === "string"
      ) {
        message = detail;
      } else if (
        Array.isArray(detail)
      ) {
        message = detail
          .map(
            (item) =>
              item?.msg ||
              JSON.stringify(item)
          )
          .join("\n");
      }

      showToast(message, "error", 3200, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const closePreview = () =>
    setPreviewModal(null);

  // Icon confirmation popup for OTP Sent / OTP Verified / Account Created.
  // Unlike toasts, this stays on screen until the user taps "OK" — and can
  // carry a follow-up action (e.g. navigating to /login) that only runs
  // once the user has acknowledged the message.
  const [iconPopup, setIconPopup] = useState(null);

  // Popup shown the first time the password box is clicked.
  const handlePasswordFocus = (event) => {
    if (passwordInfoShown) return;

    const input = event.target;

    setPasswordInfoShown(true);

    setIconPopup({
      icon: "info",
      title: "Password Requirements",
      message: PASSWORD_INFO_MESSAGE,
      // Put the cursor back in the password box after OK.
      onOk: () => input.focus(),
    });
  };

  // Popup shown when the user tries to continue with a weak password.
  const showPasswordMissingPopup = (pw) => {
    const message = getPasswordMissingMessage(pw);

    if (!message) return;

    setIconPopup({
      icon: "warning",
      title: "Password Requirement",
      message,
    });
  };

  const closeIconPopup = () => {
    const followUp = iconPopup?.onOk;
    setIconPopup(null);
    if (followUp) followUp();
  };

  // Keep ErrorText's identity stable across renders. If it is re-created on
  // every render React remounts it each time, which restarts the blink
  // animation and makes the message flicker/disappear.
  const renderErrorTextRef = useRef(null);
  renderErrorTextRef.current = ({ field }) => {
    const errs =
      getStepErrors(step);

    if (!errs[field]) return null;

    if (!shouldShowError(field))
      return null;

    return (
      <p className="field-error">
        {errs[field]}
      </p>
    );
  };

  const ErrorText = useCallback(
    (props) => renderErrorTextRef.current(props),
    []
  );

  return (
    <div className="register-container">
      {/* ================= USER ================= */}

      {role === "user" && (
        <div className="user-register-page">
          <div className="left-content">
            <h1>
              Get the{" "}
              <span>
                Services you Need
              </span>
            </h1>

            <p>
              Join NariBazar to
              discover trusted women
              entrepreneurs.
            </p>

            <button
              type="button"
              className="back-home-btn user-back-home-btn"
              onClick={() => navigate("/")}
              aria-label="Back to Home"
            >
              <span className="back-home-arrow">←</span>
              <span>Back to Home</span>
            </button>
          </div>

          <div className="register-card">

  <h2>User Registration</h2>

{/* FULL NAME */}
<div className="input-icon-wrap">

  <User className="input-icon" size={21} strokeWidth={2} />

  <input
    type="text"
    placeholder="Enter your full name"
    readOnly={userOtpStage === "verified"}
    value={userData.full_name}
    autoComplete="off"
    onBlur={() => markTouched("full_name")}
    className={
      (touched.full_name || otpSent) &&
      userStep1Errors().full_name
        ? "input-error"
        : ""
    }
    onChange={(e) =>
      setUserData({
        ...userData,
        full_name: onlyAlpha(e.target.value),
      })
    }
  />

</div>

{(touched.full_name || otpSent) && (
  <p className="field-error">
    {userStep1Errors().full_name}
  </p>
)}


{/* PHONE NUMBER */}
<div className="input-icon-wrap">

  <Phone className="input-icon" size={21} strokeWidth={2} />

  <input
    type="tel"
    placeholder="Phone Number"
    readOnly={userOtpStage === "verified"}
    autoComplete="off"
    inputMode="numeric"
    maxLength={10}
    value={userData.phone}
    onChange={(e) =>
      setUserData({
        ...userData,
        phone: onlyDigits(e.target.value).slice(0, 10),
      })
    }
  />

</div>


{/* EMAIL */}
<div className="input-icon-wrap">

  <Mail className="input-icon" size={21} strokeWidth={2} />

  <input
    type="email"
    placeholder="Enter your email address"
    readOnly={userOtpStage === "verified"}
    autoComplete="off"
    value={userData.email}
    onBlur={() => markTouched("email")}
    className={
      (touched.email || otpSent) &&
      userStep1Errors().email
        ? "input-error"
        : ""
    }
    onChange={(e) =>
      setUserData({
        ...userData,
        email: e.target.value.replace(/\s/g, ""),
      })
    }
  />

</div>

{(touched.email || otpSent) && (
  <p className="field-error">
    {userStep1Errors().email}
  </p>
)}

{/* SET PASSWORD */}
<div className="set-password-section">
  <div className="input-icon-wrap set-password-wrap">
    <Lock className="input-icon" size={21} strokeWidth={2} />

    <input
      type={showUserPassword ? "text" : "password"}
      className={`password-input${
        (touched.user_password || otpSent) &&
        userPasswordErrors().password
          ? " input-error"
          : ""
      }`}
      placeholder="Set Password"
      autoComplete="new-password"
      maxLength={64}
      readOnly={userOtpStage === "verified"}
      value={userData.password}
      onFocus={handlePasswordFocus}
      onBlur={() => markTouched("user_password")}
      onChange={(e) =>
        setUserData({
          ...userData,
          password: e.target.value.replace(/\s/g, ""),
        })
      }
    />

    <button
      type="button"
      className="password-toggle"
      aria-label={showUserPassword ? "Hide password" : "Show password"}
      onClick={() => setShowUserPassword((v) => !v)}
    >
      {showUserPassword ? (
        <ClosedEye size={19} strokeWidth={2} />
      ) : (
        <Eye size={19} strokeWidth={2} />
      )}
    </button>
  </div>

  <div className="password-strength" aria-hidden="true">
    <span
      className={`password-strength-bar strength-${passwordStrength(
        userData.password
      )}`}
    />
  </div>


  {/* CONFIRM PASSWORD */}
  <div className="input-icon-wrap set-password-wrap confirm-password-wrap">
    <Lock className="input-icon" size={21} strokeWidth={2} />

    <input
      type={showUserConfirm ? "text" : "password"}
      className={`password-input${
        (touched.user_confirm_password || otpSent) &&
        userPasswordErrors().confirm_password
          ? " input-error"
          : ""
      }`}
      placeholder="Confirm Password"
      autoComplete="new-password"
      maxLength={64}
      readOnly={userOtpStage === "verified"}
      value={userData.confirm_password}
      onBlur={() => markTouched("user_confirm_password")}
      onChange={(e) =>
        setUserData({
          ...userData,
          confirm_password: e.target.value.replace(/\s/g, ""),
        })
      }
    />

    <button
      type="button"
      className="password-toggle"
      aria-label={showUserConfirm ? "Hide password" : "Show password"}
      onClick={() => setShowUserConfirm((v) => !v)}
    >
      {showUserConfirm ? (
        <ClosedEye size={19} strokeWidth={2} />
      ) : (
        <Eye size={19} strokeWidth={2} />
      )}
    </button>
  </div>

  {(touched.user_confirm_password || otpSent) &&
    userPasswordErrors().confirm_password && (
      <p className="field-error">
        {userPasswordErrors().confirm_password}
      </p>
    )}
</div>

  <div className="otp-step">

  <h2 className="step-heading">
    OTP Verification
  </h2>

  <div className="otp-phone-row">

    <input
      type="text"
      readOnly
      className="masked-phone-input"
      value={
        userData.email
          ? maskEmail(userData.email)
          : ""
      }
    />

    <button
      className="send-otp-small-btn"
      disabled={userOtpStage === "verified"}
      onClick={handleUserSendOtp}
    >
      Send OTP
    </button>

  </div>


  {/* NO LOCK ICON HERE */}
  <input
    type="text"
    maxLength={6}
    inputMode="numeric"
    placeholder="Enter 6-digit OTP"
    value={userData.otp}
    disabled={userOtpStage === "idle" || userOtpStage === "verified"}
    className="otp-input"
    onChange={(e) =>
      setUserData({
        ...userData,
        otp: onlyDigits(e.target.value),
      })
    }
  />


  <button
    className={`verify-otp-btn${
      userOtpStage === "verified" ? " otp-verified" : ""
    }`}
    disabled={
      Object.keys(userOtpErrors()).length > 0 ||
      userOtpStage === "verified"
    }
    onClick={handleUserVerifyOtp}
  >
    {userOtpStage === "verified" ? "Verified ✓" : "Verify OTP"}
  </button>

  {/* ================= CREATE ACCOUNT (appears after OTP verify) ================= */}
  {userOtpStage === "verified" && (
    <button
      className="verify-otp-btn"
      disabled={
        Object.keys(userPasswordErrors()).length > 0
      }
      onClick={handleUserRegister}
    >
      Create Account
    </button>
  )}

              {userOtpStage !==
                "idle" &&
                userOtpStage !==
                  "verified" && (
                  <p className="resend-link">
                    Didn't get the
                    code?

                    <span
                      onClick={() => {
                        if (
                          otpTimer === 0
                        ) {
                          handleUserResendOtp();
                        }
                      }}
                    >
                      {otpTimer > 0
                         ? ` Resend (${formatOtpTimer(otpTimer)})`
                         : " Resend"}
                    </span>
                  </p>
                )}

            </div>
          </div>
        </div>
      )}

      {/* ================= PROVIDER ================= */}

      {role === "provider" && (
        <div className="provider-layout">
          <div className="provider-guide">
            <h2>
              Become a Service
              Provider
            </h2>

            <p>
              Complete all steps to
              start receiving
              enquiries.
            </p>

            <div className="step-list">
              <div
                className={`step-item ${
                  step > 1
                    ? "complete"
                    : step === 1
                    ? "active"
                    : ""
                }`}
              >
                <span>
                  {step > 1
                    ? "✓"
                    : "1"}
                </span>

                <p>Basic Details</p>
              </div>

              <div
                className={`step-item ${
                  step > 2
                    ? "complete"
                    : step === 2
                    ? "active"
                    : ""
                }`}
              >
                <span>
                  {step > 2
                    ? "✓"
                    : "2"}
                </span>

                <p>
                  OTP Verification
                </p>
              </div>

              <div
                className={`step-item ${
                  step > 3
                    ? "complete"
                    : step === 3
                    ? "active"
                    : ""
                }`}
              >
                <span>
                  {step > 3
                    ? "✓"
                    : "3"}
                </span>

                <p>
                  Service Details
                </p>
              </div>

              <div
                className={`step-item ${
                  step > 4
                    ? "complete"
                    : step === 4
                    ? "active"
                    : ""
                }`}
              >
                <span>
                  {step > 4
                    ? "✓"
                    : "4"}
                </span>

                <p>
                  Identity
                  Verification
                </p>
              </div>

              <div
                className={`step-item ${
                  step === 5
                    ? "complete"
                    : ""
                }`}
              >
                <span>
                  {step === 5
                    ? "✓"
                    : "5"}
                </span>

                <p>Confirmation</p>
              </div>
            </div>

            <button
              type="button"
              className="back-home-btn provider-back-home-btn"
              onClick={() => navigate("/")}
              aria-label="Back to Home"
            >
              <span className="back-home-arrow">←</span>
              <span>Back to Home</span>
            </button>
          </div>

          <div
            className="register-card provider-card"
            ref={providerCardRef}
            onScroll={updateScrollBtn}
          >
            {/* STEP 1 */}

            {step === 1 && (
              <>
                <h2>Basic Details</h2>


{/* ================= FULL NAME ================= */}

<div className="input-icon-wrap provider-input">

  <User className="input-icon" size={21} strokeWidth={2} />

  <input
    type="text"
    placeholder="Full Name"
    autoComplete="off"
    value={providerData.full_name}

    onBlur={() =>
      markTouched("full_name")
    }

    className={
      shouldShowError("full_name") &&
      step1Errors().full_name
        ? "input-error"
        : ""
    }

    onChange={(e) =>
      setProviderData({
        ...providerData,
        full_name: onlyAlpha(
          e.target.value
        ),
      })
    }
  />

</div>

<ErrorText field="full_name" />


{/* ================= PHONE NUMBER ================= */}

<div className="input-icon-wrap provider-input">

  <Phone className="input-icon" size={21} strokeWidth={2} />

  <input
    type="tel"
    placeholder="Phone Number"
    autoComplete="off"
    inputMode="numeric"
    maxLength={10}
    value={providerData.phone || ""}

    onBlur={() =>
      markTouched("phone")
    }

    className={
      shouldShowError("phone") &&
      step1Errors().phone
        ? "input-error"
        : ""
    }

    onChange={(e) => {
      const value =
        e.target.value
          .replace(/\D/g, "")
          .slice(0, 10);

      setProviderData({
        ...providerData,
        phone: value,
      });
    }}
  />

</div>

<ErrorText field="phone" />


{/* ================= EMAIL ================= */}

<div className="input-icon-wrap provider-input">

  <Mail className="input-icon" size={21} strokeWidth={2} />

  <input
    type="email"
    placeholder="Email Address"
    readOnly={otpVerified}
    autoComplete="off"
    value={providerData.email}

    onBlur={() =>
      markTouched("email")
    }

    className={
      shouldShowError("email") &&
      step1Errors().email
        ? "input-error"
        : ""
    }

    onChange={(e) =>
      setProviderData({
        ...providerData,
        email:
          e.target.value.replace(
            /\s/g,
            ""
          ),
      })
    }
  />

</div>

<ErrorText field="email" />


{/* ================= CITY ================= */}

<div className="input-icon-wrap provider-input">

  <MapPin className="input-icon" size={21} strokeWidth={2} />

  <input
    type="text"
    placeholder="City"
    value={providerData.city}

    onBlur={() =>
      markTouched("city")
    }

    className={
      shouldShowError("city") &&
      step1Errors().city
        ? "input-error"
        : ""
    }

    onChange={(e) =>
      setProviderData({
        ...providerData,
        city: onlyAlpha(
          e.target.value
        ),
      })
    }
  />

</div>

<ErrorText field="city" />


{/* ================= PINCODE ================= */}

<div className="input-icon-wrap provider-input">

  <Hash className="input-icon" size={21} strokeWidth={2} />

  <input
    type="text"
    placeholder="Pincode"
    value={providerData.pincode}
    maxLength={6}
    inputMode="numeric"

    onBlur={() =>
      markTouched("pincode")
    }

    className={
      shouldShowError("pincode") &&
      step1Errors().pincode
        ? "input-error"
        : ""
    }

    onChange={(e) =>
      setProviderData({
        ...providerData,
        pincode:
          onlyDigits(
            e.target.value
          ).slice(0, 6),
      })
    }
  />

</div>

<ErrorText field="pincode" />

{/* ================= PASSWORD ================= */}

<div className="set-password-section">
  <div className="input-icon-wrap provider-input set-password-wrap">
    <Lock className="input-icon" size={21} strokeWidth={2} />

    <input
      type={showProviderPassword ? "text" : "password"}
      className={`password-input${
        shouldShowError("password") && step1Errors().password
          ? " input-error"
          : ""
      }`}
      placeholder="Set Password"
      autoComplete="new-password"
      maxLength={64}
      value={providerData.password}
      onFocus={handlePasswordFocus}
      onBlur={() => markTouched("password")}
      onChange={(e) =>
        setProviderData((prev) => ({
          ...prev,
          password: e.target.value.replace(/\s/g, ""),
        }))
      }
    />

    <button
      type="button"
      className="password-toggle"
      aria-label={showProviderPassword ? "Hide password" : "Show password"}
      onClick={() => setShowProviderPassword((v) => !v)}
    >
      {showProviderPassword ? (
        <ClosedEye size={19} strokeWidth={2} />
      ) : (
        <Eye size={19} strokeWidth={2} />
      )}
    </button>
  </div>

  <div className="password-strength" aria-hidden="true">
    <span
      className={`password-strength-bar strength-${passwordStrength(
        providerData.password
      )}`}
    />
  </div>


  {/* ================= CONFIRM PASSWORD ================= */}
  <div className="input-icon-wrap provider-input set-password-wrap confirm-password-wrap">
    <Lock className="input-icon" size={21} strokeWidth={2} />

    <input
      type={showProviderConfirm ? "text" : "password"}
      className={`password-input${
        shouldShowError("confirm_password") &&
        step1Errors().confirm_password
          ? " input-error"
          : ""
      }`}
      placeholder="Confirm Password"
      autoComplete="new-password"
      maxLength={64}
      value={providerData.confirm_password}
      onBlur={() => markTouched("confirm_password")}
      onChange={(e) =>
        setProviderData((prev) => ({
          ...prev,
          confirm_password: e.target.value.replace(/\s/g, ""),
        }))
      }
    />

    <button
      type="button"
      className="password-toggle"
      aria-label={showProviderConfirm ? "Hide password" : "Show password"}
      onClick={() => setShowProviderConfirm((v) => !v)}
    >
      {showProviderConfirm ? (
        <ClosedEye size={19} strokeWidth={2} />
      ) : (
        <Eye size={19} strokeWidth={2} />
      )}
    </button>
  </div>

  <ErrorText field="confirm_password" />
</div>
              </>
            )}

            {/* STEP 2 */}

            {step === 2 && (
              <div className="otp-step">
                <h2 className="step-heading">
                  OTP verification
                </h2>

                <div className="otp-phone-row">
                  <input
                    type="text"
                    readOnly
                    className="masked-phone-input"
                    value={maskEmail(
                      providerData.email
                    )}
                  />

                  <button
                    className={`send-otp-small-btn${
                      otpStage !== "idle"
                        ? " otp-sent"
                        : ""
                    }`}
                    disabled={
                      otpStage !== "idle"
                    }
                    onClick={
                      handleSendOtp
                    }
                  >
                    {otpStage !== "idle"
                      ? "OTP Sent ✓"
                      : "Send OTP"}
                  </button>
                </div>

                <input
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  placeholder="Enter 6-digit OTP"
                  value={
                    providerData.otp_code
                  }
                  disabled={
                    otpStage === "idle"
                  }
                  className={`otp-input${
                    otpStage !== "idle" &&
                    otpStage !== "verified"
                      ? " otp-input-active"
                      : ""
                  }`}
                  onChange={(e) =>
                    setProviderData({
                      ...providerData,
                      otp_code:
                        e.target.value.replace(
                          /\D/g,
                          ""
                        ),
                    })
                  }
                />

                <button
                  className={`verify-otp-btn${
                    otpStage === "verified"
                      ? " otp-verified"
                      : ""
                  }`}
                  disabled={
                    providerData
                      .otp_code.length !==
                      6 ||
                    otpStage ===
                      "verified"
                  }
                  onClick={
                    handleVerifyOtp
                  }
                >
                  {otpStage === "verified"
                    ? "Verified ✓"
                    : "Verify OTP"}
                </button>

                {otpStage !== "idle" &&
                  otpStage !==
                    "verified" && (
                    <p className="resend-link">
                      Didn't get the
                      code?

                      <span
                        onClick={() => {
                          if (
                            otpTimer ===
                            0
                          ) {
                            handleResendOtp();
                          }
                        }}
                      >
                        {otpTimer > 0
                         ? ` Resend (${formatOtpTimer(otpTimer)})`
                         : " Resend"}
                      </span>
                    </p>
                  )}

              </div>
            )}

            {/* STEP 3 */}

            {step === 3 && (
              <div className="service-config-container">
                <h2 className="service-config-heading">
                  Service Offered Group
                  Configuration
                </h2>

                <div className="service-config-scroll">
                  <div className="service-config-row">
                    <div className="service-config-field">
                      <label>
                        Category
                      </label>

                      <div
                        className={`custom-dropdown category-search-dropdown ${
                          openDropdown === "category" ? "is-open" : ""
                        }`}
                      >
                        {(() => {
                          const isOpen = openDropdown === "category";
                          const selectedName =
                            getSelectedCategoryName(providerData.category) || "";
                          const q = dropdownQuery.trim().toLowerCase();
                          const filteredCategories =
                            isOpen && q
                              ? categories.filter((cat) =>
                                  String(cat.name).toLowerCase().includes(q)
                                )
                              : categories;

                          const selectCategory = (cat) => {
                            setProviderData((prev) => ({
                              ...prev,
                              category: cat.id,
                              subcategories: [],
                            }));
                            setShowAddSubcategoryInput(false);
                            setNewSubcategoryText("");
                            setOpenDropdown(null);
                            setActiveDropdownIndex(0);
                          };

                          const openMenu = () => {
                            if (openDropdown !== "category") {
                              setOpenDropdown("category");
                              setActiveDropdownIndex(0);
                              markTouched("category");
                            }
                          };

                          return (
                            <>
                              <div className="dropdown-search-box category-dropdown-search-box">
                                <Search
                                  className="dropdown-search-icon"
                                  size={16}
                                  strokeWidth={2}
                                />

                                <input
                                  type="text"
                                  className="dropdown-search-input"
                                  role="combobox"
                                  aria-expanded={isOpen}
                                  aria-autocomplete="list"
                                  autoComplete="off"
                                  placeholder="Search categories..."
                                  value={isOpen ? dropdownQuery : selectedName}
                                  onFocus={(e) => {
                                    openMenu();
                                    e.target.select();
                                  }}
                                  onClick={openMenu}
                                  onChange={(e) => {
                                    setDropdownQuery(e.target.value);
                                    setOpenDropdown("category");
                                    setActiveDropdownIndex(0);
                                  }}
                                  onKeyDown={(e) => {
                                    const total = filteredCategories.length;

                                    if (e.key === "ArrowDown") {
                                      e.preventDefault();
                                      openMenu();
                                      if (total) {
                                        setActiveDropdownIndex((prev) => (prev + 1) % total);
                                      }
                                      return;
                                    }

                                    if (e.key === "ArrowUp") {
                                      e.preventDefault();
                                      openMenu();
                                      if (total) {
                                        setActiveDropdownIndex((prev) => (prev - 1 + total) % total);
                                      }
                                      return;
                                    }

                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      if (isOpen && filteredCategories[activeDropdownIndex]) {
                                        selectCategory(filteredCategories[activeDropdownIndex]);
                                      }
                                      return;
                                    }

                                    if (e.key === "Escape" || e.key === "Tab") {
                                      setOpenDropdown(null);
                                      setActiveDropdownIndex(0);
                                    }
                                  }}
                                />
                                {isOpen ? (
                                  <ChevronUp className="category-dropdown-chevron" size={16} />
                                ) : (
                                  <ChevronDown className="category-dropdown-chevron" size={16} />
                                )}
                              </div>

                              {isOpen && (
                                <div className="custom-dropdown-menu category-dropdown-menu" role="listbox">
                                  {filteredCategories.length === 0 && (
                                    <div className="custom-dropdown-empty">
                                      No categories found
                                    </div>
                                  )}

                                  {filteredCategories.map((cat, index) => {
                                    const isSelected =
                                      String(providerData.category) === String(cat.id);

                                    return (
                                      <div
                                        key={cat.id}
                                        role="option"
                                        aria-selected={isSelected}
                                        className={`custom-dropdown-option ${
                                          isSelected ? "selected" : ""
                                        } ${
                                          activeDropdownIndex === index ? "keyboard-active" : ""
                                        }`}
                                        onMouseEnter={() => setActiveDropdownIndex(index)}
                                        onClick={() => selectCategory(cat)}
                                      >
                                        <span>{cat.name}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>

                      <ErrorText field="category" />

                    </div>

                    <div className="service-config-field">
                      <label>
                        Upload Service
                        Profile Image
                      </label>

                      <input
                        type="file"
                        accept="image/*"
                        onBlur={() =>
                          markTouched(
                            "cover_image"
                          )
                        }
                        onChange={(e) => {
                          setProviderData(
                            {
                              ...providerData,
                              cover_image:
                                e
                                  .target
                                  .files[0] ||
                                null,
                            }
                          );

                          markTouched(
                            "cover_image"
                          );
                        }}
                      />

                      <ErrorText field="cover_image" />
                    </div>
                  </div>

                  <div className="service-config-field subcategory-standalone-field">
                  {showAddCategoryInput && (
                    <div className="subcategory-chip-field">
                      <label className="subcategory-chip-label">
                        New Category
                      </label>

                      <div className="subcategory-add-row">
                        <input
                          type="text"
                          autoFocus
                          maxLength={50}
                          className="subcategory-add-input"
                          placeholder="New category"
                          value={newCategoryText}
                          onChange={(e) => {
                            setNewCategoryText(e.target.value);
                            setNewCategoryError("");
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddCategory();
                            }
                          }}
                        />

                        <button
                          type="button"
                          className="subcategory-add-cancel"
                          onClick={handleCancelAddCategory}
                        >
                          Cancel
                        </button>

                        <button
                          type="button"
                          className="subcategory-add-confirm"
                          onClick={handleAddCategory}
                        >
                          Add
                        </button>
                      </div>

                      {newCategoryError && (
                        <p className="field-error">{newCategoryError}</p>
                      )}

                      <ErrorText field="newCategory" />
                    </div>
                  )}

                  {(() => {
                    const selectedCategoryName =
                      getSelectedCategoryName(
                        providerData.category
                      );

                    if (!selectedCategoryName)
                      return null;

                    // "Others" has no sub-categories until the new
                    // category is added (see input above).
                    if (isOthersSelected)
                      return null;

                    const presetOptions =
                      SUBCATEGORIES_MAP[
                        selectedCategoryName
                      ] || [];

                    const customOptions =
                      customSubcategories[
                        selectedCategoryName
                      ] || [];

                    const databaseOptions = databaseSubcategories.map((item) => item.name).filter(Boolean);
                    const allOptions = [
                      ...databaseOptions,
                      ...presetOptions,
                      ...customOptions,
                    ].filter((name, index, list) =>
                      list.findIndex((item) => item.toLowerCase() === name.toLowerCase()) === index
                    );

                    const subIsOpen = openDropdown === "subcategory";
                    const subQuery = subIsOpen
                      ? dropdownQuery.trim().toLowerCase()
                      : "";
                    const filteredOptions = subQuery
                      ? allOptions.filter((name) =>
                          name.toLowerCase().includes(subQuery)
                        )
                      : allOptions;
                    // Keep the search placeholder visible even after selection.
                    // Selected sub-categories are displayed as removable chips below.
                    const subShown = subIsOpen ? dropdownQuery : "";

                    const closeSubMenu = () => {
                      setOpenDropdown(null);
                      setActiveDropdownIndex(0);
                    };

                    const openSubMenu = () => {
                      if (openDropdown !== "subcategory") {
                        setOpenDropdown("subcategory");
                        setActiveDropdownIndex(0);
                      }
                    };

                    const toggleSub = (
                      sub
                    ) => {
                      setProviderData(
                        (prev) => {
                          const isSelected =
                            prev.subcategories.includes(
                              sub
                            );

                          return {
                            ...prev,
                            subcategories:
                              isSelected
                                ? prev.subcategories.filter(
                                    (s) =>
                                      s !==
                                      sub
                                  )
                                : [
                                    ...prev.subcategories,
                                    sub,
                                  ],
                          };
                        }
                      );

                      markTouched(
                        "subcategories"
                      );
                    };

                    const handleAddSubcategory =
                      () => {
                        const trimmed =
                          newSubcategoryText.trim();

                        if (!trimmed)
                          return;

                        const alreadyExists =
                          allOptions.some(
                            (s) =>
                              s.toLowerCase() ===
                              trimmed.toLowerCase()
                          );

                        if (
                          !alreadyExists
                        ) {
                          setCustomSubcategories(
                            (prev) => ({
                              ...prev,
                              [selectedCategoryName]:
                                [
                                  ...(prev[
                                    selectedCategoryName
                                  ] ||
                                    []),
                                  trimmed,
                                ],
                            })
                          );
                        }

                        setProviderData(
                          (prev) =>
                            prev.subcategories.includes(
                              trimmed
                            )
                              ? prev
                              : {
                                  ...prev,
                                  subcategories:
                                    [
                                      ...prev.subcategories,
                                      trimmed,
                                    ],
                                }
                        );

                        markTouched(
                          "subcategories"
                        );

                        setNewSubcategoryText(
                          ""
                        );

                        setShowAddSubcategoryInput(
                          false
                        );
                      };

                    const handleCancelAdd =
                      () => {
                        setNewSubcategoryText(
                          ""
                        );

                        setShowAddSubcategoryInput(
                          false
                        );
                      };

                    return (
                      <div className="subcategory-chip-field">
                        <label className="subcategory-chip-label">
                          Specific Service Sub-Categories
                        </label>

                        <div className="subcategory-select-row">
                          <div
                            className={`custom-dropdown subcategory-dropdown ${
                              openDropdown === "subcategory" ? "is-open" : ""
                            }`}
                          >
                            <div className="dropdown-search-box">
                              <Search
                                className="dropdown-search-icon"
                                size={16}
                                strokeWidth={2}
                              />

                              <input
                                type="text"
                                className="dropdown-search-input"
                                role="combobox"
                                aria-expanded={subIsOpen}
                                aria-autocomplete="list"
                                autoComplete="off"
                                placeholder="Search sub-categories..."
                                value={subShown}
                                onFocus={(e) => {
                                  openSubMenu();
                                  e.target.select();
                                }}
                                onClick={openSubMenu}
                                onChange={(e) => {
                                  setDropdownQuery(e.target.value);
                                  setOpenDropdown("subcategory");
                                  setActiveDropdownIndex(0);
                                }}
                                onKeyDown={(e) => {
                                  const totalOptions = filteredOptions.length + 1;

                                  if (e.key === "ArrowDown") {
                                    e.preventDefault();
                                    openSubMenu();
                                    setActiveDropdownIndex(
                                      (prev) => (prev + 1) % totalOptions
                                    );
                                    return;
                                  }

                                  if (e.key === "ArrowUp") {
                                    e.preventDefault();
                                    openSubMenu();
                                    setActiveDropdownIndex(
                                      (prev) => (prev - 1 + totalOptions) % totalOptions
                                    );
                                    return;
                                  }

                                  if (e.key === "Enter") {
                                    e.preventDefault();

                                    if (!subIsOpen) {
                                      openSubMenu();
                                      return;
                                    }

                                    if (activeDropdownIndex === filteredOptions.length) {
                                      setShowAddSubcategoryInput(true);
                                      setNewSubcategoryText(dropdownQuery.trim());
                                      closeSubMenu();
                                      return;
                                    }

                                    const selectedSub = filteredOptions[activeDropdownIndex];

                                    if (selectedSub) {
                                      toggleSub(selectedSub);
                                    }

                                    return;
                                  }

                                  if (e.key === "Escape" || e.key === "Tab") {
                                    closeSubMenu();
                                  }
                                }}
                              />
                            </div>

                            {openDropdown === "subcategory" && (
                              <div
                                ref={subcategoryMenuRef}
                                className="custom-dropdown-menu"
                                role="listbox"
                              >
                                {filteredOptions.length === 0 && (
                                  <div className="custom-dropdown-empty">
                                    No sub-categories found
                                  </div>
                                )}

                                {filteredOptions.map((sub, index) => {
                                  const isSelected =
                                    providerData.subcategories.includes(sub);

                                  return (
                                    <div
                                      key={sub}
                                      role="option"
                                      aria-selected={isSelected}
                                      className={`custom-dropdown-option ${
                                        isSelected ? "selected" : ""
                                      } ${
                                        activeDropdownIndex === index
                                          ? "keyboard-active"
                                          : ""
                                      }`}
                                      onMouseEnter={() =>
                                        setActiveDropdownIndex(index)
                                      }
                                      onClick={() => {
                                        toggleSub(sub);
                                      }}
                                    >
                                      <span>{sub}</span>
                                      {isSelected && (
                                        <span className="custom-option-check">
                                          ✓
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}

                                <div
                                  role="option"
                                  className={`custom-dropdown-option add-manual-option ${
                                    activeDropdownIndex === filteredOptions.length
                                      ? "keyboard-active"
                                      : ""
                                  }`}
                                  onMouseEnter={() =>
                                    setActiveDropdownIndex(filteredOptions.length)
                                  }
                                  onClick={() => {
                                    setShowAddSubcategoryInput(true);
                                    setNewSubcategoryText("");
                                    setOpenDropdown(null);
                                    setActiveDropdownIndex(0);
                                  }}
                                >
                                  <span>＋ Add manually</span>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {providerData.subcategories.length > 0 && (
                          <div className="selected-subcategories-box">
                            <span className="selected-subcategories-label">
                              Selected ({providerData.subcategories.length})
                            </span>

                            <div className="selected-subcategories-list">
                              {providerData.subcategories.map((sub) => (
                                <span
                                  key={sub}
                                  className="selected-subcategory-chip"
                                >
                                  {sub}
                                  <button
                                    type="button"
                                    aria-label={`Remove ${sub}`}
                                    onClick={() => toggleSub(sub)}
                                  >
                                    ×
                                  </button>
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {showAddSubcategoryInput && (
                          <div className="subcategory-add-row">
                            <input
                              type="text"
                              autoFocus
                              className="subcategory-add-input"
                              placeholder="New sub-category"
                              value={newSubcategoryText}
                              onChange={(e) =>
                                setNewSubcategoryText(e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleAddSubcategory();
                                }
                              }}
                            />

                            <button
                              type="button"
                              className="subcategory-add-cancel"
                              onClick={handleCancelAdd}
                            >
                              Cancel
                            </button>

                            <button
                              type="button"
                              className="subcategory-add-confirm"
                              onClick={handleAddSubcategory}
                            >
                              Add
                            </button>
                          </div>
                        )}

                        <ErrorText field="subcategories" />
                      </div>
                    );
                  })()}
                  </div>

                  <div className="service-config-field">
                    <label>
                      Specific Service
                      Branch Public Title
                    </label>

                    <input
                      autoComplete="off"
                      type="text"
                      placeholder="e.g. Royal Rajasthani Mehndi Studio"
                      value={
                        providerData.branch_title
                      }
                      onBlur={() =>
                        markTouched(
                          "branch_title"
                        )
                      }
                      className={
                        shouldShowError(
                          "branch_title"
                        ) &&
                        step3Errors()
                          .branch_title
                          ? "input-error"
                          : ""
                      }
                      onChange={(e) =>
                        setProviderData({
                          ...providerData,
                          branch_title:
                            onlyAlphaNumeric(
                              e.target
                                .value
                            ),
                        })
                      }
                    />

                    <ErrorText field="branch_title" />
                  </div>

                  <div className="service-config-field">
                    <label>
                      Detailed Public
                      Service Summary
                      Description / Bio
                    </label>

                    <textarea
                      rows="4"
                      placeholder="Provide unique training parameters or scope specific details..."
                      value={
                        providerData.service_bio
                      }
                      onBlur={() =>
                        markTouched(
                          "service_bio"
                        )
                      }
                      className={
                        shouldShowError(
                          "service_bio"
                        ) &&
                        step3Errors()
                          .service_bio
                          ? "input-error"
                          : ""
                      }
                      onChange={(e) =>
                        setProviderData({
                          ...providerData,
                          service_bio:
                            onlyAlphaNumeric(
                              e.target
                                .value
                            ),
                        })
                      }
                    />

                    <ErrorText field="service_bio" />
                  </div>

                  <div className="service-config-field">
                    <label>
                      Category Portfolio
                      Showcase Samples (
                      {
                        providerData
                          .portfolio_images
                          .length
                      }
                      /{MAX_PORTFOLIO_IMAGES})
                    </label>

                    <div className="portfolio-box">
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onBlur={() =>
                          markTouched(
                            "portfolio_images"
                          )
                        }
                        onChange={(e) => {
                          const selected =
                            Array.from(
                              e
                                .target
                                .files
                            );

                          const existing =
                            providerData.portfolio_images;
                          const remainingSlots =
                            MAX_PORTFOLIO_IMAGES -
                            existing.length;

                          if (remainingSlots <= 0) {
                            showToast(
                              `Allowed only ${MAX_PORTFOLIO_IMAGES} images.`,
                              "warning",
                              3200,
                              "warning"
                            );
                            e.target.value = "";
                            return;
                          }

                          if (
                            selected.length >
                            remainingSlots
                          ) {
                            showToast(
                              `Allowed only ${MAX_PORTFOLIO_IMAGES} images. Only ${remainingSlots} more image(s) were added.`,
                              "warning",
                              3200,
                              "warning"
                            );
                          }

                          const toAdd =
                            selected.slice(
                              0,
                              remainingSlots
                            );

                          setProviderData(
                            {
                              ...providerData,
                              portfolio_images:
                                [
                                  ...existing,
                                  ...toAdd,
                                ],
                            }
                          );

                          markTouched(
                            "portfolio_images"
                          );

                          // Reset so re-selecting the same file(s) later
                          // still fires onChange.
                          e.target.value = "";
                        }}
                      />
                    </div>

                    {providerData.portfolio_images.length > 0 && (
                      <div className="portfolio-preview-row">
                        <button
                          type="button"
                          className="portfolio-preview-arrow portfolio-preview-arrow-left"
                          onClick={() =>
                            setPortfolioPreviewPage((p) =>
                              Math.max(p - 1, 0)
                            )
                          }
                          disabled={portfolioPreviewPage === 0}
                          aria-label="Previous portfolio images"
                        >
                          ‹
                        </button>

                        <div
                          className="portfolio-preview-track"
                          style={{
                            gridTemplateColumns: `repeat(${portfolioThumbsPerPage}, 1fr)`,
                          }}
                        >
                          {portfolioPreviewUrls
                            .slice(
                              portfolioPreviewPage *
                                portfolioThumbsPerPage,
                              portfolioPreviewPage *
                                portfolioThumbsPerPage +
                                portfolioThumbsPerPage
                            )
                            .map((url, i) => {
                              const actualIndex =
                                portfolioPreviewPage *
                                  portfolioThumbsPerPage +
                                i;

                              return (
                                <div
                                  className="portfolio-thumb"
                                  key={actualIndex}
                                >
                                  <img
                                    src={url}
                                    alt={`Portfolio ${
                                      actualIndex + 1
                                    }`}
                                  />

                                  <button
                                    type="button"
                                    className="portfolio-thumb-remove"
                                    onClick={() =>
                                      removePortfolioImage(
                                        actualIndex
                                      )
                                    }
                                    aria-label="Remove image"
                                  >
                                    ✕
                                  </button>
                                </div>
                              );
                            })}
                        </div>

                        <button
                          type="button"
                          className="portfolio-preview-arrow portfolio-preview-arrow-right"
                          onClick={() =>
                            setPortfolioPreviewPage((p) =>
                              Math.min(
                                p + 1,
                                portfolioTotalPages - 1
                              )
                            )
                          }
                          disabled={
                            portfolioPreviewPage >=
                            portfolioTotalPages - 1
                          }
                          aria-label="Next portfolio images"
                        >
                          ›
                        </button>
                      </div>
                    )}

                    <ErrorText field="portfolio_images" />
                  </div>
                  <p className="optional-note">
                    Sub-Offer Packages —
                    add at least one
                    pricing package with a
                    title, min price and max
                    price.
                  </p>

                  {packages.map(
                    (pkg, index) => (
                      <div
                        className="service-config-package"
                        key={index}
                      >
                        <h3>
                          Sub-Offer
                          Package #
                          {index + 1}
                        </h3>

                        {packages.length > 1 && (
                          <button
                            type="button"
                            className="remove-package-btn"
                            aria-label={`Remove Sub-Offer Package ${index + 1}`}
                            onClick={() => removePackage(index)}
                          >
                            ×
                          </button>
                        )}

                        <input
                          autoComplete="off"
                          type="text"
                          placeholder="Package Title Name"
                          value={
                            pkg.package_title
                          }
                          onBlur={() =>
                            markTouched(
                              `pkg_title_${index}`
                            )
                          }
                          className={
                            shouldShowError(
                              `pkg_title_${index}`
                            ) &&
                            step3Errors()[
                              `pkg_title_${index}`
                            ]
                              ? "input-error"
                              : ""
                          }
                          onChange={(
                            e
                          ) => {
                            const updated =
                              [
                                ...packages,
                              ];

                            updated[
                              index
                            ].package_title =
                              onlyAlphaNumeric(
                                e
                                  .target
                                  .value
                              );

                            setPackages(
                              updated
                            );
                          }}
                        />

                        <ErrorText
                          field={`pkg_title_${index}`}
                        />

                        <div className="service-config-row">
                          <div>
                            <input
                              autoComplete="off"
                              type="number"
                              placeholder="Min Price"
                              value={
                                pkg.min_price
                              }
                              onBlur={() =>
                                markTouched(
                                  `pkg_min_${index}`
                                )
                              }
                              className={
                                shouldShowError(
                                  `pkg_min_${index}`
                                ) &&
                                step3Errors()[
                                  `pkg_min_${index}`
                                ]
                                  ? "input-error"
                                  : ""
                              }
                              onChange={(
                                e
                              ) => {
                                const updated =
                                  [
                                    ...packages,
                                  ];

                                updated[
                                  index
                                ].min_price =
                                  e.target.value;

                                setPackages(
                                  updated
                                );
                              }}
                            />

                            <ErrorText
                              field={`pkg_min_${index}`}
                            />
                          </div>

                          <div>
                            <input
                              autoComplete="off"
                              type="number"
                              placeholder="Max Price"
                              value={
                                pkg.max_price
                              }
                              onBlur={() =>
                                markTouched(
                                  `pkg_max_${index}`
                                )
                              }
                              className={
                                shouldShowError(
                                  `pkg_max_${index}`
                                ) &&
                                step3Errors()[
                                  `pkg_max_${index}`
                                ]
                                  ? "input-error"
                                  : ""
                              }
                              onChange={(
                                e
                              ) => {
                                const updated =
                                  [
                                    ...packages,
                                  ];

                                updated[
                                  index
                                ].max_price =
                                  e.target.value;

                                setPackages(
                                  updated
                                );
                              }}
                            />

                            <ErrorText
                              field={`pkg_max_${index}`}
                            />
                          </div>
                        </div>

                        <ErrorText
                          field={`pkg_range_${index}`}
                        />
                      </div>
                    )
                  )}

                  <button
                    type="button"
                    className="add-package-btn"
                    onClick={addPackage}
                  >
                    + Add Another Package
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4 */}

            {step === 4 && (
              <>
                <h2>
                  Identity
                  Verification
                </h2>

                {/* ================= EXPERIENCE (numbers only) ================= */}
                <div className="service-config-field">
                  <label>Years of Experience (Optional)</label>

                  <div className="input-icon-wrap provider-input">
                    <Briefcase
                      className="input-icon"
                      size={21}
                      strokeWidth={2}
                    />

                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="Experience in years (optional, e.g. 3)"
                      maxLength={2}
                      value={providerData.experience}
                      onBlur={() => markTouched("experience")}
                      className={
                        shouldShowError("experience") &&
                        step4Errors().experience
                          ? "input-error"
                          : ""
                      }
                      onChange={(e) => {
                        let digits = onlyDigits(e.target.value).slice(0, 2);

                        if (digits !== "" && Number(digits) > 50) {
                          digits = "50";
                        }

                        setProviderData((prev) => ({
                          ...prev,
                          experience: digits,
                        }));
                      }}
                    />
                  </div>

                  <ErrorText field="experience" />
                </div>

                <div className="service-config-field">
                  <label>Type of Document</label>

                  <div
                    className={`custom-dropdown ${
                      openDropdown === "id_type" ? "is-open" : ""
                    } ${
                      shouldShowError("id_type") &&
                      step4Errors().id_type
                        ? "input-error"
                        : ""
                    }`}
                  >
                    <button
                      type="button"
                      className="custom-dropdown-trigger"
                      aria-haspopup="listbox"
                      aria-expanded={openDropdown === "id_type"}
                      onClick={() => {
                        if (openDropdown === "id_type") {
                          setOpenDropdown(null);
                          setActiveDropdownIndex(0);
                          return;
                        }

                        const selectedIndex = providerData.id_type
                          ? ID_TYPE_OPTIONS.indexOf(
                              providerData.id_type
                            ) + 1
                          : 0;

                        setActiveDropdownIndex(
                          selectedIndex > 0 ? selectedIndex : 0
                        );
                        setOpenDropdown("id_type");
                        markTouched("id_type");
                      }}
                      onKeyDown={(e) => {
                        const totalOptions =
                          ID_TYPE_OPTIONS.length + 1;

                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          setOpenDropdown("id_type");
                          setActiveDropdownIndex(
                            (prev) => (prev + 1) % totalOptions
                          );
                          return;
                        }

                        if (e.key === "ArrowUp") {
                          e.preventDefault();
                          setOpenDropdown("id_type");
                          setActiveDropdownIndex(
                            (prev) =>
                              (prev - 1 + totalOptions) %
                              totalOptions
                          );
                          return;
                        }

                        if (e.key === "Escape") {
                          e.preventDefault();
                          setOpenDropdown(null);
                          setActiveDropdownIndex(0);
                          return;
                        }

                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();

                          if (openDropdown !== "id_type") {
                            setOpenDropdown("id_type");
                            return;
                          }

                          if (activeDropdownIndex === 0) {
                            setProviderData((prev) => ({
                              ...prev,
                              id_type: "",
                            }));
                          } else {
                            const selected =
                              ID_TYPE_OPTIONS[
                                activeDropdownIndex - 1
                              ];

                            if (selected) {
                              setProviderData((prev) => ({
                                ...prev,
                                id_type: selected,
                              }));
                            }
                          }

                          setOpenDropdown(null);
                          setActiveDropdownIndex(0);
                        }
                      }}
                    >
                      <span>
                        {providerData.id_type ||
                          "-- Select ID Type --"}
                      </span>

                      <span className="custom-dropdown-arrow">
                        {openDropdown === "id_type" ? "⌃" : "⌄"}
                      </span>
                    </button>

                    {openDropdown === "id_type" && (
                      <div
                        className="custom-dropdown-menu"
                        role="listbox"
                      >
                        <div
                          role="option"
                          aria-selected={!providerData.id_type}
                          className={`custom-dropdown-option placeholder-option ${
                            activeDropdownIndex === 0
                              ? "keyboard-active"
                              : ""
                          } ${
                            !providerData.id_type ? "selected" : ""
                          }`}
                          onMouseEnter={() =>
                            setActiveDropdownIndex(0)
                          }
                          onClick={() => {
                            setProviderData((prev) => ({
                              ...prev,
                              id_type: "",
                            }));
                            setOpenDropdown(null);
                            setActiveDropdownIndex(0);
                          }}
                        >
                          -- Select ID Type --
                        </div>

                        {ID_TYPE_OPTIONS.map((option, index) => {
                          const optionIndex = index + 1;
                          const isSelected =
                            providerData.id_type === option;

                          return (
                            <div
                              key={option}
                              role="option"
                              aria-selected={isSelected}
                              className={`custom-dropdown-option ${
                                isSelected ? "selected" : ""
                              } ${
                                activeDropdownIndex === optionIndex
                                  ? "keyboard-active"
                                  : ""
                              }`}
                              onMouseEnter={() =>
                                setActiveDropdownIndex(optionIndex)
                              }
                              onClick={() => {
                                setProviderData((prev) => ({
                                  ...prev,
                                  id_type: option,
                                }));
                                setOpenDropdown(null);
                                setActiveDropdownIndex(0);
                              }}
                            >
                              <span>{option}</span>
                              {isSelected && (
                                <span className="custom-option-check">
                                  ✓
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <ErrorText field="id_type" />
                </div>

                <input
                  type="file"
                  accept="image/*,.pdf"
                  onBlur={() =>
                    markTouched(
                      "id_document"
                    )
                  }
                  onChange={(e) => {
                    setProviderData({
                      ...providerData,
                      id_document:
                        e.target
                          .files[0] ||
                        null,
                    });

                    markTouched(
                      "id_document"
                    );
                  }}
                />

                <ErrorText field="id_document" />

                {/* OPTIONAL CERTIFICATIONS */}
                <div className="certification-upload-section identity-certification-section">
                  <div className="certification-heading-row">
                    <div>
                      <label className="certification-title">
                        Professional Certifications
                        <span className="optional-badge">Optional</span>
                      </label>
                      <p className="certification-helper">
                        Add relevant certificates if you have them. This is not required to complete registration.
                      </p>
                    </div>
                  </div>

                  <label className="certification-upload-btn">
                    <span className="certification-upload-icon" aria-hidden="true">📁</span>
                    <span className="certification-upload-text">
                      <strong>Choose certification files</strong>
                      <small>PDF, JPG, JPEG or PNG • Multiple files allowed</small>
                    </span>
                    <input
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) =>
                        setProviderData((prev) => ({
                          ...prev,
                          certification_files: Array.from(e.target.files || []),
                        }))
                      }
                    />
                  </label>

                  {providerData.certification_files.length > 0 && (
                    <div className="certification-file-list">
                      {providerData.certification_files.map((file, index) => (
                        <div className="certification-file-item" key={`${file.name}-${index}`}>
                          <span className="certification-file-icon" aria-hidden="true">✓</span>
                          <span className="certification-file-name" title={file.name}>
                            {file.name}
                          </span>
                          <button
                            type="button"
                            className="certification-remove-btn"
                            aria-label={`Remove ${file.name}`}
                            onClick={() =>
                              setProviderData((prev) => ({
                                ...prev,
                                certification_files: prev.certification_files.filter(
                                  (_, fileIndex) => fileIndex !== index
                                ),
                              }))
                            }
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* STEP 5 */}

            {step === 5 && (
              <div className="confirmation-screen">
                <div className="confirmation-top">
                  <div
                    className="back-arrow"
                    onClick={() =>
                      setStep(4)
                    }
                  >
                    ←
                  </div>
                </div>

                <h2>
                  Registration
                  Submitted
                  Successfully
                </h2>

                <div className="summary-card scrollable-summary">
                  <h3>
                    Service ID Card
                  </h3>

                  <div className="summary-list">
                    <div className="summary-item">
                      <label>
                        NAME
                      </label>

                      <p>
                        {
                          providerData.full_name
                        }
                      </p>
                    </div>

                    <div className="summary-item">
                      <label>
                        CONTACT
                      </label>

                      <p>
                        {
                          providerData.phone
                        }
                      </p>
                    </div>

                    <div className="summary-item">
                      <label>
                        EMAIL
                      </label>

                      <p>
                        {
                          providerData.email
                        }
                      </p>
                    </div>

                    <div className="summary-item">
                      <label>
                        LOCATION
                      </label>

                      <p>
                        {
                          providerData.city
                        }
                      </p>
                    </div>

                    <div className="summary-item">
                      <label>
                        PINCODE
                      </label>

                      <p>
                        {
                          providerData.pincode
                        }
                      </p>
                    </div>

                    <div className="summary-item">
                      <label>
                        CATEGORY
                      </label>

                      <p>
                        {categories.find(
                          (cat) =>
                            String(
                              cat.id
                            ) ===
                            String(
                              providerData.category
                            )
                        )?.name ||
                          providerData.category}
                      </p>
                    </div>

                    <div className="summary-item">
                      <label>
                        BRANCH TITLE
                      </label>

                      <p>
                        {
                          providerData.branch_title
                        }
                      </p>
                    </div>

                    <div className="summary-item">
                      <label>
                        BIO
                      </label>

                      <p>
                        {
                          providerData.service_bio
                        }
                      </p>
                    </div>

                    <div className="summary-item">
                      <label>
                        COVER IMAGE
                      </label>

                      <button
                        className="view-btn"
                        disabled={
                          !providerData.cover_image
                        }
                        onClick={() =>
                          openPreview(
                            "cover"
                          )
                        }
                      >
                        View
                      </button>
                    </div>

                    <div className="summary-item">
                      <label>
                        PORTFOLIO
                      </label>

                      <button
                        className="view-btn"
                        disabled={
                          providerData
                            .portfolio_images
                            .length ===
                          0
                        }
                        onClick={() =>
                          openPreview(
                            "portfolio"
                          )
                        }
                      >
                        View
                      </button>
                    </div>

                    <div className="summary-item">
                      <label>
                        IDENTITY
                      </label>

                      <p>
                        {
                          providerData.id_type
                        }
                      </p>

                      <button
                        className="view-btn"
                        disabled={
                          !providerData.id_document
                        }
                        onClick={() =>
                          openPreview(
                            "document"
                          )
                        }
                      >
                        View Document
                      </button>
                    </div>

                    <div className="summary-item">
                      <label>
                        EXPERIENCE
                      </label>

                      <p>
                        {providerData.experience !== ""
                          ? `${providerData.experience} year(s)`
                          : "-"}
                      </p>
                    </div>

                    <div className="summary-item">
                      <label>
                        CERTIFICATIONS
                      </label>

                      <p>
                        {providerData.certification_files.length > 0
                          ? `${providerData.certification_files.length} file(s) added`
                          : "Not added (optional)"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="confirmation-buttons">
                  <button
                    className="edit-btn"
                    onClick={() =>
                      setStep(4)
                    }
                  >
                    Edit Information
                  </button>

                  <button
                    className="register-btn"
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      setShowConfirmPopup(
                        true
                      )
                    }
                  >
                    Confirm & Continue
                  </button>
                </div>

                {showConfirmPopup &&
                  createPortal(
                    <div className="popup-overlay">
                      <div className="confirm-popup">
                        <h3>
                          Are you sure?
                        </h3>

                        <p>
                          Are you sure
                          you want to
                          submit your
                          registration?
                        </p>

                        <div className="popup-buttons">
                          <button
                            className="popup-cancel"
                            onClick={() =>
                              setShowConfirmPopup(
                                false
                              )
                            }
                          >
                            Cancel
                          </button>

                          <button
                            className="popup-confirm"
                            onClick={
                              handleProviderSubmit
                            }
                            disabled={
                              submitting
                            }
                          >
                            {submitting
                              ? "Submitting..."
                              : "Yes, Submit"}
                          </button>
                        </div>
                      </div>
                    </div>,
                    document.body
                  )}

                {previewModal &&
                  createPortal(
                    <div
                      className="popup-overlay"
                      onClick={
                        closePreview
                      }
                    >
                      <div
                        className="preview-modal"
                        onClick={(
                          e
                        ) =>
                          e.stopPropagation()
                        }
                      >
                        <button
                          className="preview-close-btn"
                          onClick={
                            closePreview
                          }
                          aria-label="Close preview"
                        >
                          ✕
                        </button>

                        <h3>
                          {
                            previewModal.title
                          }
                        </h3>

                        <div className="preview-body">
                          {previewModal.kind ===
                            "image" && (
                            <img
                              src={
                                previewModal
                                  .urls[0]
                              }
                              alt={
                                previewModal.title
                              }
                              className="preview-image"
                            />
                          )}

                          {previewModal.kind ===
                            "pdf" && (
                            <iframe
                              src={
                                previewModal
                                  .urls[0]
                              }
                              title={
                                previewModal.title
                              }
                              className="preview-pdf"
                            />
                          )}

                          {previewModal.kind ===
                            "gallery" && (
                            <div className="preview-gallery">
                              {previewModal.urls.map(
                                (
                                  u,
                                  i
                                ) => (
                                  <img
                                    key={
                                      i
                                    }
                                    src={
                                      u
                                    }
                                    alt={`Portfolio sample ${
                                      i +
                                      1
                                    }`}
                                    className="preview-gallery-img"
                                  />
                                )
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>,
                    document.body
                  )}
              </div>
            )}

            {/* NAVIGATION */}

            {step < 5 && (
              <div className="navigation-buttons">
                {step > 1 && (
                  <button
                    className="register-btn back-btn"
                    onClick={() =>
                      setStep(
                        step - 1
                      )
                    }
                  >
                    Back
                  </button>
                )}

                <button
                  className="register-btn"
                  type="button"
                  disabled={submitting || (step === 2 && !otpVerified)}
                  onClick={() =>
                    handleNextClick(
                      step
                    )
                  }
                >
                  Next
                </button>
              </div>
            )}

            {/* Floating scroll button (zero layout height, sticks to card bottom) */}
            {scrollBtn !== "hidden" && (
              <div className="card-scroll-anchor">
                <button
                  type="button"
                  className="card-scroll-btn"
                  aria-label={
                    scrollBtn === "up" ? "Scroll to top" : "Scroll down"
                  }
                  onClick={handleScrollBtnClick}
                >
                  {scrollBtn === "up" ? (
                    <ChevronUp size={20} strokeWidth={2.4} />
                  ) : (
                    <ChevronDown size={20} strokeWidth={2.4} />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Icon confirmation popup — OTP Sent / Email Verified / Account Created */}
      {iconPopup &&
        createPortal(
          <ConfirmPopup
            icon={iconPopup.icon}
            title={iconPopup.title}
            message={iconPopup.message}
            onClose={closeIconPopup}
          />,
          document.body
        )}
    </div>
  );
}

export default Register;