import type { Metadata } from "next";
import { categoryIds, toolIds, toolPath } from "./tool-catalog.ts";
import { guides } from "./guides.ts";

export const shareImage = { path: "/share-image.png", width: 1200, height: 630, alt: "FileKit — PDF and image tools" };
export const homeDescription = "Convert, merge, and split PDFs or work with images in your browser. FileKit processes files on your device.";
export const legacyToolIds = ["pdf-to-word", "merge-pdf", "split-pdf", "images-to-pdf", "pdf-to-png", "compress-image"] as const;

export const publishedPaths = ["/", "/all-tools/", "/about/", "/blog/", ...categoryIds.map((id) => `/${id}/`),
  ...toolIds.map(toolPath), ...guides.map(({ slug }) => `/blog/${slug}/`)];

export function resolveSiteOrigin(value: string | undefined) {
  const configured = value?.trim();
  if (!configured) return undefined;
  const url = URL.parse(configured);
  if (!url || url.protocol !== "https:" || url.href !== `${url.origin}/` ||
      /(?:^|\.)pages\.dev\.?$/.test(url.hostname)) {
    throw new Error("SITE_URL must be an HTTPS origin on the confirmed public domain, without credentials, path, query, or fragment. Leave it unset for pages.dev.");
  }
  return url.origin;
}

export function buildSiteOrigin(env: Readonly<Record<string, string | undefined>> = process.env) {
  if (env.CF_PAGES === "1" && env.CF_PAGES_BRANCH !== "main") return undefined;
  return resolveSiteOrigin(env.SITE_URL);
}

export function pageMetadata(path: string, title: string, description: string): Metadata {
  const origin = buildSiteOrigin();
  const absoluteUrl = origin ? new URL(path, origin).href : undefined;
  const image = origin ? {
    url: new URL(shareImage.path, origin).href,
    width: shareImage.width,
    height: shareImage.height,
    alt: shareImage.alt,
  } : undefined;
  const socialTitle = path === "/" ? title : `${title} | FileKit`;
  return {
    title: path === "/" ? { absolute: title } : title,
    description,
    alternates: absoluteUrl ? { canonical: absoluteUrl } : undefined,
    openGraph: {
      type: "website", siteName: "FileKit", title: socialTitle, description, url: absoluteUrl,
      images: image ? [image] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: socialTitle,
      description,
      images: image ? [image] : undefined,
    },
  };
}
