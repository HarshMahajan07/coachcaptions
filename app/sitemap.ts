import type { MetadataRoute } from "next";
import { TOOLS } from "@/lib/tools/catalog";

const BASE = "https://caption.ananth.cloud";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = ["/", "/editor"].map((path) => ({
    url: `${BASE}${path}`,
    lastModified: new Date("2026-12-03"),
    changeFrequency: "weekly" as const,
    priority: path === "/" ? 1 : 0.9,
  }));

  const toolRoutes = TOOLS.filter((t) => t.kind !== "editor").map((tool) => ({
    url: `${BASE}/tools/${tool.slug}`,
    lastModified: new Date("2026-12-03"),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...toolRoutes];
}
