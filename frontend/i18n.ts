import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";

import uk from "./messages/uk.json";
import nl from "./messages/nl.json";
import de from "./messages/de.json";
import en from "./messages/en.json";
import pl from "./messages/pl.json";

type Messages = typeof uk;

export const locales = ["uk", "nl", "de", "en", "pl"] as const;
export const defaultLocale = "uk";

const messagesMap: Record<string, Messages> = { uk, nl, de, en, pl };

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const finalLocale =
    requested && locales.includes(requested as (typeof locales)[number])
      ? requested
      : defaultLocale;

  if (!messagesMap[finalLocale]) {
    notFound();
  }

  return {
    locale: finalLocale,
    messages: messagesMap[finalLocale],
  };
});
