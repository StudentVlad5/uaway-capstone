import { Metadata } from "next";
import { getPublicProductsById } from "@/helper/api/getPublicData";
import {
  SingleProductClient,
  IProductFull,
} from "@/components/ClientsProducts/SingleProductClient";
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
  let product = null;

  try {
    product = await getPublicProductsById<IProductFull>(id);
  } catch (error) {
    console.error("SEO metadata fetch error:", error);
    return { title: "Product | Ukrainians in NL" };
  }

  if (!product) return notFound();

  const title = product.title[locale] || product.title.en || product.title.uk;
  const description =
    product.description[locale] || product.description.en || "";
  const image = product.images?.[0] || "/images/no-photo-available-icon.jpg";

  return {
    title: `${title} — €${product.price} | Marketplace NL`,
    description: description.substring(0, 160),
    openGraph: {
      title: `${title} | €${product.price}`,
      description: description.substring(0, 160),
      url: `${SEO_URL}${locale}/products/${id}`,
      siteName: "Ukrainians in Europe",
      images: [{ url: image, width: 1200, height: 630, alt: title }],
      locale: locale === "uk" ? "uk_UA" : "en_US",
      type: "article",
    },
    alternates: {
      canonical: `${SEO_URL}${locale}/products/${id}`,
      languages: {
        uk: `${SEO_URL}uk/products/${id}`,
        en: `${SEO_URL}en/products/${id}`,
        nl: `${SEO_URL}nl/products/${id}`,
        de: `${SEO_URL}de/products/${id}`,
      },
    },
  };
}

export default async function SingleProductPage(props: Props) {
  const { id, locale } = await props.params;
  const product = await getPublicProductsById<IProductFull>(id);
  const t = await getTranslations({ locale, namespace: "nav" });

  if (!product) notFound();

  const title = product.title[locale] || product.title.en;
  const description = product.description[locale] || product.description.en;

  // JSON-LD для Google Shopping (Product)
  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: title,
    image: product.images,
    description: description,
    offers: {
      "@type": "Offer",
      url: `${SEO_URL}${locale}/products/${id}`,
      priceCurrency: "EUR",
      price: product.price,
      availability: "https://schema.org/InStock",
      itemCondition:
        product.condition === "new"
          ? "https://schema.org/NewCondition"
          : "https://schema.org/UsedCondition",
    },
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
        name: t("products") || "Marketplace",
        item: `${SEO_URL}${locale}/products`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: title,
        item: `${SEO_URL}${locale}/products/${id}`,
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <SingleProductClient initialProduct={product} />
    </>
  );
}
