import { BASE_URL, SEO_URL } from "@/helper/CONST";
import { MetadataRoute } from "next";

const locales = ["uk", "en", "nl", "de"]; // Додайте ваші мови
interface SitemapItem {
  id: string;
  lastModified: string | Date;
}

interface SitemapData {
  news: SitemapItem[];
  products: SitemapItem[];
  specialists: SitemapItem[];
  events: SitemapItem[];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  try {
    const response = await fetch(`${BASE_URL}/sitemap-data`, {
      next: { revalidate: 60 }, // Кешувати мінімум на хвилину
    });

    if (!response.ok) {
      throw new Error(`Backend failed: ${response.status}`);
    }

    const data: SitemapData = await response.json();
    // 1. СТАТИЧНІ СТОРІНКИ
    const staticPages = [
      "",
      "/events",
      "/masters",
      "/news",
      "/products",
      "/privacy",
    ];
    const staticRoutes = staticPages.flatMap((page) =>
      locales.map((locale) => ({
        url: `${SEO_URL}${locale}${page}`,
        lastModified: new Date(),
        changeFrequency: "daily" as const,
        priority: page === "" ? 1.0 : 0.8,
      })),
    );
    // 2. Динамічні маршрути
    // Створюємо функцію-помічник для мапінгу
    const mapDynamic = (
      items: SitemapItem[],
      path: string,
      priority: number,
    ) => {
      if (!items || !Array.isArray(items)) return [];

      return items.flatMap((item) =>
        locales.map((locale) => ({
          url: `${SEO_URL}${locale}/${path}/${item.id}`,
          lastModified: new Date(item.lastModified),
          changeFrequency: "weekly" as const,
          priority,
        })),
      );
    };

    const dynamicRoutes = [
      ...mapDynamic(data.news, "news", 0.7),
      ...mapDynamic(data.products, "products", 0.6),
      ...mapDynamic(data.specialists, "masters", 0.6),
      ...mapDynamic(data.events, "events", 0.7),
    ];

    return [...staticRoutes, ...dynamicRoutes];
  } catch (error) {
    console.error("SITEMAP ERROR:", error);
    // Якщо бекенд впав, повертаємо хоча б статику
    return [];
  }
}
