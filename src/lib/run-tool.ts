import { baseName, FileJobError, type FileJob, type FileResult } from "./file-job";
import { toolRegistry, type ToolId } from "./tool-catalog";
import type { ToolOptions } from "./tool-settings";
import type { ImageMime } from "./image-file";

const conversions = {
  "jpg-to-png": ["image/jpeg", "image/png"],
  "png-to-jpg": ["image/png", "image/jpeg"],
  "jpg-to-webp": ["image/jpeg", "image/webp"],
  "webp-to-jpg": ["image/webp", "image/jpeg"],
  "png-to-webp": ["image/png", "image/webp"],
  "webp-to-png": ["image/webp", "image/png"],
} as const satisfies Record<string, readonly [ImageMime, ImageMime]>;

const transforms = {
  "compress-image-to-kb": "target", "resize-image": "resize", "crop-image": "crop",
  "rotate-image": "rotate", "flip-image": "flip", "remove-image-metadata": "metadata",
  "watermark-image": "watermark", "image-color-picker": "color", "favicon-generator": "favicon",
  "passport-photo-formatter": "passport",
} as const;

export async function runTool(id: ToolId, files: readonly File[], options: ToolOptions, job: FileJob): Promise<FileResult> {
  switch (id) {
    case "pdf-to-word":
      return (await import("./pdf-to-word")).convertPdfToWord(files[0], job);
    case "compress-pdf":
      return (await import("./compress-pdf")).compressPdf(files[0], options.compression ?? "balanced", job);
    case "merge-pdf":
      return (await import("./pdf-edit")).mergePdfs(files, job);
    case "split-pdf":
      return (await import("./pdf-edit")).splitPdf(files[0], options.range ?? "", job);
    case "extract-pdf-pages":
      if (!options.range?.trim()) throw new FileJobError("Enter the pages to extract.");
      return (await import("./pdf-edit")).splitPdf(files[0], options.range, job);
    case "rotate-pdf":
      return (await import("./pdf-edit")).rotatePdf(files[0], options, job);
    case "delete-pdf-pages":
      return (await import("./pdf-edit")).editPdf(files[0], job, options, "delete");
    case "reorder-pdf-pages":
      return (await import("./pdf-edit")).editPdf(files[0], job, options, "reorder");
    case "add-pdf-page-numbers":
      return (await import("./pdf-edit")).editPdf(files[0], job, options, "number");
    case "add-pdf-watermark":
      return (await import("./pdf-edit")).editPdf(files[0], job, options, "watermark");
    case "extract-pdf-text": {
      const { withPdf } = await import("./open-pdf");
      const { readPdfPages } = await import("./pdf-text");
      const pages = await withPdf(files[0], job.signal, (pdf) => readPdfPages(pdf, job));
      const output = pages.map((page) => page.join("\n")).join("\n\f\n");
      return { blob: new Blob([output], { type: "text/plain;charset=utf-8" }), name: `${baseName(files[0].name)}.txt` };
    }
    case "images-to-pdf":
    case "jpg-to-pdf":
    case "png-to-pdf":
      return (await import("./pdf-edit")).imagesToPdf(files, job, options,
        id === "jpg-to-pdf" ? "image/jpeg" : id === "png-to-pdf" ? "image/png" : undefined);
    case "pdf-to-png":
    case "pdf-to-jpg":
      return (await import("./pdf-to-png")).exportPdfPages(files[0], job, options, id === "pdf-to-png" ? "png" : "jpg");
    case "compress-image":
      return (await import("./compress-image")).compressImages(files, job, options);
    case "compress-image-to-kb":
    case "resize-image":
    case "crop-image":
    case "rotate-image":
    case "flip-image":
    case "remove-image-metadata":
    case "watermark-image":
    case "image-color-picker":
    case "favicon-generator":
    case "passport-photo-formatter":
      return (await import("./image-transform")).transformImage(files[0], options, job, transforms[id]);
    case "svg-to-png":
      return (await import("./svg-to-png")).svgToPng(files[0], job);
    case "word-to-pdf":
      return (await import("./word-to-pdf")).wordToPdf(files[0], job);
    case "batch-image-converter":
      return (await import("./image-transform")).convertImageBatch(files, options, job);
    case "jpg-to-png":
    case "png-to-jpg":
    case "jpg-to-webp":
    case "webp-to-jpg":
    case "png-to-webp":
    case "webp-to-png": {
      const [from, to] = conversions[id];
      return (await import("./image-transform")).transformImage(files[0], options, job, "convert", { from, to });
    }
    case "zip-file-creator": {
      const { zipFiles } = await import("./zip-files");
      const entries = files.map((file, index) => {
        const extension = /\.[a-z0-9]{1,12}$/i.exec(file.name)?.[0] ?? "";
        return { name: `${index + 1}-${baseName(file.name)}${extension}`, data: file };
      });
      return { blob: await zipFiles(entries, job), name: "files.zip" };
    }
    case "zip-file-extractor":
      return (await import("./open-zip")).extractZip(files[0], job);
    default:
      throw new FileJobError(`${toolRegistry[id].title} requires text input.`);
  }
}
