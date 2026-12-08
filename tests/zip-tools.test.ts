import assert from "node:assert/strict";
import { test } from "node:test";
import JSZip from "jszip";
import { extractZip, openZip } from "../src/lib/open-zip.ts";

const job = { signal: new AbortController().signal, report() {} };

test("extracts local entries byte-for-byte and uses safe names", async () => {
  const input = new JSZip();
  input.file("nested/report.txt", "report");
  input.file("data.bin", Uint8Array.of(0, 127, 255));
  const file = new File([await input.generateAsync({ type: "arraybuffer", compression: "DEFLATE" })], "sample.zip");
  const result = await extractZip(file, job);
  assert.equal(result.name, "1-report.txt");
  assert.equal(await result.blob.text(), "report");
  assert.equal(result.additional[0].name, "2-data.bin");
  assert.deepEqual(new Uint8Array(await result.additional[0].blob.arrayBuffer()), Uint8Array.of(0, 127, 255));
});

test("rejects a non-ZIP and refuses archives above the entry limit", async () => {
  await assert.rejects(openZip(new File(["invalid"], "fake.zip"), job.signal), /single-part ZIP/);
  const oversized = new JSZip();
  for (let index = 0; index <= 100; index++) oversized.file(`${index}.txt`, "test");
  await assert.rejects(openZip(new File([await oversized.generateAsync({ type: "arraybuffer" })], "large.zip"), job.signal), /100 entries/);
});

test("verifies stored and deflated entries, including empty and Unicode files", async () => {
  for (const compression of ["STORE", "DEFLATE"] as const) {
    const input = new JSZip();
    input.file("unicodé.txt", "hello");
    input.file("empty.txt", "");
    const buffer = await input.generateAsync({ type: "arraybuffer", compression, streamFiles: true });
    const result = await extractZip(new File([buffer], "valid.zip"), job);
    assert.equal(await result.blob.text(), "hello");
    assert.equal(result.additional[0].blob.size, 0);
  }
});

test("rejects a ZIP whose stored entry was damaged without changing its length", async () => {
  const input = new JSZip();
  input.file("notes.txt", "hello world");
  const buffer = await input.generateAsync({ type: "arraybuffer", compression: "STORE" });
  const view = new DataView(buffer);
  const start = 30 + view.getUint16(26, true) + view.getUint16(28, true);
  view.setUint8(start, "H".charCodeAt(0));
  await assert.rejects(extractZip(new File([buffer], "damaged.zip"), job), /checksum/);
});
