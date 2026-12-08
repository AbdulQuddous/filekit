import type { ToolId } from "./tool-catalog.ts";

export interface Guide {
  slug: string;
  title: string;
  description: string;
  published: string;
  sections: readonly (readonly [string, string])[];
  tools: readonly ToolId[];
}

export const guides = [
  {
    slug: "compress-images-without-losing-too-much-quality",
    title: "How to compress an image without losing too much quality",
    description: "Choose a sensible image size and check the result before replacing the original.",
    published: "2026-12-07",
    sections: [
      ["Start with the display size", "Find out how large the image will actually appear. If the website shows a photo at 960 pixels wide, uploading a 5,000-pixel original often adds bytes without improving what people see at that size. Keep a full-size source copy for later exports."],
      ["Compress once and inspect the details", "Export a copy at a moderate quality setting. Compare small text, hair, and edges at the size people will view the image. If they look smeared or blocky, raise the quality or use a lossless format for that image."],
      ["Treat a byte target as a constraint", "When an upload has a hard size limit, use the actual downloaded size. A detailed photo can need more bytes than a flat illustration of the same dimensions. Lower the dimensions before accepting an image that has become hard to read."],
    ],
    tools: ["compress-image", "compress-image-to-kb"],
  },
  {
    slug: "jpg-vs-png-vs-webp",
    title: "JPG vs PNG vs WebP. Which format should you use?",
    description: "Pick a photo or graphics format based on transparency, text clarity, and destination.",
    published: "2026-12-07",
    sections: [
      ["Use JPG for ordinary photos", "JPG is useful when the destination accepts it and image size matters. JPG does not support transparent pixels. When converting from a transparent image, choose a solid background intentionally."],
      ["Keep PNG for sharp graphics and transparency", "PNG preserves pixel values losslessly and can encode transparency. It is often a practical choice for screenshots, interface text, and graphics with flat colors, even if the same photo would be smaller as a JPG."],
      ["Try WebP where the destination accepts it", "WebP can use lossy or lossless compression and supports transparency. Compare exported sizes against the actual JPG or PNG you need to replace. If you are submitting a form or sending a file to a specific app, check its accepted formats first."],
    ],
    tools: ["jpg-to-webp", "png-to-jpg", "webp-to-png"],
  },
  {
    slug: "convert-pdf-to-editable-word",
    title: "How to convert a PDF into an editable Word document",
    description: "Check that a PDF has selectable text and review the editable DOCX after conversion.",
    published: "2026-12-07",
    sections: [
      ["Check for selectable text", "Open the PDF and try to select or copy a sentence. A document made from scans may show letters on screen while containing only images. It needs OCR to recognize the text before it can become editable."],
      ["Convert and check the result", "Select the PDF, convert it, and open the DOCX in Word. Click inside a sentence and check that the cursor can edit individual words. Keep the PDF as a reference when reviewing the output."],
      ["Review layout-sensitive pages", "Compare column order, tables and headings with the PDF. PDF pages place content at coordinates, while Word lays it out in paragraphs. Basic spacing and headings can transfer, but complex pages may need manual reconstruction."],
    ],
    tools: ["pdf-to-word", "extract-pdf-pages"],
  },
  {
    slug: "merge-pdfs-in-the-right-order",
    title: "How to merge multiple PDF files online",
    description: "Put the source documents in order and check the joins in the merged PDF.",
    published: "2026-12-07",
    sections: [
      ["Check the individual PDFs", "Confirm that the source files open and that you have the versions you mean to combine. If you only need a few pages from a source, extract them first so the final PDF is easier to review."],
      ["Set the file order before merging", "Select the source PDFs and move each file up or down until the list matches the order you want. Pages inside each file keep their original order."],
      ["Check the joins after downloading", "Open the new PDF and check the last page of each source and the first page of the next. If you depend on signatures, bookmarks, or interactive forms, keep the originals and independently verify those features."],
    ],
    tools: ["merge-pdf", "extract-pdf-pages"],
  },
  {
    slug: "resize-images-without-stretching",
    title: "How to resize images without stretching them",
    description: "Use fit, fill or percentage scaling to preserve the image’s proportions.",
    published: "2026-12-07",
    sections: [
      ["Use Fit for a maximum width and height", "Fit scales both sides by the same factor and keeps the whole image. The result can be smaller than one of the requested dimensions when your image and the box have different proportions."],
      ["Use Fill for exact dimensions", "Fill keeps the proportions and crops the extra content. Inspect the edges of the result. If a centered crop cuts off the subject, set the crop explicitly before resizing."],
      ["Use a percentage for a proportional copy", "Set the scale to 50 percent to halve both dimensions. Avoid enlarging small images when there is a larger source available. Interpolation can make a larger file without adding detail from the original scene."],
    ],
    tools: ["resize-image", "crop-image"],
  },
] as const satisfies readonly Guide[];
