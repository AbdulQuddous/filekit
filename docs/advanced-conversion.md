# Advanced conversion evaluation

## Editable Word fidelity

The browser path uses PDF.js text and position data to create editable DOCX paragraphs. It groups nearby lines with matching indents and sizes, detects some larger headings, and estimates center or right alignment. It uses compatible Word font families and preserves whole-line emphasis when PDF.js reports the font variant. Clear left-to-right columns are ordered by column. It emits real Word numbering for consecutive bullets and numbered lists starting at 1, and real Word cells for aligned grids with at least three columns and a repeated numeric data column.

Layouts remain approximate. Exact fonts, mixed styling within a line, nested lists, embedded images, merged cells, irregular tables and complex reading order can require manual work. Text with missing or incorrect PDF Unicode maps cannot be recovered reliably. Scans without a text layer require OCR.

An optional server converter would need a representative synthetic corpus with editable tables, images, multi-column pages, and mixed scripts. Artifex states that its `pdf2docx` library is MIT-licensed and no longer actively maintained by Artifex. Its dependencies need their own licensing review. Treat it as a comparison candidate and require measured fidelity, verified maintenance, and explicit permission before evaluating a managed service with real files. [Artifex project status](https://github.com/ArtifexSoftware/pdf2docx)

A server prototype would need explicit upload consent, isolated workers, execution and size limits, no general outbound access, short-lived files, and measured per-job CPU and memory costs. Those costs have not been measured. No advanced server conversion is enabled.

## PDF compression

The browser tool uses QPDF 12.4.3 through the pinned WASM Zoo 0.1.2 build. It recompresses lossless streams and generates object streams. It does not rasterize pages or re-encode JPEGs. The worker checks page count, encryption and signature fields before rewriting. It checks the resulting PDF and keeps the original bytes if the rewrite saves no space. [QPDF command-line reference](https://qpdf.readthedocs.io/en/stable/cli.html) · [QPDF release notes](https://qpdf.readthedocs.io/en/stable/release-notes.html) · [WASM package](https://www.npmjs.com/package/@wasm-zoo/qpdf/v/0.1.2)

QPDF loads on demand from same-origin assets. The core is about 2.2 MB of WASM and the worker runs for up to 45 seconds. The pinned engine manifest sets a 512 MiB maximum WASM heap, separate from browser-side buffers. FileKit caps input at 25 MiB and 100 pages. Chrome fixtures verify savings, a smaller-original fallback, preserved selectable text, page boxes, a link and an editable form field. Accessibility conformance and preservation across complex or unusual PDF types need further testing.

## HEIC

The browser-oriented `heic-to` project wraps libheif and declares LGPL-3.0-or-later. ImageMagick WASM 0.0.46 has an Apache-2.0 wrapper. Its distributed notices list LGPL dependencies including libheif and libde265. The exact ImageMagick build was evaluated outside the project. Its 15.5 MB WASM decoded the libheif example at 1280 × 854 and encoded a 352,141-byte JPEG at quality 85. The output had JPEG start and end markers. Native Chrome and Edge decoding failed on the same fixture under both HEIC and HEIF MIME types. [heic-to license](https://github.com/hoppergee/heic-to/blob/main/LICENSE) · [ImageMagick WASM](https://github.com/dlemstra/magick-wasm) · [Source fixture](https://github.com/strukturag/libheif/blob/master/examples/example.heic)

In a single Node run, initialization, decoding and writing at qualities 60, 85 and 95 took about 1.4 seconds. The three JPEGs decoded again at the original dimensions. Process RSS started at 68.5 MiB after reading the inputs and peaked at 134.9 MiB. This is a desktop process measurement. Browser memory limits and image quality across more source files remain unmeasured.

HEIC to JPG remains unpublished. A release needs an operator-reviewed redistribution approach for the chosen codec build, worker isolation and memory measurements on representative devices. Fixtures still need to cover large images, orientation, image sequences, supported HEIF codec variants, malformed input and multiple browsers. The current export carries no prototype decoder or assets.
