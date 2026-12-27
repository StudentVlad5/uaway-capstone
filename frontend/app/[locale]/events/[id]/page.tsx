import { Metadata } from "next";
import { getPublicActiveEventsById } from "@/helper/api/getPublicData";
import SingleEventClient from "@/components/ClientEvents/SingleEventClient";
import { notFound } from "next/navigation";
import { SEO_URL } from "@/helper/CONST";
import { getTranslations } from "next-intl/server";

type Props = {
  params:
    | Promise<{ locale: string; id: string }>
    | { locale: string; id: string };
};

// 1. Динамічні метадані для конкретного івенту
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { id, locale = "uk" } = await props.params;
  let res = null;
  try {
    res = await getPublicActiveEventsById(id);
  } catch (error) {
    console.error("Backend error:", error);
    throw new Error("errorLoading");
  }

  if (!res || !res?.data?.parentEvent?.title) {
    notFound();
  }
  const event = res?.data;
  if (!event || !event.parentEvent?.title) {
    notFound();
  }
  const lang = locale as keyof typeof event.parentEvent.title;
  const title = event.parentEvent.title[lang] || event.parentEvent.title.en;
  const description =
    event.parentEvent.description[lang] || event.parentEvent.description.en;
  const image = event.parentEvent.images?.[0] || "/no-photo-available-icon.jpg";

  return {
    title: `${title} | Ukrainians in Europe`,
    description: description.substring(0, 160),
    openGraph: {
      title,
      description,
      url: `${SEO_URL}${locale}/events/${id}`,
      siteName: "Ukrainians in Europe",
      images: [{ url: image, width: 1200, height: 630 }],
      locale:
        locale === "uk"
          ? "uk_UA"
          : locale === "nl"
            ? "nl_NL"
            : locale === "de"
              ? "de_DE"
              : locale === "pl"
                ? "pl_PL"
                : "en_US",
      type: "article",
    },
    alternates: {
      canonical: `${SEO_URL}${locale}/events/${id}`,
      languages: {
        uk: `${SEO_URL}uk/events/${id}`,
        en: `${SEO_URL}en/events/${id}`,
        nl: `${SEO_URL}nl/events/${id}`,
        de: `${SEO_URL}de/events/${id}`,
        pl: `${SEO_URL}pl/events/${id}`,
      },
    },
  };
}

// 2. Основний компонент (Серверний)
export default async function SingleEventPage(props: Props) {
  const { id, locale } = await props.params;
  let res = null;

  try {
    res = await getPublicActiveEventsById(id);
  } catch (error) {
    console.error("Backend error:", error);
    // throw new Error("errorLoading");
  }

  // Обробляємо випадок, якщо даних немає
  const event = res?.data;

  if (!event || !event.parentEvent) {
    notFound();
  }

  const lang = locale as keyof typeof event.parentEvent.title;
  const t = await getTranslations({ locale, namespace: "nav" });
  // JSON-LD для Google Events
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: event.parentEvent.title[lang] || event.parentEvent.title.en,
    description:
      event.parentEvent.description[lang] || event.parentEvent.description.en,
    image: event.parentEvent.images,
    startDate: `${event.date.split("T")[0]}T${event.time}:00`,
    // Автоматично додаємо годину до часу завершення
    endDate: `${event.date.split("T")[0]}T${String(Number(event.time.split(":")[0]) + 1).padStart(2, "0")}:${event.time.split(":")[1]}:00`,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode:
      event.type === "online"
        ? "https://schema.org/OnlineEventAttendanceMode"
        : "https://schema.org/OfflineEventAttendanceMode",
    location:
      event.type === "online"
        ? {
            "@type": "VirtualLocation",
            url: `${SEO_URL}${locale}/events/${id}`,
          }
        : {
            "@type": "Place",
            name: event.location?.address || "Ukrainians Center",
            address: {
              "@type": "PostalAddress",
              streetAddress: event.location?.address,
              addressLocality: event.location?.city || "Amsterdam",
            },
          },
    performer: event.specialist
      ? {
          "@type": "Person",
          name: event.specialist.name[lang] || event.specialist.name.en,
          jobTitle:
            event.specialist.specialty[lang] || event.specialist.specialty.en,
          image: event.specialist.imageUrl,
        }
      : undefined,
    offers: {
      "@type": "Offer",
      price: event.price,
      priceCurrency: "EUR",
      availability:
        event.vacancies > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/SoldOut",
      url: `${SEO_URL}${locale}/events/${id}`,
      validFrom: new Date().toISOString(),
    },
    organizer: {
      "@type": "Organization",
      name: "Ukrainians in Europe",
      url: SEO_URL,
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: t("home") || "Home",
        item: `${SEO_URL}${locale}`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: t("events") || "Events",
        item: `${SEO_URL}${locale}/events`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: event.parentEvent.title[lang],
        item: `${SEO_URL}${locale}/events/${id}`,
      },
    ],
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <SingleEventClient initialEvent={event} id={id} />
    </>
  );
}
