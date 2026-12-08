import type { Metadata } from "next";
import { PolicyPage } from "@/components/policy-page";

export const metadata: Metadata = { title: "Cookie policy draft", robots: { index: false } };

export default function CookiePage() {
  return <PolicyPage title="Cookie policy" sections={[
    ["Current storage", "The application can use local storage to keep the display theme you choose. The current build has no analytics, advertising, or tracking integrations."],
    ["Before publishing", "Confirm whether the deployment host adds cookies or other storage. Review and update this policy if any nonessential integration is introduced."],
  ]} />;
}
