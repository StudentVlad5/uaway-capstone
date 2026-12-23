import { Metadata } from "next";
import { getPublicSpecialistById } from "@/helper/api/getPublicData";
import SingleMasterClient from "@/components/ClientMasters/SingleMasterClient";
import { notFound } from "next/navigation";
import { SEO_URL } from "@/helper/CONST";
import { getTranslations } from "next-intl/server";

type Props = {
  params:
    | Promise<{ locale: string; id: string }>
    | { locale: string; id: string };
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { id, locale = "uk" } = await props.params;
  let master = null;

  try {
    master = await getPublicSpecialistById(id);
  } catch (error) {
    console.error("SEO metadata fetch error:", error);
    return { title: "Specialist | Ukrainians in NL" };
  }

  if (!master) return notFound();

  const lang = locale as keyof typeof master.name;
  const name = master.name[lang] || master.name.en || master.name.uk;
  const specialty = master.specialty[lang] || master.specialty.en;
  const description =
    master.description?.[lang] || master.description?.en || "";
  const image = master.imageUrl || "/images/no-photo-available-icon.jpg";

  return {
    title: `${name} — ${specialty} | Ukrainians in Europe`,
    description: description.substring(0, 160),
    openGraph: {
      title: `${name} | ${specialty}`,
      description: description.substring(0, 160),
      url: `${SEO_URL}${locale}/masters/${id}`,
      siteName: "Ukrainians in Europe",
      images: [{ url: image, width: 1200, height: 630, alt: name }],
      locale: locale === "uk" ? "uk_UA" : "en_US",
      type: "profile",
    },
    alternates: {
      canonical: `${SEO_URL}${locale}/masters/${id}`,
      languages: {
        uk: `${SEO_URL}uk/masters/${id}`,
        en: `${SEO_URL}en/masters/${id}`,
        nl: `${SEO_URL}nl/masters/${id}`,
        de: `${SEO_URL}de/masters/${id}`,
      },
    },
  };
}

export default async function SingleMasterPage(props: Props) {
  const { id, locale } = await props.params;
  const master = await getPublicSpecialistById(id);
  const t = await getTranslations({ locale, namespace: "nav" });
  if (!master) notFound();

  const lang = locale as keyof typeof master.name;

  const effectiveRating = Number(master.bayesianScore ?? master.rating ?? 0);
  const reviewsCount = Number(master.reviewsCount ?? 0);

  // JSON-LD для Google (ProfessionalService / Person)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: master.name[lang] || master.name.en,
    image: master.imageUrl,
    description: master.description?.[lang] || master.description?.en,
    address: {
      "@type": "PostalAddress",
      streetAddress: master.location?.address,
      addressLocality: master.location?.city || "Europe",
    },
    priceRange: master.minOrder ? `From €${master.minOrder}` : "On request",
    url: `${SEO_URL}${locale}/masters/${id}`,
    knowsLanguage: master.languages,
    ...(reviewsCount > 0 && effectiveRating > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(effectiveRating.toFixed(1)),
            reviewCount: reviewsCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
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
        name: t("masters") || "Masters",
        item: `${SEO_URL}${locale}/masters`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: master.name[lang] || master.name.en,
        item: `${SEO_URL}${locale}/masters/${id}`,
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
      <SingleMasterClient initialMaster={master} />
    </>
  );
}
