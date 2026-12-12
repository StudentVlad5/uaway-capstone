import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Navbar from "@/components/Header/Navbar";
import { GoogleAnalytics } from "@next/third-parties/google";
import "@/app/globals.css";

// 1. Import ReactNode for typing children
import { ReactNode } from "react";
import { Footer } from "@/components/Footer/Footer";
import { SEO_URL } from "@/helper/CONST";
import ProjectPopUp from "@/components/ProjectStatus/ProjectPopUp";

// 2. Define the prop types
type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const { locale } = await params;

  const titles: Record<string, string> = {
    uk: "Українська спільнота в Європі | Маркетплейс",
    en: "Ukrainian Community in Europe | Marketplace",
    nl: "Oekraïense gemeenschap in Europa | Marktplaats",
    de: "Ukrainische Community in Europa | Marktplatz",
  };

  const descriptions: Record<string, string> = {
    uk: "Новини, майстри, події, сервіси та товари для українців у Європі.",
    en: "News, specialists, events, services and marketplace for Ukrainians in Europe.",
    nl: "Nieuws, specialisten, evenementen en diensten voor Oekraïners in Europa.",
    de: "Nachrichten, Spezialisten, Events und Services für Ukrainer in Europa.",
  };

  return {
    title: titles[locale],
    description: descriptions[locale],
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
      },
    },
    openGraph: {
      title: titles[locale],
      description: descriptions[locale],
      url: `${SEO_URL}${locale}`,
      siteName: "Ukrainian Community",
      locale,
      type: "website",
    },
  };
}
// 3. Apply types to props
export default async function LocaleLayout({ children, params }: Props) {
  // 4. Access 'locale' directly. 'await' is not needed for params.
  const { locale } = await params;
  let messages;

  try {
    messages = await getMessages({ locale });
  } catch (error) {
    console.error("i18n error:", error);
    notFound();
  }

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-gray-50 text-gray-900 flex justify-center flex-col">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Navbar locale={locale} />
          <main className="pt-20">{children}</main>
          <Footer />
          <ProjectPopUp />
        </NextIntlClientProvider>
      </body>
      <GoogleAnalytics gaId="G-1L8X31Q6VX" />
    </html>
  );
}
