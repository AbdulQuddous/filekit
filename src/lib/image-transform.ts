import { baseName, checkpoint, FileJobError, MAX_ZIP_BYTES, type FileJob } from "./file-job.ts";
import { checkImageDimensions, imageExtensions, inspectImage, type ImageMime } from "./image-file.ts";
import { numberOption, type ToolOptions } from "./tool-settings.ts";
import { zipFiles } from "./zip-files.ts";

export function cropRegion(width: number, height: number, options: ToolOptions) {
  const x = Math.min(width - 1, Math.floor(width * numberOption(options, "x", 0, 0, 99.9999) / 100 + 0.0001));
  const y = Math.min(height - 1, Math.floor(height * numberOption(options, "y", 0, 0, 99.9999) / 100 + 0.0001));
  let w = Math.max(1, Math.min(width - x, Math.round(width * numberOption(options, "width", 100, 0.0001, 100) / 100)));
  let h = Math.max(1, Math.min(height - y, Math.round(height * numberOption(options, "height", 100, 0.0001, 100) / 100)));
  const aspect = Number(options.ratio);
  if (aspect > 0 && Number.isFinite(aspect)) {
    if (w / h > aspect) w = Math.max(1, Math.floor(h * aspect));
    else h = Math.max(1, Math.floor(w / aspect));
  }
  return { x, y, width: w, height: h };
}

function resolution(width: number, height: number, options: ToolOptions) {
  const mode = options.mode ?? "fit";
  if (mode === "percent") {
    const scale = numberOption(options, "percent", 50, 1, 300) / 100;
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), fill: false };
  }
  const targetWidth = Math.round(mode === "square" ? 1080 : mode === "hd" ? 1920 : numberOption(options, "width", 1200, 1, 6000));
  const targetHeight = Math.round(mode === "square" || mode === "hd" ? 1080 : numberOption(options, "height", 1200, 1, 6000));
  if (mode !== "fit") return { width: targetWidth, height: targetHeight, fill: mode !== "exact" };
  const scale = Math.min(targetWidth / width, targetHeight / height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), fill: false };
}

export function photoSize(options: ToolOptions) {
  return options.paper === "2x2" ? { width: 600, height: 600 } : { width: 413, height: 531 };
}

export function photoArea(width: number, height: number, options: ToolOptions) {
  const size = photoSize(options);
  const scale = Math.max(size.width / width, size.height / height);
  const w = size.width / scale;
  const h = size.height / scale;
  return {
    x: (width - w) * numberOption(options, "x", 50, 0, 100) / 100,
    y: (height - h) * numberOption(options, "y", 50, 0, 100) / 100,
    width: w,
    height: h,
  };
}

function encode(canvas: HTMLCanvasElement, type: ImageMime, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => blob?.type === type && blob.size
      ? resolve(blob) : reject(new FileJobError("This browser cannot encode the selected image format.")), type, quality);
  });
}

type ImageMode = "resize" | "crop" | "convert" | "target" | "rotate" | "flip" | "metadata" | "watermark" | "color" | "favicon" | "passport";

export async function transformImage(file: File, options: ToolOptions, job: FileJob, mode: ImageMode,
  conversion?: { from?: ImageMime; to: ImageMime }) {
  const { type: inputType } = await inspectImage(file);
  if (conversion?.from && conversion.from !== inputType) throw new FileJobError("The file contents do not match the required input format.");
  job.signal.throwIfAborted();
  const source = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const type = mode === "passport" ? "image/jpeg" : conversion?.to ?? inputType;
  try {
    const full = { x: 0, y: 0, width: source.width, height: source.height };
    const crop = mode === "crop" ? cropRegion(source.width, source.height, options)
      : mode === "passport" ? photoArea(source.width, source.height, options) : full;
    const dimensions = mode === "resize" ? resolution(source.width, source.height, options)
      : { ...(mode === "passport" ? photoSize(options) : crop), fill: false };
    const angle = [90, 180, 270].includes(Number(options.angle)) ? Number(options.angle) : 90;
    if (mode === "rotate" && angle !== 180) {
      [dimensions.width, dimensions.height] = [dimensions.height, dimensions.width];
    }
    const draw = (width: number, height: number) => {
      checkImageDimensions(width, height);
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new FileJobError("Image processing is unavailable in this browser.");
      if (type === "image/jpeg") {
        context.fillStyle = /^#[\da-f]{6}$/i.test(options.background ?? "") ? options.background : "#ffffff";
        context.fillRect(0, 0, width, height);
      }
      context.imageSmoothingQuality = "high";
      if (mode === "rotate" || mode === "flip") {
        context.translate(width / 2, height / 2);
        if (mode === "rotate") context.rotate(angle * Math.PI / 180);
        else context.scale(options.axis === "vertical" ? 1 : -1, options.axis === "vertical" ? -1 : 1);
        context.drawImage(source, -source.width / 2, -source.height / 2);
      } else if (dimensions.fill) {
        const scale = Math.max(width / source.width, height / source.height);
        const w = width / scale;
        const h = height / scale;
        context.drawImage(source, (source.width - w) / 2, (source.height - h) / 2, w, h, 0, 0, width, height);
      } else {
        context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, width, height);
      }
      if (mode === "watermark") {
        const text = options.text?.trim();
        if (!text || text.length > 100) throw new FileJobError("Enter watermark text with 1–100 characters.");
        const size = Math.max(10, Math.min(60, Math.round(width / 20)));
        const padding = Math.max(3, Math.round(size / 3));
        context.font = `600 ${size}px sans-serif`;
        context.textBaseline = "middle";
        const labelWidth = Math.min(width - 2 * padding, context.measureText(text).width);
        if (labelWidth <= 0 || height < size + padding * 2) throw new FileJobError("Choose a larger image to fit the watermark.");
        context.fillStyle = "#0009";
        context.fillRect(width - labelWidth - padding * 2, height - size - padding * 2, labelWidth + padding * 2, size + padding * 2);
        context.fillStyle = "#fff";
        context.fillText(text, width - labelWidth - padding, height - size / 2 - padding, labelWidth);
      }
    };
    if (mode === "color") {
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d");
      if (!context) throw new FileJobError("Image processing is unavailable in this browser.");
      const x = Math.round((source.width - 1) * numberOption(options, "x", 50, 0, 100) / 100);
      const y = Math.round((source.height - 1) * numberOption(options, "y", 50, 0, 100) / 100);
      context.drawImage(source, x, y, 1, 1, 0, 0, 1, 1);
      const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
      const hex = "#" + [red, green, blue].map((part) => part.toString(16).padStart(2, "0")).join("").toUpperCase();
      const message = `${hex} · RGBA (${red}, ${green}, ${blue}, ${(alpha / 255).toFixed(2)})`;
      return { blob: new Blob([message], { type: "text/plain;charset=utf-8" }), name: "sampled-color.txt", message };
    }
    if (mode === "favicon") {
      const entries = [];
      for (const width of [16, 32, 48]) {
        await checkpoint(job, width);
        canvas.width = canvas.height = width;
        const context = canvas.getContext("2d");
        if (!context) throw new FileJobError("Image processing is unavailable in this browser.");
        const scale = width / Math.max(source.width, source.height);
        const w = source.width * scale;
        const h = source.height * scale;
        context.drawImage(source, (width - w) / 2, (width - h) / 2, w, h);
        entries.push({ name: `favicon-${width}.png`, data: await encode(canvas, "image/png", 1) });
      }
      const png = entries[2].data;
      const header = new DataView(new ArrayBuffer(22));
      header.setUint16(2, 1, true); header.setUint16(4, 1, true);
      header.setUint8(6, 48); header.setUint8(7, 48);
      header.setUint16(10, 1, true); header.setUint16(12, 32, true);
      header.setUint32(14, png.size, true); header.setUint32(18, 22, true);
      entries.push({ name: "favicon.ico", data: new Blob([header.buffer as ArrayBuffer, png], { type: "image/x-icon" }) });
      return { blob: await zipFiles(entries, job), name: "favicons.zip" };
    }
    let message: string | undefined;
    let blob: Blob;
    if (mode === "target") {
      const target = numberOption(options, options.preset === "custom" ? "target" : "preset", 50, 1, 25000) * 1000;
      const longest = Math.max(source.width, source.height);
      let best = file;
      for (let step = 0; step < 10 && best.size > target; step++) {
        await checkpoint(job, step * 9);
        const scale = Math.min(1, Math.max(256, Math.min(1920, longest) * 0.8 ** Math.floor(step / 2)) / longest);
        draw(Math.max(1, Math.round(source.width * scale)), Math.max(1, Math.round(source.height * scale)));
        const candidate = await encode(canvas, type, step % 2 ? 0.45 : 0.78);
        if (candidate.size < best.size) best = new File([candidate], file.name, { type });
      }
      blob = best;
      const size = (blob.size / 1000).toFixed(1);
      message = blob.size <= target ? `Download size is ${size} KB.` : `The smallest result was ${size} KB. This image could not reach the requested target within the quality limits.`;
    } else {
      await checkpoint(job, 20);
      draw(dimensions.width, dimensions.height);
      blob = await encode(canvas, type, numberOption(options, "quality", mode === "metadata" ? 95 : 85, 45, 100) / 100);
    }
    job.signal.throwIfAborted();
    return { blob, name: `${baseName(file.name)}-${mode === "convert" ? "converted" : mode}.${imageExtensions[type]}`, message };
  } finally {
    source.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function convertImageBatch(files: readonly File[], options: ToolOptions, job: FileJob) {
  const type = options.format === "image/jpeg" || options.format === "image/webp" ? options.format : "image/png";
  const entries = [];
  let total = 0;
  for (const [index, file] of files.entries()) {
    const converted = await transformImage(file, options, {
      ...job, report: (progress) => job.report((index + progress / 100) / files.length * 90),
    }, "convert", { to: type });
    total += converted.blob.size;
    if (total > MAX_ZIP_BYTES) throw new FileJobError("The converted files exceed the ZIP size limit. Choose fewer images.");
    entries.push({ name: `${index + 1}-${converted.name}`, data: converted.blob });
  }
  await checkpoint(job, 95);
  return { blob: await zipFiles(entries, job), name: "converted-images.zip" };
}
