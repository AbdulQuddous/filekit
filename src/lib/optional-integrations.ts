import type { Metadata } from "next";

export function guideAdFrame(value: string | undefined) {
  const url = value ? URL.parse(value) : null;
  if (!url || url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return undefined;
  return url.href;
}

export function searchVerification(): Metadata["verification"] {
  const token = (value: string | undefined) => value && /^[A-Za-z0-9_-]{4,150}$/.test(value) ? value : undefined;
  const google = token(process.env.GOOGLE_SITE_VERIFICATION);
  const bing = token(process.env.BING_SITE_VERIFICATION);
  return google || bing ? { google, other: bing ? { "msvalidate.01": bing } : undefined } : undefined;
}
