# Phase 1 · Foundation and editable DOCX proof of concept

## Dependency inventory

| Existing package | Inferred use |
| --- | --- |
| `lucide-react`, `react-dropzone` | React UI, iconography, and local file selection |
| `pdfjs-dist` | Read PDF text and, in later tools, render PDF pages in the browser |
| `pdf-lib` | Build or modify PDFs and generate test fixtures |
| `browser-image-compression` | Compress images in a later browser tool |
| `file-saver` | Optional helper for later download workflows |
| `jszip` | Package Open XML parts into DOCX and support later ZIP downloads |

The initial manifest did not declare an application framework, styling framework, type checker, test runner, or dedicated DOCX library. Choose Next.js App Router with React and TypeScript, plain CSS with design tokens, ESLint, and Node's built-in test runner. Use JSZip for the archive and emit WordprocessingML directly for the proof of concept. Use an XML parser in tests to verify the exported package.

## Architecture

- `src/app/` contains static routes, route metadata, the shared page shell, and global CSS tokens. `src/components/` contains the interactive file picker and local download flow.
- `src/lib/` contains file-processing modules. The browser loads the PDF processor on demand, passes file bytes to the locally hosted PDF.js worker, and serializes extracted lines into Word paragraphs with source-page breaks.
- The DOCX archive contains the package content-types part, package-level relationship, and main document part. Document content uses `w:p`, `w:r`, and `w:t` elements so it can be edited in a word processor.
- The downloaded object is a browser Blob with the DOCX MIME type. Generated object URLs are released with the download link. Worker and support assets come from the pinned local PDF.js package and share the site's origin.
- The static build emits HTML, CSS, JavaScript, and processing assets. App routes contain descriptive headings and metadata. The foundation uses a shared palette, spacing, buttons, focus styles, and system fonts.

## Exit criteria

- Initialize Git, configure npm scripts, and document development and static hosting.
- Expose a PDF-to-Word page with file selection, conversion, download, and actionable errors.
- Verify real PDF text extraction and editable document structure, with checks for page boundaries, XML escaping, and textless inputs.
- Pass tests, lint, type checking, and production build. Exercise conversion and download in a browser using the production output.

Phase 1 scope is text extraction. OCR, layout reconstruction, and broader tools are later work.

## Verification · 7 December 2026

- `npm test` passed four tests. They cover the Open XML package and editable text, real PDF extraction and page breaks, textless PDFs, and the page limit.
- `npm run lint`, `npm run typecheck`, and `npm run build` passed on Node.js 24.20.0.
- A Chromium smoke test against `out/` verified prerendered converter metadata, a mobile-width layout, the same-origin PDF.js worker, DOCX download, blank-page handling, malformed-file errors, and retry. The test observed no file uploads or third-party requests.
- Microsoft Word opened the downloaded DOCX. Editing the text, saving, and reopening preserved the edit and the text from a later source page.
