import Link from "next/link";
import { ToolDirectory } from "@/components/tool-directory";
import { homeDescription, pageMetadata } from "../lib/site-metadata";
import { categories, categoryIds } from "../lib/tool-catalog";

export const metadata = pageMetadata("/", "FileKit | PDF and Image Tools", homeDescription);

export default function Home() {
  return (
    <>
      <section className="intro home-intro">
        <h1>Every File Tool You Need, In One Place.</h1>
        <p>Convert, compress and edit files right in your browser. Your files stay on your device.</p>
        <Link className="button button-primary" href="/all-tools/">Browse all tools</Link>
      </section>
      <ToolDirectory />
      <section className="home-categories">
        <h2>Browse by category</h2>
        <div className="category-grid">
          {categoryIds.map((id) => <Link className="tool-card" href={`/${id}/`} key={id}>
            <span><strong>{categories[id].title}</strong><span className="tool-description">{categories[id].description}</span></span>
          </Link>)}
        </div>
      </section>
      <section className="home-categories">
        <h2>How it works</h2>
        <ol className="steps-list">
          <li>Choose a tool.</li><li>Select your files.</li><li>Process them on your device.</li><li>Download the result.</li>
        </ol>
        <p className="muted">Basic tools are free and work without an account.</p>
      </section>
    </>
  );
}
