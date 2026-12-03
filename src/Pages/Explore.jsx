import "./Explore.css";
import api from "../services/api";

import bannerWomen from "../assets/Images/bannerWomen.png";

import provider1 from "../assets/Images/provider1.jpg";
import provider2 from "../assets/Images/provider2.jpg";
import provider3 from "../assets/Images/provider3.jpg";
import provider4 from "../assets/Images/provider4.jpg";
import provider5 from "../assets/Images/provider5.jpg";
import provider6 from "../assets/Images/provider6.jpg";
import provider7 from "../assets/Images/provider7.jpg";
import provider8 from "../assets/Images/provider8.jpg";
import customer1 from "../assets/Images/customer1.jpg";
import customer2 from "../assets/Images/customer2.jpg";
import customer3 from "../assets/Images/customer3.jpg";


import { useState, useEffect } from "react";
import { useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useLocation } from "react-router-dom";

import {
  FaSearch,
  FaMapMarkerAlt,
  FaHeart,
  FaRegHeart,
  FaStar,
  FaRegStar,
  FaShieldAlt,
  FaAward,
  FaUsers,
  FaHeadset,
  FaRedoAlt,
  FaChevronDown,
  FaThLarge,
  FaLeaf,
  FaBars,
  FaSpa,
  FaPaintBrush,
  FaTshirt,
  FaUtensils,
  FaGraduationCap,
  FaBook,
  FaDumbbell,
  FaHome,
  FaPalette,
  FaHotel,
  FaEllipsisH,
  FaShareAlt,
  FaLink,
  FaWhatsapp,
  FaEye,
  FaShoppingCart,
  FaTimes,
  FaGem,
  FaMusic,
  FaMicrophone,
  FaLanguage,
  FaPenFancy,
  FaMagic,
  FaHandHoldingHeart,
  FaBroom,
  FaCamera,
  FaGlassCheers,
  FaLaptopCode,
  FaHeartbeat,
  FaPaw,
  FaCar,
  FaShoppingBag,
  FaGift,
  FaBriefcase,
  FaTools,
  FaSeedling,
  FaTag,
  FaBookmark,
  FaFlag,
  FaCompass,
  FaLightbulb,
  FaArrowLeft
} from "react-icons/fa";

import { FaHouse, FaS } from "react-icons/fa6";

const CATEGORY_MAP = {
  1: "Beauty & Wellness",
  2: "Mehendi & Bridal",
  3: "Tailoring & Fashion",
  4: "Food & Catering",
  5: "Education & Tutoring",
  6: "Yoga & Fitness",
  7: "Home Services",
  8: "Arts & Crafts",
  9: "Others",
  10: "Hospitality",
  11: "House Cleaning",
  12: "Yoga Trainer",
  14: "Dance Trainer",
  15: "Bridal Makeup",
  16: "Mehendi Artist",
};

const FALLBACK_PROVIDER_IMAGES = [
  provider1,
  provider2,
  provider3,
  provider4,
  provider5,
  provider6,
  provider7,
  provider8,
];

const CARDS_PER_PAGE = 9;

const MAIN_CATEGORIES = [
  "Beauty & Wellness",
  "Mehendi & Bridal",
  "Tailoring & Fashion",
  "Food & Catering",
  "Education & Tutoring",
  "Yoga & Fitness",
  "Home Services",
  "Arts & Crafts",
  "Hospitality",
];

const SUB_CATEGORY_MAP = {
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

// Extra search terms used when a saved service title is shorter than the
// subcategory label shown in the sidebar. These also let a parent category
// include services that clearly belong to one of its child subcategories, even
// when older backend data has an incorrect/missing category_id.
const SUBCATEGORY_SEARCH_ALIASES = {
  "elderly care & assistance": [
    "elderly care & assistance",
    "elderly care",
    "elder care",
  ],
  "guest/visitor assistance": [
    "guest/visitor assistance",
    "guest assistance",
    "visitor assistance",
  ],
  "home hospitality assistance": [
    "home hospitality assistance",
    "home hospitality",
    "hospitality assistance",
  ],
};

// "Others" must ALWAYS be the last category, even when new categories
// are added later from the Admin dashboard.
const isOthersCategory = (category) =>
  String(category?.name || "").trim().toLowerCase() === "others";

const moveOthersLast = (list) => [
  ...list.filter((category) => !isOthersCategory(category)),
  ...list.filter(isOthersCategory),
];

// ------------------------------------------------------------
// DYNAMIC CATEGORY ICONS
// Any category added later from the Admin dashboard automatically gets
// a matching icon based on the words in its name.
// Rules are checked from top to bottom - the FIRST match wins, so
// more specific rules are placed above general ones.
// To support a new keyword, just add a line to this list.
// ------------------------------------------------------------
const CATEGORY_ICON_RULES = [
  [/^others?$/, FaEllipsisH],
  [/translat|interpret|language/, FaLanguage],
  [/speech|speak|voice|microphone|podcast|anchor/, FaMicrophone],
  [/dance|music|sing|song|vocal|instrument/, FaMusic],
  [/yoga|fitness|gym|exercise|aerobic|zumba|diet|workout/, FaDumbbell],
  [/makeup|make-up|cosmetic/, FaMagic],
  [/beauty|wellness|spa|salon|parlou?r|facial|skin|hair|nail/, FaSpa],
  [/mehendi|mehndi|mehandi|henna|bridal/, FaPaintBrush],
  [/jewel|accessor|gem|ornament|bangle|necklace/, FaGem],
  [/tailor|stitch|fashion|cloth|boutique|garment|saree|dress|blouse/, FaTshirt],
  [/food|cater|cook|kitchen|tiffin|bak(e|ery|ing)|snack|pickle|sweet/, FaUtensils],
  [/writ|content|blog|author|editing|typing|typist|resume|copy/, FaPenFancy],
  [/photo|video|camera|film|reel|studio/, FaCamera],
  [/event|wedding|party|decor|celebrat/, FaGlassCheers],
  [/tech|software|web|computer|laptop|digital|coding|online|\bit\b|\bapp\b/, FaLaptopCode],
  [/health|medic|doctor|clinic|therap|physio|nurs/, FaHeartbeat],
  [/elder|babysit|baby|child|kid|care/, FaHandHoldingHeart],
  [/clean|maid|laundry|housekeep/, FaBroom],
  [/repair|plumb|electric|carpent|mechanic|fix|install/, FaTools],
  [/\bhome\b|house/, FaHome],
  [/education|tutor|tuition|teach|school|class|coach|learn|course|training/, FaBook],
  [/\barts?\b|craft|paint|pottery|handmade|draw|sketch|design/, FaPalette],
  [/hospitality|hotel|guest|stay|accommodat|visitor|resort/, FaHotel],
  [/pet|dog|\bcat\b|animal/, FaPaw],
  [/travel|tour|trip|transport|driver|taxi|cab|vehicle|car\b/, FaCar],
  [/shop|retail|store|market|sell|bag/, FaShoppingBag],
  [/gift|hamper/, FaGift],
  [/legal|law|account|tax|finance|consult|business|office/, FaBriefcase],
  [/garden|plant|nursery|farm|organic/, FaSeedling],
];

// Used when no keyword matches. The icon is picked from the category name,
// so the same category always gets the same icon (and different unknown
// categories don't all look identical).
const CATEGORY_FALLBACK_ICONS = [
  FaStar,
  FaTag,
  FaBookmark,
  FaFlag,
  FaCompass,
  FaLightbulb,
];

const getCategoryIcon = (name) => {
  const text = String(name || "").trim().toLowerCase();

  if (!text) {
    return FaThLarge;
  }

  const matchedRule = CATEGORY_ICON_RULES.find(([pattern]) =>
    pattern.test(text)
  );

  if (matchedRule) {
    return matchedRule[1];
  }

  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 100000;
  }

  return CATEGORY_FALLBACK_ICONS[hash % CATEGORY_FALLBACK_ICONS.length];
};

// ------------------------------------------------------------
// CITY NAME GROUPING
// "hy", "hyd", "HYD", "hyderbad", "Hyderabad" -> one "Hyderabad".
// Works for any city: ignores case/spaces/symbols, treats short
// prefixes as abbreviations, and fixes small typos.
// ------------------------------------------------------------
const normalizeCityName = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const cityEditDistance = (a, b) => {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [
    i,
    ...Array(b.length).fill(0),
  ]);
  for (let j = 1; j <= b.length; j += 1) dp[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
  }
  return dp[a.length][b.length];
};

const cityTitleCase = (text) =>
  text.replace(/\b[a-z]/g, (c) => c.toUpperCase());

const citiesLookSame = (name, rep) => {
  if (name === rep) return true;

  // abbreviation: "hy" / "hyd" -> "hyderabad"
  if (name.length >= 2 && rep.startsWith(name)) return true;

  // small typo: "hyderbad" -> "hyderabad"
  const shortest = Math.min(name.length, rep.length);
  const allowed = shortest >= 9 ? 2 : shortest >= 5 ? 1 : 0;
  return allowed > 0 && cityEditDistance(name, rep) <= allowed;
};

const buildCityIndex = (cities) => {
  const counts = new Map();
  cities.forEach((city) => {
    const key = normalizeCityName(city);
    if (key) counts.set(key, (counts.get(key) || 0) + 1);
  });

  // Longest names first, so full names become the group leader.
  const keys = [...counts.keys()].sort((a, b) => b.length - a.length);

  const clusters = []; // { rep, members: [] }
  keys.forEach((key) => {
    const matches = clusters.filter((c) => citiesLookSame(key, c.rep));
    if (matches.length === 1) {
      matches[0].members.push(key);
    } else {
      clusters.push({ rep: key, members: [key] });
    }
  });

  const keyMap = new Map(); // any spelling -> group key
  const displayByKey = new Map(); // group key -> label shown in dropdown

  clusters.forEach((cluster) => {
    cluster.members.forEach((m) => keyMap.set(m, cluster.rep));

    // Show the most common full spelling (not an abbreviation).
    const candidates = cluster.members.filter(
      (m) => !cluster.members.some((o) => o !== m && o.startsWith(m))
    );
    candidates.sort(
      (a, b) => counts.get(b) - counts.get(a) || b.length - a.length
    );
    displayByKey.set(cluster.rep, cityTitleCase(candidates[0] || cluster.rep));
  });

  return { keyMap, displayByKey };
};

const normalizeFilterText = (value) =>
  String(value || "").trim().toLowerCase();

const getSubCategorySearchTerms = (subCategory) => {
  const normalized = normalizeFilterText(subCategory);
  return SUBCATEGORY_SEARCH_ALIASES[normalized] || [normalized];
};

const providerOfferTexts = (provider) =>
  (provider?.offers || []).flatMap((offer) => [
    offer?.offer_name,
    offer?.title,
    offer?.name,
    offer?.description,
  ]);

const getProviderFilterText = (provider) =>
  [
    provider?.title,
    provider?.service_name,
    provider?.name,
    provider?.full_name,
    provider?.service_description,
    provider?.bio,
    provider?.category,
    provider?.subcategory,
    ...providerOfferTexts(provider),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

// ------------------------------------------------------------
// ONE SEARCH TEXT USED EVERYWHERE
// Header search, Explore search bar and the sidebar search all use this
// same blob, so the same word always gives the same cards.
// Every word typed must be present somewhere in the blob.
// Example: "bridal hyderabad" matches a Bridal service in Hyderabad.
// ------------------------------------------------------------
const getProviderSearchBlob = (provider, subMap = SUB_CATEGORY_MAP) =>
  [
    provider?.title,
    provider?.service_name,
    provider?.name,
    provider?.full_name,
    provider?.category,
    provider?.subcategory,
    provider?.city,
    provider?.bio,
    provider?.service_description,
    provider?.serviceMode,
    ...(CATEGORY_SEARCH_ALIASES[provider?.category] || []),
    ...(subMap[provider?.category] || []),
    ...providerOfferTexts(provider),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const matchesFilterSearch = (provider, query, subMap = SUB_CATEGORY_MAP) => {
  const tokens = normalizeFilterText(query).split(/\s+/).filter(Boolean);

  if (tokens.length === 0) {
    return true;
  }

  const blob = getProviderSearchBlob(provider, subMap);

  return tokens.every((token) => blob.includes(token));
};

const providerMatchesParentCategory = (
  provider,
  category,
  subMap = SUB_CATEGORY_MAP
) => {
  const normalizedProviderCategory = normalizeFilterText(provider?.category);
  const normalizedCategory = normalizeFilterText(category);

  // Normal case: service/category data is already correct.
  if (normalizedProviderCategory === normalizedCategory) {
    return true;
  }

  // Fallback: if a service clearly matches one of the parent's subcategories,
  // include it when the parent checkbox/pill is selected.
  const children = subMap[category] || [];
  if (children.length === 0) {
    return false;
  }

  const providerText = getProviderFilterText(provider);

  return children.some((child) =>
    getSubCategorySearchTerms(child).some((term) =>
      term && providerText.includes(term)
    )
  );
};

// Does the service itself talk about this subcategory?
const providerMentionsSubCategory = (provider, subCategory) => {
  const normalizedSub = normalizeFilterText(subCategory);

  if (normalizeFilterText(provider?.subcategory) === normalizedSub) {
    return true;
  }

  const providerText = getProviderFilterText(provider);

  return getSubCategorySearchTerms(subCategory).some(
    (term) => term && providerText.includes(term)
  );
};

const CATEGORY_SEARCH_ALIASES = {
  "Beauty & Wellness": [
    "beauty",
    "wellness",
    "beauty service",
    "beauty services",
  ],
  "Mehendi & Bridal": [
    "mehndi",
    "mehendi",
    "mehandi",
    "bridal",
    "mehndi service",
    "mehendi service",
  ],
  "Tailoring & Fashion": [
    "tailoring",
    "tailor",
    "fashion",
  ],
  "Food & Catering": [
    "food",
    "catering",
    "food service",
  ],
  "Education & Tutoring": [
    "education",
    "tutoring",
    "tuition",
    "tutor",
  ],
  "Yoga & Fitness": [
    "yoga",
    "fitness",
    "trainer",
  ],
  "Home Services": [
    "home",
    "home service",
    "home services",
    "cleaning",
  ],
  "Arts & Crafts": [
    "art",
    "arts",
    "craft",
    "crafts",
  ],
  "Hospitality": [
    "hospitality",
    "hotel",
    "hotels",
    "guest house",
    "guesthouse",
    "accommodation",
  ],
  Others: [
    "others",
    "other",
  ],
};


const slugifyName = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// Older / alternate URL slugs that can still arrive from links.
const URL_CATEGORY_ALIASES = {
  "beauty-wellness": "Beauty & Wellness",
  "mehendi-bridal": "Mehendi & Bridal",
  "mehndi-bridal": "Mehendi & Bridal",
  "tailoring-fashion": "Tailoring & Fashion",
  "food-catering": "Food & Catering",
  "education": "Education & Tutoring",
  "education-tutoring": "Education & Tutoring",
  "yoga-fitness": "Yoga & Fitness",
  "home-services": "Home Services",
  "arts-crafts": "Arts & Crafts",
  "hospitality": "Hospitality",
  "others": "Others",
};

// Header dropdown -> /explore?category=<slug or name>
// Matches by slug OR by name, so categories added from the Admin panel work.
const findCategoryByParam = (param, categories) => {
  const wanted = slugifyName(param);

  if (!wanted) {
    return null;
  }

  const found = categories.find(
    (item) =>
      slugifyName(item.name) === wanted ||
      (item.slug && slugifyName(item.slug) === wanted)
  );

  return found?.name || URL_CATEGORY_ALIASES[wanted] || null;
};

// A search that is EXACTLY a category name (or one of its known aliases)
// behaves like clicking that category.
const findCategoryFromSearch = (value, categories) => {
  const query = normalizeFilterText(value);

  if (!query) {
    return null;
  }

  const names = categories.map((item) => item.name);

  const exact = names.find(
    (name) =>
      normalizeFilterText(name) === query ||
      slugifyName(name) === slugifyName(query)
  );

  if (exact) {
    return exact;
  }

  return (
    names.find((name) =>
      (CATEGORY_SEARCH_ALIASES[name] || []).some(
        (alias) => normalizeFilterText(alias) === query
      )
    ) || null
  );
};

// A search that is EXACTLY a subcategory name behaves like ticking
// that subcategory in the Filters sidebar.
const findSubCategoryFromSearch = (value, subMap) => {
  const query = normalizeFilterText(value);

  if (!query) {
    return null;
  }

  for (const [parent, children] of Object.entries(subMap)) {
    const child = children.find(
      (item) => normalizeFilterText(item) === query
    );

    if (child) {
      return { parent, child };
    }
  }

  return null;
};

// Services a provider added through "Others -> Add category" live in the real
// "Others" category. The category name they typed is shown next to it.
const getCategoryLabel = (provider) => {
  const category = String(provider?.category || "").trim();
  const typed = String(provider?.service_name || "").trim();

  if (
    category.toLowerCase() === "others" &&
    typed &&
    typed.toLowerCase() !== "others"
  ) {
    return `${category} • ${typed}`;
  }

  return category;
};

// The Admin Dashboard stores approval in providers.status.
// Explore reads the same provider records used by the Admin Dashboard and
// creates service cards only when status is exactly "approved".
const isProviderApproved = (provider) =>
  String(provider?.status || "")
    .trim()
    .toLowerCase() === "approved";

const getProviderBadge = (provider) => {
  // Check if provider joined within last 30 days → show "New"
  const isNew = provider.created_at
    ? Date.now() - new Date(provider.created_at).getTime() <
      30 * 24 * 60 * 60 * 1000
    : false;

  if (isNew) {
    return {
      text: "New",
      className: "new",
      icon: "🌱",
      reason: "Newly joined service provider",
    };
  }

  if (provider.rating === 5 && provider.reviews >= 50) {
    return {
      text: "Trending",
      className: "trending",
      icon: "🔥",
      reason: "Perfect 5-star rating with high customer engagement",
    };
  }

  if (provider.rating >= 4.5) {
    return {
      text: "Top Rated",
      className: "top",
      icon: "⭐",
      reason: "Consistently excellent customer ratings",
    };
  }

  if (provider.rating >= 4.0) {
    return {
      text: "Popular",
      className: "popular",
      icon: "💙",
      reason: "Highly preferred by customers",
    };
  }

  return {
    text: "New",
    className: "new",
    icon: "🌱",
    reason: "Newly joined service provider",
  };
};


// Returns true if provider is available today (based on weekly availability)
const isAvailableToday = (provider) => {
  if (!provider.availability) return false;

  const days = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];

  const today = days[new Date().getDay()];

  return (
    provider.availability[today] === true ||
    provider.availability[today] === 1
  );
};

const isAvailableThisWeek = (provider) => {
  // When no weekly schedule exists, use the service/provider toggle status.
  if (!provider.availability) {
    return provider.available === true;
  }

  const days = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday",
  ];

  return days.some(
    (day) =>
      provider.availability[day] === true ||
      provider.availability[day] === 1
  );
};


function Explore() {
  const location = useLocation();

  const navigate = useNavigate();

  const categorySectionRef = useRef(null);

  // Service-card results area used only after an explicit Search submit.
  const serviceResultsRef = useRef(null);

  const [searchParams] = useSearchParams();

  // searchInput is what the user is typing.
  // searchTerm is the submitted value that actually filters cards.
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Live search that lives inside the Filters sidebar.
  // It filters the service cards on every keystroke.
  const [filterSearch, setFilterSearch] = useState("");

  const [showSearchSuggestions, setShowSearchSuggestions] =
    useState(false);

  const [providers, setProviders] = useState([]);

  // Categories are loaded from the Admin-managed categories API so newly
  // created categories appear in Explore without adding manual buttons.
  const [exploreCategories, setExploreCategories] = useState(
    Object.entries(CATEGORY_MAP)
      .filter(([id]) => Number(id) <= 10)
      .map(([id, name]) => ({ id: Number(id), name }))
  );

  const [adminSubcategoryMap, setAdminSubcategoryMap] = useState(SUB_CATEGORY_MAP);

  useEffect(() => {
    let cancelled = false;
    const loadAdminSubcategories = async () => {
      try {
        const [categoryResponse, subcategoryResponse] = await Promise.all([
          api.get("/categories/"),
          api.get("/subcategories/"),
        ]);
        const rawCategories = Array.isArray(categoryResponse.data) ? categoryResponse.data : [];
        const rawSubcategories = Array.isArray(subcategoryResponse.data) ? subcategoryResponse.data : [];
        const nameById = new Map(rawCategories.map((item) => [String(item.id), item.name]));
        const grouped = {};
        rawSubcategories.forEach((item) => {
          const categoryName = nameById.get(String(item.category_id));
          const name = String(item.name || "").trim();
          if (!categoryName || !name) return;
          if (!grouped[categoryName]) grouped[categoryName] = [];
          if (!grouped[categoryName].some((existing) => existing.toLowerCase() === name.toLowerCase())) {
            grouped[categoryName].push(name);
          }
        });
        if (!cancelled) {
          const merged = { ...SUB_CATEGORY_MAP };
          Object.entries(grouped).forEach(([categoryName, names]) => {
            const existing = merged[categoryName] || [];
            const combined = [...existing, ...names];
            merged[categoryName] = combined.filter((name, index, list) =>
              list.findIndex((item) => item.toLowerCase() === name.toLowerCase()) === index
            );
          });
          setAdminSubcategoryMap(merged);
        }
      } catch (error) {
        console.error("Unable to load Explore subcategories:", error);
      }
    };
    loadAdminSubcategories();
    return () => { cancelled = true; };
  }, []);


  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await api.get("/categories/");
        const payload = response.data?.data ?? response.data;
        const categoryList = Array.isArray(payload)
          ? payload
          : payload?.items ?? payload?.results ?? payload?.categories ?? [];

        if (!Array.isArray(categoryList)) return;

        // Prefer category ID for identity, and category name as a fallback.
        // This removes repeated API records without hiding newly added names.
        const unique = new Map();
        categoryList.forEach((category) => {
          const name = String(
            category?.name ?? category?.category_name ?? category?.title ?? ""
          ).trim();
          if (!name) return;
          const id = category?.id ?? category?.category_id;
          const key = id != null ? `id:${id}` : `name:${name.toLowerCase()}`;
          if (!unique.has(key)) unique.set(key, { ...category, id: id ?? key, name });
        });

        const uniqueByName = new Map();
        unique.forEach((category) => {
          const nameKey = category.name.toLowerCase();
          if (!uniqueByName.has(nameKey)) uniqueByName.set(nameKey, category);
        });

        if (uniqueByName.size > 0) {
          setExploreCategories(Array.from(uniqueByName.values()));
        }
      } catch (error) {
        console.error("Unable to load Explore categories:", error);
      }
    };

    fetchCategories();
  }, []);

  // Same order is used by the category pills and the Filters sidebar.
  const orderedCategories = moveOthersLast(exploreCategories);

  // Mobile: left/right arrows for the horizontally scrolling category pills.
  const categoryRowRef = useRef(null);
  const [canScrollCatLeft, setCanScrollCatLeft] = useState(false);
  const [canScrollCatRight, setCanScrollCatRight] = useState(false);

  const updateCategoryArrows = () => {
    const row = categoryRowRef.current;
    if (!row) return;
    setCanScrollCatLeft(row.scrollLeft > 4);
    setCanScrollCatRight(
      row.scrollLeft + row.clientWidth < row.scrollWidth - 4
    );
  };

  const scrollCategoryRow = (direction) => {
    const row = categoryRowRef.current;
    if (!row) return;
    row.scrollBy({
      left: direction * Math.max(row.clientWidth * 0.7, 120),
      behavior: "smooth",
    });
  };

  useEffect(() => {
    updateCategoryArrows();
    window.addEventListener("resize", updateCategoryArrows);
    return () =>
      window.removeEventListener("resize", updateCategoryArrows);
  }, [exploreCategories]);

  // "Others" = services whose category is "Others" or is not one of the
  // categories listed in Explore. A category added manually (and saved in
  // the database) has its own pill, so it must NOT also fall under "Others".
  const isOthersProvider = (provider) => {
    const name = String(provider?.category || "").trim().toLowerCase();
    if (name === "others") return true;
    return !exploreCategories.some(
      (item) => String(item.name || "").trim().toLowerCase() === name
    );
  };

  const [providersLoading, setProvidersLoading] =
    useState(true);

  const [providersError, setProvidersError] =
    useState(null);

  // Custom location dropdown so the option card, scrollbar and rounded
  // corners can match the supplied reference UI consistently.
  const [showLocationDropdown, setShowLocationDropdown] =
    useState(false);

  const locationDropdownRef = useRef(null);


  // Build the location dropdown from the real provider/service cards.
  // This prevents newly added cities from being missing from the filter.
  // Spelling variants ("hy", "hyd", "Hyderbad", "Hyderabad") are grouped
  // into a single entry.
  const cityIndex = buildCityIndex(
    providers.map((provider) => provider.city)
  );

  const getCityKey = (city) => {
    const normalized = normalizeCityName(city);
    return cityIndex.keyMap.get(normalized) || normalized;
  };

  const availableLocations = [...cityIndex.displayByKey.values()].sort(
    (a, b) => a.localeCompare(b)
  );

  // Close the custom location list when clicking anywhere outside it.
  useEffect(() => {
    const handleOutsideLocationClick = (event) => {
      if (
        locationDropdownRef.current &&
        !locationDropdownRef.current.contains(event.target)
      ) {
        setShowLocationDropdown(false);
      }
    };

    document.addEventListener(
      "mousedown",
      handleOutsideLocationClick
    );

    return () => {
      document.removeEventListener(
        "mousedown",
        handleOutsideLocationClick
      );
    };
  }, []);


  // ============================================================
  // GOOGLE-STYLE SEARCH AUTOCOMPLETE
  // Provider names + service names + categories + offers
  // ============================================================
  const searchSuggestions = (() => {
    const query = searchInput.trim().toLowerCase();

    if (!query) return [];

    const suggestions = [];

    providers.forEach((provider) => {
      const values = [
        provider.name,
        provider.full_name,
        provider.title,
        provider.service_name,
        provider.category,
        ...(provider.offers || []).flatMap((offer) => [
          offer?.offer_name,
          offer?.title,
          offer?.name,
        ]),
      ];

      values.filter(Boolean).forEach((value) => {
        const suggestion = String(value).trim();
        if (suggestion && suggestion.toLowerCase().includes(query)) {
          suggestions.push(suggestion);
        }
      });
    });

    // Categories and subcategories are suggested too, exactly like the
    // Header search, so both search bars offer the same words.
    exploreCategories.forEach((category) => {
      const name = String(category?.name || "").trim();
      if (name && name.toLowerCase().includes(query)) {
        suggestions.push(name);
      }
    });

    Object.values(adminSubcategoryMap)
      .flat()
      .forEach((name) => {
        const label = String(name || "").trim();
        if (label && label.toLowerCase().includes(query)) {
          suggestions.push(label);
        }
      });

    return [...new Map(
      suggestions.map((item) => [item.toLowerCase(), item])
    ).values()].slice(0, 8);
  })();

  // Pagination
  const [currentPage, setCurrentPage] =
    useState(1);


  useEffect(() => {
    const fetchProviders = async () => {
      try {
        const [
          providersRes,
          servicesRes
        ] = await Promise.all([
          api.get("/providers/"),
          api.get("/services/"),
        ]);


        const normalizeList = (
          payload,
          possibleKeys = []
        ) => {
          if (Array.isArray(payload)) {
            return payload;
          }

          for (const key of possibleKeys) {
            if (Array.isArray(payload?.[key])) {
              return payload[key];
            }
          }

          return [];
        };


        const providersData =
          normalizeList(
            providersRes.data,
            [
              "data",
              "items",
              "results",
              "providers",
            ]
          );


        const servicesData =
          normalizeList(
            servicesRes.data,
            [
              "data",
              "items",
              "results",
              "services",
            ]
          );


        const approvedProviders = (
          Array.isArray(providersData)
            ? providersData
            : []
        ).filter(
          isProviderApproved
        );


        const providersById =
          new Map(
            approvedProviders.map(
              (provider) => [
                Number(provider.id),
                provider,
              ]
            )
          );


        // Every saved service must become its own Explore card.
        // Availability controls the card status, but it must not remove the card.
        const allServices =
          Array.isArray(servicesData)
            ? [...servicesData].sort(
                (a, b) => {
                  const providerDifference =
                    Number(a.provider_id) -
                    Number(b.provider_id);

                  if (
                    providerDifference !== 0
                  ) {
                    return providerDifference;
                  }

                  return (
                    Number(a.id) -
                    Number(b.id)
                  );
                }
              )
            : [];


        const mapped =
          await Promise.all(
            allServices.map(
              async (
                service,
                idx
              ) => {
                const provider =
                  providersById.get(
                    Number(
                      service.provider_id
                    )
                  );

                if (
                  !provider ||
                  !isProviderApproved(
                    provider
                  )
                ) {
                  return null;
                }


                let portfolioImages = [];

                let offers = [];


                try {
                  const [
                    portfolioRes,
                    offersRes,
                    reviewsRes,
                  ] =await Promise.all([
                      api.get(
                        `/portfolio/service/${service.id}`
                      ),

                      api.get(
                        `/offers/service/${service.id}`
                      ),

                      api.get(
                        `/reviews/service/${service.id}`
                      ),
                    ]);


                  const portfolioPayload =
                    portfolioRes.data
                      ?.data ||
                    portfolioRes.data ||
                    [];


                  const offersPayload =
                    offersRes.data
                      ?.data ||
                    offersRes.data ||
                    [];


                  portfolioImages =
                    Array.isArray(
                      portfolioPayload
                    )
                      ? portfolioPayload
                      : [];


                  offers =
                    Array.isArray(
                      offersPayload
                    )
                      ? offersPayload
                      : [];


                  const reviewSummary =
                    reviewsRes.data
                      ?.summary ||
                    {};


                  service.review_average =
                    Number(
                      reviewSummary.average_rating ||
                        0
                    );


                  service.review_count =
                    Number(
                      reviewSummary.total_reviews ||
                        0
                    );

                } catch (
                  serviceDetailsError
                ) {
                  console.error(
                    `Unable to load portfolio/offers for service ${service.id}:`,
                    serviceDetailsError
                  );
                }


                const firstOffer =
                  offers[0] ||
                  null;


                return {
                  id:
                    `service-${service.id}`,

                  service_id:
                    service.id,

                  provider_id:
                    provider.id,

                  name:
                    provider.full_name,

                  full_name:
                    provider.full_name,

                  city:
                    provider.city,

                  rating:
                    service.review_average ??
                    0,

                  reviews:
                    service.review_count ??
                    0,

                  price:
                    firstOffer?.price_min !=
                    null
                      ? Number(
                          firstOffer.price_min
                        )
                      : null,

                  price_min:
                    firstOffer?.price_min !=
                    null
                      ? Number(
                          firstOffer.price_min
                        )
                      : null,

                  price_max:
                    firstOffer?.price_max !=
                    null
                      ? Number(
                          firstOffer.price_max
                        )
                      : null,

                  experience:
                    service.experience_years ??
                    null,

                  serviceMode:
                    service.service_mode ??
                    null,

                  // For services added under "Others" this is the category
                  // name the provider typed while registering.
                  service_name:
                    service.service_name ??
                    null,

                  subcategory:
                    service.subcategory_name ??
                    service.sub_category_name ??
                    (typeof service.subcategory === "string"
                      ? service.subcategory
                      : null),

                  title:
                    service.custom_service_title ||
                    service.service_name ||
                    provider.full_name,


                  // A service card is only "available" when BOTH are true:
                  //  1) the service's own toggle
                  //  2) the provider's master toggle
                  available:
                    service.is_item_available !==
                      false &&
                    service.is_item_available !==
                      0 &&
                    service.is_item_available !==
                      "0" &&
                    provider.is_available !==
                      false &&
                    provider.is_available !==
                      0 &&
                    provider.is_available !==
                      "0",


                  availability:
                    provider.availability ??
                    null,

                  created_at:
                    service.created_at ||
                    provider.created_at ||
                    null,

                  category:
                    exploreCategories.find(
                      (item) =>
                        String(item.id) ===
                        String(
                          service.category_id ||
                            provider.category_id ||
                            ""
                        )
                    )?.name ||
                    CATEGORY_MAP[
                      service.category_id ||
                        provider.category_id
                    ] ||
                    "Uncategorized",

                  image:
                    service.service_profile_image ||
                    portfolioImages[0]
                      ?.image_url ||
                    provider.profile_image ||
                    FALLBACK_PROVIDER_IMAGES[
                      idx %
                        FALLBACK_PROVIDER_IMAGES.length
                    ],

                  portfolio_images:
                    portfolioImages,

                  offers,

                  bio:
                    service.service_bio ||
                    provider.bio,

                  service_description:
                    service.service_bio ||
                    provider.service_description,
                };
              }
            )
          );


        setProviders(
          mapped.filter(Boolean)
        );

      } catch (error) {
        console.error(
          "Error fetching providers:",
          error
        );

        setProvidersError(
          "Unable to load providers. Please try again later."
        );

      } finally {
        setProvidersLoading(false);
      }
    };


    fetchProviders();

  }, []);


  const [
    selectedLocation,
    setSelectedLocation
  ] = useState("All");


  const [
    sortBy,
    setSortBy
  ] = useState(
    "topRated"
  );


  const [
    viewMode,
    setViewMode
  ] = useState(
    "grid"
  );


  // Mobile (<= 768px) always shows the grid card layout.
  // The grid/list toggle is hidden there, so a "list" choice made on
  // desktop must never leak into the mobile view.
  const [isMobileView, setIsMobileView] = useState(
    typeof window !== "undefined" && window.innerWidth <= 768
  );

  useEffect(() => {
    const media = window.matchMedia("(max-width: 768px)");
    const syncMobileView = () => setIsMobileView(media.matches);
    syncMobileView();
    media.addEventListener("change", syncMobileView);
    return () => media.removeEventListener("change", syncMobileView);
  }, []);

  const effectiveViewMode = isMobileView ? "grid" : viewMode;


  const [
    activeCategory,
    setActiveCategory
  ] = useState(
    "All"
  );


  const [
    selectedCategories,
    setSelectedCategories
  ] = useState([]);


  const [
    selectedRating,
    setSelectedRating
  ] = useState(0);


  const [
    selectedSubCategories,
    setSelectedSubCategories
  ] = useState([]);


  const [
    openSubCategoryGroups,
    setOpenSubCategoryGroups
  ] = useState({});


  const toggleSubCategoryGroup =
    (category) => {

      setOpenSubCategoryGroups(
        (prev) => ({
          ...prev,
          [category]:
            !prev[category],
        })
      );

    };


  // Favorites belong to the logged-in CUSTOMER/USER account.
  const [
    wishlist,
    setWishlist
  ] = useState([]);


  // Share menu state for Explore service cards.
  const [openShareId, setOpenShareId] = useState(null);
  const [copiedShareId, setCopiedShareId] = useState(null);

  // Close the share menu when the user taps/clicks anywhere outside it
  // (or presses Escape). Tapping the share button again still toggles it.
  useEffect(() => {
    if (openShareId === null) return undefined;

    const handleOutsideShareClick = (event) => {
      if (
        event.target.closest &&
        event.target.closest(".share-menu, .share-btn, .list-share-btn")
      ) {
        return;
      }
      setOpenShareId(null);
    };

    const handleShareEscape = (event) => {
      if (event.key === "Escape") setOpenShareId(null);
    };

    document.addEventListener("mousedown", handleOutsideShareClick);
    document.addEventListener("touchstart", handleOutsideShareClick);
    document.addEventListener("keydown", handleShareEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideShareClick);
      document.removeEventListener("touchstart", handleOutsideShareClick);
      document.removeEventListener("keydown", handleShareEscape);
    };
  }, [openShareId]);

  // Service details popup opened from the eye icon on each card.
  const [selectedViewProvider, setSelectedViewProvider] = useState(null);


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
      if (role === "provider") {
        return null;
      }

      // IMPORTANT: user_id must be preferred over id.
      const rawUserId =
        storedUser?.user_id ??
        localStorage.getItem("user_id") ??
        storedUser?.id ??
        null;

      const numericUserId = Number(rawUserId);

      return Number.isFinite(numericUserId) &&
        numericUserId > 0
        ? numericUserId
        : null;

    } catch (error) {
      console.error(
        "Unable to read logged-in user:",
        error
      );

      return null;
    }
  };


  const unwrapFavorites = (payload) => {
    if (Array.isArray(payload)) {
      return payload;
    }

    if (Array.isArray(payload?.data)) {
      return payload.data;
    }

    if (Array.isArray(payload?.favorites)) {
      return payload.favorites;
    }

    if (Array.isArray(payload?.favourites)) {
      return payload.favourites;
    }

    return [];
  };


  const loadFavorites = async () => {
    const userId =
      getLoggedInUserId();

    if (!userId) {
      setWishlist([]);
      return;
    }

    try {
      const response =
        await api.get(
          `/favorites/user/${userId}`
        );

      setWishlist(
        unwrapFavorites(
          response.data
        ).map((item) => ({
          ...item,

          service_id:
            Number(
              item.service_id ??
              item.service?.id ??
              item.service_details?.id ??
              0
            ),
        }))
      );

    } catch (error) {
      console.error(
        "Error loading favorites:",
        error
      );

      setWishlist([]);
    }
  };


  // Load existing favorites and refresh whenever favorites/auth changes.
  useEffect(() => {
    loadFavorites();

    const refreshFavorites =
      () => loadFavorites();

    window.addEventListener(
      "authChange",
      refreshFavorites
    );

    window.addEventListener(
      "favoritesChange",
      refreshFavorites
    );

    return () => {
      window.removeEventListener(
        "authChange",
        refreshFavorites
      );

      window.removeEventListener(
        "favoritesChange",
        refreshFavorites
      );
    };
  }, []);


  // ============================================================
  // ONE PLACE THAT DECIDES WHAT THE USER SEES
  // Header "Explore" dropdown, Header search bar, Explore search bar,
  // category pills and the Filters sidebar ALL end up in the same state
  // (activeCategory / selectedCategories / selectedSubCategories /
  // searchTerm) and use the same filtering code below, so the same
  // choice always shows the same service cards.
  // ============================================================
  const resetBrowseFilters = () => {
    setSearchInput("");
    setSearchTerm("");
    setFilterSearch("");
    setSelectedLocation("All");
    setActiveCategory("All");
    setSelectedCategories([]);
    setSelectedSubCategories([]);
    setSelectedRating(0);
    setSelectedPrice("all");
    setSelectedMinPrice(PRICE_SLIDER_MIN);
    setSelectedMaxPrice(PRICE_SLIDER_MAX);
    setSelectedBadges([]);
    setAppliedFilters({
      price: "all",
      priceRange: [PRICE_SLIDER_MIN, PRICE_SLIDER_MAX],
      badges: [],
    });
    setSortBy("topRated");
    setCurrentPage(1);
  };

  // Category pills and sidebar category checkboxes both call this,
  // so the pill row and the sidebar always stay in sync.
  const syncCategorySelection = (list) => {
    setSelectedCategories(list);
    setActiveCategory(list.length === 1 ? list[0] : "All");
    setSearchInput("");
    setSearchTerm("");
    setCurrentPage(1);
  };

  const scrollToTarget = (element, offset) => {
    if (!element) return;

    const top =
      element.getBoundingClientRect().top + window.pageYOffset - offset;

    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  };

  // Applies a search the same way no matter where it was typed.
  //  - exact category name  -> same as clicking that category pill
  //  - exact subcategory    -> same as ticking it in the sidebar
  //  - anything else        -> text search over service/provider/category/
  //                            subcategory/city/offers
  const applySearchQuery = (rawValue) => {
    const value = String(rawValue ?? "").trim();

    resetBrowseFilters();
    setShowSearchSuggestions(false);

    if (!value) {
      return "all";
    }

    setSearchInput(value);

    const matchedCategory = findCategoryFromSearch(value, exploreCategories);

    if (matchedCategory) {
      setActiveCategory(matchedCategory);
      setSelectedCategories([matchedCategory]);
      return "category";
    }

    const matchedSub = findSubCategoryFromSearch(value, adminSubcategoryMap);

    if (matchedSub) {
      setSelectedSubCategories([matchedSub.child]);
      setOpenSubCategoryGroups((previous) => ({
        ...previous,
        [matchedSub.parent]: true,
      }));
      return "category";
    }

    setSearchTerm(value);
    return "text";
  };

  // Remember which navigation was already applied, so categories loading
  // a moment later do not wipe filters the user picked afterwards.
  const appliedUrlKeyRef = useRef(null);

  useEffect(() => {
    const categoryParam = String(searchParams.get("category") || "").trim();
    const searchParam = String(searchParams.get("search") || "").trim();

    if (!categoryParam && !searchParam) {
      return;
    }

    // location.key changes on EVERY navigation, so choosing the same
    // category / search again from the Header still re-applies it.
    const urlKey = `${location.key}|${location.search}`;

    if (appliedUrlKeyRef.current === urlKey) {
      return;
    }

    // ---------- Header "Explore" dropdown ----------
    if (categoryParam) {
      const resolvedCategory = findCategoryByParam(
        categoryParam,
        exploreCategories
      );

      // Categories may still be loading - this effect runs again when
      // they arrive.
      if (!resolvedCategory) {
        return;
      }

      appliedUrlKeyRef.current = urlKey;

      resetBrowseFilters();
      setActiveCategory(resolvedCategory);
      setSelectedCategories([resolvedCategory]);

      // Keep the category pills fully below the fixed site navbar.
      window.setTimeout(() => {
        scrollToTarget(categorySectionRef.current, 165);
      }, 300);

      return;
    }

    // ---------- Header search bar ----------
    appliedUrlKeyRef.current = urlKey;

    const mode = applySearchQuery(searchParam);

    window.setTimeout(() => {
      scrollToTarget(
        mode === "category"
          ? categorySectionRef.current
          : serviceResultsRef.current,
        mode === "category" ? 165 : 120
      );
    }, 300);
  }, [
    location.key,
    location.search,
    searchParams,
    exploreCategories,
    adminSubcategoryMap,
  ]);


  const [
    openSections,
    setOpenSections
  ] = useState({
    category: false,
    subCategories: false,
    rating: false,
    price: false,
    providerStatus: false,
  });


  const toggleSection =
    (section) => {

      setOpenSections(
        (prev) => ({
          ...prev,
          [section]:
            !prev[
              section
            ],
        })
      );

    };


  // ============================================================
  // MOBILE FILTER DRAWER (<= 768px only)
  // The ☰ icon (after the Price chip) opens the filters as a full-screen
  // drawer. Every section is opened (expanded) when the drawer opens.
  // Desktop keeps the normal left sidebar and is not affected.
  // ============================================================
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // "all" = full sidebar (☰ icon)
  // "category" | "rating" | "price" = slide-up sheet with only that section
  const [mobileFilterMode, setMobileFilterMode] = useState("all");

  const openMobileFilters = (mode = "all") => {
    setMobileFilterMode(mode);
    setOpenSections({
      category: true,
      subCategories: true,
      rating: true,
      price: true,
      providerStatus: true,
    });
    setMobileFilterOpen(true);
  };

  const closeMobileFilters = () => setMobileFilterOpen(false);

  // Lock page scroll behind the drawer and close it if the screen is
  // resized to desktop width.
  useEffect(() => {
    document.body.style.overflow = mobileFilterOpen ? "hidden" : "";

    const handleResize = () => {
      if (window.innerWidth > 768) {
        setMobileFilterOpen(false);
      }
    };

    window.addEventListener("resize", handleResize);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("resize", handleResize);
    };
  }, [mobileFilterOpen]);


  // Add/remove a service from the logged-in USER'S database favorites.
  const toggleWishlist =
    async (
      provider
    ) => {

      const userId =
        getLoggedInUserId();


      if (!userId) {

        alert(
          "Please login as a user to use Favorites."
        );

        return;
      }


      const serviceId =
        Number(
          provider.service_id ??
          String(
            provider.id || ""
          ).replace(
            "service-",
            ""
          )
        );


      if (!serviceId) {

        alert(
          "Unable to identify this service."
        );

        return;
      }


      const alreadySaved =
        wishlist.some(
          (item) =>
            Number(
              item.service_id
            ) ===
            serviceId
        );


      // Save the old state in case the backend request fails.
      const previousWishlist =
        [...wishlist];


      // Update the heart IMMEDIATELY.
      if (alreadySaved) {

        setWishlist(
          (previous) =>
            previous.filter(
              (item) =>
                Number(
                  item.service_id
                ) !==
                serviceId
            )
        );

      } else {

        setWishlist(
          (previous) => [
            ...previous.filter(
              (item) =>
                Number(
                  item.service_id
                ) !==
                serviceId
            ),

            {
              id:
                `temporary-favorite-${serviceId}`,

              user_id:
                userId,

              service_id:
                serviceId,

                  image:
        provider.image,
            },
          ]
        );
      }


      try {

        if (alreadySaved) {

          await api.delete(
            `/favorites/${userId}/${serviceId}`
          );

        } else {

          const response =
          await api.post(
  "/favorites/",
  {
    user_id: userId,
    service_id: serviceId,
    image: provider.image,
  }
);


          const savedFavorite =
            response.data?.favorite ??
            response.data?.data ??
            response.data ??
            {};


          // Replace temporary favorite with the actual DB favorite.
          setWishlist(
            (previous) => [
              ...previous.filter(
                (item) =>
                  Number(
                    item.service_id
                  ) !==
                  serviceId
              ),

              {
                ...(
                  typeof savedFavorite ===
                    "object" &&
                  savedFavorite !==
                    null &&
                  !Array.isArray(
                    savedFavorite
                  )
                    ? savedFavorite
                    : {}
                ),

                user_id:
                  Number(
                    savedFavorite?.user_id ??
                    userId
                  ),

                service_id:
                  Number(
                    savedFavorite?.service_id ??
                    serviceId
                  ),
              },
            ]
          );
        }


        // UserDashboard listens for this event and reloads My Favorites.
        window.dispatchEvent(
          new Event(
            "favoritesChange"
          )
        );

      } catch (error) {

        console.error(
          "Error updating favorite:",
          error
        );


        // Backend failed: restore the previous heart state.
        setWishlist(
          previousWishlist
        );


        alert(
          error.response?.data?.detail ||
          error.response?.data?.message ||
          "Unable to update this favorite. Please try again."
        );
      }

    };


  const getServiceShareUrl = (provider) => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/provider-profile/${provider.provider_id}?service=${provider.service_id}`;
  };


  const copyTextToClipboard = async (text) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }


      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();

      const copied = document.execCommand("copy");
      document.body.removeChild(textarea);

      return copied;
    } catch (error) {
      console.error(
        "Unable to copy share link:",
        error
      );
      return false;
    }
  };


  const handleCopyShareLink = async (provider) => {
    const shareId = provider.id;
    const shareUrl = getServiceShareUrl(provider);
    const copied = await copyTextToClipboard(shareUrl);

    if (copied) {
      setCopiedShareId(shareId);

      window.setTimeout(() => {
        setCopiedShareId((current) =>
          current === shareId
            ? null
            : current
        );
      }, 2200);
    }
  };


  const handleWhatsAppShare = (provider) => {
    const shareUrl = getServiceShareUrl(provider);

    const serviceName =
      provider.title ||
      provider.name ||
      "this service";

    const message =
      `Check out ${serviceName} on Nari Bazar: ${shareUrl}`;

    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );

    // Share done - close the menu.
    setOpenShareId(null);
  };


  const toggleShareMenu = (provider) => {
    setOpenShareId((current) =>
      current === provider.id
        ? null
        : provider.id
    );
  };


  const handleCategoryChange =
    (category) => {

      if (selectedCategories.includes(category)) {
        syncCategorySelection(
          selectedCategories.filter(
            (item) => item !== category
          )
        );
        return;
      }

      // Parent category takes priority over its children.
      // Example: selecting Hospitality must show ALL Hospitality services,
      // not only an Elderly Care subcategory that may have been selected before.
      const childSubCategories =
        adminSubcategoryMap[category] || [];

      setSelectedSubCategories((previous) =>
        previous.filter(
          (item) => !childSubCategories.includes(item)
        )
      );

      syncCategorySelection([
        ...selectedCategories,
        category,
      ]);
    };


  const handleSubCategoryChange =
    (subCategory) => {

      // Find the parent category of this subcategory.
      const parentCategory =
        Object.entries(adminSubcategoryMap).find(
          ([, children]) => children.includes(subCategory)
        )?.[0] || null;

      // Choosing a child means the user wants a narrower result.
      // Therefore remove its parent category selection first.
      const remainingCategories =
        parentCategory
          ? selectedCategories.filter(
              (item) => item !== parentCategory
            )
          : selectedCategories;

      setSelectedCategories(remainingCategories);

      setSelectedSubCategories(
        selectedSubCategories.includes(subCategory)
          ? selectedSubCategories.filter(
              (item) => item !== subCategory
            )
          : [...selectedSubCategories, subCategory]
      );

      setActiveCategory(
        remainingCategories.length === 1
          ? remainingCategories[0]
          : "All"
      );
      setSearchInput("");
      setSearchTerm("");
      setCurrentPage(1);
    };


  const applyFilters =
    () => {

      setAppliedFilters({
        price:
          selectedPrice,

        priceRange: [
          selectedMinPrice,
          selectedMaxPrice,
        ],

        badges:
          selectedBadges,
      });


      setCurrentPage(1);

    };


  const resetFilters =
    () => {

      setSearchInput("");
      setSearchTerm("");
      setFilterSearch("");

      setSelectedLocation(
        "All"
      );

      setSelectedCategories(
        []
      );

      setSelectedSubCategories(
        []
      );

      setActiveCategory(
        "All"
      );

      setSelectedRating(null);

      setSortBy(
        "topRated"
      );


      setViewMode(
        "grid"
      );

      setSelectedPrice(
        "all"
      );

      setSelectedMinPrice(
        PRICE_SLIDER_MIN
      );

      setSelectedMaxPrice(
        PRICE_SLIDER_MAX
      );

      setSelectedBadges(
        []
      );

      setAppliedFilters({
        price:
          "all",

        priceRange: [
          PRICE_SLIDER_MIN,
          PRICE_SLIDER_MAX,
        ],

        badges:
          [],
      });

      setCurrentPage(
        1
      );

    };


  const [
    selectedPrice,
    setSelectedPrice
  ] = useState(
    "all"
  );

  // Myntra-style dual-handle price slider.
  const PRICE_SLIDER_MIN = 0;
  const PRICE_SLIDER_MAX = 10000;

  const [
    selectedMinPrice,
    setSelectedMinPrice
  ] = useState(0);

  const [
    selectedMaxPrice,
    setSelectedMaxPrice
  ] = useState(PRICE_SLIDER_MAX);

  const [
    selectedBadges,
    setSelectedBadges
  ] = useState(
    []
  );


  const [
    appliedFilters,
    setAppliedFilters
  ] = useState({
    price:
      "all",

    priceRange:
      [PRICE_SLIDER_MIN, PRICE_SLIDER_MAX],

    badges:
      [],
  });


  // FILTERED + SORTED DATA
  // Every entry point (Header dropdown, Header search, Explore search,
  // category pills, sidebar) is filtered by this ONE pipeline.
  const providerInCategory = (provider, categoryName) =>
    categoryName === "Others"
      ? isOthersProvider(provider)
      : providerMatchesParentCategory(
          provider,
          categoryName,
          adminSubcategoryMap
        );

  const parentCategoryOfSub = (subCategory) =>
    Object.entries(adminSubcategoryMap).find(([, children]) =>
      children.includes(subCategory)
    )?.[0] || null;

  // If NO service mentions a selected subcategory, fall back to the
  // services of its parent category instead of showing an empty page.
  const subCategoryHasMentions = {};
  selectedSubCategories.forEach((subCategory) => {
    subCategoryHasMentions[subCategory] = providers.some((provider) =>
      providerMentionsSubCategory(provider, subCategory)
    );
  });

  const providerMatchesSubCategory = (provider, subCategory) => {
    if (providerMentionsSubCategory(provider, subCategory)) {
      return true;
    }

    if (subCategoryHasMentions[subCategory]) {
      return false;
    }

    const parent = parentCategoryOfSub(subCategory);

    return parent ? providerInCategory(provider, parent) : false;
  };

  const [appliedMinPrice, appliedMaxPrice] =
    appliedFilters.priceRange || [PRICE_SLIDER_MIN, PRICE_SLIDER_MAX];

  const priceFilterActive =
    appliedMinPrice > PRICE_SLIDER_MIN ||
    appliedMaxPrice < PRICE_SLIDER_MAX;

  const filteredProviders = providers
    .filter((provider) => {
      // Search bar text (header search + Explore search bar)
      const searchMatch = matchesFilterSearch(
        provider,
        searchTerm,
        adminSubcategoryMap
      );

      // Sidebar live search
      const filterSearchMatch = matchesFilterSearch(
        provider,
        filterSearch,
        adminSubcategoryMap
      );

      const locationMatch =
        selectedLocation === "All" ||
        getCityKey(provider.city) === getCityKey(selectedLocation);

      // Category pill
      const pillMatch =
        activeCategory === "All" ||
        providerInCategory(provider, activeCategory);

      // Sidebar categories + subcategories behave as ONE group:
      // a service shows if it matches ANY ticked category or subcategory.
      const hasCategorySelection = selectedCategories.length > 0;
      const hasSubCategorySelection = selectedSubCategories.length > 0;

      const categoryGroupMatch =
        !hasCategorySelection && !hasSubCategorySelection
          ? true
          : (hasCategorySelection &&
              selectedCategories.some((cat) =>
                providerInCategory(provider, cat)
              )) ||
            (hasSubCategorySelection &&
              selectedSubCategories.some((subCat) =>
                providerMatchesSubCategory(provider, subCat)
              ));

      const ratingMatch =
        Number(provider.rating || 0) >= Number(selectedRating || 0);

      // Services without an offer have no price yet. They must still
      // appear unless the user actually narrowed the price range.
      const providerPrice =
        provider.price != null ? Number(provider.price) : null;

      const priceMatch =
        !priceFilterActive ||
        (providerPrice != null &&
          providerPrice >= appliedMinPrice &&
          providerPrice <= appliedMaxPrice);

      const badgeMatch =
        selectedBadges.length === 0 ||
        selectedBadges.includes(getProviderBadge(provider).text);

      const cardIsAvailable = provider.availability
        ? isAvailableToday(provider)
        : provider.available === true;

      return (
        searchMatch &&
        filterSearchMatch &&
        locationMatch &&
        pillMatch &&
        categoryGroupMatch &&
        ratingMatch &&
        priceMatch &&
        badgeMatch &&
        cardIsAvailable
      );
    })
    .sort((a, b) => {
      if (sortBy === "topRated") {
        return b.rating - a.rating;
      }

      // Services without a price always go to the end.
      const priceA = a.price != null ? a.price : Infinity;
      const priceB = b.price != null ? b.price : Infinity;

      if (sortBy === "priceLow") {
        return priceA - priceB;
      }

      if (sortBy === "priceHigh") {
        const highA = a.price != null ? a.price : -Infinity;
        const highB = b.price != null ? b.price : -Infinity;
        return highB - highA;
      }

      return 0;
    });


  useEffect(() => {

    setCurrentPage(
      1
    );

  }, [
    searchTerm,
    filterSearch,
    selectedLocation,
    activeCategory,
    selectedCategories,
    selectedSubCategories,
    selectedRating,
    sortBy,
    appliedFilters.price,
    appliedFilters.priceRange,
    selectedBadges,
  ]);


  // PAGINATION LOGIC
  const totalPages =
    Math.ceil(
      filteredProviders.length /
        CARDS_PER_PAGE
    );


  const paginatedProviders =
    filteredProviders.slice(
      (
        currentPage -
        1
      ) *
        CARDS_PER_PAGE,

      currentPage *
        CARDS_PER_PAGE
    );


  // Small badge on the ☰ icon showing how many filters are active.
  const mobileActiveFilterCount =
    selectedCategories.length +
    selectedSubCategories.length +
    selectedBadges.length +
    (selectedRating ? 1 : 0) +
    (appliedFilters.price !== "all" ||
    appliedFilters.priceRange[0] !== PRICE_SLIDER_MIN ||
    appliedFilters.priceRange[1] !== PRICE_SLIDER_MAX
      ? 1
      : 0);


  const handleSearchSubmit = (
    selectedValue
  ) => {
    // The Search button passes a click event, so accept text only.
    const submittedSearch =
      typeof selectedValue === "string"
        ? selectedValue
        : searchInput;

    const mode =
      applySearchQuery(
        submittedSearch
      );

    setTimeout(() => {
      scrollToTarget(
        mode === "category"
          ? categorySectionRef.current
          : serviceResultsRef.current,
        mode === "category"
          ? 165
          : 120
      );
    }, 80);
  };


  const handlePageChange =
    (page) => {

      setCurrentPage(page);

      // Keep pagination focused on the filters + Sort By/results header
      // instead of jumping all the way to the top of Explore.
      window.setTimeout(() => {
        const targetSection = serviceResultsRef.current;

        if (!targetSection) {
          return;
        }

        const navbarHeight = 120;

        const scrollTop =
          targetSection.getBoundingClientRect().top +
          window.pageYOffset -
          navbarHeight;

        window.scrollTo({
          top: Math.max(0, scrollTop),
          behavior: "smooth",
        });
      }, 80);
    };


  // A pill is highlighted when it is the active pill, ticked in the sidebar,
  // or owns a ticked subcategory - so pills and sidebar always agree.
  const isPillActive = (categoryName) =>
    activeCategory === categoryName ||
    selectedCategories.includes(categoryName) ||
    selectedSubCategories.some((subCategory) =>
      (adminSubcategoryMap[categoryName] || []).includes(subCategory)
    );

  const anyPillActive = orderedCategories.some((category) =>
    isPillActive(category.name)
  );


  return (

    <div className="explore-page">

      {/* SEARCH */}
      <section className="search-section">

        <div
          className="search-box"
          style={{
            paddingRight: 0,
            gap: 12,
          }}
        >

          <FaSearch />

          <div className="explore-search-input-wrapper">
            <input
              type="text"
              placeholder="Search provider, service or category..."
              value={searchInput}
              autoComplete="off"
              onChange={(e) => {
                setSearchInput(e.target.value);
                setShowSearchSuggestions(true);
              }}
              onFocus={() => setShowSearchSuggestions(true)}
              onBlur={() => {
                setTimeout(() => setShowSearchSuggestions(false), 150);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSearchSubmit();
                }
              }}
            />

            {showSearchSuggestions && searchSuggestions.length > 0 && (
              <div className="explore-search-suggestions">
                {searchSuggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="explore-search-suggestion"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSearchSubmit(suggestion)}
                  >
                    <FaSearch />
                    <span>{suggestion}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              handleSearchSubmit()
            }
            aria-label="Search services"
            style={{
              alignSelf:
                "stretch",
              minWidth:
                "112px",
              padding:
                "0 22px",
              border:
                "none",
              borderLeft:
                "1px solid #f0d5e1",
              borderRadius:
                "0 16px 16px 0",
              background:
                "#ec4899",
              color:
                "#ffffff",
              font:
                "inherit",
              fontWeight:
                700,
              cursor:
                "pointer",
              display:
                "flex",
              alignItems:
                "center",
              justifyContent:
                "center",
              gap:
                "8px",
              flexShrink:
                0,
            }}
          >
            <FaSearch />
            <span>
              Search
            </span>
          </button>

        </div>


        <div
          className={`location-box ${
            showLocationDropdown
              ? "location-box-open"
              : ""
          }`}
          ref={locationDropdownRef}
        >

          <FaMapMarkerAlt />

          <button
            type="button"
            className="location-select-trigger"
            aria-haspopup="listbox"
            aria-expanded={showLocationDropdown}
            onClick={() =>
              setShowLocationDropdown(
                (current) => !current
              )
            }
          >
            <span className="location-select-value">
              {selectedLocation === "All"
                ? "All Locations"
                : selectedLocation}
            </span>

            <FaChevronDown
              className={`location-select-chevron ${
                showLocationDropdown
                  ? "open"
                  : ""
              }`}
            />
          </button>

          {showLocationDropdown && (
            <div
              className="location-options-card"
              role="listbox"
              aria-label="Select location"
            >
              <button
                type="button"
                role="option"
                aria-selected={
                  selectedLocation === "All"
                }
                className={`location-option ${
                  selectedLocation === "All"
                    ? "active"
                    : ""
                }`}
                onClick={() => {
                  setSelectedLocation("All");
                  setCurrentPage(1);
                  setShowLocationDropdown(false);
                }}
              >
                All Locations
              </button>

              {availableLocations.map(
                (location) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={
                      selectedLocation === location
                    }
                    className={`location-option ${
                      selectedLocation === location
                        ? "active"
                        : ""
                    }`}
                    key={location}
                    onClick={() => {
                      setSelectedLocation(location);
                      setCurrentPage(1);
                      setShowLocationDropdown(false);
                    }}
                  >
                    {location}
                  </button>
                )
              )}
            </div>
          )}

        </div>

      </section>


      {/* HERO BANNER */}
      <section className="service-header">
        <div className="header-right">
          <img
            src={bannerWomen}
            alt="Women service providers banner"
          />
        </div>
      </section>


      {/* CATEGORY PILLS */}
      <div
        ref={categorySectionRef}
        className="categories-container"
      >

        <div
          id="category-pills"
          className="categories-container"
        >

          {canScrollCatLeft && (
            <button
              type="button"
              className="category-scroll-arrow category-scroll-left"
              aria-label="Scroll categories left"
              onClick={() => scrollCategoryRow(-1)}
            >
              <FaChevronDown />
            </button>
          )}

          {canScrollCatRight && (
            <button
              type="button"
              className="category-scroll-arrow category-scroll-right"
              aria-label="Scroll categories right"
              onClick={() => scrollCategoryRow(1)}
            >
              <FaChevronDown />
            </button>
          )}

          <section
            className="category-row"
            ref={categoryRowRef}
            onScroll={updateCategoryArrows}
          >

            <button
              className={`category-pill ${
                !anyPillActive
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                // Clears category + subcategory + search so
                // All Categories shows every available service card.
                setSelectedSubCategories([]);
                syncCategorySelection([]);
              }}
            >
              <FaThLarge />
              All Categories
            </button>


            {orderedCategories
              .filter((category, index, list) =>
                list.findIndex(
                  (item) =>
                    String(item.name || "").trim().toLowerCase() ===
                    String(category.name || "").trim().toLowerCase()
                ) === index
              )
              .map((category) => {
                // Icon is chosen automatically from the category name,
                // so newly added categories get a matching icon too.
                const CategoryIcon = getCategoryIcon(category.name);

                return (
                  <button
                    key={category.id ?? category.name}
                    className={`category-pill ${
                      isPillActive(category.name) ? "active" : ""
                    }`}
                    onClick={() => {
                      setSelectedSubCategories([]);
                      syncCategorySelection([category.name]);
                    }}
                  >
                    <CategoryIcon />
                    {category.name}
                  </button>
                );
              })}

          </section>

        </div>

      </div>


      {/* MOBILE FILTER BAR — visible only on mobile (<= 768px) */}
      <div className="mobile-filter-bar">
        <button
          type="button"
          className="mobile-filter-chip"
          onClick={() => openMobileFilters("category")}
        >
          Category <FaChevronDown />
        </button>

        <button
          type="button"
          className="mobile-filter-chip"
          onClick={() => openMobileFilters("rating")}
        >
          Rating <FaChevronDown />
        </button>

        <button
          type="button"
          className="mobile-filter-chip"
          onClick={() => openMobileFilters("price")}
        >
          Price <FaChevronDown />
        </button>

        <button
          type="button"
          className="mobile-filter-menu-btn"
          aria-label="Open filters"
          onClick={() => openMobileFilters("all")}
        >
          <FaBars />
          {mobileActiveFilterCount > 0 && (
            <span className="mobile-filter-count">
              {mobileActiveFilterCount}
            </span>
          )}
        </button>
      </div>


      {/* MAIN SECTION */}
      <section className="main-layout">


        {/* SIDEBAR */}
        <aside
          className={`filters ${mobileFilterOpen ? "mobile-open" : ""} ${
            mobileFilterOpen && mobileFilterMode !== "all"
              ? `sheet-mode sheet-${mobileFilterMode}`
              : ""
          }`}
          onClick={(event) => {
            // Tapping the dark area outside the slide-up sheet closes it.
            if (event.target === event.currentTarget) {
              closeMobileFilters();
            }
          }}
        >

          <div className="filters-scroll">

          <div className="filter-header">

            <button
              type="button"
              className="filters-close-btn"
              aria-label="Close filters"
              onClick={closeMobileFilters}
            >
              <FaArrowLeft />
            </button>

            <h3>
              Filters
            </h3>

            <span
              className="reset"
              onClick={
                resetFilters
              }
            >
              <FaRedoAlt />
              Reset
            </span>

          </div>


          {/* LIVE SEARCH INSIDE FILTERS */}
          <div className="filter-search">

            <div className="filter-search-box">

              <FaSearch className="filter-search-icon" />

              <input
                type="text"
                value={filterSearch}
                placeholder="Search services, providers, city..."
                aria-label="Search services in filters"
                autoComplete="off"
                onChange={(e) => {
                  setFilterSearch(e.target.value);
                  setCurrentPage(1);
                }}
              />

              {filterSearch && (
                <button
                  type="button"
                  className="filter-search-clear"
                  aria-label="Clear search"
                  onClick={() => {
                    setFilterSearch("");
                    setCurrentPage(1);
                  }}
                >
                  <FaTimes />
                </button>
              )}

            </div>

            {filterSearch.trim() && !providersLoading && (
              <p className="filter-search-count">
                {filteredProviders.length}{" "}
                {filteredProviders.length === 1
                  ? "service found"
                  : "services found"}
              </p>
            )}

          </div>


          {/* CATEGORY + SUB CATEGORIES — MERGED */}
          <div className="filter-group" data-section="category">

            <h4
              className={openSections.category ? "filter-title open" : "filter-title"}
              onClick={() =>
                toggleSection("category")
              }
            >
              Category
              <FaChevronDown />
            </h4>

            {openSections.category && (
              <div className="merged-category-list">
                {orderedCategories
                  .filter((category, index, list) =>
                    list.findIndex(
                      (item) =>
                        String(item.name || "").trim().toLowerCase() ===
                        String(category.name || "").trim().toLowerCase()
                    ) === index
                  )
                  .map((category) => {
                  const cat = category.name;
                  const items = adminSubcategoryMap[cat] || [];
                  const hasSubCategories = items.length > 0;

                  return (
                    <div className="merged-category-group" key={cat}>
                      <div className="merged-category-row">
                        <label className="merged-category-label">
                          <input
                            type="checkbox"
                            checked={selectedCategories.includes(cat)}
                            onChange={() => handleCategoryChange(cat)}
                          />
                          <span>{cat}</span>
                        </label>

                        {hasSubCategories && (
                          <button
                            type="button"
                            className="merged-category-toggle"
                            aria-label={
                              openSubCategoryGroups[cat]
                                ? "Collapse " + cat + " subcategories"
                                : "Expand " + cat + " subcategories"
                            }
                            onClick={() => toggleSubCategoryGroup(cat)}
                          >
                            <FaChevronDown
                              className={
                                openSubCategoryGroups[cat] ? "open" : ""
                              }
                            />
                          </button>
                        )}
                      </div>

                      {hasSubCategories &&
                        openSubCategoryGroups[cat] && (
                          <div className="sub-category-items merged-sub-category-items">
                            {items.map((item) => (
                              <label key={item}>
                                <input
                                  type="checkbox"
                                  checked={selectedSubCategories.includes(item)}
                                  onChange={() => handleSubCategoryChange(item)}
                                />
                                {item}
                              </label>
                            ))}
                          </div>
                        )}
                    </div>
                  );
                })}
              </div>
            )}

          </div>

          {/* RATING */}
          <div className="filter-group" data-section="rating">

            <h4
              className={openSections.rating ? "filter-title open" : "filter-title"}
              onClick={() => toggleSection("rating")}
            >
              Rating
              <FaChevronDown />
            </h4>

            {openSections.rating && (
              <div className="rating-filter-options">
                {[5, 4, 3, 2, 1].map((value) => (
                  <label className="filter-checkbox" key={value}>
                    <input
                      type="checkbox"
                      checked={selectedRating === value}
                      onChange={() => {
                        const isActive = selectedRating === value;

                        setSelectedRating(isActive ? 0 : value);
                        setCurrentPage(1);
                      }}
                    />
                    <span className="rating-stars-row" aria-label={`${value} stars`}>
                      {Array.from({ length: 5 }, (_, i) =>
                        i < value ? (
                          <FaStar key={i} className="star star-filled" />
                        ) : (
                          <FaRegStar key={i} className="star star-empty" />
                        )
                      )}
                    </span>
                  </label>
                ))}
              </div>
            )}

          </div>

          {/* PRICE */}
          <div className="filter-group" data-section="price">

            <h4
              className={openSections.price ? "filter-title open" : "filter-title"}
              onClick={() => toggleSection("price")}
            >
              Price Range
              <FaChevronDown />
            </h4>

            {openSections.price && (
              <div className="price-filter-content">

                {/* Preset price checkboxes */}
                <div className="price-checkboxes">
                  {[
                    { label: "₹0-499", value: "0-499" },
                    { label: "₹500-999", value: "500-999" },
                    { label: "₹1000-1999", value: "1000-1999" },
                    { label: "₹2000-2999", value: "2000-2999" },
                    { label: "₹3000+", value: "3000+" },
                  ].map((range) => (
                    <label key={range.value}>
                      <input
                        type="checkbox"
                        checked={selectedPrice === range.value}
                        onChange={() => {
                          const isActive = selectedPrice === range.value;

                          if (isActive) {
                            setSelectedPrice("all");
                            setSelectedMinPrice(PRICE_SLIDER_MIN);
                            setSelectedMaxPrice(PRICE_SLIDER_MAX);
                            setAppliedFilters((prev) => ({
                              ...prev,
                              price: "all",
                              priceRange: [PRICE_SLIDER_MIN, PRICE_SLIDER_MAX],
                            }));
                          } else {
                            let min = PRICE_SLIDER_MIN;
                            let max = PRICE_SLIDER_MAX;

                            if (range.value === "0-499") {
                              min = 0;
                              max = 499;
                            } else if (range.value === "500-999") {
                              min = 500;
                              max = 999;
                            } else if (range.value === "1000-1999") {
                              min = 1000;
                              max = 1999;
                            } else if (range.value === "2000-2999") {
                              min = 2000;
                              max = 2999;
                            } else if (range.value === "3000+") {
                              min = 3000;
                            }

                            setSelectedPrice(range.value);
                            setSelectedMinPrice(min);
                            setSelectedMaxPrice(max);
                            setAppliedFilters((prev) => ({
                              ...prev,
                              price: range.value,
                              priceRange: [min, max],
                            }));
                          }

                          setCurrentPage(1);
                        }}
                      />
                      {range.label}
                    </label>
                  ))}
                </div>

                {/* Myntra-style draggable dual price slider - kept below price options */}
                <div className="price-slider-wrap">
                  <div className="price-slider-track">
                    <div
                      className="price-slider-active"
                      style={{
                        left: `${(selectedMinPrice / PRICE_SLIDER_MAX) * 100}%`,
                        width: `${((selectedMaxPrice - selectedMinPrice) / PRICE_SLIDER_MAX) * 100}%`,
                      }}
                    />
                  </div>

                  <input
                    className="price-range-input price-range-min"
                    type="range"
                    min={PRICE_SLIDER_MIN}
                    max={PRICE_SLIDER_MAX}
                    step="100"
                    value={selectedMinPrice}
                    onChange={(e) => {
                      const value = Math.min(
                        Number(e.target.value),
                        selectedMaxPrice - 100
                      );

                      setSelectedMinPrice(Math.max(PRICE_SLIDER_MIN, value));
                      setSelectedPrice("all");
                      setAppliedFilters((prev) => ({
                        ...prev,
                        price: "all",
                        priceRange: [Math.max(PRICE_SLIDER_MIN, value), selectedMaxPrice],
                      }));
                      setCurrentPage(1);
                    }}
                  />

                  <input
                    className="price-range-input price-range-max"
                    type="range"
                    min={PRICE_SLIDER_MIN}
                    max={PRICE_SLIDER_MAX}
                    step="100"
                    value={selectedMaxPrice}
                    onChange={(e) => {
                      const value = Math.max(
                        Number(e.target.value),
                        selectedMinPrice + 100
                      );

                      setSelectedMaxPrice(Math.min(PRICE_SLIDER_MAX, value));
                      setSelectedPrice("all");
                      setAppliedFilters((prev) => ({
                        ...prev,
                        price: "all",
                        priceRange: [selectedMinPrice, Math.min(PRICE_SLIDER_MAX, value)],
                      }));
                      setCurrentPage(1);
                    }}
                  />
                </div>

                <div className="price-slider-values">
                  <span>₹{selectedMinPrice.toLocaleString("en-IN")}</span>
                  <span>
                    {selectedMaxPrice >= PRICE_SLIDER_MAX
                      ? "₹10,000+"
                      : `₹${selectedMaxPrice.toLocaleString("en-IN")}`}
                  </span>
                </div>

              </div>
            )}

          </div>


          {/* PROVIDER STATUS */}
          <div className="filter-group" data-section="providerStatus">

            <h4
              className={openSections.providerStatus ? "filter-title open" : "filter-title"}
              onClick={() =>
                toggleSection(
                  "providerStatus"
                )
              }
            >
              Provider Status
              <FaChevronDown />
            </h4>


            {openSections.providerStatus && (

              <>

                {[
                  "New",
                  "Trending",
                  "Top Rated",
                  "Popular",
                ].map((status) => (

                  <label key={status}>

                    <input
                      type="checkbox"
                      checked={
                        selectedBadges[0] ===
                        status
                      }
                      onChange={() => {
                        setSelectedBadges(
                          selectedBadges[0] === status
                            ? []
                            : [status]
                        );

                        setCurrentPage(1);
                      }}
                    />

                    {status}

                  </label>

                ))}

              </>

            )}

          </div>
          </div>{/* end filters-scroll */}

          {/* MOBILE FOOTER — Reset + Apply filter */}
          <div className="filters-mobile-footer">
            <button
              type="button"
              className="filters-footer-reset"
              onClick={resetFilters}
            >
              Reset
            </button>

            <button
              type="button"
              className="filters-footer-apply"
              onClick={closeMobileFilters}
            >
              Apply filter
              {filteredProviders.length > 0
                ? ` (${filteredProviders.length})`
                : ""}
            </button>
          </div>

        </aside>


        {/* CONTENT */}
        <div
          ref={
            serviceResultsRef
          }
          className="provider-section"
        >

          <div className="top-bar">

            <p>
              Showing{" "}
              {filteredProviders.length >
              0
                ? `${(
                    currentPage -
                    1
                  ) *
                    CARDS_PER_PAGE +
                    1}–${Math.min(
                    currentPage *
                      CARDS_PER_PAGE,
                    filteredProviders.length
                  )}`
                : "0"}{" "}
              of{" "}
              {
                filteredProviders.length
              }{" "}
              services
            </p>


            <div className="sort-area">

              <div className="sort-box">

                <span>
                  Sort by:
                </span>

                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(
                      e.target.value
                    )
                  }
                >

                  <option value="topRated">
                    Top Rated
                  </option>

                  <option value="priceLow">
                    Price Low To High
                  </option>

                  <option value="priceHigh">
                    Price High To Low
                  </option>

                </select>

              </div>


              <div className="view-buttons">

                <button
                  onClick={() =>
                    setViewMode(
                      "grid"
                    )
                  }
                  className={
                    viewMode ===
                    "grid"
                      ? "active-view"
                      : ""
                  }
                >
                  <FaThLarge />
                </button>


                <button
                  onClick={() =>
                    setViewMode(
                      "list"
                    )
                  }
                  className={
                    viewMode ===
                    "list"
                      ? "active-view"
                      : ""
                  }
                >
                  <FaBars />
                </button>

              </div>

            </div>

          </div>


          {providersLoading && (

            <p
              style={{
                textAlign:
                  "center",

                width:
                  "100%",

                padding:
                  "40px 0",
              }}
            >
              Loading services...
            </p>

          )}


          {!providersLoading &&
            providersError && (

              <p
                style={{
                  textAlign:
                    "center",

                  width:
                    "100%",

                  padding:
                    "40px 0",

                  color:
                    "crimson",
                }}
              >
                {
                  providersError
                }
              </p>

            )}


          {!providersLoading &&
            !providersError &&
            filteredProviders.length ===
              0 && (

              <div
                style={{
                  textAlign:
                    "center",

                  width:
                    "100%",

                  padding:
                    "40px 0",
                }}
              >

                <h3>
                  {selectedBadges.length > 0
                    ? `No ${selectedBadges[0]} services found`
                    : "No matching services found"}
                </h3>

                <p>
                  {selectedBadges.length > 0
                    ? `There are currently no available service providers with the ${selectedBadges[0]} badge.`
                    : filterSearch.trim()
                    ? `No services match "${filterSearch.trim()}". Try a different word or clear the search.`
                    : "Try another provider name, service, category, offer or location."}
                </p>

              </div>

            )}


          {!providersLoading &&
            !providersError && (

              <div
                className={`providers-grid ${
                  effectiveViewMode === "list"
                    ? "list"
                    : ""
                }`}
              >

                {paginatedProviders.map(
                  (provider) => {

                    const badge =
                      getProviderBadge(
                        provider
                      );


                    const hasWeeklySchedule =
                      Boolean(
                        provider.availability
                      );


                    const availableToday =
                      hasWeeklySchedule
                        ? isAvailableToday(
                            provider
                          )
                        : provider.available;


                    const availabilityLabel =
                      hasWeeklySchedule
                        ? "✓ Available Today"
                        : "✓ Available";


                    const isFavorited =
                      wishlist.some(
                        (item) =>
                          Number(
                            item.service_id
                          ) ===
                          Number(
                            provider.service_id
                          )
                      );


                    return (

                      <div
                        className="provider-card"
                        key={
                          provider.id
                        }
                      >

                        <div className="card-overlay">

                          <div className="card-action-stack">

                            <button
                              type="button"
                              aria-label={
                                isFavorited
                                  ? "Remove from favorites"
                                  : "Add to favorites"
                              }
                              title={
                                isFavorited
                                  ? "Remove from favorites"
                                  : "Add to favorites"
                              }
                              className={`wishlist-btn ${
                                isFavorited
                                  ? "active"
                                  : ""
                              }`}
                              onClick={() =>
                                toggleWishlist(
                                  provider
                                )
                              }
                            >
                              {isFavorited
                                ? (
                                  <FaHeart />
                                )
                                : (
                                  <FaRegHeart />
                                )
                              }
                            </button>


                            <div className="share-control">

                              <button
                                type="button"
                                className="share-btn"
                                aria-label="Share service"
                                title="Share service"
                                onClick={() =>
                                  toggleShareMenu(provider)
                                }
                              >
                                <FaShareAlt />
                              </button>

<button
  type="button"
  className="view-option"
  onClick={() => setSelectedViewProvider(provider)}
  aria-label="View service details"
  title="View service details"
>
  <FaEye />
</button>



                              {openShareId === provider.id && (
                                <div className="share-menu grid-share-menu">

                                  <button
                                    type="button"
                                    className="share-menu-item"
                                    onClick={() =>
                                      handleCopyShareLink(
                                        provider
                                      )
                                    }
                                  >
                                    <FaLink />
                                    <span>
                                      {copiedShareId === provider.id
                                        ? "Link copied!"
                                        : "Copy link"}
                                    </span>
                                  </button>


                                  <button
                                    type="button"
                                    className="share-menu-item whatsapp-item"
                                    onClick={() =>
                                      handleWhatsAppShare(
                                        provider
                                      )
                                    }
                                  >
                                    <FaWhatsapp />
                                    <span>
                                      WhatsApp
                                    </span>
                                  </button>

                                </div>
                              )}

                            </div>

                          </div>

                        </div>


                        <img
                          src={
                            provider.image
                          }
                          alt={
                            provider.name
                          }
                        /><div className="provider-status-bar">

                          <div className={`status-left ${badge.className}`} title={badge.reason}>
                            {badge.icon} {badge.text}
                          </div>


                          <div
                            className="status-right available" 
                            style={{
                              marginLeft: "0.02rem",
                            }}
                          >
                            {
                              availabilityLabel
                            }
                          </div>

                        </div>


                        {effectiveViewMode === "list" && (
                          <div className="list-card-actions">

                            <button
                              type="button"
                              aria-label={
                                isFavorited
                                  ? "Remove from favorites"
                                  : "Add to favorites"
                              }
                              title={
                                isFavorited
                                  ? "Remove from favorites"
                                  : "Add to favorites"
                              }
                              onClick={() =>
                                toggleWishlist(
                                  provider
                                )
                              }
                              className={`list-wishlist-btn ${
                                isFavorited
                                  ? "active"
                                  : ""
                              }`}
                            >
                              {isFavorited
                                ? (
                                  <FaHeart />
                                )
                                : (
                                  <FaRegHeart />
                                )
                              }
                            </button>


                            <button
                              type="button"
                              aria-label="View service details"
                              title="View service details"
                              className="list-view-btn"
                              onClick={() =>
                                setSelectedViewProvider(provider)
                              }
                            >
                              <FaEye />
                            </button>


                            <div className="list-share-control">

                              <button
                                type="button"
                                aria-label="Share service"
                                title="Share service"
                                className="list-share-btn"
                                onClick={() =>
                                  toggleShareMenu(provider)
                                }
                              >
                                <FaShareAlt />
                              </button>


                              {openShareId === provider.id && (
                                <div className="share-menu list-share-menu">

                                  <button
                                    type="button"
                                    className="share-menu-item"
                                    onClick={() =>
                                      handleCopyShareLink(
                                        provider
                                      )
                                    }
                                  >
                                    <FaLink />
                                    <span>
                                      {copiedShareId === provider.id
                                        ? "Link copied!"
                                        : "Copy link"}
                                    </span>
                                  </button>


                                  <button
                                    type="button"
                                    className="share-menu-item whatsapp-item"
                                    onClick={() =>
                                      handleWhatsAppShare(
                                        provider
                                      )
                                    }
                                  >
                                    <FaWhatsapp />
                                    <span>
                                      WhatsApp
                                    </span>
                                  </button>

                                </div>
                              )}

                            </div>

                          </div>
                        )}




                        <div className="card-content">

                          <h3
                            title={
                              provider.title ||
                              provider.name
                            }
                          >
                            {
                              provider.title ||
                              provider.name
                            }
                          </h3>


                          <div className="meta-row">

                            <span className="rating">

                              ⭐{" "}
                              {
                                provider.rating
                              }

                              <small>
                                (
                                {
                                  provider.reviews
                                }
                                )
                              </small>

                            </span>


                            <span className="location">

                              📍{" "}
                              {
                                provider.city
                              }

                            </span>

                          </div>


                          {effectiveViewMode === "list" && (

                            <div className="list-status-inline">

                              <span className={`status-left ${badge.className}`} title={badge.reason}>
                                {badge.icon} {badge.text}
                              </span>

                              <span
                                className="status-right available"
                                style={{
                                  marginLeft: "0.02rem",
                                }}
                              >
                                {
                                  availabilityLabel
                                }
                              </span>

                            </div>
                          )}


                          <p className="price">

                            {provider.price_min !=
                            null
                              ? "Price Range"
                              : "Pricing"}


                            <span>

                              {provider.price_min !=
                              null

                                ? `₹${provider.price_min.toLocaleString(
                                    "en-IN"
                                  )}${
                                    provider.price_max !=
                                    null
                                      ? ` – ₹${provider.price_max.toLocaleString(
                                          "en-IN"
                                        )}`
                                      : "+"
                                  }`

                                : "Contact for details"
                              }

                            </span>

                          </p>


                          <button
                            type="button"
                            className="profile-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              const targetProviderId =
                                provider.provider_id ||
                                (typeof provider.id === "string"
                                  ? provider.id.replace("service-", "")
                                  : provider.id);
                              const targetServiceId = provider.service_id;
                              if (targetProviderId) {
                                navigate(
                                  targetServiceId
                                    ? `/provider-profile/${targetProviderId}?service=${targetServiceId}`
                                    : `/provider-profile/${targetProviderId}`
                                );
                              }
                            }}
                          >
                            View Profile →
                          </button>

                        </div>

                      </div>

                    );

                  }
                )}

              </div>

            )}


          {/* PAGINATION */}
          {!providersLoading &&
            !providersError &&
            totalPages >
              1 && (

              <div className="pagination">

                <button
                  className={`page-btn ${
                    currentPage ===
                    1
                      ? "disabled"
                      : ""
                  }`}
                  onClick={() =>
                    currentPage >
                      1 &&
                    handlePageChange(
                      currentPage -
                        1
                    )
                  }
                  disabled={
                    currentPage ===
                    1
                  }
                >
                  ‹
                </button>


                {Array.from(
                  {
                    length:
                      totalPages,
                  },
                  (
                    _,
                    i
                  ) =>
                    i +
                    1
                ).map(
                  (page) => (

                    <button
                      key={
                        page
                      }
                      className={`page-btn ${
                        currentPage ===
                        page
                          ? "active"
                          : ""
                      }`}
                      onClick={() =>
                        handlePageChange(
                          page
                        )
                      }
                    >
                      {
                        page
                      }
                    </button>

                  )
                )}


                <button
                  className={`page-btn ${
                    currentPage ===
                    totalPages
                      ? "disabled"
                      : ""
                  }`}
                  onClick={() =>
                    currentPage <
                      totalPages &&
                    handlePageChange(
                      currentPage +
                        1
                    )
                  }
                  disabled={
                    currentPage ===
                    totalPages
                  }
                >
                  ›
                </button>

              </div>

            )}

        </div>

      </section>



      {/* SERVICE DETAILS POPUP */}
      {selectedViewProvider && (
        <div
          className="service-view-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedViewProvider(null);
          }}
        >
          <div className="service-view-modal" role="dialog" aria-modal="true" aria-label="Service details">
            <button
              type="button"
              className="service-view-modal-close"
              aria-label="Close service details"
              onClick={() => setSelectedViewProvider(null)}
            >×</button>

            <div className="service-view-modal-image-wrap">
              <span className="service-view-modal-badge">DIGITAL SERVICE</span>
              <img
                src={selectedViewProvider.image}
                alt={selectedViewProvider.title || selectedViewProvider.name || "Service"}
                className="service-view-modal-image"
              />
            </div>

            <div className="service-view-modal-content">
              <span className="service-view-modal-category">
                {getCategoryLabel(selectedViewProvider) || "SERVICE"}
              </span>

              <h2>{selectedViewProvider.title || selectedViewProvider.name || "Service"}</h2>
              <p className="service-view-modal-provider">
                By {selectedViewProvider.full_name || selectedViewProvider.name || "Service Provider"}
              </p>

              <div className="service-view-modal-rating">
                <span className="modal-stars">★★★★★</span>
                <strong>{Number(selectedViewProvider.rating || 0).toFixed(1)}</strong>
                <span>({Number(selectedViewProvider.reviews || 0)} reviews)</span>
              </div>

              <div className="service-view-modal-info">
                <span className="service-view-modal-info-icon"><FaShieldAlt /></span>
                <span>
                  {selectedViewProvider.service_description || selectedViewProvider.bio ||
                    "Connect with this service provider for complete service details, pricing and availability."}
                </span>
              </div>

              <div className="service-view-modal-meta">
                <div className="service-view-modal-meta-item">
                  <FaMapMarkerAlt />
                  <span>Location<strong>{selectedViewProvider.city || "Location not specified"}</strong></span>
                </div>
                <div className="service-view-modal-meta-item">
                  <FaShieldAlt />
                  <span>Availability<strong>{isAvailableThisWeek(selectedViewProvider) ? "Available this week" : "Currently unavailable"}</strong></span>
                </div>
                {Number(selectedViewProvider.experience) > 0 && (
                  <div className="service-view-modal-meta-item">
                    <FaAward />
                    <span>Experience<strong>{selectedViewProvider.experience} {Number(selectedViewProvider.experience) === 1 ? "year" : "years"}</strong></span>
                  </div>
                )}
                {selectedViewProvider.serviceMode && (
                  <div className="service-view-modal-meta-item">
                    <FaHeadset />
                    <span>Service mode<strong>{selectedViewProvider.serviceMode}</strong></span>
                  </div>
                )}
              </div>

              <div className="service-view-modal-bottom">
                <div className="service-view-modal-price">
                  {selectedViewProvider.price_min != null
                    ? `₹${Number(selectedViewProvider.price_min).toLocaleString("en-IN")}${selectedViewProvider.price_max != null ? ` – ₹${Number(selectedViewProvider.price_max).toLocaleString("en-IN")}` : "+"}`
                    : "Contact for details"}
                </div>

                <div className="service-view-modal-actions">
<button
                    type="button"
                    className="service-view-modal-add-btn"
                    onClick={() => {
                      setSelectedViewProvider(null);
                      navigate(`/provider-profile/${selectedViewProvider.provider_id}?service=${selectedViewProvider.service_id}`);
                    }}
                  >
                    <FaShoppingCart /> View Service
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TESTIMONIALS */}
      <section className="testimonial-section">
        <div className="testimonial-orb testimonial-orb-one"></div>
        <div className="testimonial-orb testimonial-orb-two"></div>
        <div className="testimonial-spark testimonial-spark-one">✦</div>
        <div className="testimonial-spark testimonial-spark-two">✦</div>

        <div className="testimonial-heading">
          <div className="testimonial-heading-copy">
            <span className="testimonial-eyebrow">
              Loved by our community
            </span>

            <h2 className="testimonial-title">
              Real stories.
              <span> Real experiences.</span>
            </h2>

            <p className="testimonial-subtitle">
              Discover why customers choose NariBazar to find trusted local services and talented women-led businesses.
            </p>
          </div>

          <div className="testimonial-rating-summary">
            <div className="testimonial-rating-score">4.9</div>
            <div className="testimonial-rating-details">
              <div className="testimonial-summary-stars">★★★★★</div>
              <span>Customer satisfaction</span>
            </div>
          </div>
        </div>

        <div className="testimonial-grid">
          <article className="testimonial-card testimonial-card-featured">
            <div className="testimonial-card-top">
              <span className="testimonial-index">01</span>
              <span className="testimonial-verified">✓ Verified customer</span>
            </div>

            <div className="testimonial-stars" aria-label="5 out of 5 stars">
              ★★★★★
            </div>

            <p className="testimonial-message">
              Found an amazing bridal artist within minutes. The process was smooth and trustworthy.
            </p>

            <div className="testimonial-author">
              <img
                src={customer1}
                alt="Ayesha Khan"
              />

              <div className="testimonial-author-copy">
                <h4>Ayesha Khan</h4>
                <span>Hyderabad</span>
              </div>

              <div className="testimonial-author-mark">01</div>
            </div>
          </article>

          <article className="testimonial-card">
            <div className="testimonial-card-top">
              <span className="testimonial-index">02</span>
              <span className="testimonial-verified">✓ Verified customer</span>
            </div>

            <div className="testimonial-stars" aria-label="5 out of 5 stars">
              ★★★★★
            </div>

            <p className="testimonial-message">
              Excellent tailoring service. The quality exceeded my expectations.
            </p>

            <div className="testimonial-author">
              <img
                src={customer2}
                alt="Sneha Reddy"
              />

              <div className="testimonial-author-copy">
                <h4>Sneha Reddy</h4>
                <span>Hyderabad</span>
              </div>

              <div className="testimonial-author-mark">02</div>
            </div>
          </article>

          <article className="testimonial-card">
            <div className="testimonial-card-top">
              <span className="testimonial-index">03</span>
              <span className="testimonial-verified">✓ Verified customer</span>
            </div>

            <div className="testimonial-stars" aria-label="5 out of 5 stars">
              ★★★★★
            </div>

            <p className="testimonial-message">
              NariBazar helped me discover local women-led businesses I never knew existed.
            </p>

            <div className="testimonial-author">
              <img
                src={customer3}
                alt="Kavya Sharma"
              />

              <div className="testimonial-author-copy">
                <h4>Kavya Sharma</h4>
                <span>Hyderabad</span>
              </div>

              <div className="testimonial-author-mark">03</div>
            </div>
          </article>
        </div>

        <div className="testimonial-bottom-note">
          <span className="testimonial-bottom-line"></span>
          <span>Trusted experiences from the NariBazar community</span>
          <span className="testimonial-bottom-line"></span>
        </div>
      </section>


      {/* TRUST SECTION */}
      <section className="trust-section">

        <div className="trust-card">

          <FaShieldAlt
            size={
              30
            }
          />

          <h4>
            Verified & Trusted
          </h4>

          <p>
            All service providers are verified for your safety.
          </p>

        </div>


        <div className="trust-card">

          <FaAward
            size={
              30
            }
          />

          <h4>
            Top Quality Service
          </h4>

          <p>
            We ensure the best quality services.
          </p>

        </div>


        <div className="trust-card">

          <FaUsers
            size={
              30
            }
          />

          <h4>
            Empowering Women
          </h4>

          <p>
            Every booking supports women entrepreneurs.
          </p>

        </div>


        <div className="trust-card">

          <FaHeadset
            size={
              30
            }
          />

          <h4>
            24/7 Support
          </h4>

          <p>
            We are here to help anytime.
          </p>

        </div>

      </section>

    </div>
  );
}


export default Explore;