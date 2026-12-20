import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/sharing/build-share-url";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/records",
        "/settings",
        "/onboarding",
        "/api/",
        "/auth/",
        "/forgot-password",
        "/reset-password",
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
