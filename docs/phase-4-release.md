# Phase 4 · Release verification and deployment

## Implementation

- Run lint, type checking, tests, and the static production build in CI with a locked npm install.
- Run browser smoke tests against the exported site. Cover valid and malformed files, download integrity, memory cleanup, local network behavior, and mobile layouts.
- Open representative DOCX outputs in Microsoft Word and LibreOffice and verify that users can edit, save, and reopen them. Record any compatibility limitations.
- Document static hosting, cache policy, build rollback, and the supported browser matrix. Deploy only to a confirmed deployment target.

## Architecture

Deploy the static export as one versioned artifact. Cache versioned worker and build assets and ensure route HTML can refresh independently. Keep uploaded file contents, filenames, and other user file metadata out of monitoring. Require evidence for claims about processing locality and format support.

## Exit criteria

Verify the release artifact, confirm the deployed routes and worker assets load with the correct MIME types, and publish the final supported-tool and compatibility report. Update the task ledger after release validation.

## Static hosting

The [Cloudflare Pages deployment guide](../CLOUDFLARE_DEPLOYMENT.md) contains the settings, owner steps, and public-host verification checklist for the chosen host.

- Set `SITE_URL` to the confirmed HTTPS origin at build time. Publish the full `out/` directory at the origin root with directory indexes and a 404 fallback that returns status 404.
- Serve workers and JavaScript with a JavaScript MIME type, fonts as `font/woff2` and WebAssembly as `application/wasm`. Serve `robots.txt`, `sitemap.xml` and the social PNG with the corresponding media types.
- Use security headers appropriate to the host. The loopback test server exercises `X-Content-Type-Options`, `Referrer-Policy` and a same-origin-oriented CSP that supports static Next.js scripts, Blob workers, generated previews, and WebAssembly.
- Cache fingerprinted chunks and versioned PDF.js and QPDF assets as immutable. Revalidate HTML, crawler files, and the unversioned image and PDF compression entry workers. Deploy a complete build together and retain its previous complete artifact for rollback.
- Public release depends on a confirmed host and origin, owner and legal review of the draft policies, and a final smoke run on the deployed artifact. The local export does not imply an active deployment.

## Final development verification

- The updated export contains 50 tool routes. A fixture-origin build verified 64 sitemap URLs, their canonical metadata and navigation without JavaScript. The final local export verified the empty sitemap and crawler restrictions for previews.
- The release checks passed 38 Node tests, 18 Chrome Playwright tests and six focused Edge tests. ESLint, TypeScript and the static export passed. The npm audit reported zero known vulnerabilities at the time of the run.
- Compression tests reopened the output and checked selectable text, page boxes, a link and an editable form field. Error coverage includes a signature field, malformed input and retry. Browser requests stayed same-origin and used no upload methods.
- DOCX fixtures verified real Word paragraphs, page breaks, runs, numbering and tables. Microsoft Word opened the browser-generated list and table, saved a cell edit, and reopened the document with the edit intact. See [advanced conversion](advanced-conversion.md) for the coverage limits.
- Chrome also verified simulated touch dragging on the crop box and per-document merge counts after reordering and removal.

## Earlier release verification

- Node.js 24.20.0 and npm 11.19.0 ran the project. The development server served the canonical PDF-to-Word route. The TypeScript check, ESLint, 25 Node tests, and dependency audit passed. The audit reported zero vulnerabilities at the time of the run.
- The production export built successfully with a test origin and again without an origin. Fourteen Playwright tests passed on Chrome against the configured export. A dedicated preview run verified static discovery, empty sitemap and crawler restrictions on the final originless export.
- Browser verification covered genuine image/PDF/DOCX/ZIP outputs, malformed input, retry and cancellation, same-origin asset requests, and revocation of a DOCX download URL on reset. Microsoft Word opened the browser-generated DOCX, saved an edit, and reopened it with the edit and later page intact.
- The selected axe WCAG 2.0/2.1 A and AA rules found no violations on six representative routes in either theme. Those routes also passed a 320px overflow check. These checks do not establish full accessibility conformance.

### Performance

The earlier local preview was measured with Lighthouse 13.7.0 on Chrome using its mobile lab settings.

| Route | Performance | LCP | CLS | Total blocking time |
| --- | ---: | ---: | ---: | ---: |
| Home | 85 | 1.07 s | 0 | 609 ms |
| PDF to Word | 99 | 0.91 s | 0 | 121 ms |

Scores varied across two local runs. The homepage fell below the target of 90 in the final run of that baseline. Field INP and production performance remain unmeasured. Firefox, Safari, assistive technology, LibreOffice, and deployed-host verification remain open.
