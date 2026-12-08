import type { Metadata } from "next";
import { PolicyPage } from "@/components/policy-page";

export const metadata: Metadata = { title: "Terms of use draft", robots: { index: false } };

export default function TermsPage() {
  return <PolicyPage title="Terms of use" sections={[
    ["Using the tools", "Choose files you are permitted to process. Review each tool’s limits before using it and keep the source file until you have checked the result."],
    ["Conversion fidelity", "File formats represent content differently. Check converted documents, image dimensions, and page order before sending, submitting, or replacing important files."],
    ["Owner review", "Before publishing, identify the operator and review the final terms, support policy, availability, and any applicable consumer and accessibility requirements."],
  ]} />;
}
