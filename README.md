# FileKit

FileKit is a browser-based toolkit for PDF, image, document, text, data, and archive work. It runs without an account and creates downloads on the user’s device.

## Development

Use Node.js 24 LTS and npm from the project directory.

```sh
npm ci
npm run dev
npm test
npm run lint
npm run typecheck
npm run build
npm exec -- playwright install chromium
npm run test:e2e
```

On PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`. If Node.js is missing from your shell's PATH, prepend the directory that contains `node.exe` and `npm.cmd` for that session.

```powershell
$fileKitNodeHome = Split-Path -Parent (Get-Command node.exe).Source
$env:Path = "$fileKitNodeHome;$env:Path"
node --version
npm.cmd --version
```

If `Get-Command` cannot find Node, set `$fileKitNodeHome` to the actual install directory first. Check `C:\Program Files\nodejs` or the Node.js LTS package directory under `$env:LOCALAPPDATA\Microsoft\WinGet\Packages`.

Open `http://localhost:3000/` in development. The production build exports `out/`. Playwright serves that export on loopback and uses bundled Chromium by default. Set `PLAYWRIGHT_CHANNEL=chrome` to run against an installed Chrome. The dev and build scripts copy PDF.js, image and PDF compression worker assets, and upstream notices into `public/`.

## Public URL and search discovery

For an indexable build, set `SITE_URL` to the public HTTPS origin, currently `https://filekit-89x.pages.dev`, before running `npm run build`. Use the origin without a path, query, or fragment. The export includes canonical and social URLs, `robots.txt`, `sitemap.xml`, and a local social preview image. Builds with no `SITE_URL` and Cloudflare branch previews emit `noindex` metadata and an empty sitemap. Their `robots.txt` lets crawlers read the `noindex` directive and omits the sitemap link. See the [Cloudflare Pages deployment guide](CLOUDFLARE_DEPLOYMENT.md) and [`.env.example`](.env.example).

The home page features tool search and category navigation. The all-tools directory adds filters for image, PDF, document, converter, and additional utility workflows. Tool pages live at `/tools/<slug>/`. The six original top-level tool URLs still work and reference their corresponding canonical pages. JavaScript is required for processing.

Use `CONTACT_EMAIL` to publish an owner-provided contact address. Search verification tokens and the guide advertisement frame are optional. All optional integrations default to off. [Commercial readiness](docs/commercial-readiness.md)

## Conversion behavior

| Category | Working workflows |
| --- | --- |
| Images | Compress, target KB, resize, crop, convert JPG/PNG/WebP, rotate, flip, remove metadata, watermark, sample pixel colors, generate favicons, batch convert, rasterize basic SVGs, and format ID-photo dimensions. |
| PDFs | Merge, split, compress losslessly, rotate, extract/delete/reorder pages, add numbers or watermarks, extract text, convert JPG/PNG to PDF, export JPG/PNG pages, and convert selectable text to DOCX. |
| Documents | Text to Word or PDF, text-only DOCX to PDF, word and character counts, case conversion and duplicate-line removal. |
| Utilities | QR code PNGs, JSON formatting, CSV/JSON conversion, UTF-8 Base64, and ZIP creation and bounded extraction. |

File jobs accept up to 25 MiB of input and show individual tool limits. ZIP extraction verifies entry CRCs within expanded-size and entry-count limits. JSON formatting and JSON to CSV preserve exact number digits, and CSV to JSON keeps field values as strings. FileKit uses supported still-image formats, and re-encoding can drop animation and metadata. PDF page operations may drop document-level links, bookmarks, signatures, or form behavior. Compress PDF keeps the original when there is no saving and rejects documents with digital signature fields. PDF to Word writes editable paragraphs, headings, lists and supported simple tables. Complex layouts, exact fonts and embedded images may need manual reconstruction. Scans need OCR. DOCX-to-PDF and text-to-PDF use selectable text in a Western Latin font. HEIC conversion remains unpublished. [Advanced conversion evaluation](docs/advanced-conversion.md)

The standard build uses no file uploads, accounts, analytics, or advertising. Worker assets and fonts are served by the FileKit host. Selected files stay in browser memory. Theme and optional ad preferences can use browser storage without storing file data.

## Roadmap

1. [Phase 1 · Foundation and editable DOCX proof of concept](docs/phase-1-foundation.md)
2. [Phase 2 · Converter reliability and browser tools](docs/phase-2-browser-tools.md)
3. [Phase 3 · Tool discovery, SEO, and accessibility](docs/phase-3-discovery.md)
4. [Phase 4 · Release verification and deployment](docs/phase-4-release.md)

See [DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md) for the master roadmap, [TASKS.md](TASKS.md) for implementation status, and [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for dependency notices.
