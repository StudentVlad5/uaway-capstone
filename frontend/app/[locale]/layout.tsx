import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ReactNode } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";

import Navbar from "@/components/Header/Navbar";
import { Footer } from "@/components/Footer/Footer";
import ProjectPopUp from "@/components/ProjectStatus/ProjectPopUp";
import { SEO_URL } from "@/helper/CONST";
import "@/app/globals.css";

const SUPPORTED_LOCALES = ["uk", "en", "nl", "de", "pl"] as const;

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  const titles: Record<string, string> = {
    uk: "Українська спільнота в Європі | Маркетплейс",
    en: "Ukrainian Community in Europe | Marketplace",
    nl: "Oekraïense gemeenschap in Europa | Marktplaats",
    de: "Ukrainische Community in Europa | Marktplatz",
    pl: "Ukraińska społeczność w Europie | Marketplace",
  };

  const descriptions: Record<string, string> = {
    uk: "Новини, майстри, події, сервіси та товари для українців у Європі.",
    en: "News, specialists, events, services and marketplace for Ukrainians in Europe.",
    nl: "Nieuws, specialisten, evenementen en diensten voor Oekraïners in Europa.",
    de: "Nachrichten, Spezialisten, Events und Services für Ukrainer in Europa.",
    pl: "Aktualności, specjaliści, wydarzenia, usługi i produkty dla Ukraińców w Europie.",
  };

  const currentTitle = titles[locale] || titles.en;
  const currentDescription = descriptions[locale] || descriptions.en;

  return {
    title: currentTitle,
    description: currentDescription,
    verification: {
      google: "-b9MuQhyHM6QRm4xk26EY_i-k20fpv4ZX7mKBTOpmSs",
    },
    alternates: {
      canonical: `${SEO_URL}${locale}`,
      languages: {
        uk: `${SEO_URL}uk`,
        en: `${SEO_URL}en`,
        nl: `${SEO_URL}nl`,
        de: `${SEO_URL}de`,
        pl: `${SEO_URL}pl`,
      },
    },
    openGraph: {
      title: currentTitle,
      description: currentDescription,
      url: `${SEO_URL}${locale}`,
      siteName: "Ukrainian Community",
      locale,
      type: "website",
    },
  };
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params;

  if (
    !SUPPORTED_LOCALES.includes(locale as (typeof SUPPORTED_LOCALES)[number])
  ) {
    notFound();
  }

  setRequestLocale(locale);

  let messages;
  try {
    messages = await getMessages({ locale });
  } catch (error) {
    console.error("i18n error:", error);
    notFound();
  }

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-gray-50 text-gray-900 flex flex-col">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Navbar locale={locale} />
          <main className="pt-20 flex-1">{children}</main>
          <Footer />
          <ProjectPopUp />
        </NextIntlClientProvider>
        <GoogleAnalytics gaId="G-1L8X31Q6VX" />
      </body>
    </html>
  );
}
