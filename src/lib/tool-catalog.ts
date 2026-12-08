import { MAX_EXPORT_PAGES, MAX_INPUT_MIB, MAX_PDF_PAGES } from "./file-job.ts";
import { cropSettings, imagePdfSettings, jpegBackground, jpegQuality, pageRange, pdfExportSettings, resizeSettings,
  type ToolSetting } from "./tool-settings.ts";

export const categories = {
  "pdf-tools": {
    title: "PDF tools",
    description: "Convert, merge, split, or export PDFs on your device.",
  },
  "image-tools": {
    title: "Image tools",
    description: "Compress images or combine them into a PDF on your device.",
  },
  "document-tools": {
    title: "Document tools",
    description: "Create editable Word documents and work with extracted text.",
  },
  "converters": {
    title: "Converters",
    description: "Convert between common image, PDF, and document formats in your browser.",
  },
  "utilities": {
    title: "Utilities",
    description: "Format text and data, create QR codes, and package files locally.",
  },
};

export type CategoryId = keyof typeof categories;

const pdf = { "application/pdf": [".pdf"] };
const photos = { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"] };
const images = { ...photos, "image/webp": [".webp"] };
const singlePdfLimit = `One PDF · Up to ${MAX_INPUT_MIB} MiB and ${MAX_PDF_PAGES} pages`;
const imageLimit = `JPG, PNG, or WebP · Up to ${MAX_INPUT_MIB} MiB per job and 25 megapixels per image`;

export interface ToolDefinition {
  title: string;
  category: CategoryId;
  formats: string;
  description: string;
  details: string;
  accept: Record<string, string[]>;
  label: string;
  minFiles: number;
  maxFiles: number;
  limits: string;
  action: string;
  settings?: readonly ToolSetting[];
  seoTitle?: string;
  extraCategories?: readonly CategoryId[];
  mode?: "text";
}

function imageTool(title: string, formats: string, description: string, details: string, settings: readonly ToolSetting[] = []): ToolDefinition {
  return { title, formats, description, details, settings, category: "image-tools", accept: images,
    label: "image", minFiles: 1, maxFiles: 1, limits: imageLimit, action: title };
}

function imageConverter(from: keyof typeof images, input: string, output: string): ToolDefinition {
  const jpg = output === "JPG";
  const base = imageTool(`${input} to ${output}`, `${input} → ${output}`, `Convert a ${input} image to ${output} locally.`,
    jpg ? "JPEG has no transparency. Choose the color that fills transparent pixels." : "The conversion preserves transparency when present and writes a new image without the source metadata.",
    jpg ? [jpegBackground, jpegQuality] : []);
  return { ...base, limits: `One ${input} image · Up to ${MAX_INPUT_MIB} MiB and 25 megapixels`, accept: { [from]: images[from] }, extraCategories: ["converters"], action: `Convert to ${output}` };
}

const imagesPdf: ToolDefinition = {
  title: "Images to PDF", category: "image-tools", formats: "JPG, PNG → PDF",
  description: "Turn JPG and PNG images into a single PDF.",
  details: "Set A4 or Letter, orientation, and margins, or size each page to the image. Adjust the file order before converting.",
  accept: photos, label: "images", minFiles: 1, maxFiles: 12, settings: imagePdfSettings, extraCategories: ["converters", "pdf-tools"],
  limits: `1–12 JPG or PNG images · Up to ${MAX_INPUT_MIB} MiB total`, action: "Create PDF",
};

const pdfExport: ToolDefinition = {
  title: "PDF to PNG", category: "pdf-tools", formats: "PDF → PNG or ZIP",
  description: "Export PDF pages as PNG images.",
  details: "Choose pages and resolution. One page downloads as an image and multiple pages download as a ZIP. Very large pages are scaled down.",
  accept: pdf, label: "PDF", minFiles: 1, maxFiles: 1, settings: pdfExportSettings, extraCategories: ["converters"],
  limits: `Up to ${MAX_PDF_PAGES} source pages and ${MAX_EXPORT_PAGES} selected pages · ${MAX_INPUT_MIB} MiB`, action: "Export PNG",
};

function textTool(title: string, formats: string, description: string, category: CategoryId, settings?: readonly ToolSetting[]): ToolDefinition {
  return { title, formats, description, category, settings, mode: "text",
    details: "Enter or paste text to process it in your browser.", accept: {}, label: "text",
    minFiles: 0, maxFiles: 0, limits: "Up to 100,000 characters", action: title };
}

const pdfPageEdit: ToolDefinition = {
  title: "Edit PDF pages", category: "pdf-tools", formats: "PDF → PDF", description: "Edit the pages in your PDF.",
  details: "Use one-based page numbers and ranges. Keep a copy of your original PDF.",
  accept: pdf, label: "PDF", minFiles: 1, maxFiles: 1, limits: singlePdfLimit, action: "Edit pages",
};

export const tools = {
  "compress-pdf": {
    ...pdfPageEdit, title: "Compress PDF", action: "Compress PDF", seoTitle: "Compress PDF Online",
    description: "Reduce PDF file size locally with lossless compression.",
    details: "FileKit recompresses PDF streams without rasterizing pages or lowering image quality. Already optimized and image-heavy files may see little or no reduction. Use an unlocked PDF without digital signature fields.",
    settings: [{ key: "compression", label: "Compression level", type: "select", initial: "balanced",
      options: [["low", "Low"], ["balanced", "Balanced"], ["high", "High"]] }],
  },
  "pdf-to-word": {
    title: "PDF to Word",
    category: "pdf-tools",
    extraCategories: ["document-tools", "converters"],
    seoTitle: "Free PDF to Word Converter",
    formats: "PDF → DOCX",
    description: "Convert selectable PDF text into an editable Word document.",
    details: "FileKit writes editable text and preserves source-page breaks. It can reconstruct clear two-column reading order, short lists and simple numeric tables. Review complex layouts, missing images and original styling in Word. Scanned pages need OCR.",
    accept: pdf, label: "PDF", minFiles: 1, maxFiles: 1, limits: singlePdfLimit, action: "Convert to Word",
  },
  "merge-pdf": {
    title: "Merge PDF",
    category: "pdf-tools",
    formats: "PDF → PDF",
    description: "Combine multiple PDFs into one document.",
    details: "Pages follow the file order shown in the list. Use the arrow buttons to reorder files before merging.",
    accept: pdf, label: "PDFs", minFiles: 2, maxFiles: 20,
    limits: `2–20 PDFs · Up to ${MAX_INPUT_MIB} MiB and ${MAX_PDF_PAGES} pages total`, action: "Merge PDFs",
  },
  "split-pdf": {
    title: "Split PDF",
    category: "pdf-tools",
    formats: "PDF → PDF or ZIP",
    settings: [{ ...pageRange, help: "Leave blank to download each page separately in a ZIP." }],
    description: "Extract selected pages or download each page as a separate PDF.",
    details: "Enter page numbers or ranges to create a single PDF in the order you enter. Leave the field empty for a ZIP of individual PDFs.",
    accept: pdf, label: "PDF", minFiles: 1, maxFiles: 1, limits: singlePdfLimit, action: "Split PDF",
  },
  "images-to-pdf": imagesPdf,
  "jpg-to-pdf": { ...imagesPdf, title: "JPG to PDF", formats: "JPG → PDF", description: "Combine JPG photos into a PDF.",
    accept: { "image/jpeg": photos["image/jpeg"] }, limits: `1–12 JPG images · Up to ${MAX_INPUT_MIB} MiB total` },
  "png-to-pdf": { ...imagesPdf, title: "PNG to PDF", formats: "PNG → PDF", description: "Combine PNG images into a PDF.",
    accept: { "image/png": photos["image/png"] }, limits: `1–12 PNG images · Up to ${MAX_INPUT_MIB} MiB total` },
  "pdf-to-png": pdfExport,
  "pdf-to-jpg": { ...pdfExport, title: "PDF to JPG", formats: "PDF → JPG or ZIP", description: "Convert selected PDF pages to JPEG images.",
    settings: [...pdfExportSettings, jpegQuality], action: "Export JPG" },
  "rotate-pdf": {
    title: "Rotate PDF", category: "pdf-tools", formats: "PDF → PDF", description: "Rotate all or selected pages of a PDF.",
    details: "Choose a clockwise rotation and optionally enter page numbers or ranges. The PDF keeps selectable text.",
    accept: pdf, label: "PDF", minFiles: 1, maxFiles: 1, limits: singlePdfLimit, action: "Rotate PDF",
    settings: [{ ...pageRange, label: "Pages to rotate", help: "Leave blank to rotate every page." },
      { key: "angle", label: "Clockwise rotation", type: "select", initial: "90", options: [["90", "90°"], ["180", "180°"], ["270", "270°"]] }],
  },
  "extract-pdf-pages": {
    title: "Extract PDF pages", category: "pdf-tools", formats: "PDF → PDF", description: "Copy selected pages into a new PDF.",
    details: "Enter page numbers or ranges. FileKit follows the order you enter and includes each page once.",
    accept: pdf, label: "PDF", minFiles: 1, maxFiles: 1, limits: singlePdfLimit, action: "Extract pages", settings: [pageRange],
  },
  "compress-image": {
    ...imageTool("Compress image", "JPG, PNG, WebP", "Reduce the file size of a JPG, PNG, or WebP image.",
      "Adjust the quality and maximum dimension. Smaller copies keep their format. If compression cannot make a smaller copy, FileKit returns the original. Multiple results download in a ZIP.", [
        jpegQuality, { key: "dimension", label: "Maximum dimension (px, 0 keeps size)", type: "number", min: 0, max: 6000, initial: "1920" },
      ]),
    label: "images", maxFiles: 12, limits: `1–12 images · Up to ${MAX_INPUT_MIB} MiB total and 25 megapixels per image`,
  },
  "compress-image-to-kb": imageTool("Compress image to target KB", "JPG, PNG, WebP",
    "Aim for a specific image file size in kilobytes.", "FileKit reduces quality and dimensions within limits and reports the actual download size, even when the target is too small.", [
      { key: "preset", label: "Target size", type: "select", initial: "50", options: [["10", "10 KB"], ["20", "20 KB"], ["30", "30 KB"], ["50", "50 KB"], ["100", "100 KB"], ["200", "200 KB"], ["500", "500 KB"], ["custom", "Custom"]] },
      { key: "target", label: "Custom target (KB)", type: "number", min: 1, max: 25000, initial: "50", when: ["preset", ["custom"]] },
    ]),
  "resize-image": imageTool("Resize image", "JPG, PNG, WebP", "Resize an image to specific dimensions or a percentage.",
    "Fit keeps the whole image in proportion. Fill crops from the center to meet the target dimensions. Stretch changes the aspect ratio.", resizeSettings),
  "crop-image": imageTool("Crop image", "JPG, PNG, WebP", "Trim a photo to the area or aspect ratio you choose.",
    "Adjust the edges using percentages. The outline shows the retained area. Preset aspect ratios fit within the rectangle.", cropSettings),
  "jpg-to-png": imageConverter("image/jpeg", "JPG", "PNG"),
  "png-to-jpg": imageConverter("image/png", "PNG", "JPG"),
  "jpg-to-webp": imageConverter("image/jpeg", "JPG", "WebP"),
  "webp-to-jpg": imageConverter("image/webp", "WebP", "JPG"),
  "png-to-webp": imageConverter("image/png", "PNG", "WebP"),
  "webp-to-png": imageConverter("image/webp", "WebP", "PNG"),
  "rotate-image": imageTool("Rotate image", "JPG, PNG, WebP", "Turn an image in 90-degree steps.",
    "Choose a clockwise rotation. FileKit encodes a new copy in the original format.", [
      { key: "angle", type: "select", label: "Clockwise rotation", initial: "90", options: [["90", "90°"], ["180", "180°"], ["270", "270°"]] },
    ]),
  "flip-image": imageTool("Flip image", "JPG, PNG, WebP", "Mirror an image horizontally or vertically.",
    "The original stays unchanged and the download uses the source format.", [
      { key: "axis", type: "select", label: "Flip direction", initial: "horizontal", options: [["horizontal", "Left to right"], ["vertical", "Top to bottom"]] },
    ]),
  "remove-image-metadata": imageTool("Remove image metadata", "JPG, PNG, WebP", "Re-encode a still image without copying its source metadata.",
    "The source metadata is omitted from the new copy. Re-encoding lossy formats can change image quality."),
  "watermark-image": imageTool("Watermark image", "JPG, PNG, WebP", "Add a visible text watermark to a photo or graphic.",
    "The watermark appears in the lower-right corner of the new image.", [
      { key: "text", type: "text", label: "Watermark text", initial: "", placeholder: "For example, Draft" },
    ]),
  "image-color-picker": imageTool("Image color picker", "JPG, PNG, WebP → TXT", "Sample the color of a pixel from your image.",
    "Enter the position as a percentage from the upper-left corner. Read the HEX and RGBA values or download them as text.", [
      { key: "x", type: "number", label: "From left (%)", initial: "50", min: 0, max: 100 },
      { key: "y", type: "number", label: "From top (%)", initial: "50", min: 0, max: 100 },
    ]),
  "favicon-generator": imageTool("Favicon generator", "JPG, PNG, WebP → ZIP", "Create square PNG and ICO favicon files from a local image.",
    "FileKit centers the image on transparent square canvases and exports 16, 32, and 48 pixel icons."),
  "batch-image-converter": {
    ...imageTool("Batch image converter", "JPG, PNG, WebP → ZIP", "Convert a group of images to one output format.",
      "Image conversion preserves transparency in PNG or WebP. JPG conversion fills transparent pixels with the selected background.", [
        { key: "format", label: "Output format", type: "select", initial: "image/png", options: [["image/png", "PNG"], ["image/jpeg", "JPG"], ["image/webp", "WebP"]] },
        { ...jpegBackground, when: ["format", ["image/jpeg"]] }, jpegQuality,
      ]),
    label: "images", maxFiles: 12, limits: `1–12 JPG, PNG or WebP images · ${MAX_INPUT_MIB} MiB total and 25 megapixels per image`,
    extraCategories: ["converters"],
  },
  "svg-to-png": {
    ...imageTool("SVG to PNG", "SVG → PNG", "Render a basic vector graphic as a PNG image.",
      "Basic shapes, paths and local gradients are supported. Stylesheets, external references and embedded content are unsupported."),
    accept: { "image/svg+xml": [".svg"] }, limits: "One basic SVG · Up to 1 MiB and 25 megapixels", extraCategories: ["converters"], action: "Convert to PNG",
  },
  "passport-photo-formatter": imageTool("Passport photo formatter", "JPG, PNG, WebP → JPG", "Crop a photo to common ID-photo proportions.",
    "Pick a size and adjust the crop position in the preview. The output uses pixel dimensions suitable for printing at 300 pixels per inch. Check the current size, head position and background requirements with the issuing authority.", [
      { key: "paper", label: "Photo dimensions", type: "select", initial: "35x45", options: [["35x45", "35 × 45 mm (413 × 531 px)"], ["2x2", "2 × 2 in (600 × 600 px)"]] },
      { key: "x", label: "Horizontal crop position (%)", type: "number", min: 0, max: 100, initial: "50" },
      { key: "y", label: "Vertical crop position (%)", type: "number", min: 0, max: 100, initial: "50" },
    ]),
  "delete-pdf-pages": { ...pdfPageEdit, title: "Delete PDF pages", description: "Remove specified pages from a PDF.",
    action: "Delete pages", settings: [{ ...pageRange, label: "Pages to remove" }] },
  "reorder-pdf-pages": { ...pdfPageEdit, title: "Reorder PDF pages", description: "Rearrange all pages by entering the new page order.",
    action: "Reorder pages", settings: [{ ...pageRange, label: "New page order", help: "Include every page exactly once in the order it should appear." }] },
  "add-pdf-page-numbers": { ...pdfPageEdit, title: "Add PDF page numbers", description: "Put page numbers in the footer of each PDF page.",
    details: "Use the starting number you want. Check the placement on pages with wide footers or a rotation.",
    action: "Add page numbers", settings: [{ key: "start", type: "number", label: "First page number", min: 0, max: 9999, initial: "1" }] },
  "add-pdf-watermark": { ...pdfPageEdit, title: "Add PDF watermark", description: "Put a visible text watermark on the pages of a PDF.",
    details: "Place translucent text at the center, top, bottom, or diagonally across the visible page. The original page text remains selectable.",
    action: "Add watermark", settings: [
      { key: "text", type: "text", label: "Watermark text", initial: "", placeholder: "For example, Draft" },
      { key: "position", type: "select", label: "Watermark position", initial: "center",
        options: [["center", "Center"], ["top", "Top"], ["bottom", "Bottom"], ["diagonal", "Diagonal"]] },
    ] },
  "extract-pdf-text": { ...pdfPageEdit, title: "Extract text from PDF", description: "Save the selectable text from a PDF as plain text.",
    formats: "PDF → TXT", action: "Extract text", extraCategories: ["document-tools", "converters"],
    details: "FileKit follows the PDF’s text reading order. Scanned or image-only pages require OCR." },
  "text-to-word": textTool("Text to Word", "Text → DOCX", "Write or paste text and save it in an editable Word document.", "document-tools"),
  "word-to-pdf": {
    title: "Word to PDF", category: "document-tools", extraCategories: ["converters"], formats: "DOCX → PDF",
    description: "Turn editable DOCX text into a simple, selectable-text PDF.",
    details: "This text-only converter exports the main document’s text in a Western Latin font. Images, table layout, original pagination, and headers are omitted.",
    accept: { "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"] }, label: "DOCX", minFiles: 1, maxFiles: 1,
    limits: "One DOCX · Up to 25 MiB and 100,000 characters", action: "Convert to PDF",
  },
  "text-to-pdf": textTool("Text to PDF", "Text → PDF", "Turn plain text into a PDF with selectable text in a standard Western font.", "document-tools"),
  "word-counter": textTool("Word counter", "Text", "Count the words and lines in your text.", "document-tools"),
  "character-counter": textTool("Character counter", "Text", "Count visible characters with and without whitespace.", "document-tools"),
  "case-converter": textTool("Case converter", "Text", "Convert text to uppercase, lowercase, or title case.", "document-tools",
    [{ key: "case", type: "select", label: "Letter case", initial: "upper", options: [["upper", "Uppercase"], ["lower", "Lowercase"], ["title", "Title case"]] }]),
  "remove-duplicate-lines": textTool("Remove duplicate lines", "Text", "Remove repeated lines while preserving their first occurrence.", "document-tools"),
  "json-formatter": textTool("JSON formatter", "JSON", "Validate and indent JSON data for easier reading.", "utilities"),
  "csv-to-json": textTool("CSV to JSON", "CSV → JSON", "Convert CSV with a header row into JSON objects.", "utilities"),
  "json-to-csv": textTool("JSON to CSV", "JSON → CSV", "Convert a JSON array of records to CSV.", "utilities"),
  "base64-encoder": textTool("Base64 encoder", "Text → Base64", "Encode UTF-8 text as Base64.", "utilities"),
  "base64-decoder": textTool("Base64 decoder", "Base64 → Text", "Decode Base64 containing UTF-8 text.", "utilities"),
  "qr-code-generator": textTool("QR code generator", "Text → PNG", "Turn a link or short text into a downloadable QR code.", "utilities"),
  "zip-file-creator": {
    title: "ZIP file creator", category: "utilities", formats: "Files → ZIP", description: "Package selected files into one ZIP archive.",
    details: "Duplicate names receive different prefixes. Generated archives are not password-protected.",
    accept: {}, label: "files", minFiles: 1, maxFiles: 20, limits: `Up to 20 files · ${MAX_INPUT_MIB} MiB total`, action: "Create ZIP",
  },
  "zip-file-extractor": {
    title: "ZIP file extractor", category: "utilities", formats: "ZIP → Files", description: "Extract and download files from a local ZIP archive.",
    details: "Download each extracted file individually. Encrypted, split and ZIP64 archives are unsupported.",
    accept: { "application/zip": [".zip"] }, label: "ZIP", minFiles: 1, maxFiles: 1,
    limits: `One ZIP · ${MAX_INPUT_MIB} MiB input, up to 100 entries and 60 MiB extracted`, action: "Extract files",
  },
} satisfies Record<string, ToolDefinition>;

// The keyed view keeps per-tool configuration optional for all consumers.
export type ToolId = keyof typeof tools;
export const toolRegistry: Record<ToolId, ToolDefinition> = tools;
export const toolIds = Object.keys(tools) as ToolId[];
export const categoryIds = Object.keys(categories) as CategoryId[];
export const toolAliases: Partial<Record<ToolId, readonly string[]>> = {
  "compress-pdf": ["reduce pdf size", "shrink pdf", "pdf optimizer"],
  "merge-pdf": ["combine pdf", "join pdf", "merge documents"],
  "split-pdf": ["separate pdf", "divide pdf", "split pages"],
  "compress-image": ["reduce image size", "shrink photo", "image compressor"],
  "compress-image-to-kb": ["photo file size in kb", "target kilobytes"],
  "resize-image": ["change dimensions", "change image size", "rescale photo"],
  "crop-image": ["trim image", "crop photo"],
  "pdf-to-word": ["pdf to docx", "editable word document"],
  "word-to-pdf": ["docx to pdf"],
  "zip-file-extractor": ["unzip", "extract zip", "open archive"],
  "zip-file-creator": ["zip files", "create archive", "compress files to zip"],
  "jpg-to-webp": ["webp converter", "webp conversion"],
  "png-to-webp": ["webp converter", "webp conversion"],
  "webp-to-jpg": ["webp converter", "webp conversion"],
  "webp-to-png": ["webp converter", "webp conversion"],
  "batch-image-converter": ["convert multiple photos", "webp converter", "webp conversion"],
};
export const featuredTools = [
  "compress-image", "resize-image", "pdf-to-word", "merge-pdf", "split-pdf",
  "jpg-to-pdf", "pdf-to-jpg", "jpg-to-png", "png-to-jpg", "compress-image-to-kb",
] as const satisfies readonly ToolId[];

const related: Partial<Record<ToolId, readonly ToolId[]>> = {
  "compress-pdf": ["merge-pdf", "split-pdf"],
  "pdf-to-word": ["split-pdf", "pdf-to-png"],
  "merge-pdf": ["split-pdf", "images-to-pdf"],
  "split-pdf": ["merge-pdf", "pdf-to-png"],
  "images-to-pdf": ["compress-image", "merge-pdf"],
  "pdf-to-png": ["split-pdf", "compress-image"],
  "compress-image": ["images-to-pdf", "pdf-to-png"],
};

const relatedWorkflows: readonly (readonly ToolId[])[] = [
  ["split-pdf", "extract-pdf-pages", "delete-pdf-pages", "reorder-pdf-pages", "rotate-pdf"],
  ["add-pdf-watermark", "add-pdf-page-numbers", "reorder-pdf-pages"],
  ["images-to-pdf", "jpg-to-pdf", "png-to-pdf", "pdf-to-jpg", "pdf-to-png"],
  ["extract-pdf-text", "pdf-to-word", "word-to-pdf", "text-to-word", "text-to-pdf"],
  ["crop-image", "resize-image", "rotate-image", "flip-image", "passport-photo-formatter"],
  ["compress-image", "compress-image-to-kb", "resize-image", "remove-image-metadata"],
  ["batch-image-converter", "jpg-to-png", "png-to-jpg", "jpg-to-webp", "webp-to-jpg", "png-to-webp", "webp-to-png", "svg-to-png"],
  ["image-color-picker", "watermark-image", "favicon-generator", "crop-image"],
  ["word-counter", "character-counter", "case-converter", "remove-duplicate-lines"],
  ["json-formatter", "csv-to-json", "json-to-csv"],
  ["base64-encoder", "base64-decoder", "qr-code-generator"],
  ["zip-file-creator", "zip-file-extractor"],
];

export function toolsInCategory(category: CategoryId) {
  return toolIds.filter((id) => toolRegistry[id].category === category || toolRegistry[id].extraCategories?.includes(category));
}

export function relatedTools(id: ToolId) {
  return related[id] ?? (relatedWorkflows.find((group) => group.includes(id)) ?? toolsInCategory(toolRegistry[id].category))
    .filter((tool) => tool !== id).slice(0, 2);
}

export function toolPath(id: ToolId) {
  return `/tools/${id}/`;
}

export function isToolId(value: string): value is ToolId {
  return Object.hasOwn(tools, value);
}
