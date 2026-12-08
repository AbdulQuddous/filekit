import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...pageMetadata("/contact/", "Contact", "Contact information for FileKit."),
  robots: { index: false, follow: false },
};

export default function ContactPage() {
  const configured = process.env.CONTACT_EMAIL?.trim();
  const email = configured && /^[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(configured) ? configured : undefined;
  return <>
    <Breadcrumbs current="Contact" />
    <section className="intro"><h1>Contact</h1>
      {email ? <p>Send feedback to <a href={`mailto:${encodeURIComponent(email).replace("%40", "@")}`}>{email}</a>. Use a synthetic file when reporting a conversion problem.</p>
        : <p>A public support address has yet to be configured.</p>}
    </section>
  </>;
}
