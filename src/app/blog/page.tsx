import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { guides } from "@/lib/guides";
import { pageMetadata } from "@/lib/site-metadata";

const description = "Practical guides for converting, compressing, resizing, and combining files.";
export const metadata = pageMetadata("/blog/", "FileKit guides", description);

export default function BlogPage() {
  return <>
    <Breadcrumbs current="Blog" path="/blog/" />
    <section className="intro"><h1>FileKit guides</h1><p>{description}</p></section>
    <ul className="tool-grid" role="list">{guides.map((guide) => <li key={guide.slug}>
      <Link className="tool-card" href={`/blog/${guide.slug}/`}>
        <span><strong>{guide.title}</strong><span className="tool-description">{guide.description}</span></span>
      </Link>
    </li>)}</ul>
  </>;
}
