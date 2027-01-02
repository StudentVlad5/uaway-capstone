import { cache } from "react";
import { Metadata } from "next";
import { getPublicActiveEvents } from "@/helper/api/getPublicData";
import EventList from "@/components/ClientEvents/EventList";
import { getTranslations } from "next-intl/server";
import { SEO_URL } from "@/helper/CONST";

type Props = {
  params: Promise<{ locale: string }> | { locale: string };
};

const getInitialEvents = cache(async () => {
  return getPublicActiveEvents({
    page: 1,
    limit: 100,
    filter: "active",
  });
});

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const locale = params.locale || "uk";
  const t = await getTranslations({ locale, namespace: "events" });
  const res = await getInitialEvents();
  const events = res.data;
  const count = res.pagination?.total ?? events.length;

  const firstEventImage =
    events[0]?.parentEvent?.images?.[0] || "/no-photo-available-icon.jpg";

  // Вибираємо базовий URL залежно від мови для Canonical
  const baseUrl = `${SEO_URL}${locale}/events`;

  return {
    title: `${t("metadata_title")} (${count})`,
    description: t("metadata_description"),
    openGraph: {
      title: t("metadata_title"),
      description: t("metadata_description"),
      locale:
        locale === "en"
          ? "en_US"
          : locale === "nl"
            ? "nl_NL"
            : locale === "de"
              ? "de_DE"
              : locale === "pl"
                ? "pl_PL"
                : "uk_UA",
      images: [
        {
          url: firstEventImage,
          width: 1200,
          height: 630,
          alt: t("metadata_title"),
        },
      ],
      type: "website",
    },
    alternates: {
      canonical: baseUrl,
      languages: {
        uk: `${SEO_URL}uk/events`,
        en: `${SEO_URL}en/events`,
        nl: `${SEO_URL}nl/events`,
        de: `${SEO_URL}de/events`,
        pl: `${SEO_URL}pl/events`,
      },
    },
  };
}

export default async function EventsPage(props: Props) {
  const { locale } = await props.params;
  const res = await getInitialEvents();
  const t = await getTranslations({ locale, namespace: "nav" });
  const events = res.data;
  const langKey = (locale === "uk" ? "uk" : locale) as
    | "uk"
    | "en"
    | "nl"
    | "de"
    | "pl";
  const validEventsForSeo = events.filter(
    (event) =>
      typeof event.startsAtUtc === "string" &&
      Number.isFinite(Date.parse(event.startsAtUtc)) &&
      typeof event.endsAtUtc === "string" &&
      Number.isFinite(Date.parse(event.endsAtUtc)),
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: validEventsForSeo.map((event, index) => {
      // Витягуємо переклад безпечно
      const title =
        event.parentEvent?.title[
          langKey as keyof typeof event.parentEvent.title
        ] || event.parentEvent?.title["en"];
      const description =
        event.parentEvent?.description[
          langKey as keyof typeof event.parentEvent.description
        ] || event.parentEvent?.description["en"];
      const image = event.parentEvent?.images?.[0] || "";

      return {
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Event",
          name: title,
          description: description,
          image: image,
          startDate: event.startsAtUtc,
          endDate: event.endsAtUtc,
          eventStatus: "https://schema.org/EventScheduled",
          eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
          inLanguage: locale,
          location: {
            "@type": "Place",
            city: event?.location?.city || "Amsterdam",
            address: {
              "@type": "PostalAddress",
              addressLocality: event?.location?.address || "Online",
            },
          },
          offers: {
            "@type": "Offer",
            price: event.price,
            priceCurrency: "EUR",
            availability: "https://schema.org/InStock",
            url: `${SEO_URL}${locale}/events/${event._id}`,
          },
        },
      };
    }),
  };
  const breadcrumbLd = {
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
        name: t("events") || t("metadata_title") || "Events",
        item: `${SEO_URL}${locale}/events`,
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <EventList events={events} />
    </>
  );
}
