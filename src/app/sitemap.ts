import type { MetadataRoute } from "next";
import { buildSiteOrigin, publishedPaths } from "../lib/site-metadata";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = buildSiteOrigin();
  return origin ? publishedPaths.map((path) => ({ url: new URL(path, origin).href })) : [];
}
