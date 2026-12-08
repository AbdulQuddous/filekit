import type { PDFDocumentProxy } from "pdfjs-dist";
import type { TextContent } from "pdfjs-dist/types/src/display/api";

import { checkpoint, FileJobError, MAX_PDF_PAGES, type FileJob } from "./file-job.ts";
import { reconstructWordPage, type PositionedLine } from "./pdf-word-layout.ts";

function extractLines(content: TextContent, leftEdge: number, forWord: boolean) {
  const lines: PositionedLine[] = [];
  let line: PositionedLine | undefined;
  const push = () => {
    if (line?.text.trim()) lines.push(line);
    line = undefined;
  };
  for (const item of content.items) {
    if (!("str" in item)) continue;
    if (item.str) {
      const [a, b, c, d, x, y] = item.transform.map(Number);
      const size = Math.hypot(c, d) || Math.hypot(a, b) || 11;
      const style = content.styles[item.fontName];
      const family = style?.fontFamily ?? "";
      const substitution = style && "fontSubstitution" in style && typeof style.fontSubstitution === "string"
        ? style.fontSubstitution.split(",", 1)[0] : family;
      const left = x - leftEdge;
      const horizontal = a > 0 && Math.abs(b) < size * 0.05 && Math.abs(c) < size * 0.05;
      if (forWord && horizontal && item.dir === "ltr") {
        if (!item.str.trim() && item.width >= size * 3) {
          push();
          continue;
        }
        if (line && (Math.abs(line.baseline - y) > size * 0.4 || left - line.right >= size * 3)) push();
      }
      if (!line) {
        const font = !forWord ? undefined
          : family === "serif" ? "Times New Roman" : family === "monospace" ? "Courier New" : family === "sans-serif" ? "Arial" : undefined;
        line = { text: "", size, left, right: left, baseline: y, rtl: item.dir === "rtl", font,
          bold: /bold|semibold|demi/i.test(substitution), italic: /italic|oblique/i.test(substitution) };
      }
      line.text += item.str;
      line.left = Math.min(line.left, left);
      line.right = Math.max(line.right, left + item.width);
    }
    if (item.hasEOL) push();
  }
  push();
  return lines;
}

async function readPositionedPages(pdf: PDFDocumentProxy, job: FileJob, forWord = false) {
  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new FileJobError(`Choose a PDF with up to ${MAX_PDF_PAGES} pages.`);
  }

  const pages: { lines: PositionedLine[]; width: number }[] = [];
  let characters = 0;
  let items = 0;
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
    await checkpoint(job, (pageNumber - 1) / pdf.numPages * 90);
    const page = await pdf.getPage(pageNumber);
    try {
      const content = await page.getTextContent();
      if (forWord) {
        items += content.items.length;
        characters += content.items.reduce((total, item) => total + ("str" in item ? item.str.length : 0), 0);
        if (items > 40_000 || characters > 1_000_000) {
          throw new FileJobError("This PDF has too much text to convert in one job. Split the PDF and try again.");
        }
      }
      pages.push({ lines: extractLines(content, page.view[0], forWord), width: page.view[2] - page.view[0] });
    } finally {
      page.cleanup();
    }
  }

  if (pages.every(({ lines }) => lines.length === 0)) {
    throw new FileJobError("This PDF has no extractable text. Scanned pages require OCR.");
  }

  return pages;
}

export async function readPdfPages(pdf: PDFDocumentProxy, job: FileJob) {
  return (await readPositionedPages(pdf, job)).map(({ lines }) => lines.map(({ text }) => text));
}

export async function readPdfLayout(pdf: PDFDocumentProxy, job: FileJob) {
  const pages = await readPositionedPages(pdf, job, true);
  const sizes = pages.flatMap(({ lines }) => lines.map(({ size }) => size)).sort((a, b) => a - b);
  const bodySize = sizes[Math.floor((sizes.length - 1) / 2)] ?? 11;
  let list = 0;
  return pages.map(({ lines, width }) => reconstructWordPage(lines, width, bodySize, () => ++list));
}
