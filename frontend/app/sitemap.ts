import { BASE_URL, SEO_URL } from "@/helper/CONST";
import { MetadataRoute } from "next";

const locales = ["uk", "en", "nl", "de", "pl"] as const;
const baseUrl = SEO_URL.replace(/\/$/, "");
const apiBaseUrl = BASE_URL.replace(/\/$/, "");

interface SitemapItem {
  id: string;
  lastModified?: string | Date;
}

interface SitemapData {
  news?: SitemapItem[];
  products?: SitemapItem[];
  specialists?: SitemapItem[];
  events?: SitemapItem[];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 1. Static pages across all 5 locales
  const staticPages = [
    "",
    "/events",
    "/masters",
    "/news",
    "/products",
    "/privacy",
  ];

  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = staticPages.flatMap((page) =>
    locales.map((locale) => ({
      url: `${baseUrl}/${locale}${page}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: page === "" ? 1.0 : 0.8,
    })),
  );

  try {
    const response = await fetch(`${apiBaseUrl}/sitemap-data`, {
      next: { revalidate: 3600 }, // 1 hour is usually enough for sitemaps
    });

    if (!response.ok) {
      throw new Error(`Backend failed: ${response.status}`);
    }

    const data: SitemapData = await response.json();

    // 2. Dynamic routes across all 5 locales
    const mapDynamic = (
      items: SitemapItem[] | undefined,
      path: string,
      priority: number,
    ): MetadataRoute.Sitemap => {
      if (!items || !Array.isArray(items)) return [];

      return items
        .filter((item) => Boolean(item?.id))
        .flatMap((item) => {
          const parsedDate = item.lastModified
            ? new Date(item.lastModified)
            : now;
          const lastModified = Number.isNaN(parsedDate.getTime())
            ? now
            : parsedDate;
          const safeId = encodeURIComponent(item.id);

          return locales.map((locale) => ({
            url: `${baseUrl}/${locale}/${path}/${safeId}`,
            lastModified,
            changeFrequency: "weekly" as const,
            priority,
          }));
        });
    };

    const dynamicRoutes: MetadataRoute.Sitemap = [
      ...mapDynamic(data.news, "news", 0.7),
      ...mapDynamic(data.products, "products", 0.6),
      ...mapDynamic(data.specialists, "masters", 0.6),
      ...mapDynamic(data.events, "events", 0.7),
    ];

    return [...staticRoutes, ...dynamicRoutes];
  } catch (error) {
    console.error("SITEMAP ERROR:", error);
    // Keep static pages indexed even if backend is temporarily unreachable
    return staticRoutes;
  }
}
