# Third-party licenses

Direct packages in the lockfile declare the following licenses. Retain the upstream license and notice files when distributing FileKit and verify the locked transitive dependencies for the release artifact.

| Packages | Declared license |
| --- | --- |
| Next.js, React, React DOM, React Dropzone, Tailwind CSS, Tailwind Turbopack loader | MIT |
| browser-image-compression, docx, FileSaver.js, lossless-json, Papa Parse, pdf-lib, QRCode | MIT |
| JSZip | MIT or GPL-3.0-or-later |
| Lucide React | ISC |
| PDF.js, TypeScript, Playwright | Apache-2.0 |
| QPDF 12.4.3 in WASM Zoo 0.1.2 | Apache-2.0, with zlib and Independent JPEG Group terms for linked libraries |
| Geist | SIL Open Font License |
| ESLint, Next.js ESLint configuration, xmldom, and installed direct `@types` packages | MIT |

The build copies available direct-runtime license and notice files to `out/licenses/`. It also copies the PDF.js worker license and notices bundled in its font, CMap, and WebAssembly directories. The image compression worker license is included alongside that worker. QPDF’s upstream license, notices, and pinned build manifest ship under `out/qpdf/0.1.2/`. Geist is self-hosted from npm.
