import { baseName, checkpoint, FileJobError, MAX_EXPORT_PAGES, MAX_PDF_PAGES, MAX_ZIP_BYTES, type FileJob } from "./file-job";
import { withPdf } from "./open-pdf";
import { zipFiles } from "./zip-files";
import { pageIndexes } from "./pdf-range";
import { numberOption, type ToolOptions } from "./tool-settings";

export async function exportPdfPages(file: File, job: FileJob, options: ToolOptions = {}, format: "png" | "jpg" = "png") {
  const type = format === "jpg" ? "image/jpeg" : "image/png";
  const dpi = numberOption(options, "dpi", 108, 72, 216);
  const quality = numberOption(options, "quality", 85, 45, 100) / 100;
  const entries = await withPdf(file, job.signal, async (pdf) => {
    if (pdf.numPages > MAX_PDF_PAGES) throw new FileJobError(`Choose a PDF with up to ${MAX_PDF_PAGES} pages.`);
    const selected = options.range?.trim() ? pageIndexes(options.range, pdf.numPages) : Array.from({ length: pdf.numPages }, (_, index) => index);
    if (selected.length > MAX_EXPORT_PAGES) {
      throw new FileJobError(`Select up to ${MAX_EXPORT_PAGES} pages to export.`);
    }
    const images = [];
    let bytes = 0;
    const canvas = document.createElement("canvas");
    try {
      for (const [index, pageIndex] of selected.entries()) {
        await checkpoint(job, index / selected.length * 90);
        const page = await pdf.getPage(pageIndex + 1);
        job.signal.throwIfAborted();
        const { width, height } = page.getViewport({ scale: 1 });
        const scale = Math.min(dpi / 72, 3500 / Math.max(width, height), Math.sqrt(5_000_000 / (width * height)));
        const viewport = page.getViewport({ scale });
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        const render = page.render({ canvas, viewport });
        const cancel = () => render.cancel();
        job.signal.addEventListener("abort", cancel, { once: true });
        try {
          await render.promise;
          const data = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
          if (data?.type !== type) throw new FileJobError("The browser could not create the requested image format for this page.");
          bytes += data.size;
          if (bytes > MAX_ZIP_BYTES) throw new FileJobError("The exported images exceed 60 MiB. Split the PDF and try again.");
          images.push({ name: `page-${pageIndex + 1}.${format}`, data });
        } finally {
          job.signal.removeEventListener("abort", cancel);
          page.cleanup();
        }
      }
    } finally {
      canvas.width = 0;
      canvas.height = 0;
    }
    return images;
  });

  const name = baseName(file.name);
  await checkpoint(job, 95);
  if (entries.length === 1) return { blob: entries[0].data, name: `${name}.${format}` };
  return { blob: await zipFiles(entries, job), name: `${name}-${format}.zip` };
}
