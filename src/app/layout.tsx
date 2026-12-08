import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { GeistSans } from "geist/font/sans";
import type { ReactNode } from "react";
import { homeDescription, resolveSiteOrigin } from "../lib/site-metadata";
import { SiteNavigation } from "@/components/site-navigation";
import { searchVerification } from "@/lib/optional-integrations";
import "./globals.css";

const origin = resolveSiteOrigin(process.env.SITE_URL);

export const metadata: Metadata = {
  title: { default: "FileKit", template: "%s | FileKit" },
  description: homeDescription,
  robots: origin ? undefined : { index: false, follow: false },
  verification: origin ? searchVerification() : undefined,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>
        <a className="skip-link" href="#main-content">Skip to content</a>
        <SiteNavigation />
        <main id="main-content" className="container main-content" tabIndex={-1}>{children}</main>
        <footer className="site-footer">
          <div className="container footer-content">
            <span>© {new Date().getFullYear()} FileKit</span>
            <nav className="flex flex-wrap gap-x-4 gap-y-2" aria-label="Footer navigation">
              <Link href="/all-tools/">All tools</Link>
              <Link href="/pdf-tools/">PDF tools</Link>
              <Link href="/image-tools/">Image tools</Link>
              <Link href="/about/">About</Link>
              <Link href="/contact/">Contact</Link>
              <Link href="/privacy-policy/">Privacy</Link>
              <Link href="/terms/">Terms</Link>
              <Link href="/cookie-policy/">Cookies</Link>
            </nav>
            <span><ShieldCheck size={16} aria-hidden="true" /> Files are processed on your device</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
