import assert from "node:assert/strict";
import { test } from "node:test";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { imagesToPdf, mergePdfs, rotatePdf, splitPdf } from "../src/lib/pdf-edit.ts";
import { pageIndexes } from "../src/lib/pdf-range.ts";
import { samplePng } from "./fixtures.ts";

const options = (controller = new AbortController()) => ({ signal: controller.signal, report() {} });

async function fixture(name: string, widths: number[]) {
  const pdf = await PDFDocument.create();
  for (const width of widths) pdf.addPage([width, 700]);
  return new File([Uint8Array.from(await pdf.save())], name, { type: "application/pdf" });
}

async function widths(data: ArrayBuffer) {
  const pdf = await PDFDocument.load(data);
  return pdf.getPages().map((page) => page.getWidth());
}

test("merge copies every page in selected file order", async () => {
  const first = await fixture("first.pdf", [300, 310]);
  const second = await fixture("second.pdf", [330]);
  const merged = await mergePdfs([second, first], options());
  assert.equal(merged.name, "merged.pdf");
  assert.equal(merged.blob.type, "application/pdf");
  assert.deepEqual(await widths(await merged.blob.arrayBuffer()), [330, 300, 310]);
});

test("split extracts ranges in entry order and removes duplicate pages", async () => {
  const pdf = await fixture("source.pdf", [300, 310, 320]);
  const selected = await splitPdf(pdf, "3, 1–2, 3", options());
  assert.equal(selected.name, "source-selected.pdf");
  assert.deepEqual(await widths(await selected.blob.arrayBuffer()), [320, 300, 310]);
  for (const range of ["0", "4", "3-1", "1,,2", "banana"]) {
    assert.throws(() => pageIndexes(range, 3), { message: /page numbers/ });
  }
});

test("default split returns a ZIP of single-page PDFs", async () => {
  const source = await fixture("source.pdf", [200, 210]);
  const result = await splitPdf(source, "", options());
  assert.equal(result.name, "source-pages.zip");
  const archive = await JSZip.loadAsync(await result.blob.arrayBuffer());
  assert.deepEqual(Object.keys(archive.files), ["page-1.pdf", "page-2.pdf"]);
  assert.deepEqual(await widths(await archive.file("page-1.pdf")!.async("arraybuffer")), [200]);
  assert.deepEqual(await widths(await archive.file("page-2.pdf")!.async("arraybuffer")), [210]);
});

test("creates a PDF with one image per page and rejects damaged images", async () => {
  const png = new File([Uint8Array.from(samplePng)], "sample.png", { type: "image/png" });
  const result = await imagesToPdf([png, png], options());
  assert.equal(result.name, "images.pdf");
  assert.deepEqual(await widths(await result.blob.arrayBuffer()), [1, 1]);
  await assert.rejects(imagesToPdf([new File(["bad image"], "bad.png")], options()), { message: /could not read/i });
});

test("a cancelled PDF job produces no output and may be retried", async () => {
  const file = await fixture("source.pdf", [300]);
  const controller = new AbortController();
  const job = { ...options(controller), report: () => controller.abort() };
  await assert.rejects(splitPdf(file, "", job), { name: "AbortError" });
  const retry = await splitPdf(file, "1", options());
  assert.deepEqual(await widths(await retry.blob.arrayBuffer()), [300]);
});

test("rotates selected pages and creates a landscape Letter image PDF", async () => {
  const input = await fixture("source.pdf", [300, 310]);
  const rotation = await rotatePdf(input, { range: "2", angle: "270" }, options());
  const pdf = await PDFDocument.load(await rotation.blob.arrayBuffer());
  assert.deepEqual(pdf.getPages().map((page) => page.getRotation().angle), [0, 270]);
  const image = new File([Uint8Array.from(samplePng)], "sample.png", { type: "image/png" });
  const result = await imagesToPdf([image], options(), { paper: "letter", orientation: "landscape", margin: "20" });
  const output = await PDFDocument.load(await result.blob.arrayBuffer());
  assert.deepEqual(output.getPage(0).getSize(), { width: 792, height: 612 });
});
