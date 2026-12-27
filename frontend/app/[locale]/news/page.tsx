import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SEO_URL } from "@/helper/CONST";
import { getPublicNews } from "@/helper/api/viewProductData";
import { INews } from "@/helper/types/news";
import NewsList from "@/components/ClientNews/NewsList";

type Props = {
  params: Promise<{ locale: string }>;
};

// Типізація для ключів мов
type LanguageKey = "uk" | "en" | "nl" | "de";

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params;
  const currentLocale = (locale || "uk") as LanguageKey;
  const t = await getTranslations({ locale: currentLocale, namespace: "news" });

  const res = await getPublicNews(1, 100);
  const news: INews[] = Array.isArray(res) ? res : (res?.news ?? []);
  const count = res?.totalNews || news.length;

  const firstNewsImage = news[0]?.imageUrl || "/no-photo-available-icon.jpg";

  const baseUrl = `${SEO_URL}${currentLocale}/news`;

  return {
    title: `${t("metadata_title")} (${count})`,
    description: t("metadata_description"),
    openGraph: {
      title: t("metadata_title"),
      description: t("metadata_description"),
      locale:
        currentLocale === "en"
          ? "en_US"
          : currentLocale === "nl"
            ? "nl_NL"
            : currentLocale === "de"
              ? "de_DE"
              : "uk_UA",
      images: [
        {
          url: firstNewsImage,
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
        uk: `${SEO_URL}uk/news`,
        en: `${SEO_URL}en/news`,
        nl: `${SEO_URL}nl/news`,
        de: `${SEO_URL}de/news`,
      },
    },
  };
}

export default async function NewsPage(props: Props) {
  const { locale } = await props.params;
  const langKey = (locale || "uk") as LanguageKey;

  const res = await getPublicNews(1, 10);
  const initialNews: INews[] = Array.isArray(res) ? res : (res?.news ?? []);
  const totalItems = res?.totalNews || initialNews.length;

  // JSON-LD для списку новин (ItemList)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    numberOfItems: totalItems,
    itemListElement: initialNews.map((item, index) => {
      // Безпечне отримання перекладів
      const title = item.title[langKey] || item.title["en"];
      const description =
        item.shortDescription[langKey] || item.shortDescription["en"];

      return {
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "NewsArticle",
          headline: title,
          description: description,
          image: item.imageUrl,
          datePublished: item.date,
          url: `${SEO_URL}${locale}/news/${item.slug}`,
          author: {
            "@type": "Organization",
            name: "Ukrainians in Europe",
          },
        },
      };
    }),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <NewsList initialNews={initialNews} totalItems={totalItems} />
    </>
  );
}
