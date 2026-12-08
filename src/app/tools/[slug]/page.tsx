import { notFound } from "next/navigation";
import { ToolPage } from "@/components/tool-page";
import { pageMetadata } from "@/lib/site-metadata";
import { isToolId, toolIds, toolPath, toolRegistry } from "@/lib/tool-catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return toolIds.map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  if (!isToolId(slug)) notFound();
  const tool = toolRegistry[slug];
  return pageMetadata(toolPath(slug), tool.seoTitle ?? tool.title, tool.description);
}

export default async function CanonicalToolPage({ params }: Props) {
  const { slug } = await params;
  if (!isToolId(slug)) notFound();
  return <ToolPage id={slug} />;
}
