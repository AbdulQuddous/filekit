import { CategoryPage } from "../../components/category-page";
import { pageMetadata } from "../../lib/site-metadata";
import { categories } from "../../lib/tool-catalog";

const id = "pdf-tools";
export const metadata = pageMetadata(`/${id}/`, categories[id].title, categories[id].description);

export default function PdfToolsPage() {
  return <CategoryPage id={id} />;
}
