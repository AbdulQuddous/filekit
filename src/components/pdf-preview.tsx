"use client";

import { useEffect, useState } from "react";
import type { PDFPageProxy } from "pdfjs-dist";
import { formatSize, MAX_PDF_PAGES } from "@/lib/file-job";
import { pageIndexes } from "@/lib/pdf-range";

const batchSize = 6;
let previewQueue: Promise<unknown> = Promise.resolve();

function queuePreview(work: () => Promise<void>) {
  const next = previewQueue.then(work);
  previewQueue = next.catch(() => {});
  return next;
}

async function thumbnail(page: PDFPageProxy, signal: AbortSignal, compact: boolean) {
  signal.throwIfAborted();
  const canvas = document.createElement("canvas");
  const dimensions = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(1, (compact ? 125 : 190) / dimensions.width, 150 / dimensions.height) });
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  const task = page.render({ canvas, viewport });
  const cancel = () => task.cancel();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    await task.promise;
    signal.throwIfAborted();
    return canvas.toDataURL("image/png");
  } finally {
    signal.removeEventListener("abort", cancel);
    page.cleanup();
    canvas.width = canvas.height = 0;
  }
}

type Selection = { range: string; change: (range: string) => void; rotation?: number; disabled?: boolean };

export function PdfPreview({ file, compact = false, selection, documentKey, onPageCount }: {
  file: File;
  compact?: boolean;
  selection?: Selection;
  documentKey?: number;
  onPageCount?: (key: number, pages: number) => void;
}) {
  const [batch, setBatch] = useState(0);
  const [pages, setPages] = useState(0);
  const [images, setImages] = useState<{ number: number; src: string }[]>([]);
  const [error, setError] = useState("");
  const selectable = !!selection;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void queuePreview(async () => {
      signal.throwIfAborted();
      const { withPdf } = await import("@/lib/open-pdf");
      signal.throwIfAborted();
      await withPdf(file, signal, async (pdf) => {
        setPages(pdf.numPages);
        if (documentKey !== undefined) onPageCount?.(documentKey, pdf.numPages);
        const first = selectable ? batch * batchSize + 1 : 1;
        const last = selectable ? Math.min(pdf.numPages, MAX_PDF_PAGES, first + batchSize - 1) : 1;
        const loaded = [];
        for (let number = first; number <= last; number++) {
          signal.throwIfAborted();
          loaded.push({ number, src: await thumbnail(await pdf.getPage(number), signal, compact) });
        }
        if (!signal.aborted) setImages(loaded);
      });
    }).catch(() => {
      if (!signal.aborted) setError("Preview unavailable. Try a different PDF if processing also fails.");
    });
    return () => controller.abort();
  }, [file, batch, compact, selectable, documentKey, onPageCount]);

  function turnPage(next: number) {
    setImages([]);
    setError("");
    setBatch(next);
  }

  let selected: number[] = [];
  if (selection?.range.trim() && pages) {
    try { selected = pageIndexes(selection.range, pages).map((page) => page + 1); }
    catch { /* Processing validates the range and explains errors. */ }
  }
  const rotatingAll = selection?.rotation !== undefined && !selection.range.trim();
  const previewedPages = Math.min(pages, MAX_PDF_PAGES);
  return (
    <section className={compact ? "pdf-preview-compact" : "pdf-preview"} aria-label={compact ? "Document preview" : "PDF page preview"}>
      {error && <p className="muted">{error}</p>}
      {!error && !images.length && <p className="muted" role="status">Loading PDF preview…</p>}
      <div className={selectable ? "pdf-thumbnail-grid" : undefined}>
        {images.map(({ number, src }) => {
          const isSelected = selected.includes(number);
          const rotation = isSelected || rotatingAll ? selection?.rotation ?? 0 : 0;
          // These thumbnails are generated locally and already sized for the preview.
          // eslint-disable-next-line @next/next/no-img-element
          const image = <img src={src} alt={selectable ? "" : "Preview of the first page"} style={rotation ? { transform: `rotate(${rotation}deg)` } : undefined} />;
          if (!selection) return <figure className="file-preview" key={number}>{image}
            <figcaption className="muted">{compact ? `${pages} ${pages === 1 ? "page" : "pages"}` : `Page 1 of ${pages} · ${formatSize(file.size)}`}</figcaption>
          </figure>;
          return <button className="pdf-thumbnail" type="button" key={number} aria-pressed={isSelected} disabled={selection.disabled}
            onClick={() => selection.change((isSelected ? selected.filter((page) => page !== number) : [...selected, number]).join(", "))}>
            <span className="pdf-thumbnail-image">{image}</span>Page {number}
          </button>;
        })}
      </div>
      {selection && pages > 0 && <>
        {pages > MAX_PDF_PAGES && <p className="muted">This PDF exceeds the {MAX_PDF_PAGES}-page processing limit.</p>}
        <p className="muted" role="status">{rotatingAll ? `All ${pages} pages will rotate.` : `${selected.length} of ${pages} pages selected.`}</p>
        <div className="file-controls">
          {previewedPages > batchSize && <>
            <button type="button" onClick={() => turnPage(batch - 1)} disabled={batch === 0}>Previous pages</button>
            <button type="button" onClick={() => turnPage(batch + 1)} disabled={(batch + 1) * batchSize >= previewedPages}>Next pages</button>
          </>}
          {selection.rotation !== undefined && !rotatingAll && <button type="button" disabled={selection.disabled} onClick={() => selection.change("")}>Rotate all pages</button>}
        </div>
      </>}
    </section>
  );
}
