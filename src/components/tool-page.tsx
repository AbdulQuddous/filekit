import { relatedTools, toolPath, toolRegistry, type ToolId } from "../lib/tool-catalog";
import { Breadcrumbs } from "./breadcrumbs";
import { ToolForm } from "./tool-form";
import { ToolList } from "./tool-list";
import { TextToolForm } from "./text-tool-form";
import { toolFaq, toolGuidance } from "../lib/tool-guidance";

export function ToolPage({ id }: { id: ToolId }) {
  const tool = toolRegistry[id];
  const advice = toolGuidance(id);
  const faq = toolFaq(id);
  return (
    <>
      <Breadcrumbs category={tool.category} current={tool.title} path={toolPath(id)} />
      <section className="intro">
        <h1>{tool.seoTitle ?? tool.title}</h1>
        <p>{tool.description}</p>
      </section>
      <noscript>
        <p className="noscript-note">Enable JavaScript to process files on your device with this tool.</p>
      </noscript>
      {tool.mode === "text" ? <TextToolForm key={id} id={id} /> : <ToolForm key={id} id={id} />}
      <section className="format-notes" aria-labelledby="format-notes-heading">
        <h2 id="format-notes-heading">{id === "pdf-to-word" ? "What the DOCX includes" : "How it works"}</h2>
        <p>{tool.details}</p>
        <p><strong>Formats.</strong> {tool.formats}</p>
      </section>
      <section className="format-notes" aria-labelledby="instructions-heading">
        <h2 id="instructions-heading">How to use this tool</h2>
        <ol className="instructions-list">
          <li>{tool.mode === "text" ? "Enter or paste your text." : `Choose ${tool.label} from your device.`}</li>
          {advice && <li>{advice}</li>}
          <li>Select {tool.action}, then {tool.mode === "text" ? "read or download the result." : "download your result."}</li>
        </ol>
      </section>
      <section className="format-notes" aria-labelledby="faq-heading">
        <h2 id="faq-heading">Frequently asked questions</h2>
        <details><summary>Are my files uploaded?</summary><p>FileKit processes files for this tool in your browser. The selected files and results stay on your device.</p></details>
        <details><summary>What are the file limits?</summary><p>{tool.limits}.</p></details>
        {faq && <details><summary>{faq[0]}</summary><p>{faq[1]}</p></details>}
      </section>
      <section className="related-tools" aria-labelledby="related-tools-heading">
        <h2 id="related-tools-heading">Related tools</h2>
        <ToolList ids={relatedTools(id)} />
      </section>
    </>
  );
}
