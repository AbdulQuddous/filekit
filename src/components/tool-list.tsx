import Link from "next/link";
import { ArrowUpRight, FileText, Image as ImageIcon } from "lucide-react";
import { toolPath, tools, type ToolId } from "../lib/tool-catalog";

export function ToolList({ ids }: { ids: readonly ToolId[] }) {
  return (
    <ul className="tool-grid" role="list">
      {ids.map((id) => {
        const tool = tools[id];
        const Icon = tool.category === "pdf-tools" ? FileText : ImageIcon;
        return (
          <li key={id}>
            <Link className="tool-card" href={toolPath(id)} prefetch={false}>
              <span className="tool-icon"><Icon size={24} aria-hidden="true" /></span>
              <span className="tool-copy">
                <strong>{tool.title}</strong>
                <span className="tool-description">{tool.description}</span>
                <span className="tool-formats">{tool.formats}</span>
              </span>
              <ArrowUpRight className="card-arrow" size={20} aria-hidden="true" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
