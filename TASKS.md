# FileKit tasks

## Phase 1 · Foundation · Complete

- [x] Inspect existing dependencies and choose the application, styling, testing, and DOCX stack.
- [x] Write four phase documents and the local development guide.
- [x] Initialize Git and add application and quality-check configuration.
- [x] Add browser-local PDF text extraction and editable DOCX proof of concept.
- [x] Pass all four automated tests, ESLint, TypeScript checks, and the production build.
- [x] Verify production conversion, error recovery, local asset requests, and DOCX download in Chromium.
- [x] Open, edit, save, and reopen a browser-generated DOCX in Microsoft Word.

## Phase 2 · Browser tools · Complete

- [x] Expand PDF fixtures and support right-to-left Word paragraphs.
- [x] Ship PDF merge, split, images-to-PDF, PDF-to-PNG, and image compression.
- [x] Share input validation, progress, cancellation, and local downloads across all six tools.
- [x] Evaluate on-device OCR with same-origin assets and document the limits of the prototype.
- [x] Pass tests, lint, type checking, build, the production browser smoke test, and a Microsoft Word edit/save/reopen check.

## Phase 3 · Discovery · Complete

- [x] Publish the tool catalog, category pages, breadcrumbs, and related-tool links in static HTML.
- [x] Generate route metadata, a shared social image, sitemap, and robots from the build configuration.
- [x] Improve keyboard focus, navigator links, status announcements, and control contrast.
- [x] Verify all nine public pages with and without a configured origin, and pass automated checks, keyboard testing, and responsive browser checks.

## Phase 4 · Release

- [x] Add locked-install CI and a repeatable Playwright suite against the production export.
- [x] Verify core downloads, malformed file handling, cancellation, local networking, and object URL cleanup in Chrome.
- [x] Open, edit, save, and reopen the latest browser-generated DOCX in Microsoft Word.
- [x] Document deployment, caching, required MIME types, and artifact rollback.
- [ ] Verify Firefox, Safari, assistive technology, and LibreOffice compatibility.
- [ ] Confirm the public origin, support address, hosting environment, and policy approval, then verify an authorized deployment.

## Master brief expansion

- [x] Configure Tailwind, Geist, the import alias, branded UI, theme preference, and mobile navigation.
- [x] Add searchable directory and category filters, canonical `/tools/` routes, and compatibility paths for the six original tools.
- [x] Add core image settings, image previews, batch conversion, PDF page operations, PDF preview, and JPG/PNG outputs.
- [x] Produce editable DOCX with the `docx` package and verify headings, text blocks, page breaks, and right-to-left text.
- [x] Add five static guides, owner-review policy drafts, a custom 404, breadcrumb structured data, social metadata, and search verification configuration.
- [x] Verify 49 tool routes, including text-only DOCX-to-PDF, bounded ZIP extraction, and basic SVG rasterization.
- [x] Document optional consent-based guide ad placement and a file-data-free analytics design. The default build keeps both disabled.
- [ ] Evaluate HEIC decoding on supported browsers and review redistribution terms before making HEIC to JPG available.
- [x] Verify lossless QPDF compression on multi-page, small and form-bearing test PDFs. Include the working compression route in the static catalog.
- [ ] Evaluate advanced PDF-to-Word table and image fidelity, production OCR, and richer document previews separately.
- [ ] Review and verify any advertising provider, analytics integration, or premium service before enabling it.

## Final development brief

### Phase 1 · Data integrity

- [x] Preserve exact number tokens in JSON formatting and CSV export. Parse single-column and header-only CSV, quoted fields, BOMs and exact text identifiers. Reject malformed CSV.
- [x] Keep PDF overlays inside the visible page box at 0°, 90°, 180° and 270°. Verify numbers and all four watermark positions in rendered portrait and landscape pages.
- [x] Validate ZIP entry paths, sizes and streamed CRCs. Verify valid stored and deflated entries and reject a corrupted entry.

### Phase 2 · Tool workflows

- [x] Add ranked catalog aliases, merge document counts and per-file previews, and selectable thumbnail batches for split, extract, delete and rotate.
- [x] Add a movable, resizable crop box with aspect presets, visible pixel dimensions and numeric controls.
- [x] Verify crop movement with simulated touch and merge preview updates after reordering and removal in Chrome.
- [x] Add tool-specific instructions, troubleshooting for common conversion failures and related-workflow links.

### Phase 3 · Missing tools

- [x] Add lossless PDF compression with three levels, original and output sizes, cancellation, and an original-byte fallback when the resulting file is no smaller.
- [x] Evaluate HEIC decoding locally and verify true JPEG output in a prototype.
- [ ] Select a redistribution approach for HEIC and validate limits and codec variants across the supported browsers before shipping the route.

### Phase 4 · Editable Word fidelity

- [x] Preserve editable text and source-page breaks. Improve clear two-column reading order, fallback fonts, available whole-line bold and italic styling, short semantic lists and aligned numeric tables.
- [x] Open a browser-generated DOCX in Microsoft Word, edit a table cell, save, and reopen the document with the edit intact.
- [ ] Extend PDF-to-Word coverage for embedded images, mixed inline styles, complex reading order, and less structured tables. OCR remains a separate effort.

## Cloudflare Pages prelaunch

- [x] Pin Node 24.20.0 and validate the complete static export against Pages file and size limits.
- [x] Add Pages security and cache rules, permanent redirects for all six legacy URLs, and verify the custom 404, worker MIME types and cache headers in the static test server.
- [x] Verify the 50 tool pages and 64 sitemap URLs with a fixture HTTPS origin. Check unique titles and descriptions, canonical and social metadata, static headings, breadcrumbs, links, guides and exclusions.
- [x] Verify an empty sitemap and page-level `noindex` with no origin and on a Pages preview branch that inherits a fixture production origin.
- [x] Run local Chrome, Firefox and WebKit suites and record browser-specific results in the deployment guide.
- [x] Measure local Lighthouse performance, initial JavaScript and prefetch traffic. Remove eager prefetch for tool cards.
- [x] Preserve local processing and keep analytics and advertising disabled in the deployment guide.
- [ ] Recheck Firefox’s WebP downloads and complete real Safari, LibreOffice and manual screen-reader testing.
- [ ] Confirm the public custom domain and support address, approve the draft policies, and run the live Pages and HTTPS checks.
- [ ] Verify search ownership and submit the live canonical sitemap once the domain is active.

## Production Pages indexing

- [x] Reproduce the live `X-Robots-Tag: noindex` response and remove the production-host rule from the static export.
- [x] Keep the preview-only header rule and guard its scope during the build.
- [x] Verify the production origin, 64 sitemap URLs, preview indexing safeguards, and worker-backed workflows in the corrected export. Both builds, lint, TypeScript, 39 automated tests, and 19 production Chrome tests passed.
- [ ] Deploy the corrected revision to Pages Production, verify the live response, and retest the URL in Search Console.
