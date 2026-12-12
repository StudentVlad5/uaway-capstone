import { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getPublicProductssWithLimits } from "@/helper/api/getPublicData";
import { SEO_URL } from "@/helper/CONST";
import ProductsList from "@/components/ClientsProducts/ProductsList";
import { IProduct } from "@/helper/types/product";

type Props = {
  params: Promise<{ locale: string }> | { locale: string };
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const locale = params.locale || "uk";
  const t = await getTranslations({ locale, namespace: "products" });

  // Отримуємо дані для лічильника
  const res = await getPublicProductssWithLimits({ limit: 1 });
  const count = res?.pagination?.total || 0;

  const baseUrl = `${SEO_URL}${locale}/products`;

  return {
    title: `${t("metadata_title")} (${count}) | Ukrainians in NL`,
    description: t("metadata_description"),
    openGraph: {
      title: t("metadata_title"),
      description: t("metadata_description"),
      images: [{ url: "/images/products-og.jpg", width: 1200, height: 630 }],
      type: "website",
      url: baseUrl,
    },
    alternates: {
      canonical: baseUrl,
      languages: {
        uk: `${SEO_URL}uk/products`,
        en: `${SEO_URL}en/products`,
        nl: `${SEO_URL}nl/products`,
        de: `${SEO_URL}de/products`,
      },
    },
  };
}

export default async function ProductsPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "nav" });

  // Отримуємо перші 20 товарів для розмітки ItemList
  const res = await getPublicProductssWithLimits({ limit: 20, page: 1 });
  const products: IProduct[] = res?.data || [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Marketplace in Europe",
    itemListElement: products.map((product, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Product",
        name: product.title[locale] || product.title.en,
        image: product.images?.[0],
        description: product.description?.[locale]?.substring(0, 100),
        offers: {
          "@type": "Offer",
          price: product.price,
          priceCurrency: "EUR",
          availability: "https://schema.org/InStock",
        },
        url: `${SEO_URL}${locale}/products/${product._id}`,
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
        name: t("products") || "Marketplace",
        item: `${SEO_URL}${locale}/products`,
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
      <ProductsList />
    </>
  );
}
