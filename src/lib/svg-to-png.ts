import { baseName, checkpoint, FileJobError, type FileJob } from "./file-job";
import { checkImageDimensions } from "./image-file";

const namespace = "http://www.w3.org/2000/svg";
const elements = new Set(["svg", "g", "path", "circle", "ellipse", "line", "polyline", "polygon", "rect", "defs", "linearGradient", "radialGradient", "stop", "title", "desc"]);
const attributes = new Set(["id", "x", "y", "x1", "x2", "y1", "y2", "cx", "cy", "r", "rx", "ry", "width", "height", "viewBox", "transform", "d", "points",
  "fill", "fill-opacity", "fill-rule", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-linejoin", "stroke-dasharray",
  "opacity", "gradientUnits", "gradientTransform", "offset", "stop-color", "stop-opacity", "preserveAspectRatio"]);

export function sanitizeSvg(text: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw new FileJobError("External XML and entity definitions are unsupported.");
  const input = new DOMParser().parseFromString(text, "image/svg+xml").documentElement;
  if (input.namespaceURI !== namespace || input.localName !== "svg" || input.querySelector("parsererror")) {
    throw new FileJobError("Choose a valid SVG image.");
  }
  const descendants = input.querySelectorAll("*");
  if (descendants.length > 10_000) throw new FileJobError("Choose an SVG with no more than 10,000 shapes.");
  for (const node of [input, ...descendants]) {
    if (node.namespaceURI !== namespace || !elements.has(node.localName)) {
      throw new FileJobError("This SVG uses unsupported elements. Export it as basic shapes and paths.");
    }
    for (const attribute of Array.from(node.attributes)) {
      if (attribute.name === "xmlns" && attribute.value === namespace) continue;
      if (attribute.namespaceURI || !attributes.has(attribute.name) || attribute.value.includes("\\") ||
        (/url\s*\(/i.test(attribute.value) && !/^(?:url\(#[a-z_][\w.-]*\))$/i.test(attribute.value))) {
        throw new FileJobError("This SVG uses styles, references, or attributes that FileKit cannot render safely.");
      }
    }
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.PROCESSING_INSTRUCTION_NODE) child.remove();
    }
  }
  const pixels = (value: string | null) => value && /^\d+(?:\.\d+)?(?:px)?$/.test(value) ? parseFloat(value) : undefined;
  const box = input.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
  const width = Math.ceil(pixels(input.getAttribute("width")) ?? (box?.length === 4 ? box[2] : 0));
  const height = Math.ceil(pixels(input.getAttribute("height")) ?? (box?.length === 4 ? box[3] : 0));
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) throw new FileJobError("The SVG needs numeric pixel dimensions or a valid viewBox.");
  checkImageDimensions(width, height);
  input.setAttribute("width", String(width));
  input.setAttribute("height", String(height));
  return { xml: new XMLSerializer().serializeToString(input), width, height };
}

export async function svgToPng(file: File, job: FileJob) {
  if (file.size > 1024 * 1024) throw new FileJobError("Choose an SVG up to 1 MiB.");
  const { xml, width, height } = sanitizeSvg(await file.text());
  await checkpoint(job, 40);
  const canvas = document.createElement("canvas");
  const source = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = source;
    await image.decode();
    job.signal.throwIfAborted();
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new FileJobError("This browser cannot render SVG images.");
    context.drawImage(image, 0, 0);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (png?.type !== "image/png") throw new FileJobError("The browser could not write a PNG.");
    return { blob: png, name: `${baseName(file.name)}.png` };
  } finally {
    URL.revokeObjectURL(source);
    canvas.width = canvas.height = 0;
  }
}
