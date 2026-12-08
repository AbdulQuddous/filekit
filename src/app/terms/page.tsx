import type { Metadata } from "next";
import { PolicyPage } from "@/components/policy-page";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...pageMetadata("/terms/", "Terms of use draft", "Read FileKit’s draft terms for using its tools and checking conversion results."),
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return <PolicyPage title="Terms of use" sections={[
    ["Using the tools", "Choose files you are permitted to process. Review each tool’s limits before using it and keep the source file until you have checked the result."],
    ["Conversion fidelity", "File formats represent content differently. Check converted documents, image dimensions, and page order before sending, submitting, or replacing important files."],
    ["Owner review", "Before publishing, identify the operator and review the final terms, support policy, availability, and any applicable consumer and accessibility requirements."],
  ]} />;
}
