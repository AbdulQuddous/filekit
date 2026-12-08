import { copyFile, cp, mkdir, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const manifest = require.resolve("pdfjs-dist/package.json");
const source = dirname(manifest);
const target = fileURLToPath(new URL(`../public/pdfjs/${require(manifest).version}/`, import.meta.url));
const compressionSource = dirname(require.resolve("browser-image-compression/package.json"));
const compressionTarget = fileURLToPath(new URL("../public/image-compression/", import.meta.url));
const root = fileURLToPath(new URL("../", import.meta.url));
const noticeRoot = join(root, "public", "licenses");
const { dependencies } = require(join(root, "package.json"));
const qpdfSource = join(root, "node_modules", "@wasm-zoo", "qpdf");
const qpdfTarget = join(root, "public", "qpdf", dependencies["@wasm-zoo/qpdf"]);

await Promise.all([target, compressionTarget, qpdfTarget].map((directory) => mkdir(directory, { recursive: true })));
await Promise.all([
  ...["qpdf-core.js", "qpdf-core.wasm", "LICENSES", "LICENSE", "LICENSE.wasm-zoo.txt", "manifest.json"].map((name) =>
    cp(join(qpdfSource, name), join(qpdfTarget, name), { recursive: true }),
  ),
  copyFile(join(compressionSource, "dist", "browser-image-compression.js"), join(compressionTarget, "browser-image-compression.js")),
  copyFile(join(compressionSource, "LICENSE"), join(compressionTarget, "LICENSE")),
  copyFile(join(source, "build", "pdf.worker.min.mjs"), join(target, "pdf.worker.min.mjs")),
  copyFile(join(source, "LICENSE"), join(target, "LICENSE")),
  ...["cmaps", "standard_fonts", "wasm", "iccs"].map((directory) =>
    cp(join(source, directory), join(target, directory), { recursive: true }),
  ),
]);

await Promise.all(Object.keys(dependencies).map(async (name) => {
  const installed = join(root, "node_modules", name);
  const notices = (await readdir(installed, { withFileTypes: true }))
    .filter((file) => file.isFile() && /^(?:licen[cs]e|notice|copying)(?:[._-]|$)/i.test(file.name));
  if (!notices.length) return;
  const output = join(noticeRoot, name);
  await mkdir(output, { recursive: true });
  await Promise.all(notices.map(({ name }) => copyFile(join(installed, name), join(output, name))));
}));
