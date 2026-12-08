import { expect, test, type Page } from "@playwright/test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString, StandardFonts } from "pdf-lib";
import JSZip from "jszip";
import { createRequire } from "node:module";
import { DOMParser } from "@xmldom/xmldom";
import { buildSiteOrigin, legacyToolIds, publishedPaths } from "../../src/lib/site-metadata";
import { toolIds, toolPath } from "../../src/lib/tool-catalog";
import { buildDocx } from "../../src/lib/docx";

async function pdf(name = "sample.pdf", widths = [420, 460]) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const [index, width] of widths.entries()) {
    document.addPage([width, 600]).drawText(`Editable FileKit page ${index + 1}`, { font, size: 12, x: 40, y: 540 });
  }
  return { name, mimeType: "application/pdf", buffer: Buffer.from(await document.save()) };
}

async function image(page: Page, format: "png" | "jpeg" | "webp", width = 120, height = 80) {
  const type = `image/${format}`;
  const encoded = await page.evaluate(({ type, width, height }) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d")!;
    for (let x = 0; x < width / 2; x++) {
      context.fillStyle = `rgb(${x * 17 % 256}, ${x * 39 % 256}, ${x * 19 % 256})`;
      context.fillRect(x, 0, 1, height);
    }
    return canvas.toDataURL(type, 0.99).split(",")[1];
  }, { type, width, height });
  return { name: `sample.${format === "jpeg" ? "jpg" : format}`, mimeType: type, buffer: Buffer.from(encoded, "base64") };
}

function tool(page: Page, slug: string) { return page.goto(`/tools/${slug}/`); }

async function download(page: Page, format: string) {
  const link = page.getByRole("link", { name: `Download ${format}`, exact: true });
  await expect(link).toHaveAttribute("href", /^blob:/, { timeout: 15_000 });
  const [file] = await Promise.all([page.waitForEvent("download", { timeout: 15_000 }), link.click()]);
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) };
}

function action(page: Page, name: string) { return page.getByRole("button", { name, exact: true }); }
function picker(page: Page) { return page.locator('input[type="file"]'); }

test("lossless PDF compression preserves page boxes, form content and links and keeps a smaller original", async ({ page, baseURL }) => {
  const badRequests: string[] = [];
  page.context().on("request", (request) => {
    if (/^https?:/.test(request.url()) && (!request.url().startsWith(`${baseURL}/`) ||
        !["GET", "HEAD"].includes(request.method()) || request.url().includes("private-name"))) badRequests.push(request.url());
  });
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (let index = 0; index < 15; index++) {
    document.addPage([420 + index, 600]).drawText(`Selectable page ${index + 1}`, { font, x: 40, y: 540 });
  }
  const first = document.getPage(0);
  first.setCropBox(12, 8, 400, 575);
  const field = document.getForm().createTextField("reference");
  field.setText("Keep this form value");
  field.addToPage(first, { x: 30, y: 250, width: 160, height: 22 });
  first.node.addAnnot(document.context.register(document.context.obj({
    Type: "Annot", Subtype: "Link", Rect: [20, 20, 50, 50],
    A: { S: "URI", URI: PDFString.of("https://example.invalid/") },
  })));
  const input = Buffer.from(await document.save({ useObjectStreams: false }));
  await tool(page, "compress-pdf");
  await page.getByLabel("Compression level").selectOption("high");
  await picker(page).setInputFiles({ name: "private-name.pdf", mimeType: "application/pdf", buffer: input });
  await action(page, "Compress PDF").click();
  await expect(page.getByText(/Size reduced by \d+(?:\.\d+)?%/)).toBeVisible({ timeout: 47_000 });
  const { bytes } = await download(page, "PDF");
  expect(bytes.length).toBeLessThan(input.length);
  const reopened = await PDFDocument.load(bytes);
  expect(reopened.getPages().map((item) => item.getWidth())).toEqual(document.getPages().map((item) => item.getWidth()));
  expect(reopened.getPage(0).getCropBox()).toEqual(first.getCropBox());
  expect(reopened.getForm().getTextField("reference").getText()).toBe("Keep this form value");
  const annotations = reopened.getPage(0).node.lookup(PDFName.of("Annots"), PDFArray);
  const link = annotations.asArray().map((ref) => reopened.context.lookup(ref, PDFDict))
    .find((item) => item.get(PDFName.of("Subtype")) === PDFName.of("Link"));
  expect(link?.lookup(PDFName.of("A"), PDFDict).lookup(PDFName.of("URI"), PDFString).asString()).toBe("https://example.invalid/");

  await tool(page, "extract-pdf-text");
  await picker(page).setInputFiles({ name: "compressed.pdf", mimeType: "application/pdf", buffer: bytes });
  await action(page, "Extract text").click();
  expect((await download(page, "TXT")).bytes.toString().split("\f").map((content) => content.trim())).toEqual(
    Array.from({ length: 15 }, (_, i) => `Selectable page ${i + 1}`),
  );

  await tool(page, "compress-pdf");
  const tiny = await pdf("already-small.pdf", [420]);
  await picker(page).setInputFiles(tiny);
  await action(page, "Compress PDF").click();
  await expect(page.getByText(/kept the original/)).toBeVisible({ timeout: 47_000 });
  expect((await download(page, "PDF")).bytes).toEqual(tiny.buffer);
  expect(badRequests).toEqual([]);
});

test("PDF compression refuses signature fields and malformed input and recovers without a stale download", async ({ page }) => {
  const document = await PDFDocument.create();
  const first = document.addPage();
  const field = document.getForm().createTextField("signature");
  field.addToPage(first, { x: 30, y: 250, width: 160, height: 22 });
  field.acroField.dict.set(PDFName.of("FT"), PDFName.of("Sig"));
  await tool(page, "compress-pdf");
  const alert = page.getByRole("region", { name: "Compress PDF converter" }).getByRole("alert");
  await picker(page).setInputFiles({ name: "signature-field.pdf", mimeType: "application/pdf",
    buffer: Buffer.from(await document.save({ updateFieldAppearances: false })) });
  await action(page, "Compress PDF").click();
  await expect(alert).toContainText("digital signature fields", { timeout: 47_000 });
  await expect(page.getByRole("link", { name: "Download PDF" })).toHaveCount(0);
  await picker(page).setInputFiles({ name: "malformed.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\nMissing document") });
  await action(page, "Compress PDF").click();
  await expect(alert).toContainText("Could not read this PDF", { timeout: 47_000 });
  await expect(page.getByRole("link", { name: "Download PDF" })).toHaveCount(0);
  await picker(page).setInputFiles(await pdf("recovery.pdf", [420, 500]));
  await action(page, "Compress PDF").click();
  const reopened = await PDFDocument.load((await download(page, "PDF")).bytes);
  expect(reopened.getPages().map((item) => item.getWidth())).toEqual([420, 500]);
});

async function imageInfo(page: Page, bytes: Buffer, type: string) {
  if (type === "image/png") expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  if (type === "image/jpeg") expect([...bytes.subarray(0, 2)]).toEqual([255, 216]);
  if (type === "image/webp") expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
  return page.evaluate(async ({ data, type }) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(data)], { type }));
    const size = [bitmap.width, bitmap.height];
    bitmap.close();
    return size;
  }, { data: [...bytes], type });
}

test("export includes stable routes, coherent metadata, and working tool navigation without JavaScript", async ({ browser, request }) => {
  test.setTimeout(90_000);
  const origin = buildSiteOrigin();
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.headers()["content-type"]).toContain("application/xml");
  const xml = new DOMParser().parseFromString(await sitemap.text(), "application/xml");
  const indexed = Array.from(xml.getElementsByTagName("loc"), (loc) => loc.textContent);
  expect(indexed.sort()).toEqual(origin ? publishedPaths.map((path) => origin + path).sort() : []);
  expect(indexed.some((url) => url?.includes("heic-to-jpg"))).toBe(false);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/^Allow: \//m);
  if (origin) expect(robots).toContain(`Sitemap: ${origin}/sitemap.xml`);
  else expect(robots).not.toContain("Sitemap:");
  const missing = await request.get("/tools/heic-to-jpg/");
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain("Page not found");
  const social = await request.get("/share-image.png");
  expect(social.headers()["content-type"]).toContain("image/png");
  const png = await social.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  const internalLinks = new Set<string>();
  const catalogLinks = new Set<string>();
  for (const path of [...publishedPaths, "/contact/", "/privacy-policy/", "/terms/", "/cookie-policy/"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const document = new DOMParser().parseFromString(await response.text(), "text/html");
    const metas = new Map(Array.from(document.getElementsByTagName("meta"), (meta) =>
      [meta.getAttribute("name") || meta.getAttribute("property"), meta.getAttribute("content")]));
    const title = document.getElementsByTagName("title")[0]?.textContent?.trim() ?? "";
    const description = metas.get("description")?.trim() ?? "";
    expect(title, path).not.toBe("");
    expect(description, path).not.toBe("");
    expect(titles.has(title), `Duplicate title on ${path}`).toBe(false);
    expect(descriptions.has(description), `Duplicate description on ${path}`).toBe(false);
    titles.add(title);
    descriptions.add(description);
    const main = document.getElementsByTagName("main")[0];
    const headings = Array.from(main.getElementsByTagName("*")).filter((node) => /^h[1-6]$/.test(node.tagName));
    expect(headings.filter((heading) => heading.tagName === "h1"), path).toHaveLength(1);
    expect(headings[0]?.tagName, path).toBe("h1");
    expect(headings.every((heading, i) => !i || Number(heading.tagName[1]) <= Number(headings[i - 1].tagName[1]) + 1), path).toBe(true);
    const canonical = Array.from(document.getElementsByTagName("link")).find((link) => link.getAttribute("rel") === "canonical");
    if (origin) {
      expect(canonical?.getAttribute("href"), path).toBe(origin + path);
      expect(metas.get("og:url"), path).toBe(origin + path);
      expect(metas.get("og:title"), path).toBe(title);
      expect(metas.get("og:description"), path).toBe(description);
      expect(metas.get("og:image"), path).toBe(origin + "/share-image.png");
      expect(metas.get("twitter:card"), path).toBe("summary_large_image");
      if (publishedPaths.includes(path)) expect(metas.get("robots") ?? "", path).not.toContain("noindex");
      else expect(metas.get("robots"), path).toContain("noindex");
    } else {
      expect(canonical, path).toBeUndefined();
      expect(metas.get("og:url"), path).toBeUndefined();
      expect(metas.get("robots"), path).toContain("noindex");
    }
    if (publishedPaths.includes(path) && path !== "/") {
      const ldJson = Array.from(document.getElementsByTagName("script")).find((script) => script.getAttribute("type") === "application/ld+json");
      if (origin) {
        const breadcrumbs = JSON.parse(ldJson?.textContent ?? "null");
        expect(breadcrumbs?.["@type"], path).toBe("BreadcrumbList");
        expect(breadcrumbs?.itemListElement?.[0].item, path).toBe(origin + "/");
        expect(breadcrumbs?.itemListElement?.at(-1)?.item, path).toBe(origin + path);
      } else expect(ldJson, path).toBeUndefined();
    }
    if (path.startsWith("/tools/") || path.startsWith("/blog/") && path !== "/blog/") {
      const related = Array.from(main.getElementsByTagName("section"))
        .find((section) => section.getAttribute("class")?.split(/\s+/).includes("related-tools"));
      expect(Array.from(related?.getElementsByTagName("a") ?? []).some((a) => a.getAttribute("href")?.startsWith("/tools/")), path).toBe(true);
    }
    for (const link of Array.from(document.getElementsByTagName("a"))) {
      const href = link.getAttribute("href");
      if (href?.startsWith("/") && !href.startsWith("//")) {
        internalLinks.add(href.split(/[?#]/)[0]);
        if (path === "/all-tools/") catalogLinks.add(href);
      }
    }
  }
  expect(toolIds.every((id) => catalogLinks.has(toolPath(id)))).toBe(true);
  for (const href of internalLinks) expect((await request.head(href)).status(), href).toBe(200);
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: test.info().project.use.baseURL });
  try {
    const page = await context.newPage();
    await page.goto("/pdf-tools/");
    await page.getByRole("link", { name: /^PDF to Word/ }).click();
    await expect(page.getByRole("heading", { name: "Free PDF to Word Converter" })).toBeVisible();
    await page.goto("/pdf-to-word/");
    await expect(page.getByRole("heading", { name: "Free PDF to Word Converter" })).toBeVisible();
    await expect(page).toHaveURL(/\/tools\/pdf-to-word\/$/);
    if (origin) await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", origin + "/tools/pdf-to-word/");
  } finally { await context.close(); }
});

test("Cloudflare static rules redirect legacy links and serve workers with compatible headers", async ({ request }) => {
  for (const id of legacyToolIds) {
    for (const suffix of ["", "/"]) {
      const result = await request.get(`/${id}${suffix}?source=old-bookmark`, { maxRedirects: 0 });
      expect(result.status()).toBe(301);
      expect(result.headers().location).toBe(`${toolPath(id)}?source=old-bookmark`);
    }
  }
  const require = createRequire(import.meta.url);
  const pdfjs = require("pdfjs-dist/package.json").version;
  const qpdf = require("../../package.json").dependencies["@wasm-zoo/qpdf"];
  for (const [path, mime, immutable] of [
    ["/tools/pdf-to-word/", "text/html", false],
    ["/robots.txt", "text/plain", false],
    ["/sitemap.xml", "application/xml", false],
    ["/pdf-compression-worker.js", "text/javascript", false],
    ["/image-compression/browser-image-compression.js", "text/javascript", false],
    [`/pdfjs/${pdfjs}/pdf.worker.min.mjs`, "text/javascript", true],
    [`/qpdf/${qpdf}/qpdf-core.wasm`, "application/wasm", true],
  ] as const) {
    const asset = await request.head(path);
    expect(asset.status(), path).toBe(200);
    const headers = asset.headers();
    expect(headers["content-type"], path).toContain(mime);
    expect(headers["cache-control"], path).toContain(immutable ? "immutable" : "must-revalidate");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["content-security-policy"], path).toContain("worker-src 'self' blob:");
    expect(headers["content-security-policy"], path).toContain("'wasm-unsafe-eval'");
  }
  for (const path of ["/_redirects", "/_headers", "/missing-file.wasm"]) expect((await request.get(path)).status()).toBe(404);
});

test("mobile navigation, keyboard search, category filtering, and persisted theme", async ({ page, browserName }) => {
  await page.setViewportSize({ width: 340, height: 800 });
  await page.goto("/");
  const skip = page.getByRole("link", { name: "Skip to content" });
  // The WebKit test browser can skip links during Tab navigation.
  if (browserName === "webkit") await skip.focus();
  else await page.keyboard.press("Tab");
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.locator("summary[aria-label='Navigation menu']").click();
  await page.getByRole("navigation", { name: "Mobile navigation" }).getByRole("link", { name: "All tools" }).click();
  await expect(page).toHaveURL(/\/all-tools\/$/);
  const search = page.getByRole("searchbox", { name: "Search tools" });
  await expect(async () => {
    await search.fill("editable word");
    await expect(page.getByText("3 tools found", { exact: true })).toBeAttached({ timeout: 1_000 });
  }).toPass({ timeout: 8_000 });
  await expect(page.getByRole("link", { name: /^PDF to Word/ })).toBeVisible();
  await page.getByLabel("Filter by category").selectOption("utilities");
  await expect(page.getByText("No tools match your search.")).toBeVisible();
  await action(page, "Clear filters").click();
  await expect(page.getByRole("link", { name: /^QR code generator/ })).toBeVisible();
  await action(page, "Switch color theme").click();
  const theme = await page.locator("html").getAttribute("data-theme");
  expect(["light", "dark"]).toContain(theme);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme!);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("editable DOCX conversion keeps files local and recovers from invalid input", async ({ page, baseURL }, info) => {
  const external: string[] = [];
  const badRequests: string[] = [];
  page.context().on("request", (request) => {
    if (/^https?:/.test(request.url()) && !request.url().startsWith(`${baseURL}/`)) external.push(request.url());
    if (!["GET", "HEAD"].includes(request.method())) badRequests.push(request.method());
  });
  await page.addInitScript(() => {
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    const documents = new Set<string>();
    Reflect.set(window, "filekitTestDocuments", documents);
    URL.createObjectURL = (object) => {
      const url = create(object);
      if (object instanceof Blob && object.type.endsWith("wordprocessingml.document")) documents.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      documents.delete(url);
      revoke(url);
    };
  });
  await tool(page, "pdf-to-word");
  await picker(page).setInputFiles({ name: "broken.pdf", mimeType: "application/pdf", buffer: Buffer.from("invalid") });
  await action(page, "Convert to Word").click();
  await expect(page.getByRole("region", { name: "PDF to Word converter" }).getByRole("alert")).toContainText(/could not/i);
  await picker(page).setInputFiles(await pdf());
  await expect(page.getByText(/Page 1 of 2/)).toBeVisible();
  await action(page, "Convert to Word").click();
  const output = await download(page, "DOCX");
  const archive = await JSZip.loadAsync(output.bytes);
  const xml = await archive.file("word/document.xml")!.async("string");
  expect(xml).toMatch(/<w:t[^>]*>Editable FileKit page 1<\/w:t>/);
  expect(xml).toContain("<w:pageBreakBefore");
  expect(xml).toContain("Editable FileKit page 2");
  expect(external).toEqual([]);
  expect(badRequests).toEqual([]);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "filekitTestDocuments").size)).toBe(1);
  await action(page, "Start over").click();
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "filekitTestDocuments").size)).toBe(0);
  const specimen = info.outputPath("editable-sample.docx");
  await mkdir(dirname(specimen), { recursive: true });
  await writeFile(specimen, output.bytes);
});

const pathFormats = [
  ["jpg-to-png", "jpeg", "PNG", "image/png"], ["png-to-jpg", "png", "JPG", "image/jpeg"],
  ["jpg-to-webp", "jpeg", "WEBP", "image/webp"], ["webp-to-jpg", "webp", "JPG", "image/jpeg"],
  ["png-to-webp", "png", "WEBP", "image/webp"], ["webp-to-png", "webp", "PNG", "image/png"],
] as const;

for (const [slug, input, format, mime] of pathFormats) {
  test(`${slug} writes the correct media type and dimensions`, async ({ page }) => {
    await tool(page, slug);
    await picker(page).setInputFiles(await image(page, input));
    await action(page, `Convert to ${format === "WEBP" ? "WebP" : format}`).click();
    expect(await imageInfo(page, (await download(page, format)).bytes, mime)).toEqual([120, 80]);
  });
}

test("image crop, proportional resize, rotation, flip, watermark, metadata removal and color", async ({ page }) => {
  const fixture = await image(page, "png");
  for (const [slug, label, size] of [
    ["crop-image", "Crop image", [40, 40]], ["resize-image", "Resize image", [60, 40]],
    ["rotate-image", "Rotate image", [80, 120]], ["flip-image", "Flip image", [120, 80]],
    ["watermark-image", "Watermark image", [120, 80]], ["remove-image-metadata", "Remove image metadata", [120, 80]],
  ] as const) {
    await tool(page, slug);
    await picker(page).setInputFiles(fixture);
    if (slug === "crop-image") {
      await page.getByLabel("Aspect ratio").selectOption("1");
      await page.getByLabel("Crop height (%)").fill("50");
    }
    if (slug === "resize-image") await page.getByLabel("Resize mode").selectOption("percent");
    if (slug === "watermark-image") await page.getByLabel("Watermark text").fill("Test");
    await action(page, label).click();
    expect(await imageInfo(page, (await download(page, "PNG")).bytes, "image/png")).toEqual(size);
  }
  await tool(page, "image-color-picker");
  await picker(page).setInputFiles(fixture);
  await page.getByLabel("From left (%)").fill("100");
  await action(page, "Image color picker").click();
  expect((await download(page, "TXT")).bytes.toString()).toContain("RGBA (0, 0, 0, 0.00)");
});

test("batch, favicon, target-size, and standard image compression outputs", async ({ page }) => {
  const png = await image(page, "png");
  const jpeg = await image(page, "jpeg", 2400, 1000);
  await tool(page, "compress-image");
  await picker(page).setInputFiles([jpeg, png]);
  await action(page, "Compress image").click();
  const compressed = await JSZip.loadAsync((await download(page, "ZIP")).bytes);
  expect(Object.keys(compressed.files)).toHaveLength(2);
  const compressedPhoto = await compressed.file(/^1-/)[0].async("nodebuffer");
  expect(compressedPhoto.length).toBeLessThan(jpeg.buffer.length);
  await tool(page, "compress-image-to-kb");
  await picker(page).setInputFiles(jpeg);
  await page.getByLabel("Target size", { exact: true }).selectOption("10");
  await action(page, "Compress image to target KB").click();
  const target = await download(page, "JPG");
  expect(target.bytes.length).toBeLessThan(jpeg.buffer.length);
  await expect(page.getByRole("status")).toContainText("KB");
  await tool(page, "batch-image-converter");
  await picker(page).setInputFiles([png, jpeg]);
  await action(page, "Batch image converter").click();
  const batch = await JSZip.loadAsync((await download(page, "ZIP")).bytes);
  expect(Object.keys(batch.files)).toHaveLength(2);
  expect(Object.keys(batch.files).every((name) => name.endsWith(".png"))).toBe(true);
  await tool(page, "favicon-generator");
  await picker(page).setInputFiles(png);
  await action(page, "Favicon generator").click();
  const icons = await JSZip.loadAsync((await download(page, "ZIP")).bytes);
  expect(Object.keys(icons.files)).toEqual(["favicon-16.png", "favicon-32.png", "favicon-48.png", "favicon.ico"]);
  expect([...(await icons.file("favicon.ico")!.async("nodebuffer")).subarray(0, 6)]).toEqual([0, 0, 1, 0, 1, 0]);
});

test("PDF range workflows, page output, cancellation, and both image input routes", async ({ page }) => {
  test.setTimeout(60_000);
  const fixture = await pdf();
  for (const [slug, label, inputLabel, input, expected] of [
    ["split-pdf", "Split PDF", "Pages to extract", "2", [460]],
    ["extract-pdf-pages", "Extract pages", "Pages to extract", "2", [460]],
    ["reorder-pdf-pages", "Reorder pages", "New page order", "2,1", [460, 420]],
    ["delete-pdf-pages", "Delete pages", "Pages to remove", "1", [460]],
  ] as const) {
    await tool(page, slug);
    await picker(page).setInputFiles(fixture);
    await expect(page.getByRole("region", { name: "PDF page preview" }).locator("img").first()).toBeVisible();
    await page.getByLabel(inputLabel).fill(input);
    await action(page, label).click();
    expect((await PDFDocument.load((await download(page, "PDF")).bytes)).getPages().map((p) => p.getWidth())).toEqual(expected);
  }
  await tool(page, "rotate-pdf");
  await picker(page).setInputFiles(fixture);
  await expect(page.getByRole("region", { name: "PDF page preview" }).locator("img").first()).toBeVisible();
  await page.getByLabel("Pages to rotate").fill("2");
  await action(page, "Rotate PDF").click();
  expect((await PDFDocument.load((await download(page, "PDF")).bytes)).getPages().map((p) => p.getRotation().angle)).toEqual([0, 90]);
  await tool(page, "merge-pdf");
  await picker(page).setInputFiles([fixture, await pdf("next.pdf", [490])]);
  await action(page, "Move next.pdf up").click();
  await expect(page.getByRole("list", { name: "Files in output order" }).getByRole("listitem").first()).toContainText("next.pdf");
  await action(page, "Merge PDFs").click();
  expect((await PDFDocument.load((await download(page, "PDF")).bytes)).getPages().map((p) => p.getWidth())).toEqual([490, 420, 460]);
  for (const format of ["jpeg", "png"] as const) {
    await tool(page, format === "jpeg" ? "jpg-to-pdf" : "png-to-pdf");
    await picker(page).setInputFiles(await image(page, format));
    await page.getByLabel("Page size").selectOption("letter");
    await page.getByLabel("Orientation").selectOption("landscape");
    await action(page, "Create PDF").click();
    expect((await PDFDocument.load((await download(page, "PDF")).bytes)).getPage(0).getSize()).toEqual({ width: 792, height: 612 });
  }
  await tool(page, "pdf-to-jpg");
  await picker(page).setInputFiles(fixture);
  await page.getByLabel("Pages to export").fill("2");
  await page.getByLabel("Resolution (DPI)").selectOption("72");
  await action(page, "Export JPG").click();
  expect(await imageInfo(page, (await download(page, "JPG")).bytes, "image/jpeg")).toEqual([460, 600]);
  await tool(page, "pdf-to-png");
  await picker(page).setInputFiles(await pdf("long.pdf", Array(25).fill(500)));
  await action(page, "Export PNG").click();
  await action(page, "Cancel").click();
  await expect(page.getByText(/Processing cancelled/)).toBeVisible();
  await picker(page).setInputFiles(fixture);
  await action(page, "Export PNG").click();
  expect(Object.keys((await JSZip.loadAsync((await download(page, "ZIP")).bytes)).files)).toEqual(["page-1.png", "page-2.png"]);
});

test("PDF annotations, text extraction, and real local text-format downloads", async ({ page }) => {
  test.setTimeout(60_000);
  const input = await pdf();
  for (const [slug, label] of [["add-pdf-page-numbers", "Add page numbers"], ["add-pdf-watermark", "Add watermark"]] as const) {
    await tool(page, slug);
    await picker(page).setInputFiles(input);
    await expect(page.getByRole("img", { name: "Preview of the first page" })).toBeVisible();
    if (slug.endsWith("watermark")) await page.getByLabel("Watermark text").fill("FILEKIT");
    await action(page, label).click();
    expect((await PDFDocument.load((await download(page, "PDF")).bytes)).getPageCount()).toBe(2);
  }
  await tool(page, "extract-pdf-text");
  await picker(page).setInputFiles(input);
  await action(page, "Extract text").click();
  expect((await download(page, "TXT")).bytes.toString()).toContain("Editable FileKit page 2");
  await tool(page, "text-to-pdf");
  await page.getByLabel("Input text").fill("Local text content");
  await action(page, "Text to PDF").click();
  expect((await PDFDocument.load((await download(page, "PDF")).bytes)).getPageCount()).toBe(1);
  await tool(page, "text-to-word");
  await page.getByLabel("Input text").fill("Editable text document");
  await action(page, "Text to Word").click();
  const docx = await JSZip.loadAsync((await download(page, "DOCX")).bytes);
  expect(await docx.file("word/document.xml")!.async("text")).toContain("Editable text document");
  await tool(page, "qr-code-generator");
  await page.getByLabel("Input text").fill("https://filekit.example/");
  await action(page, "QR code generator").click();
  expect(await imageInfo(page, (await download(page, "PNG")).bytes, "image/png")).toEqual([384, 384]);
  await tool(page, "zip-file-creator");
  await picker(page).setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("zip test") });
  await action(page, "Create ZIP").click();
  expect(await (await JSZip.loadAsync((await download(page, "ZIP")).bytes)).file("1-notes.txt")!.async("text")).toBe("zip test");
});

test("safe basic SVG, photo dimensions, bounded ZIP extraction, and DOCX to PDF", async ({ page, baseURL }) => {
  test.setTimeout(60_000);
  const leaks: string[] = [];
  page.context().on("request", (request) => {
    if (!/^https?:/.test(request.url())) return;
    if (!request.url().startsWith(`${baseURL}/`) || !["GET", "HEAD"].includes(request.method()) ||
        /local-only-filename|greeting\.txt|second\.txt/.test(request.url()) || request.postData()) {
      leaks.push(request.url());
    }
  });
  await tool(page, "svg-to-png");
  const svg = (markup: string) => ({ name: "drawing.svg", mimeType: "image/svg+xml", buffer: Buffer.from(markup) });
  await picker(page).setInputFiles(svg('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><style>rect { fill: red }</style><rect width="40" height="20"/></svg>'));
  await action(page, "Convert to PNG").click();
  await expect(page.getByRole("region", { name: "SVG to PNG converter" }).getByRole("alert")).toContainText("unsupported elements");
  await picker(page).setInputFiles(svg('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="40" height="20" fill="#f22"/></svg>'));
  await action(page, "Convert to PNG").click();
  expect(await imageInfo(page, (await download(page, "PNG")).bytes, "image/png")).toEqual([80, 40]);
  await tool(page, "passport-photo-formatter");
  await picker(page).setInputFiles(await image(page, "png"));
  await page.getByLabel("Photo dimensions").selectOption("2x2");
  await action(page, "Passport photo formatter").click();
  expect(await imageInfo(page, (await download(page, "JPG")).bytes, "image/jpeg")).toEqual([600, 600]);
  await tool(page, "zip-file-extractor");
  const archive = new JSZip();
  archive.file("greeting.txt", "hello");
  archive.file("second.txt", "world");
  await picker(page).setInputFiles({ name: "local-only-filename.zip", mimeType: "application/zip",
    buffer: await archive.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }) });
  await action(page, "Extract files").click();
  const waitForDownload = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download 2-second.txt" }).click();
  expect(await readFile(await (await waitForDownload).path(), "utf8")).toBe("world");
  await tool(page, "word-to-pdf");
  await picker(page).setInputFiles({ name: "sample.docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: Buffer.from(await buildDocx([["Editable Word text"]])) });
  await action(page, "Convert to PDF").click();
  const output = await download(page, "PDF");
  expect((await PDFDocument.load(output.bytes)).getPageCount()).toBe(1);
  await tool(page, "extract-pdf-text");
  await picker(page).setInputFiles({ name: "sample.pdf", mimeType: "application/pdf", buffer: output.bytes });
  await action(page, "Extract text").click();
  expect((await download(page, "TXT")).bytes.toString()).toContain("Editable Word text");
  expect(leaks).toEqual([]);
});

test("search aliases and selectable PDF previews drive the real page range", async ({ page }) => {
  await page.goto("/all-tools/");
  await page.getByRole("searchbox").fill("JPEG to PNG");
  await expect(page.getByRole("link", { name: /^JPG to PNG/ })).toBeVisible();
  await tool(page, "split-pdf");
  await picker(page).setInputFiles(await pdf("preview-sample.pdf", [400, 430, 450, 470, 490, 510, 530]));
  await expect(action(page, "Page 1")).toBeVisible();
  await expect(action(page, "Page 7")).toHaveCount(0);
  await action(page, "Next pages").click();
  await action(page, "Page 7").click();
  await expect(page.getByLabel("Pages to extract")).toHaveValue("7");
  await expect(page.getByText("1 of 7 pages selected.")).toBeVisible();
  await action(page, "Split PDF").click();
  const result = await PDFDocument.load((await download(page, "PDF")).bytes);
  expect(result.getPages().map((entry) => entry.getWidth())).toEqual([530]);

  await tool(page, "merge-pdf");
  await picker(page).setInputFiles([await pdf("first.pdf", [400, 430]), await pdf("second.pdf", [400])]);
  await expect(page.getByText("3 total pages")).toBeVisible();
  await expect(page.getByRole("img", { name: "Preview of the first page" })).toHaveCount(2);
});

test("the crop overlay can move and resize, and its dimensions match the downloaded bitmap", async ({ page }) => {
  await tool(page, "crop-image");
  await picker(page).setInputFiles(await image(page, "png"));
  await page.getByLabel("Crop width (%)").fill("50");
  await page.getByLabel("Crop height (%)").fill("50");
  const overlay = page.locator(".crop-interactive");
  await expect(overlay).toBeVisible();
  await overlay.scrollIntoViewIfNeeded();
  const area = (await overlay.boundingBox())!;
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width / 2 + 10, area.y + area.height / 2 + 8, { steps: 3 });
  await page.mouse.up();
  await expect.poll(async () => Number(await page.getByLabel("Left edge (%)").inputValue())).toBeGreaterThan(0);
  const corner = page.locator(".crop-resize");
  await corner.scrollIntoViewIfNeeded();
  const handle = (await corner.boundingBox())!;
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width / 2 + 12, handle.y + handle.height / 2 + 8, { steps: 3 });
  await page.mouse.up();
  await expect.poll(async () => Number(await page.getByLabel("Crop width (%)").inputValue())).toBeGreaterThan(50);
  const dimensions = (await page.getByText(/Crop output:/).textContent())!.match(/(\d+) × (\d+)/)!.slice(1).map(Number);
  await action(page, "Crop image").click();
  expect(await imageInfo(page, (await download(page, "PNG")).bytes, "image/png")).toEqual(dimensions);
});
