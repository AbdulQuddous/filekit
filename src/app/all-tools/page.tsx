import { Breadcrumbs } from "@/components/breadcrumbs";
import { ToolDirectory } from "@/components/tool-directory";
import { pageMetadata } from "@/lib/site-metadata";

const description = "Search FileKit tools by task, format, or category. Files are processed in your browser.";
export const metadata = pageMetadata("/all-tools/", "All tools", description);

export default function AllToolsPage() {
  return <>
    <Breadcrumbs current="All tools" path="/all-tools/" />
    <section className="intro"><h1>All tools</h1><p>{description}</p></section>
    <ToolDirectory filter />
  </>;
}
