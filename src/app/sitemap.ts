import type { MetadataRoute } from "next";
import { publishedPaths, resolveSiteOrigin } from "../lib/site-metadata";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = resolveSiteOrigin(process.env.SITE_URL);
  return origin ? publishedPaths.map((path) => ({ url: new URL(path, origin).href })) : [];
}
