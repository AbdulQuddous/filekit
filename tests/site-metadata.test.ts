import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSiteOrigin, pageMetadata, publishedPaths, resolveSiteOrigin } from "../src/lib/site-metadata.ts";
import { categoryIds, isToolId, toolIds, toolPath } from "../src/lib/tool-catalog.ts";

test("accepts only a confirmed HTTPS origin for absolute metadata URLs", () => {
  assert.equal(resolveSiteOrigin("  "), undefined);
  assert.equal(resolveSiteOrigin("  https://filekit.example/ "), "https://filekit.example");
  assert.equal(resolveSiteOrigin("https://filekit-89x.pages.dev/"), "https://filekit-89x.pages.dev");
  for (const value of ["filekit.example", "ftp://filekit.example", "https://u:p@filekit.example",
    "https://filekit.example/path/", "https://filekit.example/?q=1", "https://filekit.example/#",
    "http://filekit.example", "https://preview.filekit-89x.pages.dev", "https://12ab34cd.filekit-89x.pages.dev."]) {
    assert.throws(() => resolveSiteOrigin(value), /SITE_URL/);
  }
});

test("Cloudflare preview branches ignore a production origin inherited at build time", () => {
  const env = { CF_PAGES: "1", SITE_URL: "https://filekit-89x.pages.dev", CF_PAGES_URL: "https://12ab34cd.filekit-89x.pages.dev" };
  assert.equal(buildSiteOrigin({ ...env, CF_PAGES_BRANCH: "preview" }), undefined);
  assert.equal(buildSiteOrigin(env), undefined);
  assert.equal(buildSiteOrigin({ ...env, CF_PAGES_BRANCH: "main" }), env.SITE_URL);
  assert.equal(buildSiteOrigin({ CF_PAGES_URL: "https://build.project.pages.dev" }), undefined);
});

test("sitemap inventory preserves stable public tool and category routes", () => {
  assert.equal(new Set(publishedPaths).size, publishedPaths.length);
  assert.ok(publishedPaths.includes("/tools/pdf-to-word/"));
  assert.ok(!publishedPaths.includes("/pdf-to-word/"));
  for (const id of toolIds) {
    assert.ok(isToolId(id));
    assert.ok(publishedPaths.includes(toolPath(id)));
  }
  for (const id of categoryIds) assert.ok(publishedPaths.includes(`/${id}/`));
});

test("preview metadata omits origin-dependent URLs and production uses the configured origin", (t) => {
  const previous = process.env.SITE_URL;
  t.after(() => {
    if (previous === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = previous;
  });
  delete process.env.SITE_URL;
  const preview = pageMetadata("/merge-pdf/", "Merge PDF", "Combine PDFs.");
  assert.equal(preview.alternates, undefined);
  assert.equal(preview.openGraph?.url, undefined);

  process.env.SITE_URL = "https://filekit.example";
  const published = pageMetadata("/merge-pdf/", "Merge PDF", "Combine PDFs.");
  assert.equal(String(published.alternates?.canonical), "https://filekit.example/merge-pdf/");
  assert.equal(String(published.openGraph?.url), "https://filekit.example/merge-pdf/");
  assert.equal(published.openGraph?.title, "Merge PDF | FileKit");
});
