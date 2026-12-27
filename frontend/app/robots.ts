import { SEO_URL } from "@/helper/CONST";
import { MetadataRoute } from "next";

const baseUrl = SEO_URL.replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/profile/",
        "/login",
        "/register",
        "/*/profile/",
        "/*/login",
        "/*/register",
        "/_next/",
        "/api/",
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
