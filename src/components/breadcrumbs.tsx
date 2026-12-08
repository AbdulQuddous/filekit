import Link from "next/link";
import { categories, type CategoryId } from "../lib/tool-catalog";
import { resolveSiteOrigin } from "../lib/site-metadata";

export function Breadcrumbs({ category, current, parent, path }: {
  category?: CategoryId; current: string; parent?: { title: string; href: string }; path?: string;
}) {
  const middle = category ? { title: categories[category].title, href: `/${category}/` } : parent;
  const ancestors = [{ title: "Home", href: "/" }, ...(middle ? [middle] : [])];
  const origin = resolveSiteOrigin(process.env.SITE_URL);
  const data = origin && path ? {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [...ancestors, { title: current, href: path }].map(({ title, href }, index) => ({
      "@type": "ListItem", position: index + 1, name: title, item: new URL(href, origin).href,
    })),
  } : undefined;

  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <ol role="list">
        {ancestors.map(({ title, href }) => <li key={href}><Link href={href}>{title}</Link></li>)}
        <li><span aria-current="page">{current}</span></li>
      </ol>
      {data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replaceAll("<", "\\u003c") }} />}
    </nav>
  );
}
