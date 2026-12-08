import Link from "next/link";
import Image from "next/image";
import { Menu, Search } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";

const links = [
  ["/", "Home"],
  ["/all-tools/", "All tools"],
  ["/image-tools/", "Image tools"],
  ["/pdf-tools/", "PDF tools"],
  ["/document-tools/", "Document tools"],
  ["/converters/", "Converters"],
  ["/blog/", "Blog"],
];

export function SiteNavigation() {
  return (
    <header className="site-header">
      <div className="container header-content">
        <Link className="brand" href="/">
          <Image src="/icon.svg" unoptimized width={36} height={36} alt="" />
          FileKit
        </Link>
        <nav aria-label="Main navigation" className="desktop-nav">
          {links.map(([href, name]) => <Link href={href} key={href}>{name}</Link>)}
        </nav>
        <div className="flex items-center gap-2">
          <Link className="icon-button" href="/all-tools/#tool-search" aria-label="Search tools"><Search size={19} aria-hidden="true" /></Link>
          <ThemeToggle />
          <details className="mobile-nav">
            <summary className="icon-button" aria-label="Navigation menu"><Menu size={21} aria-hidden="true" /></summary>
            <nav aria-label="Mobile navigation">
              {links.map(([href, name]) => <a href={href} key={href}>{name}</a>)}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
