export const navMenu = [
  { key: "home", path: "/" },
  { key: "news", path: "news" },
  { key: "events", path: "events" },
  { key: "products", path: "products" },
  { key: "masters", path: "masters" },
  { key: "profile", path: "profile" },
];

export const SPECIALIST_LANGUAGES = [
  "uk",
  "en",
  "nl",
  "de",
  "pl",
  "ru",
  "fr",
  "tr",
  "ar",
];

const IS_SERVER = typeof window === "undefined";

export const BASE_URL = IS_SERVER
  ? process.env.INTERNAL_API_URL || "http://backend:3030/api"
  : process.env.NEXT_PUBLIC_API_URL || "http://localhost:3030/api";

export const SEO_URL =
  (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "") + "/";

export const container = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.06,
    },
  },
};

export const it = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0 },
};
