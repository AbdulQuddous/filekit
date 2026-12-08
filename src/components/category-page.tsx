import { categories, toolsInCategory, type CategoryId } from "../lib/tool-catalog";
import { Breadcrumbs } from "./breadcrumbs";
import { ToolList } from "./tool-list";

export function CategoryPage({ id }: { id: CategoryId }) {
  const category = categories[id];
  return (
    <>
      <Breadcrumbs current={category.title} path={`/${id}/`} />
      <section className="intro">
        <h1>{category.title}</h1>
        <p>{category.description}</p>
      </section>
      <ToolList ids={toolsInCategory(id)} />
    </>
  );
}
