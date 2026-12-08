import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, relative, resolve } from "node:path";
import { legacyToolIds, publishedPaths } from "../src/lib/site-metadata.ts";
import { toolPath } from "../src/lib/tool-catalog.ts";

const limit = 25 * 1024 * 1024;
const maxFiles = 20_000;
const root = resolve("out");
const require = createRequire(import.meta.url);
const pdfjs = require("pdfjs-dist/package.json").version;
const qpdf = require("../package.json").dependencies["@wasm-zoo/qpdf"];
const assets = [
  "404.html", "robots.txt", "sitemap.xml", "share-image.png", "pdf-compression-worker.js",
  "image-compression/browser-image-compression.js", `pdfjs/${pdfjs}/pdf.worker.min.mjs`,
  `qpdf/${qpdf}/qpdf-core.js`, `qpdf/${qpdf}/qpdf-core.wasm`, `qpdf/${qpdf}/LICENSES/QPDF-NOTICE.md`,
  ...publishedPaths.map((path) => path.slice(1) + "index.html"),
];

for (const name of ["_headers", "_redirects"]) {
  const [source, exported] = await Promise.all([readFile(join("public", name)), readFile(join(root, name))]);
  assert.deepEqual(exported, source, `${name} must be copied into the export.`);
}

// Keep crawler response headers scoped to branch and deployment hosts.
const headerLines = (await readFile(join(root, "_headers"), "utf8")).split(/\r?\n/);
const robotsRules = [];
let headerPattern = "";
for (const line of headerLines) {
  const value = line.trim();
  if (!value || value.startsWith("#")) continue;
  if (!/^\s/.test(line)) headerPattern = value;
  else if (/^x-robots-tag\s*:/i.test(value)) robotsRules.push([headerPattern, value.toLowerCase()]);
}
assert.deepEqual(robotsRules, [["https://:version.:project.pages.dev/*", "x-robots-tag: noindex"]],
  "Only Cloudflare Pages preview hosts should receive an X-Robots-Tag from _headers.");

for (const asset of assets) {
  const info = await stat(join(root, asset));
  assert.ok(info.isFile() && info.size, `Missing or empty asset: ${asset}`);
}
const redirects = (await readFile(join(root, "_redirects"), "utf8")).split(/\r?\n/).map((line) => line.trim());
for (const id of legacyToolIds) {
  for (const suffix of ["", "/"]) {
    assert.ok(redirects.includes(`/${id}${suffix} ${toolPath(id)} 301`), `Missing legacy redirect for /${id}${suffix}`);
  }
}
const qpdfWasm = await readFile(join(root, `qpdf/${qpdf}/qpdf-core.wasm`));
assert.deepEqual([...qpdfWasm.subarray(0, 4)], [0, 97, 115, 109], "QPDF is missing a valid WebAssembly header.");

const entries = await readdir(root, { recursive: true, withFileTypes: true });
const files = entries.filter((entry) => entry.isFile());
assert.ok(entries.every((entry) => entry.isDirectory() || entry.isFile()), "Static export contains a non-regular file.");
assert.ok(files.length <= maxFiles, `Export has ${files.length} files. Pages Free allows ${maxFiles}.`);
let largest = { path: "", size: 0 };
let total = 0;
for (const entry of files) {
  const file = join(entry.parentPath, entry.name);
  const path = relative(root, file).replaceAll("\\", "/");
  const { size } = await stat(file);
  assert.ok(size <= limit, `${path} is ${size} bytes. Pages allows 25 MiB per asset.`);
  if (size > largest.size) largest = { path, size };
  total += size;
}
console.log(`Verified ${files.length} files (${total} bytes), ${publishedPaths.length} indexable route files, and six legacy redirects.`);
console.log(`Largest asset: ${largest.path} (${largest.size} bytes). QPDF WASM: ${qpdfWasm.length} bytes.`);
