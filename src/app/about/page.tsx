import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { pageMetadata } from "@/lib/site-metadata";

const description = "FileKit is a collection of browser-based tools for working with PDFs, images, and documents.";
export const metadata = pageMetadata("/about/", "About FileKit", description);

export default function AboutPage() {
  return <>
    <Breadcrumbs current="About FileKit" path="/about/" />
    <section className="intro"><h1>About FileKit</h1><p>{description}</p></section>
    <p className="format-notes">FileKit processes selected files on your device. You can use the tools without creating an account and download the result directly from your browser.</p>
    <Link className="button button-primary mt-4" href="/all-tools/">Explore the tools</Link>
  </>;
}
