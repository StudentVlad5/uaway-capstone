import { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicNewsBySlug } from "@/helper/api/viewProductData";
import { SEO_URL } from "@/helper/CONST";
import SingleNewsClient from "@/components/ClientNews/SingleNewsClient";
import { INews } from "@/helper/types/news";

type Props = {
  params: Promise<{ locale: string; slug: string }>;
};

// Динамічні метадані
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, locale } = await props.params;

  let article: INews | null = null;

  try {
    article = await getPublicNewsBySlug(slug);
  } catch (error) {
    console.error("Backend error:", error);
    throw new Error("Failed to fetch news");
  }

  if (!article || !article.title) {
    notFound();
  }

  const lang = locale as keyof typeof article.title;
  const title = article.title[lang] || article.title.en;
  const description =
    article.shortDescription[lang] || article.shortDescription.en;

  return {
    title: `${title} | Ukrainians in Europe`,
    description: description.substring(0, 160),
    openGraph: {
      title,
      description,
      url: `${SEO_URL}${locale}/news/${slug}`,
      siteName: "Ukrainians in Europe",
      images: [{ url: article.imageUrl, width: 1200, height: 630 }],
      locale: locale === "uk" ? "uk_UA" : locale === "nl" ? "nl_NL" : "en_US",
      type: "article",
    },
    alternates: {
      canonical: `${SEO_URL}${locale}/news/${slug}`,
      languages: {
        uk: `${SEO_URL}uk/news/${slug}`,
        en: `${SEO_URL}en/news/${slug}`,
        nl: `${SEO_URL}nl/news/${slug}`,
        de: `${SEO_URL}de/news/${slug}`,
      },
    },
  };
}

export default async function SingleNewsPage(props: Props) {
  const { slug, locale } = await props.params;
  let article: INews | null = null;

  try {
    article = await getPublicNewsBySlug(slug);
  } catch (error) {
    console.error("Backend error:", error);
    throw new Error("Failed to fetch news");
  }

  if (!article || !article.title) {
    notFound();
  }

  const lang = locale as keyof typeof article.title;

  // JSON-LD для Google NewsArticle
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title[lang] || article.title.en,
    description: article.shortDescription[lang] || article.shortDescription.en,
    image: [article.imageUrl],
    datePublished: article.date,
    author: {
      "@type": "Organization",
      name: "Ukrainians in Europe",
      url: SEO_URL,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SingleNewsClient article={article} />
    </>
  );
}
