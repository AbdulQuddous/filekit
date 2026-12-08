"use client";

import { Download, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDropzone, type Accept } from "react-dropzone";
import { FileJobError, formatSize, MAX_INPUT_BYTES, type FileResult } from "../lib/file-job";
import { runTool } from "../lib/run-tool";
import { toolRegistry, type ToolId } from "../lib/tool-catalog";
import { ToolOptionsFields } from "./tool-options";
import { ImagePreview } from "./file-preview";
import { PdfPreview } from "./pdf-preview";

type SelectedFile = { key: number; file: File };
type FileAction = "up" | "down" | "remove";

export function ToolForm({ id }: { id: ToolId }) {
  const tool = toolRegistry[id];
  const multiple = tool.maxFiles > 1;
  const [files, setFiles] = useState<SelectedFile[]>([]);
  const [options, setOptions] = useState<Record<string, string>>(() =>
    Object.fromEntries((tool.settings ?? []).map(({ key, initial }) => [key, initial])));
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number>();
  const [status, setStatus] = useState("");
  const [result, setResult] = useState<FileResult>();
  const [pageCounts, setPageCounts] = useState<Record<number, number>>({});
  const controller = useRef<AbortController | null>(null);
  const nextKey = useRef(0);
  const fileList = useRef<HTMLOListElement>(null);
  const picker = useRef<HTMLButtonElement>(null);
  const actionButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const downloadLink = useRef<HTMLAnchorElement>(null);
  const jobFocus = useRef(false);
  const fileFocus = useRef<{ key?: number; action: FileAction } | null>(null);
  const busy = progress !== undefined;
  const rememberPageCount = useCallback((key: number, pages: number) => {
    setPageCounts((previous) => previous[key] === pages ? previous : { ...previous, [key]: pages });
  }, []);
  const attachDownload = useCallback((link: HTMLAnchorElement | null) => {
    if (!link || !result) return;
    const url = URL.createObjectURL(result.blob);
    link.href = url;
    downloadLink.current = link;
    return () => {
      downloadLink.current = null;
      URL.revokeObjectURL(url);
    };
  }, [result]);

  useEffect(() => () => {
    controller.current?.abort();
    controller.current = null;
  }, []);

  useEffect(() => {
    if (!jobFocus.current) return;
    if (busy) {
      // The action becomes disabled when a job starts.
      cancelButton.current?.focus();
    } else {
      if (document.activeElement === document.body || document.activeElement === actionButton.current) {
        (downloadLink.current ?? actionButton.current)?.focus();
      }
      jobFocus.current = false;
    }
  }, [busy]);

  useEffect(() => {
    const target = fileFocus.current;
    if (!target) return;
    fileFocus.current = null;
    const row = fileList.current?.querySelector(`[data-file-key="${target.key}"]`);
    const control = row?.querySelector<HTMLButtonElement>(`[data-action="${target.action}"]:enabled`) ??
      row?.querySelector<HTMLButtonElement>("button:enabled") ?? picker.current;
    control?.focus();
  }, [files]);

  function clearResult() {
    setResult(undefined);
    setError("");
    setStatus("");
  }

  function updateOptions(changes: Record<string, string>) {
    setOptions((previous) => ({ ...previous, ...changes }));
    clearResult();
  }

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    accept: tool.accept as Accept,
    maxSize: MAX_INPUT_BYTES,
    minSize: 1,
    maxFiles: tool.maxFiles,
    multiple,
    disabled: busy,
    noClick: true,
    noKeyboard: true,
    onDrop(accepted, rejected) {
      if (controller.current || (!accepted.length && !rejected.length)) return;
      const selected = multiple ? [...files.map(({ file }) => file), ...accepted] : accepted;
      clearResult();
      if (rejected.length || selected.length > tool.maxFiles ||
          selected.reduce((size, file) => size + file.size, 0) > MAX_INPUT_BYTES) {
        setError(`Choose non-empty files within these limits: ${tool.limits}.`);
        if (!multiple) setFiles([]);
        return;
      }
      const additions = accepted.map((file) => ({ key: nextKey.current++, file }));
      setFiles(multiple ? [...files, ...additions] : additions);
      setStatus(additions.length === 1 ? `Selected ${additions[0].file.name}.` : `Selected ${additions.length} files.`);
    },
  });

  function move(index: number, direction: -1 | 1, keepFocus: boolean) {
    const next = [...files];
    const destination = index + direction;
    [next[index], next[destination]] = [next[destination], next[index]];
    if (keepFocus) fileFocus.current = { key: next[destination].key, action: direction === -1 ? "up" : "down" };
    setFiles(next);
    clearResult();
    setStatus(`${next[destination].file.name} moved to position ${destination + 1} of ${next.length}.`);
  }

  function remove(index: number, keepFocus: boolean) {
    const next = files.filter((_, position) => position !== index);
    if (keepFocus) fileFocus.current = { key: next[Math.min(index, next.length - 1)]?.key, action: "remove" };
    setFiles(next);
    clearResult();
    setStatus(`Removed ${files[index].file.name}.`);
  }

  async function process() {
    if (files.length < tool.minFiles || controller.current) return;
    const active = new AbortController();
    controller.current = active;
    jobFocus.current = document.activeElement === actionButton.current;
    clearResult();
    setProgress(0);
    try {
      const output = await runTool(id, files.map(({ file }) => file), options, {
        signal: active.signal,
        report: (percent) => {
          if (!active.signal.aborted) setProgress(Math.max(0, Math.min(99, Math.round(percent))));
        },
      });
      active.signal.throwIfAborted();
      setResult(output);
      setStatus(output.message ?? "Your download is ready.");
    } catch (reason) {
      if (controller.current !== active) return;
      if (active.signal.aborted) {
        setStatus("Processing cancelled. You can try again.");
      } else {
        setError(reason instanceof FileJobError ? reason.message : "Could not process these files. Check the format and try again.");
      }
    } finally {
      if (controller.current === active) {
        controller.current = null;
        setProgress(undefined);
      }
    }
  }

  const extension = result?.name.split(".").at(-1)?.toUpperCase();
  const first = files[0];
  const mergePreviews = id === "merge-pdf";
  const hasPageSelection = ["split-pdf", "extract-pdf-pages", "delete-pdf-pages", "rotate-pdf"].includes(id);
  const totalPages = files.reduce((total, item) => total + (pageCounts[item.key] ?? 0), 0);
  const countedFiles = files.filter((item) => pageCounts[item.key] !== undefined).length;
  const isRaster = Object.keys(tool.accept).some((type) => ["image/jpeg", "image/png", "image/webp"].includes(type));
  return (
    <section aria-label={`${tool.title} converter`} className="converter">
      <div {...getRootProps({ className: `dropzone${isDragActive ? " dropzone-active" : ""}` })}>
        <input {...getInputProps({ "aria-label": `Select ${tool.label}` })} />
        <span className="tool-icon"><Upload size={24} aria-hidden="true" /></span>
        <p className="dropzone-label">{!multiple && first ? first.file.name : `Drop ${tool.label} here`}</p>
        {!multiple && first && <p className="muted">{formatSize(first.file.size)}</p>}
        <button className="button button-secondary" type="button" ref={picker} onClick={open} disabled={busy}
          aria-describedby="file-limits">
          {files.length ? (multiple ? `Add ${tool.label}` : `Choose another ${tool.label}`) : `Choose ${tool.label}`}
        </button>
        <p className="muted" id="file-limits">{tool.limits}</p>
      </div>
      {mergePreviews && countedFiles > 0 && <p className="muted">
        {countedFiles === files.length ? `${totalPages} total pages` : `${totalPages} pages counted in ${countedFiles} of ${files.length} PDFs`}
      </p>}
      {multiple && files.length > 0 && (
        <ol className="file-list" aria-label="Files in output order" ref={fileList}>
          {files.map(({ file, key }, index) => (
            <li key={key} data-file-key={key}>
              <span className="file-name">{file.name} <small className="muted">({formatSize(file.size)})</small></span>
              <div className="file-controls">
                <button type="button" data-action="up" aria-label={`Move ${file.name} up`} disabled={busy || index === 0}
                  onClick={(event) => move(index, -1, event.currentTarget === document.activeElement)}>↑</button>
                <button type="button" data-action="down" aria-label={`Move ${file.name} down`} disabled={busy || index === files.length - 1}
                  onClick={(event) => move(index, 1, event.currentTarget === document.activeElement)}>↓</button>
                <button type="button" data-action="remove" aria-label={`Remove ${file.name}`} disabled={busy}
                  onClick={(event) => remove(index, event.currentTarget === document.activeElement)}>Remove</button>
              </div>
              {mergePreviews && <PdfPreview file={file} compact documentKey={key} onPageCount={rememberPageCount} />}
            </li>
          ))}
        </ol>
      )}
      {first && !mergePreviews && id !== "compress-pdf" && <div className="preview-grid">
        {Object.hasOwn(tool.accept, "application/pdf")
          ? <PdfPreview key={first.key} file={first.file} selection={hasPageSelection ? {
            range: options.range ?? "",
            change: (range) => updateOptions({ range }),
            rotation: id === "rotate-pdf" ? Number(options.angle) : undefined,
            disabled: busy,
          } : undefined} />
          : isRaster && <ImagePreview key={first.key} file={first.file} label="Selected image"
            crop={id === "crop-image" || id === "passport-photo-formatter" ? options : undefined}
            changeCrop={id === "crop-image" && !busy ? updateOptions : undefined}
            passport={id === "passport-photo-formatter"} />}
        {result?.blob.type.startsWith("image/") && <ImagePreview key={result.name} file={result.blob} label="Output image" />}
      </div>}
      {tool.settings && <ToolOptionsFields fields={tool.settings} options={options} busy={busy} onChange={(name, value) => {
        updateOptions({ [name]: value });
      }} />}
      <div className="actions">
        <button className="button button-primary" type="button" ref={actionButton} onClick={process}
          disabled={files.length < tool.minFiles || busy}>{tool.action}</button>
        {busy && (
          <button className="button button-secondary" type="button" ref={cancelButton} aria-disabled={status === "Cancelling…"} onClick={() => {
            if (controller.current?.signal.aborted) return;
            setStatus("Cancelling…");
            controller.current?.abort();
          }}>Cancel</button>
        )}
        {result && (
          <a className="button button-download" download={result.name} ref={attachDownload}>
            <Download size={18} aria-hidden="true" /> Download {result.additional ? result.name : extension}
          </a>
        )}
        {first && !busy && <button className="button button-secondary" type="button" onClick={() => {
          setFiles([]);
          setPageCounts({});
          clearResult();
          picker.current?.focus();
        }}>{result ? "Start over" : "Clear files"}</button>}
      </div>
      {!!result?.additional?.length && <ul className="file-list" aria-label="Extracted files">
        {result.additional.map(({ name, blob }) => <li key={name}>
          <a download={name} ref={(link) => {
            if (!link) return;
            const url = URL.createObjectURL(blob);
            link.href = url;
            return () => URL.revokeObjectURL(url);
          }}>Download {name}</a> <span className="muted">({formatSize(blob.size)})</span>
        </li>)}
      </ul>}
      {busy && <progress className="tool-progress" value={progress} max={100} aria-label="Processing progress" />}
      <div role="status" aria-atomic="true">
        {(status || busy) && <p className="result">{status || "Processing on your device…"}</p>}
      </div>
      <p className="error" role="alert" aria-atomic="true">{error}</p>
    </section>
  );
}
