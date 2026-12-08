# FileKit development plan

The current workspace contains the Next.js static export and 50 tool routes. The final development brief focuses on conversion integrity, tool workflows, missing format support and editable Word fidelity. The original route and processing architecture carries forward.

| Stage | Scope | Acceptance |
| --- | --- | --- |
| Foundation | Build toolchain, local typography, reusable layout and project rules | Clean install, test, lint, type check and export |
| Interface | Responsive navigation, theme, searchable catalog and category filters | Browse with JavaScript disabled and filter with a keyboard |
| Core image tools | Compression and target size, resize, crop and format conversion | Decode actual output and verify dimensions and media type |
| Core PDF tools | Merge, split, extract, rotate, image input and page export | Reopen PDFs and verify page order, rotation and archive members |
| Editable Word | PDF text reconstruction and Open XML generation | Verify editable text and reopen the downloaded DOCX in Word |
| Discovery and content | Canonicals, structured data, guides, and policy drafts | Export real routes and verify sitemap and metadata against a fixture origin |
| Quality and release | Locked CI install, browser smoke tests, dependency checks, local deployment artifact | Pass release checks and document host requirements |
| Expansion | Additional tools in tested groups | Publish a route only after its processor and output are verified |
| Monetization readiness | Document consent, ad and analytics configuration boundaries | Maintain a third-party-request-free default export |

FileKit remains a static application. Files and generated outputs live in browser memory. Processors load on demand and share validation, resource limits, cancellation and download behavior. The directory, navigation and sitemap use the same catalog. Already published top-level tool paths remain usable while canonical tool pages use `/tools/<slug>/`.

The earlier [release plan](docs/phase-4-release.md) remains the deployment checklist. See [TASKS.md](TASKS.md) for implementation status.

## Final development phases

| Phase | Implementation and verification |
| --- | --- |
| 1. Data integrity | Keep JSON number tokens exact, parse valid single-column CSV, validate ZIP entries while streaming, and render-check PDF overlays at every right-angle rotation. |
| 2. Tool workflows | Search aliases in the catalog, load PDF thumbnails in small batches, use the same crop settings for pointer and keyboard input, and provide per-tool instructions and related workflows. |
| 3. Missing tools | Optimize PDFs losslessly in a same-origin, time-limited QPDF worker. Keep HEIC unpublished while comparing browser compatibility, redistribution, codec behavior and memory limits. |
| 4. Editable Word | Write editable Open XML for clear two-column text, short lists and supported numeric grids. Evaluate richer tables, embedded images and OCR with a representative corpus. |

## Folder structure

| Path | Responsibility |
| --- | --- |
| `src/app/` | Static routes, discovery, policy drafts, canonical tools, and crawler assets |
| `src/components/` | Layout, theme, directory, consent, local file forms and previews |
| `src/lib/` | Tool catalog, guide content, metadata and lazy-loaded file processors |
| `scripts/` | Worker and notice preparation and loopback export server |
| `tests/` | Synthetic fixtures, format tests and Playwright browser tests |
| `.github/workflows/` | Locked-install quality checks |
| `docs/` | Architecture, release verification, and evaluation notes |
| `out/` | Generated static build |
