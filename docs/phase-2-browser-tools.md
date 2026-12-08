# Phase 2 · Converter reliability and browser tools

## Implementation

- Expand the PDF-to-Word test corpus with Unicode, right-to-left text, rotated pages, multi-column reading order, malformed PDFs, and mixed scans. Document the fidelity that each supported case delivers.
- Improve text ordering and paragraph grouping where the fixtures show a clear benefit. Evaluate OCR as a separate, explicitly selected on-device capability, including model size and runtime limits.
- Add PDF merge, split, and images-to-PDF with `pdf-lib`. Add PDF page export with PDF.js and image compression with `browser-image-compression`. Package multiple outputs with JSZip when a tool returns several files.
- Extract shared file-picker, validation, progress, and download behavior from the working converter where tools have common needs.

## Architecture

Keep one browser processor per tool with typed input and results. Validate size, format, and page count before expensive work when possible. Load heavy processors only when needed. Keep file bytes and filenames in memory, revoke temporary URLs, and release workers and canvases when work ends or is cancelled. Serve processing assets from the same origin and keep privacy guarantees visible in the UI.

## Exit criteria

Verify supported inputs and generated file formats for each shipped tool. Test selection, errors, retry, cancellation where supported, and repeated runs. Pass the project quality checks and update the task ledger and tool limitations.

## Implementation notes

- The home page links to all six static routes. The shared file form validates input, allows multi-file reordering, tracks job progress, and creates a local download. It aborts active work when the form unmounts and revokes output URLs when their links are removed.
- The PDF.js worker and image compression worker script are served from the FileKit origin. File bytes stay in the browser. Cancellation stops worker-backed operations and is cooperative at boundaries in PDF editing and ZIP packaging. A copy, encode, or archive operation already in progress may finish before cancellation is acknowledged.
- DOCX fixtures cover accented text, right-to-left Hebrew text, rotated and multi-column pages, and mixed text and image pages. Word paragraphs with right-to-left text receive bidirectional paragraph layout. Extraction retains the order supplied by PDF.js. It does not reconstruct columns, tables, original fonts, logical paragraphs, or styling.
- PDF merge and split copy pages and retain their order. Document-level features such as bookmarks and interactive forms are outside this scope. Images to PDF embeds still images using their encoded dimensions. JPG orientation metadata may need to be applied before selection.
- Image compression preserves the requested JPG, PNG, or WebP format when the browser can encode it. Compressed copies omit metadata. When the original is returned, it retains its metadata. Animated images can lose animation if a compressed still image is returned.

## On-device OCR evaluation

A temporary Chromium prototype loaded Tesseract.js 7.0.0 with its worker, WebAssembly core, and the Tesseract 4.1.0 fast English model from one local origin. The uncompressed English model was 3.92 MiB and total fetched assets were 7.81 MiB. One 1,700 × 2,200 synthetic image with two lines of clean English text was transcribed exactly. Initialization took about 0.27 seconds and recognition took about 0.72 seconds on the test machine. The probe disabled model caching and observed no third-party requests. [Tesseract.js local setup](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md) · [Fast English model](https://github.com/tesseract-ocr/tessdata_fast/blob/4.1.0/eng.traineddata)

OCR remains an opt-in candidate. A future implementation would render textless pages through PDF.js, recognize one page at a time with one worker, and stop the worker on cancellation. A starting budget to validate on mobile is 10 English pages at about four megapixels per page, with a 30-second per-page timeout. These are untested limits. The probe did not measure mobile performance, accuracy on real scans, or non-English languages. The shipped converter continues to extract selectable text.

## Verification

- All 12 automated tests passed, along with ESLint, TypeScript, and the static production build.
- Production Chromium smoke testing covered all six routes, file selection and reordering, output structure and format, invalid input, repeated runs, cancellation and retry, and mobile-width layout. It observed same-origin worker requests and no uploads or third-party requests.
- Microsoft Word opened the browser-generated DOCX, saved an edit to its text, and reopened it with the edit and later page intact.
