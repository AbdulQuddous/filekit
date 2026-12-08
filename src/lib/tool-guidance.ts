import type { ToolId } from "./tool-catalog";

const rangeAdvice = "Select thumbnails or enter a range such as 1, 4–6. Pages are numbered from 1.";
const sameFormat = "The download uses the input image format. Save a copy first if the source is animated or has important metadata.";
const imageConversion = "Use PNG or WebP to keep transparency. JPEG fills transparent pixels with the selected background color where that option is available.";
const guidance: Partial<Record<ToolId, string>> = {
  "compress-pdf": "Start with Balanced. Choose High to spend more time looking for savings. If compression cannot reduce the file, the download keeps the original bytes.",
  "pdf-to-word": "Try selecting some text in the PDF first. After conversion, check headings, reading order and the pages reported as blank.",
  "merge-pdf": "Check the page count for each file. Use the arrow buttons to set the document order before merging.",
  "split-pdf": `${rangeAdvice} Leave the selection empty to download each page separately.`,
  "extract-pdf-pages": rangeAdvice,
  "delete-pdf-pages": `${rangeAdvice} Select the pages to remove, and leave at least one page unselected.`,
  "rotate-pdf": `${rangeAdvice} Choose a clockwise angle. An empty selection applies it to every page.`,
  "reorder-pdf-pages": "Enter every page once in the order you want it to appear, such as 3, 1, 2 for a three-page file.",
  "add-pdf-page-numbers": "Choose the first number. Numbers are centered in the visible footer on each page.",
  "add-pdf-watermark": "Enter up to 100 characters and choose a position. Center and diagonal placements are useful for draft labels.",
  "extract-pdf-text": "Use a PDF with selectable text. The TXT download uses a form feed between pages.",
  "pdf-to-jpg": "Select the page range, resolution and JPEG quality. Choose fewer pages if the combined export exceeds the size limit.",
  "pdf-to-png": "Select the page range and resolution. Export one page for a PNG or several pages for a ZIP.",
  "images-to-pdf": "Order the images and choose whether to match each image or use a common paper size.",
  "jpg-to-pdf": "Order the photos, then use Letter or A4 and margins for a document intended for print.",
  "png-to-pdf": "Order your PNG files. Pick a common paper size if the pages should have the same dimensions.",
  "compress-image": "Lower quality or cap the longest edge. Compare the input and output before replacing the original.",
  "compress-image-to-kb": "Pick the maximum size requested by the receiving form. Check the actual download size in the result.",
  "resize-image": "Choose Fit for a maximum size, Fill for an exact size with cropping, or Percentage to resize both sides proportionally.",
  "crop-image": "Drag the outlined region to move it or drag its corner to resize it. Use the percentage fields for keyboard input or precision.",
  "rotate-image": sameFormat,
  "flip-image": "Choose left-to-right for a mirror image or top-to-bottom to turn the image upside down.",
  "remove-image-metadata": "Keep a copy of the source if you need camera or copyright metadata later. The download is a re-encoded still image.",
  "watermark-image": "Enter your mark and use a sufficiently large image so the lower-right label has room.",
  "image-color-picker": "Measure from the upper-left corner. The alpha value describes how opaque that pixel is.",
  "favicon-generator": "Use a simple image that remains readable at 16 pixels. The ZIP contains three PNG sizes and an ICO.",
  "batch-image-converter": imageConversion,
  "jpg-to-png": "PNG can preserve further edits without JPEG re-encoding, but converting cannot recover detail already lost in the original JPEG.",
  "jpg-to-webp": imageConversion,
  "png-to-jpg": imageConversion,
  "png-to-webp": imageConversion,
  "webp-to-jpg": imageConversion,
  "webp-to-png": "Use this when the destination accepts PNG. Animated WebP produces a still image.",
  "svg-to-png": "Export basic paths and shapes with a viewBox or pixel dimensions. External assets and stylesheets are unsupported.",
  "passport-photo-formatter": "Choose the requested photo dimensions and adjust the horizontal or vertical crop using the preview.",
  "text-to-word": "Paste text with line breaks for separate Word paragraphs. Open the DOCX to apply final styling.",
  "text-to-pdf": "Paste text supported by the Western Latin font. Use Text to Word for other scripts.",
  "word-to-pdf": "Use a DOCX with editable Western Latin text. Check the PDF because it flows the text into a new layout.",
  "word-counter": "Paste the draft exactly as you want it counted, including any headings and line breaks.",
  "character-counter": "Use the count excluding whitespace when the receiving form excludes spaces. Combined characters are counted as one visible unit.",
  "case-converter": "Choose uppercase, lowercase, or title case. Review names and abbreviations before reusing the result.",
  "remove-duplicate-lines": "Paste one item per line. Exact repeated lines are removed and first occurrence order is preserved.",
  "json-formatter": "Paste valid JSON. The formatter preserves number precision and reports invalid syntax or conflicting duplicate keys.",
  "csv-to-json": "Put unique column names on the first row. Quote values containing commas or line breaks. Values stay as text to preserve IDs and leading zeros.",
  "json-to-csv": "Paste a nonempty array of flat objects. If loading the CSV in a spreadsheet, import long identifier columns as text.",
  "base64-encoder": "Paste the UTF-8 text to encode. Base64 changes how content is represented and offers no confidentiality.",
  "base64-decoder": "Paste Base64 representing UTF-8 text. General binary data is outside this tool’s scope.",
  "qr-code-generator": "Paste a short URL or message. Scan the downloaded PNG before distributing or printing it.",
  "zip-file-creator": "Select the files to package. The ZIP uses numbered filename prefixes and has no password.",
  "zip-file-extractor": "Choose a regular ZIP. FileKit verifies checksums while extracting within its limits. Download each file individually.",
};

export function toolGuidance(id: ToolId) {
  return guidance[id];
}

type ToolFaq = readonly [question: string, answer: string];
const questions: Partial<Record<ToolId, ToolFaq>> = {
  "pdf-to-word": ["Can I convert a scanned PDF?", "Scanned pages need OCR. FileKit leaves pages without selectable text blank in mixed documents."],
  "compress-pdf": ["Why did the file stay the same size?", "Already optimized PDFs may have little room for savings. FileKit keeps the original when a rewrite would be as large or larger."],
  "merge-pdf": ["Why are the pages in the wrong order?", "Move each document up or down in the file list. FileKit appends all pages from each file in the order shown."],
  "split-pdf": ["Why did I get a ZIP?", "When you leave the range blank, FileKit creates one PDF per page and packages them in a ZIP. Enter a range to get a single PDF."],
  "delete-pdf-pages": ["Why can’t I remove every page?", "A PDF must have at least one page. Leave a page out of the selection and try again."],
  "reorder-pdf-pages": ["Why was my new order rejected?", "Include every page once. For a three-page document, enter 3, 1, 2 to move the last page to the front."],
  "rotate-pdf": ["How do I rotate the whole PDF?", "Clear the page range or select Rotate all pages. The thumbnails show the selected rotation."],
  "add-pdf-watermark": ["Why are some watermark characters rejected?", "The watermark uses a standard PDF font. Try shorter text with Western Latin letters if the font cannot encode a character."],
  "extract-pdf-text": ["Why is my text missing or out of order?", "This tool exports the PDF’s text layer in its internal order. An image-only page has no text layer, and complex layouts may need manual reordering."],
  "crop-image": ["Can I crop without dragging?", "Use the left edge, top edge, width and height percentage fields. The preview shows the resulting dimensions in pixels."],
  "compress-image-to-kb": ["Why isn’t the download exactly the size I entered?", "The target is a maximum. A usable image can be smaller. Check its actual size before submitting it."],
  "svg-to-png": ["Why won’t this SVG convert?", "Save a self-contained SVG with a viewBox or pixel dimensions. The converter rejects external files, stylesheets, scripts and embedded content."],
  "word-to-pdf": ["Why does my PDF look different?", "The converter flows the main document’s text into new pages. It does not reproduce the original images, tables, headers or pagination."],
  "json-formatter": ["Why was valid-looking JSON rejected?", "Check for duplicate keys with different values, trailing commas, unquoted keys and mismatched brackets."],
  "csv-to-json": ["Why was a row rejected?", "Every data row needs the same number of fields as the header. Use unique column names and put commas and line breaks inside quotes when they are part of a value."],
  "json-to-csv": ["How can I keep all digits when I open the CSV?", "FileKit writes the exact digits. Import identifier columns as text in your spreadsheet to prevent automatic rounding."],
  "zip-file-extractor": ["Why did a ZIP fail its checksum?", "The extracted contents differ from the checksum in the archive. Get a fresh copy and try again. Password-protected, split and ZIP64 files are unsupported."],
};

export function toolFaq(id: ToolId) {
  return questions[id];
}
