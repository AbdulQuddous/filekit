import { CategoryPage } from "@/components/category-page";
import { pageMetadata } from "@/lib/site-metadata";
import { categories } from "@/lib/tool-catalog";

const id = "document-tools";
export const metadata = pageMetadata(`/${id}/`, categories[id].title, categories[id].description);

export default function DocumentToolsPage() {
  return <CategoryPage id={id} />;
}
