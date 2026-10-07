// Shared category data, single source of truth for both the Explore page
// and the Header search dropdown.
//
// CATEGORY_MAP holds every category_id -> display name, including both the
// top-level categories (ids 1-11) and the more specific subcategories
// (e.g. "Bridal Makeup", "Yoga Trainer") that some providers are tagged
// with instead of/alongside a main category.
//
// MAIN_CATEGORIES is the subset of CATEGORY_MAP values that count as a
// top-level category. Anything in CATEGORY_MAP that is NOT in
// MAIN_CATEGORIES is treated as a subcategory.

export const CATEGORY_MAP = {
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

export const MAIN_CATEGORIES = [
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

// Every CATEGORY_MAP entry that is not a main category is a subcategory.
export const SUBCATEGORIES = Object.values(CATEGORY_MAP).filter(
  (name) => !MAIN_CATEGORIES.includes(name)
);