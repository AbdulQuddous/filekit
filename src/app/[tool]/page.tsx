import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ToolPage } from "../../components/tool-page";
import { legacyToolIds, pageMetadata } from "../../lib/site-metadata";
import { isToolId, toolPath, tools } from "../../lib/tool-catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return legacyToolIds.filter((tool) => tool !== "pdf-to-word").map((tool) => ({ tool }));
}

type Props = { params: Promise<{ tool: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { tool } = await params;
  if (!isToolId(tool)) notFound();
  return { ...pageMetadata(toolPath(tool), tools[tool].title, tools[tool].description), robots: { index: false } };
}

export default async function ToolRoute({ params }: Props) {
  const { tool } = await params;
  if (!isToolId(tool)) notFound();
  return <ToolPage id={tool} />;
}
