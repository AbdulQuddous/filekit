import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { degrees, PDFDocument } from "pdf-lib";
import { editPdf } from "../src/lib/pdf-edit.ts";

const require = createRequire(import.meta.url);
const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs" as string) as typeof import("pdfjs-dist");
const fonts = join(dirname(require.resolve("pdfjs-dist/package.json")), "standard_fonts") + "/";
const { createCanvas } = require("@napi-rs/canvas") as typeof import("@napi-rs/canvas");

async function fixture() {
  const pdf = await PDFDocument.create();
  for (const [index, rotation] of [0, 90, 180, 270].entries()) {
    const page = pdf.addPage(index % 2 ? [550, 380] : [380, 550]);
    page.setCropBox(27, 36, page.getWidth() - 79, page.getHeight() - 93);
    page.setRotation(degrees(rotation));
  }
  return new File([Uint8Array.from(await pdf.save())], "mixed.pdf", { type: "application/pdf" });
}

for (const position of ["number", "top", "bottom", "center", "diagonal"] as const) {
  test(`renders ${position} in the visible page area at all four PDF rotations`, async () => {
    const job = { signal: new AbortController().signal, report() {} };
    const result = await editPdf(await fixture(), job, { text: "FILEKIT", position, start: "100" }, position === "number" ? "number" : "watermark");
    const loading = pdfjs.getDocument({ data: new Uint8Array(await result.blob.arrayBuffer()), standardFontDataUrl: fonts });
    try {
      const pdf = await loading.promise;
      for (let index = 1; index <= 4; index++) {
        const page = await pdf.getPage(index);
        const viewport = page.getViewport({ scale: 1 });
        const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
        await page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport }).promise;
        const { width, height } = canvas;
        const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
        let minX = width;
        let maxX = 0;
        let minY = height;
        let maxY = 0;
        let skew = 0;
        for (let pixel = 0; pixel < width * height; pixel++) {
          if (data[pixel * 4] >= 244) continue;
          const x = pixel % width;
          const y = Math.floor(pixel / width);
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
          skew += (x - width / 2) * (y - height / 2);
        }
        assert.ok(minX < maxX && minY < maxY, "overlay is visible");
        assert.ok(Math.abs((minX + maxX) / 2 - width / 2) < 12, "overlay is horizontally centered");
        if (position === "top") assert.ok(maxY < height / 4, "watermark is above the page body");
        else if (position === "number" || position === "bottom") assert.ok(minY > 3 * height / 4, "overlay is in the page footer");
        else assert.ok(Math.abs((minY + maxY) / 2 - height / 2) < 12, "watermark is vertically centered");
        if (position === "diagonal") assert.ok(skew < 0, "diagonal text rises across the visible page");
        else assert.ok(maxX - minX > maxY - minY, "text is horizontal in the viewer");
      }
    } finally {
      await loading.destroy();
    }
  });
}
