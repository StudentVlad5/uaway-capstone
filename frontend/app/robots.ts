import { SEO_URL } from "@/helper/CONST";
import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/*/profile/", "/*/login", "/*/register", "/_next/", "/api/"],
    },
    sitemap: `${SEO_URL}sitemap.xml`,
  };
}
