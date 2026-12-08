import type { Metadata } from "next";
import { PolicyPage } from "@/components/policy-page";
import { pageMetadata } from "@/lib/site-metadata";

export const metadata: Metadata = {
  ...pageMetadata("/privacy-policy/", "Privacy policy draft", "Read the FileKit draft privacy policy for local file processing, site requests and support."),
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  return <PolicyPage title="Privacy policy" sections={[
    ["File processing", "FileKit reads selected files in your browser and creates downloads on your device. The current tools do not send your files, filenames, or document contents to a FileKit server."],
    ["Site requests", "Your browser requests the site, fonts, and processing assets from the site host. Before publishing, the owner needs to identify the operator and hosting provider, confirm what network logs the host collects, and document the handling and retention of those records."],
    ["Theme preference", "If you choose a display theme, the browser can remember it on this device. The current build does not load analytics or advertising scripts."],
    ["Contact", "Before publishing, add the operator’s contact information and review how support communications and privacy requests will be handled."],
  ]} />;
}
