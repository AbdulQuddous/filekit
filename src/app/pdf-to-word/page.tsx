import { ToolPage } from "../../components/tool-page";
import { pageMetadata } from "../../lib/site-metadata";
import { toolPath, toolRegistry } from "@/lib/tool-catalog";

const id = "pdf-to-word";
export const metadata = {
  ...pageMetadata(toolPath(id), toolRegistry[id].seoTitle ?? toolRegistry[id].title, toolRegistry[id].description),
  robots: { index: false },
};

export default function PdfToWordPage() {
  return <ToolPage id={id} />;
}
