import assert from "node:assert/strict";
import { test } from "node:test";
import { baseName, formatSize } from "../src/lib/file-job.ts";
import { inspectImage } from "../src/lib/image-file.ts";
import { cropRegion } from "../src/lib/image-transform.ts";
import { samplePng } from "./fixtures.ts";

test("reads PNG dimensions and rejects an oversized or fake image header", async () => {
  const png = new File([Uint8Array.from(samplePng)], "image.png");
  assert.deepEqual(await inspectImage(png), { type: "image/png", width: 1, height: 1 });
  const modified = Uint8Array.from(samplePng);
  new DataView(modified.buffer).setUint32(16, 50000);
  await assert.rejects(inspectImage(new File([modified], "huge.png")), /25 megapixels/);
  await assert.rejects(inspectImage(new File(["invalid"], "fake.jpg")), /Choose a valid/);
});

test("crop bounds are clamped to the image and preserve supported aspect ratios", () => {
  assert.deepEqual(cropRegion(1200, 800, { x: "10", y: "25", ratio: "1" }), { x: 120, y: 200, width: 600, height: 600 });
  assert.deepEqual(cropRegion(10, 10, { x: "100", y: "100" }), { x: 9, y: 9, width: 1, height: 1 });
});

test("download filename and size displays use safe values", () => {
  assert.equal(baseName("../../some:file.pdf"), "-..-some-file");
  assert.equal(formatSize(1536), "1.5 KiB");
  assert.equal(formatSize(2 * 1024 * 1024), "2.0 MiB");
});
