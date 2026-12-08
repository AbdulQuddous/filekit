"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { FileJobError } from "@/lib/file-job";
import type { TextResult } from "@/lib/text-tools";
import { toolRegistry, type ToolId } from "@/lib/tool-catalog";
import { ImagePreview } from "./file-preview";
import { ToolOptionsFields } from "./tool-options";

export function TextToolForm({ id }: { id: ToolId }) {
  const tool = toolRegistry[id];
  const [input, setInput] = useState("");
  const [result, setResult] = useState<TextResult>();
  const [options, setOptions] = useState(() => Object.fromEntries((tool.settings ?? []).map((setting) => [setting.key, setting.initial])));
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  function clear() { setResult(undefined); setStatus(""); setError(""); }
  async function process() {
    clear();
    setBusy(true);
    try {
      const { processText } = await import("@/lib/text-tools");
      setResult(await processText(id, input, options));
      setStatus("Result ready.");
    } catch (reason) {
      setError(reason instanceof FileJobError ? reason.message : "FileKit could not process this text.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="converter" aria-label={tool.title}>
    <label className="tool-field">
      Input text
      <textarea rows={7} value={input} maxLength={100000} disabled={busy} onChange={(event) => { setInput(event.target.value); clear(); }} />
    </label>
    {tool.settings && <ToolOptionsFields fields={tool.settings} options={options} busy={busy} onChange={(name, value) => {
      setOptions((previous) => ({ ...previous, [name]: value })); clear();
    }} />}
    <div className="actions">
      <button type="button" className="button button-primary" onClick={process} disabled={busy || !input.length}>{tool.action}</button>
      <button type="button" className="button button-secondary" disabled={busy || !input.length} onClick={() => { setInput(""); clear(); }}>Clear text</button>
      {result?.blob && <a className="button button-download" download={result.name} ref={(link) => {
        if (!link || !result.blob) return;
        const url = URL.createObjectURL(result.blob);
        link.href = url;
        return () => URL.revokeObjectURL(url);
      }}><Download size={18} aria-hidden="true" /> Download {result.name?.split(".").at(-1)?.toUpperCase()}</a>}
    </div>
    {result?.text !== undefined && <label className="tool-field">Result
      <textarea rows={5} value={result.text} readOnly />
    </label>}
    {result?.blob?.type === "image/png" && <ImagePreview file={result.blob} label="Generated QR code" />}
    <p role="status" className="result">{busy ? "Processing…" : status}</p>
    <p role="alert" className="error">{error}</p>
  </section>;
}
