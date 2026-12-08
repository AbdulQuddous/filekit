import type { MetadataRoute } from "next";
import { buildSiteOrigin } from "../lib/site-metadata";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const origin = buildSiteOrigin();
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: origin ? new URL("/sitemap.xml", origin).href : undefined,
  };
}
