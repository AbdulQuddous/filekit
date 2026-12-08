import { degrees, EncryptedPDFError, PageSizes, PDFDocument, rgb, StandardFonts } from "pdf-lib";
import { baseName, checkpoint, FileJobError, MAX_PDF_PAGES, MAX_ZIP_BYTES, type FileJob } from "./file-job.ts";
import { zipFiles } from "./zip-files.ts";
import { inspectImage, type ImageMime } from "./image-file.ts";
import { numberOption, type ToolOptions } from "./tool-settings.ts";
import { pageIndexes } from "./pdf-range.ts";
import { overlayLayout, type OverlayPosition } from "./pdf-overlay.ts";

async function loadPdf(file: File) {
  try {
    return await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
  } catch (error) {
    if (error instanceof EncryptedPDFError) throw new FileJobError("This PDF is locked. Choose an unlocked copy.");
    throw new FileJobError(`Could not read “${file.name}” as a PDF.`);
  }
}

async function savePdf(pdf: PDFDocument) {
  return Uint8Array.from(await pdf.save()).buffer;
}

async function copyPages(target: PDFDocument, source: PDFDocument, indexes: number[]) {
  for (const page of await target.copyPages(source, indexes)) target.addPage(page);
}

export async function mergePdfs(files: readonly File[], job: FileJob) {
  const merged = await PDFDocument.create();
  for (const [index, file] of files.entries()) {
    await checkpoint(job, index / files.length * 90);
    const source = await loadPdf(file);
    if (merged.getPageCount() + source.getPageCount() > MAX_PDF_PAGES) {
      throw new FileJobError(`Choose PDFs with at most ${MAX_PDF_PAGES} pages total.`);
    }
    await copyPages(merged, source, source.getPageIndices());
  }
  await checkpoint(job, 95);
  return { blob: new Blob([await savePdf(merged)], { type: "application/pdf" }), name: "merged.pdf" };
}

export async function splitPdf(file: File, range: string, job: FileJob) {
  await checkpoint(job, 0);
  const source = await loadPdf(file);
  const count = source.getPageCount();
  if (count > MAX_PDF_PAGES) throw new FileJobError(`Choose a PDF with up to ${MAX_PDF_PAGES} pages.`);
  const name = baseName(file.name);
  if (range.trim()) {
    const result = await PDFDocument.create();
    await copyPages(result, source, pageIndexes(range, count));
    await checkpoint(job, 90);
    return { blob: new Blob([await savePdf(result)], { type: "application/pdf" }), name: `${name}-selected.pdf` };
  }

  const entries = [];
  let total = 0;
  for (const index of source.getPageIndices()) {
    await checkpoint(job, index / count * 90);
    const page = await PDFDocument.create();
    await copyPages(page, source, [index]);
    const data = await savePdf(page);
    total += data.byteLength;
    if (total > MAX_ZIP_BYTES) throw new FileJobError("The split pages exceed the 60 MiB ZIP limit. Choose a smaller PDF.");
    entries.push({ name: `page-${index + 1}.pdf`, data });
  }
  await checkpoint(job, 95);
  return { blob: await zipFiles(entries, job), name: `${name}-pages.zip` };
}

export async function rotatePdf(file: File, options: ToolOptions, job: FileJob) {
  const source = await loadPdf(file);
  const count = source.getPageCount();
  if (count > MAX_PDF_PAGES) throw new FileJobError(`Choose a PDF with up to ${MAX_PDF_PAGES} pages.`);
  const rotation = [90, 180, 270].includes(Number(options.angle)) ? Number(options.angle) : 90;
  const pages = options.range?.trim() ? pageIndexes(options.range, count) : source.getPageIndices();
  for (const index of pages) {
    const page = source.getPage(index);
    page.setRotation(degrees((page.getRotation().angle + rotation) % 360));
  }
  await checkpoint(job, 95);
  return { blob: new Blob([await savePdf(source)], { type: "application/pdf" }), name: `${baseName(file.name)}-rotated.pdf` };
}

type PageEdit = "delete" | "reorder" | "number" | "watermark";

export async function editPdf(file: File, job: FileJob, options: ToolOptions, edit: PageEdit) {
  const source = await loadPdf(file);
  const count = source.getPageCount();
  if (count > MAX_PDF_PAGES) throw new FileJobError(`Choose a PDF with up to ${MAX_PDF_PAGES} pages.`);
  let output = source;
  if (edit === "delete" || edit === "reorder") {
    if (!options.range?.trim()) throw new FileJobError("Enter the page numbers to continue.");
    const indexes = pageIndexes(options.range, count, edit === "reorder");
    if (edit === "reorder" && indexes.length !== count) throw new FileJobError("Include every page in the new order.");
    const removed = new Set(indexes);
    const kept = edit === "delete" ? source.getPageIndices().filter((index) => !removed.has(index)) : indexes;
    if (!kept.length) throw new FileJobError("Keep at least one page in the PDF.");
    output = await PDFDocument.create();
    await copyPages(output, source, kept);
  } else {
    const font = await source.embedFont(StandardFonts.Helvetica);
    const first = Math.round(numberOption(options, "start", 1, 0, 9999));
    const mark = options.text?.trim() ?? "";
    if (edit === "watermark" && (!mark || mark.length > 100)) throw new FileJobError("Enter watermark text with 1–100 characters.");
    try {
      if (edit === "watermark") font.encodeText(mark);
    } catch {
      throw new FileJobError("Use characters supported by the PDF’s Western Latin watermark font.");
    }
    for (const [index, page] of source.getPages().entries()) {
      await checkpoint(job, index / count * 90);
      const label = edit === "watermark" ? mark : String(first + index);
      const chosen = options.position;
      const position: OverlayPosition = edit === "number" ? "bottom"
        : chosen === "top" || chosen === "bottom" || chosen === "diagonal" ? chosen : "center";
      page.drawText(label, {
        font, ...overlayLayout(page, font, label, position, edit === "watermark" ? 32 : 10),
        opacity: edit === "watermark" ? 0.28 : 0.85, color: rgb(0.2, 0.22, 0.27),
      });
    }
  }
  await checkpoint(job, 95);
  return { blob: new Blob([await savePdf(output)], { type: "application/pdf" }), name: `${baseName(file.name)}-${edit}.pdf` };
}

export async function textToPdf(text: string) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const size = 11;
  const margin = 48;
  let page = pdf.addPage(PageSizes.A4);
  let y = page.getHeight() - margin;
  const maxWidth = page.getWidth() - margin * 2;
  const draw = (line: string) => {
    if (y < margin) {
      if (pdf.getPageCount() >= MAX_PDF_PAGES) throw new FileJobError("The text would exceed 100 PDF pages.");
      page = pdf.addPage(PageSizes.A4);
      y = page.getHeight() - margin;
    }
    page.drawText(line, { x: margin, y, font, size });
    y -= 16;
  };
  const widths = new Map<string, number>();
  for (const sourceLine of text.replaceAll("\t", "    ").split(/\r\n?|\n/)) {
    let line = "";
    let length = 0;
    for (const character of sourceLine) {
      let width = widths.get(character);
      if (width === undefined) {
        try { width = font.widthOfTextAtSize(character, size); }
        catch { throw new FileJobError("Use text supported by the Western Latin font. For other scripts, try Text to Word."); }
        widths.set(character, width);
      }
      if (length + width > maxWidth && line) {
        draw(line);
        line = "";
        length = 0;
      }
      line += character;
      length += width;
    }
    draw(line);
  }
  return { blob: new Blob([await savePdf(pdf)], { type: "application/pdf" }), name: "text.pdf" };
}

export async function imagesToPdf(files: readonly File[], job: FileJob, options: ToolOptions = {}, requiredType?: ImageMime) {
  const pdf = await PDFDocument.create();
  for (const [index, file] of files.entries()) {
    await checkpoint(job, index / files.length * 90);
    try {
      const { type } = await inspectImage(file);
      if (type === "image/webp" || (requiredType && requiredType !== type)) {
        throw new FileJobError(`“${file.name}” does not match the required image format.`);
      }
      const buffer = await file.arrayBuffer();
      job.signal.throwIfAborted();
      const bytes = new Uint8Array(buffer);
      const image = await (type === "image/png" ? pdf.embedPng(bytes) : pdf.embedJpg(bytes));
      const natural = image.scale(Math.min(1, 1000 / Math.max(image.width, image.height)));
      const paper = options.paper === "a4" ? PageSizes.A4 : options.paper === "letter" ? PageSizes.Letter : undefined;
      const bounds: [number, number] = paper
        ? options.orientation === "landscape" ? [paper[1], paper[0]] : [paper[0], paper[1]]
        : [natural.width, natural.height];
      const margin = paper ? numberOption(options, "margin", 24, 0, 144) : 0;
      const { width, height } = image.scale(Math.min((bounds[0] - margin * 2) / image.width, (bounds[1] - margin * 2) / image.height));
      const page = pdf.addPage(bounds);
      page.drawImage(image, { x: (bounds[0] - width) / 2, y: (bounds[1] - height) / 2, width, height });
    } catch (error) {
      job.signal.throwIfAborted();
      if (error instanceof FileJobError && /pixel|required image format/.test(error.message)) throw error;
      throw new FileJobError(`Could not read “${file.name}” as a JPG or PNG image.`);
    }
  }
  await checkpoint(job, 95);
  return { blob: new Blob([await savePdf(pdf)], { type: "application/pdf" }), name: "images.pdf" };
}
