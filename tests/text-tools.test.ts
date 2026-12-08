import assert from "node:assert/strict";
import { test } from "node:test";
import { processText } from "../src/lib/text-tools.ts";

test("counts words, graphemes and lines, and converts title case", async () => {
  assert.equal((await processText("word-counter", "hello world\nsecond line", {})).text, "4 words · 2 lines");
  assert.equal((await processText("character-counter", "a 👩‍💻", {})).text, "3 characters · 2 excluding whitespace");
  assert.equal((await processText("case-converter", "hÉLLO world", { case: "title" })).text, "Héllo World");
  assert.equal((await processText("remove-duplicate-lines", "first\r\nsecond\nfirst", {})).text, "first\nsecond");
});

test("formats JSON, handles CSV quoting, and escapes spreadsheet formulas", async () => {
  assert.equal((await processText("json-formatter", '{"key":2}', {})).text, '{\n  "key": 2\n}');
  await assert.rejects(processText("json-formatter", "{value:}", {}), /valid JSON/);
  const parsed = await processText("csv-to-json", 'name,comment\nAda,"hello, world"', {});
  assert.deepEqual(JSON.parse(parsed.text!), [{ name: "Ada", comment: "hello, world" }]);
  const csv = await processText("json-to-csv", '[{"value":"=1+1"},{"value":"hello"}]', {});
  assert.match(csv.text!, /'=1\+1/);
});

test("Base64 round-trips Unicode and rejects invalid UTF-8", async () => {
  const encoded = (await processText("base64-encoder", "مرحبا café ✨", {})).text!;
  assert.equal((await processText("base64-decoder", encoded, {})).text, "مرحبا café ✨");
  await assert.rejects(processText("base64-decoder", "/w==", {}), /valid Base64/);
});

test("formats exact JSON numbers without quoting or coercing them", async () => {
  const json = '{"nested":[9007199254740993,-9007199254740993,0.123456789123456789,1.30e+400,-0.0]}';
  const formatted = (await processText("json-formatter", json, {})).text!;
  assert.equal(formatted.replace(/\s/g, ""), json);
  await assert.rejects(processText("json-formatter", '{"n":01}', {}), /valid JSON/);
});

test("exports exact numeric CSV fields while neutralizing formula strings", async () => {
  const json = '[{"id":9007199254740993,"debit":-9007199254740993,"decimal":1.234e-37,"note":"-1+4"}]';
  const csv = (await processText("json-to-csv", json, {})).text!;
  assert.match(csv, /9007199254740993,-9007199254740993,1\.234e-37,'-1\+4/);
  await assert.rejects(processText("json-to-csv", "[1,2]", {}), /array of records/);
});

test("accepts one-column and header-only CSV, preserving quoted empties and exact IDs", async () => {
  const text = '\uFEFFid\r\n9007199254740993\r\n""\r\n"two\r\nlines, one field"';
  const converted = await processText("csv-to-json", text, {});
  assert.deepEqual(JSON.parse(converted.text!), [
    { id: "9007199254740993" }, { id: "" }, { id: "two\r\nlines, one field" },
  ]);
  for (const header of ["name", "name\n", "name,city\n", "\uFEFFname,city\r\n"]) {
    assert.equal((await processText("csv-to-json", header, {})).text, "[]");
  }
  for (const malformed of ['name\n"unterminated', "id,name\n1", "id,id\n1,2", "id,name\n1,2,3"]) {
    await assert.rejects(processText("csv-to-json", malformed, {}), /valid CSV/);
  }
});
