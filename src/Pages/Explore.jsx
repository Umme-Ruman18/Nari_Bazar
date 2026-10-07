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
  FaShoppingCart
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

const normalizeFilterText = (value) =>
  String(value || "").trim().toLowerCase();


// Convert whatever the backend sends for service subcategories into
// one clean array of labels.
// Supported examples:
//   ["Elderly Care & Assistance"]
//   '["Elderly Care & Assistance"]'
//   "Elderly Care & Assistance, Guest/Visitor Assistance"
const normalizeSubCategoryList = (value) => {
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") {
          return item.trim();
        }

        if (item && typeof item === "object") {
          return String(
            item.name ??
            item.title ??
            item.sub_category ??
            item.subcategory ??
            ""
          ).trim();
        }

        return "";
      })
      .filter(Boolean);
  }

  if (value && typeof value === "object") {
    const nested =
      value.sub_categories ??
      value.subcategories ??
      value.items ??
      value.data ??
      [];

    return normalizeSubCategoryList(nested);
  }

  if (typeof value !== "string") {
    return [];
  }

  const trimmed = value.trim();

  if (!trimmed) {
    return [];
  }

  // PostgreSQL JSON/JSONB values often arrive as a JSON string.
  try {
    const parsed = JSON.parse(trimmed);

    if (parsed !== trimmed) {
      return normalizeSubCategoryList(parsed);
    }
  } catch {
    // Not JSON; continue with normal text parsing.
  }

  return trimmed
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};


const getProviderSubCategories = (provider) =>
  normalizeSubCategoryList(
    provider?.sub_categories ??
    provider?.subcategories ??
    provider?.sub_category ??
    provider?.subcategory ??
    []
  );


const providerMatchesSubCategory = (provider, subCategory) => {
  const selected = normalizeFilterText(subCategory);

  if (!selected) {
    return true;
  }

  const savedSubCategories =
    getProviderSubCategories(provider).map(normalizeFilterText);

  // Primary match: use the real sub_categories saved with the service.
  if (
    savedSubCategories.some(
      (item) =>
        item === selected ||
        item.includes(selected) ||
        selected.includes(item)
    )
  ) {
    return true;
  }

  // Backward-compatible fallback for older records that may not yet have
  // sub_categories populated but clearly contain the service name/title.
  const providerText = getProviderFilterText(provider);

  return getSubCategorySearchTerms(subCategory).some(
    (term) => term && providerText.includes(term)
  );
};

const getSubCategorySearchTerms = (subCategory) => {
  const normalized = normalizeFilterText(subCategory);
  return SUBCATEGORY_SEARCH_ALIASES[normalized] || [normalized];
};

const getProviderFilterText = (provider) =>
  [
    provider?.title,
    provider?.name,
    provider?.full_name,
    provider?.service_description,
    provider?.bio,
    provider?.category,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const providerMatchesParentCategory = (provider, category) => {
  const normalizedProviderCategory = normalizeFilterText(provider?.category);
  const normalizedCategory = normalizeFilterText(category);

  // Normal case: the service has the correct parent category.
  if (normalizedProviderCategory === normalizedCategory) {
    return true;
  }

  const children = SUB_CATEGORY_MAP[category] || [];

  if (children.length === 0) {
    return false;
  }

  // Important:
  // Selecting a parent such as Hospitality must also include every service
  // whose saved sub_categories contains one of Hospitality's children.
  if (
    children.some((child) =>
      providerMatchesSubCategory(provider, child)
    )
  ) {
    return true;
  }

  return false;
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


const getCategoryFromSearch = (value) => {
  const normalizedValue =
    String(value || "")
      .trim()
      .toLowerCase();

  if (!normalizedValue) {
    return null;
  }

  const categories = [
    ...MAIN_CATEGORIES,
    "Others",
  ];

  return (
    categories.find((category) => {
      const normalizedCategory =
        category.toLowerCase();

      const aliases =
        CATEGORY_SEARCH_ALIASES[
          category
        ] || [];

      return (
        normalizedCategory.includes(
          normalizedValue
        ) ||
        normalizedValue.includes(
          normalizedCategory
        ) ||
        aliases.some((alias) => {
          const normalizedAlias =
            String(alias)
              .trim()
              .toLowerCase();

          return (
            normalizedAlias.includes(
              normalizedValue
            ) ||
            normalizedValue.includes(
              normalizedAlias
            )
          );
        })
      );
    }) || null
  );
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

  const [showSearchSuggestions, setShowSearchSuggestions] =
    useState(false);

  const [providers, setProviders] = useState([]);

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
  const availableLocations = Array.from(
    new Set(
      providers
        .map((provider) =>
          provider.city?.trim()
        )
        .filter(Boolean)
    )
  ).sort((a, b) =>
    a.localeCompare(b)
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
        provider.category,
        ...getProviderSubCategories(provider),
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
                    CATEGORY_MAP[
                      service.category_id ||
                        provider.category_id
                    ] ||
                    "Uncategorized",

                  // Keep the real service subcategories on the Explore card.
                  // This is what powers exact Hospitality -> child filtering.
                  sub_categories:
                    normalizeSubCategoryList(
                      service.sub_categories ??
                      service.subcategories ??
                      service.sub_category ??
                      service.subcategory ??
                      []
                    ),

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


  const categoryMap = {

    "beauty-wellness":
      "Beauty & Wellness",

    "mehendi-bridal":
      "Mehendi & Bridal",

    "tailoring-fashion":
      "Tailoring & Fashion",

    "food-catering":
      "Food & Catering",

    "education":
      "Education & Tutoring",

    "yoga-fitness":
      "Yoga & Fitness",

    "home-services":
      "Home Services",

    "arts-crafts":
      "Arts & Crafts",

    "hospitality":
      "Hospitality",

    "others":
      "Others",
  };


  useEffect(() => {

    const category =
      searchParams.get(
        "category"
      );


    if (
      category &&
      categoryMap[
        category
      ]
    ) {

      setActiveCategory(
        categoryMap[
          category
        ]
      );


      setTimeout(
        () => {

          const element =
            document.getElementById(
              "category-pills"
            );


          if (element) {

            const navbarHeight =
              120;


            const y =
              element
                .getBoundingClientRect()
                .top +
              window.pageYOffset -
              navbarHeight;


            window.scrollTo({
              top: y,
              behavior:
                "smooth",
            });

          }},
        300
      );
    }

  }, [
    searchParams
  ]);


  // ============================================================
  // GLOBAL HEADER SEARCH
  // ============================================================
  // Header sends service/provider/category/offer/location searches as:
  // /explore?search=<value>
  //
  // Read that value here so a search submitted from ANY page immediately
  // filters the real Explore service cards.
  useEffect(() => {
    const globalSearchValue =
      String(
        searchParams.get("search") || ""
      ).trim();

    if (!globalSearchValue) {
      return;
    }

    const matchedCategory =
      getCategoryFromSearch(
        globalSearchValue
      );

    // A new global search should not remain trapped inside filters selected
    // during an earlier Explore visit.
    setSearchInput(
      globalSearchValue
    );

    setSelectedLocation(
      "All"
    );

    setSelectedCategories(
      []
    );

    setSelectedRating(null);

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
      price: "all",
      priceRange: [
        PRICE_SLIDER_MIN,
        PRICE_SLIDER_MAX,
      ],
      badges: [],
    });

    setSortBy(
      "topRated"
    );

    setCurrentPage(
      1
    );

    if (matchedCategory) {
      // Example: "Mehendi", "Beauty", "Yoga", "Home Services".
      // Activate the corresponding category and show its service cards.
      setActiveCategory(
        matchedCategory
      );

      setSearchTerm(
        ""
      );
    } else {
      // Provider name, exact service title, offer/package or city search.
      setActiveCategory(
        "All"
      );

      setSearchTerm(
        globalSearchValue
      );
    }

    // Move the visitor directly to the matching service-card area after the
    // route/search state has updated.
    window.setTimeout(
      () => {
        const targetSection =
          serviceResultsRef.current;

        if (!targetSection) {
          return;
        }

        const navbarHeight =
          120;

        const scrollTop =
          targetSection
            .getBoundingClientRect()
            .top +
          window.pageYOffset -
          navbarHeight;

        window.scrollTo({
          top: Math.max(
            0,
            scrollTop
          ),
          behavior: "smooth",
        });
      },
      120
    );
  }, [
    searchParams
  ]);


  const [
    openSections,
    setOpenSections
  ] = useState({
    category: true,
    subCategories: true,
    rating: true,
    price: true,
    providerStatus: true,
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
                user_id:
                  userId,

                service_id:
                  serviceId,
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

      const isAlreadySelected =
        selectedCategories.includes(category);

      if (isAlreadySelected) {
        setSelectedCategories(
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
        SUB_CATEGORY_MAP[category] || [];

      setSelectedSubCategories((previous) =>
        previous.filter(
          (item) => !childSubCategories.includes(item)
        )
      );

      setSelectedCategories((previous) => [
        ...previous.filter((item) => item !== category),
        category,
      ]);

      // Sidebar category filtering should work across the full Explore list.
      setActiveCategory("All");
      setSearchInput("");
      setSearchTerm("");
      setCurrentPage(1);
    };


  const handleSubCategoryChange =
    (subCategory) => {

      // Find the parent category of this subcategory.
      const parentCategory =
        Object.entries(SUB_CATEGORY_MAP).find(
          ([, children]) => children.includes(subCategory)
        )?.[0] || null;

      // Choosing a child means the user wants a narrower result.
      // Therefore remove its parent category selection first.
      if (parentCategory) {
        setSelectedCategories((previous) =>
          previous.filter(
            (item) => item !== parentCategory
          )
        );
      }

      if (
        selectedSubCategories.includes(
          subCategory
        )
      ) {

        setSelectedSubCategories(
          selectedSubCategories.filter(
            (item) =>
              item !==
              subCategory
          )
        );

      } else {

        setSelectedSubCategories([
          ...selectedSubCategories,
          subCategory,
        ]);

      }

      setActiveCategory("All");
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
  const filteredProviders =
    providers

      .filter(
        (provider) => {

          const normalizedSearch =
            searchTerm
              .trim()
              .toLowerCase();


          const searchableValues =[
              provider.name,

              provider.full_name,

              provider.title,

              provider.category,

              provider.city,

              provider.bio,

              provider.service_description,

              ...getProviderSubCategories(provider),

              ...(CATEGORY_SEARCH_ALIASES[
                provider.category
              ] || []),

              ...(
                provider.offers ||
                []
              ).map(
                (offer) =>
                  offer.offer_name
              ),
            ]

              .filter(
                Boolean
              )

              .map(
                (value) =>
                  String(
                    value
                  ).toLowerCase()
              );


          const searchMatch =
            normalizedSearch ===
              "" ||

            searchableValues.some(
              (value) =>
                value.includes(
                  normalizedSearch
                )
            );


          const locationMatch =
            selectedLocation ===
              "All" ||

            String(
              provider.city ||
                ""
            )
              .trim()
              .toLowerCase() ===

              selectedLocation
                .trim()
                .toLowerCase();


          let categoryMatch =
            true;


          if (
            activeCategory !==
            "All"
          ) {

            if (
              activeCategory ===
              "Others"
            ) {

              categoryMatch =
                !MAIN_CATEGORIES.includes(
                  provider.category
                );

            } else {

              categoryMatch =
                providerMatchesParentCategory(
                  provider,
                  activeCategory
                );

            }
          }


          if (
            selectedCategories.length >
            0
          ) {

            categoryMatch =
              categoryMatch &&

              selectedCategories.some(
                (cat) => {

                  if (
                    cat ===
                    "Others"
                  ) {

                    return !MAIN_CATEGORIES.includes(
                      provider.category
                    );

                  }

                  return providerMatchesParentCategory(
                    provider,
                    cat
                  );

                }
              );
          }


          let subCategoryMatch =
            true;

          if (
            selectedSubCategories.length >
            0
          ) {

            subCategoryMatch =
              selectedSubCategories.some(
                (subCat) =>
                  providerMatchesSubCategory(
                    provider,
                    subCat
                  )
              );
          }


          const ratingMatch =
            Number(
              provider.rating ||
                0
            ) >=
            selectedRating;


          const providerPrice =
            provider.price != null
              ? Number(provider.price)
              : null;

          const [appliedMinPrice, appliedMaxPrice] =
            appliedFilters.priceRange || [
              PRICE_SLIDER_MIN,
              PRICE_SLIDER_MAX,
            ];

          const sliderPriceMatch =
            providerPrice != null &&
            providerPrice >= appliedMinPrice &&
            providerPrice <= appliedMaxPrice;

          const priceMatch =
            providerPrice != null &&
            sliderPriceMatch &&
            (
              appliedFilters.price === "all" ||
              (
                appliedFilters.price === "0-499" &&
                providerPrice <= 499
              ) ||
              (
                appliedFilters.price === "500-999" &&
                providerPrice >= 500 &&
                providerPrice <= 999
              ) ||
              (
                appliedFilters.price === "1000-1999" &&
                providerPrice >= 1000
              ) ||
              (
                appliedFilters.price === "2000-2999" &&
                providerPrice >= 2000
              ) ||
              (
                appliedFilters.price === "3000+" &&
                providerPrice >= 3000
              )
            );


          const providerBadge =
            getProviderBadge(
              provider
            ).text;


          const badgeMatch =
            selectedBadges.length === 0 ||
            selectedBadges.includes(
              providerBadge
            );


          const cardIsAvailable =
            provider.availability
              ? isAvailableToday(provider)
              : provider.available === true;


          return (
            searchMatch &&
            locationMatch &&
            categoryMatch &&
            subCategoryMatch &&
            ratingMatch &&
            priceMatch &&
            badgeMatch &&
            cardIsAvailable
          );

        }
      )

      .sort(
        (a, b) => {

          if (
            sortBy ===
            "topRated"
          ) {
            return (
              b.rating -
              a.rating
            );
          }


          if (
            sortBy ===
            "priceLow"
          ) {
            return (
              a.price -
              b.price
            );
          }


          if (
            sortBy ===
            "priceHigh"
          ) {
            return (
              b.price -
              a.price
            );
          }


          return 0;
        }
      );


  useEffect(() => {

    setCurrentPage(
      1
    );

  }, [
    searchTerm,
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


  const handleSearchSubmit = (
    selectedValue = searchInput
  ) => {
    const submittedSearch =
      selectedValue.trim();

    setSearchInput(submittedSearch);
    setShowSearchSuggestions(false);

    const matchedCategory =
      getCategoryFromSearch(
        submittedSearch
      );

    // Search should never remain trapped inside a previously selected
    // category/sidebar category filter.
    setSelectedCategories(
      []
    );

    if (matchedCategory) {
      // Category search:
      // activate the matching category pill and let that category
      // decide which service cards are shown.
      setActiveCategory(
        matchedCategory
      );

      setSearchTerm(
        ""
      );
    } else {
      // Provider/service/location/offer search:
      // search across every category.
      setActiveCategory(
        "All"
      );

      setSearchTerm(
        submittedSearch
      );
    }

    setCurrentPage(
      1
    );

    // For a category search, show the selected category pill and the
    // service cards directly below it. For a normal text search, move
    // straight to the results.
    setTimeout(() => {
      const targetSection =
        matchedCategory
          ? categorySectionRef.current
          : serviceResultsRef.current;

      if (!targetSection) {
        return;
      }

      const navbarHeight =
        120;

      const scrollTop =
        targetSection
          .getBoundingClientRect()
          .top +
        window.pageYOffset -
        navbarHeight;

      window.scrollTo({
        top: Math.max(
          0,
          scrollTop
        ),
        behavior:
          "smooth",
      });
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
            onClick={
              handleSearchSubmit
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

          <section className="category-row">

            <button
              className={`category-pill ${
                activeCategory ===
                "All"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory(
                  "All"
                );

                // Clear any previous search/category selection so
                // All Categories can show every active service card.
                setSelectedCategories(
                  []
                );

                setSearchInput(
                  ""
                );

                setSearchTerm(
                  ""
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaThLarge />
              All Categories
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Beauty & Wellness"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Beauty & Wellness"
                    ? "All"
                    : "Beauty & Wellness"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaSpa />
              Beauty & Wellness
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Mehendi & Bridal"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Mehendi & Bridal"
                    ? "All"
                    : "Mehendi & Bridal"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaPaintBrush />
              Mehendi & Bridal
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Tailoring & Fashion"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Tailoring & Fashion"
                    ? "All"
                    : "Tailoring & Fashion"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaTshirt />
              Tailoring & Fashion
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Food & Catering"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Food & Catering"
                    ? "All"
                    : "Food & Catering"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaUtensils />
              Food & Catering
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Education & Tutoring"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Education & Tutoring"
                    ? "All"
                    : "Education & Tutoring"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaBook />
              Education & Tutoring
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Yoga & Fitness"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Yoga & Fitness"
                    ? "All"
                    : "Yoga & Fitness"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaDumbbell />
              Yoga & Fitness
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Home Services"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Home Services"
                    ? "All"
                    : "Home Services"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaHome />
              Home Services
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Arts & Crafts"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Arts & Crafts"
                    ? "All"
                    : "Arts & Crafts"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaPalette />
              Arts & Crafts
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Hospitality"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Hospitality"
                    ? "All"
                    : "Hospitality"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaHotel />
              Hospitality
            </button>


            <button
              className={`category-pill ${
                activeCategory ===
                "Others"
                  ? "active"
                  : ""
              }`}
              onClick={() => {
                setActiveCategory((currentCategory) =>
                  currentCategory === "Others"
                    ? "All"
                    : "Others"
                );

                setCurrentPage(
                  1
                );
              }}
            >
              <FaEllipsisH />
              Others
            </button>

          </section>

        </div>

      </div>


      {/* MAIN SECTION */}
      <section className="main-layout">


        {/* SIDEBAR */}
        <aside className="filters">

          <div className="filter-header">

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


          {/* CATEGORY + SUB CATEGORIES — MERGED */}
          <div className="filter-group">

            <h4
              onClick={() =>
                toggleSection("category")
              }
            >
              Category
              <FaChevronDown />
            </h4>

            {openSections.category && (
              <div className="merged-category-list">
                {[
                  "Beauty & Wellness",
                  "Mehendi & Bridal",
                  "Tailoring & Fashion",
                  "Food & Catering",
                  "Education & Tutoring",
                  "Yoga & Fitness",
                  "Home Services",
                  "Arts & Crafts",
                  "Hospitality",
                  "Others",
                ].map((cat) => {
                  const items = SUB_CATEGORY_MAP[cat] || [];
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
          <div className="filter-group">

            <h4 onClick={() => toggleSection("rating")}>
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
          <div className="filter-group">

            <h4 onClick={() => toggleSection("price")}>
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
                            } else if (range.value === "2000-2999") {
                              min = 2000;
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
          <div className="filter-group">

            <h4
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
                    : "Try another provider name, service, category, offer or location."}
                </p>

              </div>

            )}


          {!providersLoading &&
            !providersError && (

              <div
                className={`providers-grid ${
                  viewMode ===
                  "list"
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

                          <div className="status-left new">
                            🌱 New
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


                        {viewMode === "list" && (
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


                        <div className="card-wave"></div>


                        <div className="provider-hover-info">

                          <h4>
                            {
                              provider.title ||
                              provider.name
                            }
                          </h4>

                          <p>
                            ⭐{" "}
                            {
                              provider.rating
                            }{" "}
                            Rating
                          </p>

                          <p>
                            {
                              provider.reviews
                            }
                            + Reviews
                          </p>


                          <button
                            className="hover-profile-btn"
                            onClick={() =>
                              navigate(
                                `/provider-profile/${provider.provider_id}?service=${provider.service_id}`
                              )
                            }
                          >
                            View Profile
                          </button>

                        </div>


                        <div className="card-content">

                          <h3>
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


                          {viewMode === "list" && (

                            <div className="list-status-inline">

                              <span className="status-left new">
                                🌱 New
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
                            className="profile-btn"
                            onClick={() =>
                              navigate(
                                `/provider-profile/${provider.provider_id}?service=${provider.service_id}`
                              )
                            }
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
                {selectedViewProvider.category || "SERVICE"}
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
                {selectedViewProvider.experience != null && (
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