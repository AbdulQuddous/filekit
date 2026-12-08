"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { categories, categoryIds, featuredTools, toolIds, type CategoryId } from "@/lib/tool-catalog";
import { searchTools } from "@/lib/tool-search";
import { ToolList } from "./tool-list";

export function ToolDirectory({ filter = false }: { filter?: boolean }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "">("");
  const ids = searchTools(query, category, filter || query.trim() ? toolIds : featuredTools);

  return (
    <section className="directory" aria-label="Find a FileKit tool">
      <div className="directory-controls">
        <label className="search-field">
          <span className="sr-only">Search tools</span>
          <Search size={21} aria-hidden="true" />
          <input id="tool-search" type="search" placeholder="Search tools, for example PDF to Word" value={query}
            onChange={(event) => setQuery(event.target.value)} />
        </label>
        {filter && (
          <label className="directory-filter">
            <span className="sr-only">Filter by category</span>
            <select value={category} onChange={(event) => setCategory(event.target.value as CategoryId | "")}>
              <option value="">All categories</option>
              {categoryIds.map((id) => <option value={id} key={id}>{categories[id].title}</option>)}
            </select>
          </label>
        )}
      </div>
      {!filter && !query && <div className="search-suggestions">
        {["PDF to Word", "Compress image", "Merge PDF"].map((value) => (
          <button className="search-chip" type="button" key={value} onClick={() => setQuery(value)}>{value}</button>
        ))}
      </div>}
      <p role="status" className="sr-only">{ids.length} {ids.length === 1 ? "tool" : "tools"} found</p>
      {!filter && !query.trim() && <h2>Featured tools</h2>}
      {ids.length ? <ToolList ids={ids} /> : (
        <div className="directory-empty">
          <p>No tools match your search.</p>
          <button type="button" className="button button-secondary" onClick={() => { setQuery(""); setCategory(""); }}>Clear filters</button>
        </div>
      )}
    </section>
  );
}
