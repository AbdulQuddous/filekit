import { toolAliases, toolIds, toolRegistry, type CategoryId, type ToolId } from "./tool-catalog.ts";

function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, " ").trim()
    .replaceAll(/\bjpeg\b/g, "jpg").replaceAll(/\bdocx\b/g, "word");
}

const searchableTools = new Map(toolIds.map((id) => {
  const tool = toolRegistry[id];
  const strong = [tool.title, id, ...(toolAliases[id] ?? [])].map(normalize);
  return [id, { strong, description: normalize(`${tool.description} ${tool.formats}`) }] as const;
}));

export function searchTools(query: string, category: CategoryId | "" = "", candidates: readonly ToolId[] = toolIds) {
  const text = normalize(query);
  const terms = text.split(" ").filter(Boolean);
  return candidates.flatMap((id) => {
    const tool = toolRegistry[id];
    if (category && tool.category !== category && !tool.extraCategories?.includes(category)) return [];
    const { strong, description } = searchableTools.get(id)!;
    const matched = terms.every((term) => strong.some((phrase) => phrase.includes(term)) || description.includes(term));
    if (!matched) return [];
    const tokens = strong.flatMap((phrase) => phrase.split(" "));
    const score = !text ? 0 : strong.includes(text) ? 100 : strong.some((value) => value.startsWith(text)) ? 80
      : terms.reduce((sum, term) => sum + (tokens.includes(term) ? 4 : tokens.some((token) => token.startsWith(term)) ? 2 : 1), 0);
    return [{ id, score }];
  }).sort((a, b) => b.score - a.score).map(({ id }) => id);
}
