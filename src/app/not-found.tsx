import Link from "next/link";

export default function NotFound() {
  return <section className="intro">
    <h1>Page not found</h1><p>Find a conversion or editing tool in the FileKit directory.</p>
    <Link className="button button-primary mt-4" href="/all-tools/">Browse all tools</Link>
  </section>;
}
