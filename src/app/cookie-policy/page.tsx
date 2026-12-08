import type { Metadata } from "next";
import { PolicyPage } from "@/components/policy-page";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...pageMetadata("/cookie-policy/", "Cookie policy draft", "Read how FileKit stores theme preferences and what its draft cookie policy covers."),
  robots: { index: false, follow: false },
};

export default function CookiePage() {
  return <PolicyPage title="Cookie policy" sections={[
    ["Current storage", "The application can use local storage to keep the display theme you choose. The current build has no analytics, advertising, or tracking integrations."],
    ["Before publishing", "Confirm whether the deployment host adds cookies or other storage. Review and update this policy if any nonessential integration is introduced."],
  ]} />;
}
