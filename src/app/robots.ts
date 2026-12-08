import type { MetadataRoute } from "next";
import { resolveSiteOrigin } from "../lib/site-metadata";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const origin = resolveSiteOrigin(process.env.SITE_URL);
  if (!origin) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/" }, sitemap: new URL("/sitemap.xml", origin).href };
}
