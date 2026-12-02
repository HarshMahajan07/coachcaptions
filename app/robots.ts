import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/self-test"],
    },
    sitemap: "https://caption.ananth.cloud/sitemap.xml",
  };
}
