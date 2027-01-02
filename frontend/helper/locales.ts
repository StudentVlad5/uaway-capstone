import { enUS, uk, nl, de, pl } from "date-fns/locale";

export const dateFnsLocaleMap = {
  uk,
  en: enUS,
  nl,
  de,
  pl,
} as const;

export const openGraphLocaleMap = {
  uk: "uk_UA",
  en: "en_US",
  nl: "nl_NL",
  de: "de_DE",
  pl: "pl_PL",
} as const;
