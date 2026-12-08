import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { DOMParser } from "@xmldom/xmldom";
import JSZip from "jszip";
import { degrees, PDFDict, PDFDocument, PDFName, StandardFonts } from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { buildDocx } from "../src/lib/docx.ts";
import { MAX_PDF_PAGES, type FileJob } from "../src/lib/file-job.ts";
import { readPdfLayout, readPdfPages } from "../src/lib/pdf-text.ts";
import { samplePng } from "./fixtures.ts";

const require = createRequire(import.meta.url);
const pdfjsRoot = dirname(require.resolve("pdfjs-dist/package.json"));
const legacyBuild = "pdfjs-dist/legacy/build/pdf.mjs";
const { getDocument }: typeof import("pdfjs-dist") = await import(legacyBuild);
const wordNamespace = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const contentTypesNamespace = "http://schemas.openxmlformats.org/package/2006/content-types";
const relationshipsNamespace = "http://schemas.openxmlformats.org/package/2006/relationships";

async function xmlPart(archive: JSZip, path: string) {
  const part = archive.file(path);
  assert.ok(part, `Missing DOCX part ${path}`);
  return new DOMParser({
    onError(level, message) {
      if (level === "warning" && message.startsWith("Unicode replacement character detected")) return;
      throw new Error(message);
    },
  }).parseFromString(await part.async("string"), "application/xml");
}

async function readFixture<T>(pdf: PDFDocument | Uint8Array, reader: (pdf: PDFDocumentProxy, job: FileJob) => Promise<T>) {
  const task = getDocument({
    data: pdf instanceof PDFDocument ? await pdf.save() : pdf,
    standardFontDataUrl: join(pdfjsRoot, "standard_fonts") + "/",
    stopAtErrors: true,
    useSystemFonts: true,
    fontExtraProperties: true,
  });
  try {
    return await reader(await task.promise, { signal: new AbortController().signal, report() {} });
  } finally {
    await task.destroy();
  }
}

function extract(pdf: PDFDocument | Uint8Array) { return readFixture(pdf, readPdfPages); }

test("packages editable Word text with valid content types, relationships, and XML", async () => {
  const input = "  Editable & <w:p> — café ✨ 🐈  ";
  const archive = await JSZip.loadAsync(await buildDocx([[input, "tab\tbreak\nline\u0000"], ["Page two"]]));

  const contentTypes = await xmlPart(archive, "[Content_Types].xml");
  const mainType = Array.from(contentTypes.getElementsByTagNameNS(contentTypesNamespace, "Override"))
    .find((entry) => entry.getAttribute("PartName") === "/word/document.xml");
  assert.equal(mainType?.getAttribute("PartName"), "/word/document.xml");
  assert.equal(mainType?.getAttribute("ContentType"),
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml");

  const relationships = await xmlPart(archive, "_rels/.rels");
  const officeDocument = Array.from(relationships.getElementsByTagNameNS(relationshipsNamespace, "Relationship"))
    .find((entry) => entry.getAttribute("Target") === "word/document.xml");
  assert.equal(officeDocument?.getAttribute("Target"), "word/document.xml");
  assert.equal(officeDocument?.getAttribute("Type"),
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument");

  const document = await xmlPart(archive, "word/document.xml");
  const paragraphs = document.getElementsByTagNameNS(wordNamespace, "p");
  assert.equal(paragraphs.length, 3);
  const firstText = paragraphs.item(0)?.getElementsByTagNameNS(wordNamespace, "t").item(0);
  assert.equal(firstText?.textContent, input);
  assert.equal(firstText?.getAttribute("xml:space"), "preserve");
  assert.equal(paragraphs.item(1)?.getElementsByTagNameNS(wordNamespace, "tab").length, 1);
  assert.equal(paragraphs.item(1)?.getElementsByTagNameNS(wordNamespace, "br").length, 1);
  assert.equal(paragraphs.item(1)?.textContent, "tabbreakline\uFFFD");
  assert.equal(paragraphs.item(2)?.getElementsByTagNameNS(wordNamespace, "pageBreakBefore").length, 1);
});

test("extracts real PDF text and preserves source-page boundaries in the DOCX", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.addPage().drawText("First line\nSecond line", { font, x: 36, y: 720, lineHeight: 22 });
  const scan = await pdf.embedPng(samplePng);
  pdf.addPage().drawImage(scan, { x: 50, y: 50, width: 100, height: 100 });
  pdf.addPage().drawText("Last page & more", { font });

  const pages = await extract(pdf);
  assert.deepEqual(pages, [["First line", "Second line"], [], ["Last page & more"]]);

  const archive = await JSZip.loadAsync(await buildDocx(pages));
  const document = await xmlPart(archive, "word/document.xml");
  const paragraphs = document.getElementsByTagNameNS(wordNamespace, "p");
  assert.equal(paragraphs.length, 4);
  assert.equal(paragraphs.item(2)?.textContent, "");
  assert.equal(paragraphs.item(3)?.textContent, "Last page & more");
  assert.equal(document.getElementsByTagNameNS(wordNamespace, "pageBreakBefore").length, 2);
});

test("rejects a PDF with no extractable text", async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawRectangle({ x: 20, y: 20, width: 80, height: 80 });
  await assert.rejects(extract(pdf), { message: /no extractable text/ });
});

test("rejects a PDF beyond the page limit", async () => {
  const pdf = await PDFDocument.create();
  for (let index = 0; index <= MAX_PDF_PAGES; index++) pdf.addPage();
  await assert.rejects(extract(pdf), { message: /up to 100 pages/ });
});

test("extracts text with diacritics from rotated and multi-column pages", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage();
  page.setRotation(degrees(90));
  page.drawText("Café déjà vu", { font, x: 36, y: 720 });
  page.drawText("Left second line", { font, x: 36, y: 680 });
  page.drawText("Right column", { font, x: 330, y: 720 });
  assert.deepEqual(await extract(pdf), [["Café déjà vu", "Left second line", "Right column"]]);
});

test("uses editable text in a right-to-left Word paragraph", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.addPage().drawText("ABCD", { font, x: 36, y: 720 });
  await pdf.flush();
  // Map visual-order glyphs to Hebrew using a real PDF ToUnicode CMap.
  const cmap = pdf.context.flateStream(`
/CIDInit /ProcSet findresource begin
12 dict begin
begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /HebrewFixture def
/CMapType 2 def
1 begincodespacerange
<00> <FF>
endcodespacerange
4 beginbfchar
<41> <05DD>
<42> <05D5>
<43> <05DC>
<44> <05E9>
endbfchar
endcmap
CMapName currentdict /CMap defineresource pop
end
end`);
  pdf.context.lookup(font.ref, PDFDict).set(PDFName.of("ToUnicode"), pdf.context.register(cmap));
  const pages = await extract(pdf);
  assert.deepEqual(pages, [["שלום"]]);
  const archive = await JSZip.loadAsync(await buildDocx([["Left to right", ...pages[0]]]));
  const document = await xmlPart(archive, "word/document.xml");
  const paragraphs = document.getElementsByTagNameNS(wordNamespace, "p");
  assert.equal(paragraphs.item(0)?.getElementsByTagNameNS(wordNamespace, "bidi").length, 0);
  assert.equal(paragraphs.item(1)?.getElementsByTagNameNS(wordNamespace, "bidi").length, 1);
  assert.equal(paragraphs.item(1)?.textContent, "שלום");
});

test("rejects malformed PDF data", async () => {
  await assert.rejects(extract(new TextEncoder().encode("This file contains no PDF.")), { name: "InvalidPDFException" });
});

test("uses PDF text positions to write a Word heading and an editable text block", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage();
  page.drawText("Report Summary", { font, x: 50, y: 750, size: 22 });
  page.drawText("First line of the body.\nSecond line of the body.", { font, x: 50, y: 710, size: 11, lineHeight: 14 });
  const layout = await readFixture(pdf, readPdfLayout);
  const [heading, body] = layout[0];
  assert.ok("text" in heading && "text" in body);
  assert.equal(heading.heading, true);
  assert.equal(body.text, "First line of the body.\nSecond line of the body.");
  const output = await JSZip.loadAsync(await buildDocx(layout));
  const xml = await xmlPart(output, "word/document.xml");
  assert.equal(xml.getElementsByTagNameNS(wordNamespace, "pStyle").item(0)?.getAttribute("w:val"), "Heading1");
  assert.equal(xml.getElementsByTagNameNS(wordNamespace, "br").length, 1);
});

test("builds genuine editable Word lists and reconstructs clear two-column reading order", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const emphasis = await pdf.embedFont(StandardFonts.HelveticaBoldOblique);
  const page = pdf.addPage([612, 792]);
  page.drawText("Weekly report with updates from both teams", { font: emphasis, size: 18, x: 105, y: 742 });
  for (let row = 0; row < 3; row++) {
    page.drawText(`Left update ${row + 1}`, { font, size: 12, x: 42, y: 690 - row * 26 });
    page.drawText(`Right update ${row + 1}`, { font, size: 12, x: 350, y: 690 - row * 26 });
  }
  const lists = pdf.addPage();
  lists.drawText("• First bullet\n• Second bullet", { font, size: 12, lineHeight: 18, x: 45, y: 740 });
  lists.drawText("1) First step\n2) Second step", { font, size: 12, lineHeight: 18, x: 45, y: 680 });
  lists.drawText("1) New list\n2) New next", { font, size: 12, lineHeight: 18, x: 45, y: 625 });
  const layout = await readFixture(pdf, readPdfLayout);
  const archive = await JSZip.loadAsync(await buildDocx(layout));
  const xml = await xmlPart(archive, "word/document.xml");
  const paragraphs = Array.from(xml.getElementsByTagNameNS(wordNamespace, "p"));
  assert.deepEqual(paragraphs.slice(1, 7).map((element) => element.textContent), [
    "Left update 1", "Left update 2", "Left update 3", "Right update 1", "Right update 2", "Right update 3",
  ]);
  assert.equal(paragraphs[0].getElementsByTagNameNS(wordNamespace, "b").length, 1);
  assert.equal(paragraphs[0].getElementsByTagNameNS(wordNamespace, "i").length, 1);
  assert.equal(paragraphs[0].getElementsByTagNameNS(wordNamespace, "rFonts").item(0)?.getAttribute("w:ascii"), "Arial");
  assert.deepEqual(paragraphs.slice(7).map((element) => element.textContent),
    ["First bullet", "Second bullet", "First step", "Second step", "New list", "New next"]);
  const numberIds = paragraphs.slice(7).map((element) => element.getElementsByTagNameNS(wordNamespace, "numId").item(0)?.getAttribute("w:val"));
  assert.ok(numberIds.every(Boolean));
  assert.equal(numberIds[2], numberIds[3]);
  assert.equal(numberIds[4], numberIds[5]);
  assert.notEqual(numberIds[2], numberIds[4]);
  assert.equal(xml.getElementsByTagNameNS(wordNamespace, "pageBreakBefore").length, 1);
});

test("writes an aligned data grid as a Word table with individually editable cells", async () => {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf.addPage().drawText("Introduction", { font, size: 12 });
  const page = pdf.addPage();
  const grid = [["Product", "Count", "Area"], ["Alpha", "17", "North"], ["Beta", "42", "South"]];
  for (const [row, cells] of grid.entries()) {
    for (const [column, cell] of cells.entries()) {
      page.drawText(cell, { font, size: 12, x: 50 + column * 145, y: 700 - row * 24 });
    }
  }
  const archive = await JSZip.loadAsync(await buildDocx(await readFixture(pdf, readPdfLayout)));
  const xml = await xmlPart(archive, "word/document.xml");
  assert.equal(xml.getElementsByTagNameNS(wordNamespace, "tbl").length, 1);
  const rows = Array.from(xml.getElementsByTagNameNS(wordNamespace, "tr"));
  assert.deepEqual(rows.map((row) => Array.from(row.getElementsByTagNameNS(wordNamespace, "tc"))
    .map((cell) => cell.textContent)), grid);
  assert.equal(xml.getElementsByTagNameNS(wordNamespace, "pageBreakBefore").length, 1);
});
