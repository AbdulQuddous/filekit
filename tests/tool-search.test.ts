import assert from "node:assert/strict";
import { test } from "node:test";
import { searchTools } from "../src/lib/tool-search.ts";

test("normalizes formats, case, punctuation and spaces and ranks exact tool names first", () => {
  assert.equal(searchTools("  JPEG\tTo   PNG ")[0], "jpg-to-png");
  assert.equal(searchTools("PDF→DOCX")[0], "pdf-to-word");
  assert.equal(searchTools("  reduce image size ")[0], "compress-image");
  assert.equal(searchTools("combine PDF")[0], "merge-pdf");
  assert.equal(searchTools("separate pdf")[0], "split-pdf");
  assert.equal(searchTools("change dimensions")[0], "resize-image");
  assert.equal(searchTools("unzip")[0], "zip-file-extractor");
  assert.equal(searchTools("zip files")[0], "zip-file-creator");
  assert.ok(searchTools("webp convert").includes("jpg-to-webp"));
  assert.ok(!searchTools("jpeg to png", "pdf-tools").includes("jpg-to-png"));
});
