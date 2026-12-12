import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getPublicSpecialists } from "@/helper/api/getPublicData";
import { SEO_URL } from "@/helper/CONST";
import MastersList from "@/components/ClientMasters/MastersList";
import { ISpecialist } from "@/helper/types/specialist";

type Props = {
  params: Promise<{ locale: string }> | { locale: string };
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const locale = params.locale || "uk";
  const t = await getTranslations({ locale, namespace: "specialists" });

  // Отримуємо першу порцію даних для динамічного заголовку (кількість)
  const res = await getPublicSpecialists({ limit: 1 });
  const count = res?.pagination?.total || 0;

  return {
    title: `${t("metadata_title")} (${count}) | Ukrainians in NL`,
    description: t("metadata_description"),
    openGraph: {
      title: t("metadata_title"),
      description: t("metadata_description"),
      images: [{ url: "/images/masters-og.jpg", width: 1200, height: 630 }],
      type: "website",
    },
    alternates: {
      canonical: `${SEO_URL}${locale}/masters`,
      languages: {
        uk: `${SEO_URL}uk/masters`,
        en: `${SEO_URL}en/masters`,
        nl: `${SEO_URL}nl/masters`,
        de: `${SEO_URL}de/masters`,
      },
    },
  };
}

export default async function MastersPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });
  // Початкове отримання даних для JSON-LD (перші 20 майстрів)
  const res = await getPublicSpecialists({ limit: 20 });
  const specialists = res?.data || [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Specialists and Masters in Europe",
    itemListElement: specialists.map((m: ISpecialist, index: number) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Person",
        name: m.name[locale as keyof typeof m.name] || m.name.en,
        jobTitle:
          m.specialty[locale as keyof typeof m.specialty] || m.specialty.en,
        image: m.imageUrl,
        url: `${SEO_URL}${locale}/masters/${m._id}`,
      },
    })),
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
      <MastersList />
    </>
  );
}
