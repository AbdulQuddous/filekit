import imageCompression from "browser-image-compression";
import { baseName, checkpoint, FileJobError, MAX_ZIP_BYTES, type FileJob } from "./file-job";
import { imageExtensions, inspectImage } from "./image-file";
import { numberOption, type ToolOptions } from "./tool-settings";
import { zipFiles } from "./zip-files";

async function compressImage(file: File, job: FileJob, options: ToolOptions) {
  const { type } = await inspectImage(file);

  job.signal.throwIfAborted();
  const image = new File([file], file.name, { type });
  const dimension = numberOption(options, "dimension", 1920, 0, 6000);
  const originalName = `${baseName(file.name)}.${imageExtensions[type]}`;
  const compressed = await imageCompression(image, {
    fileType: type,
    maxSizeMB: image.size / (2 * 1024 * 1024),
    maxWidthOrHeight: dimension || undefined,
    alwaysKeepResolution: !dimension,
    initialQuality: numberOption(options, "quality", 85, 45, 100) / 100,
    preserveExif: false,
    useWebWorker: true,
    libURL: new URL("/image-compression/browser-image-compression.js", location.origin).href,
    signal: job.signal,
    onProgress: (percent) => job.report(Math.min(percent, 99)),
  });
  job.signal.throwIfAborted();
  if (compressed.type !== type || !compressed.size) {
    return { blob: image, name: originalName, message: "This browser could not save the compressed format. The download contains the original file." };
  }
  if (compressed.size >= image.size) {
    return {
      blob: image,
      name: originalName,
      message: "Compression did not make this image smaller. The download contains the original file.",
    };
  }
  const reduction = Math.round((1 - compressed.size / image.size) * 100);
  return {
    blob: compressed,
    name: `${baseName(file.name)}-compressed.${imageExtensions[type]}`,
    message: reduction ? `The compressed image is ${reduction}% smaller.` : "The compressed image is slightly smaller.",
  };
}

export async function compressImages(files: readonly File[], job: FileJob, options: ToolOptions) {
  if (files.length === 1) return compressImage(files[0], job, options);
  const entries = [];
  let total = 0;
  for (const [index, file] of files.entries()) {
    await checkpoint(job, index / files.length * 90);
    const result = await compressImage(file, {
      ...job, report: (progress) => job.report((index + progress / 100) / files.length * 90),
    }, options);
    total += result.blob.size;
    if (total > MAX_ZIP_BYTES) throw new FileJobError("The compressed results exceed the ZIP size limit. Choose fewer images.");
    entries.push({ name: `${index + 1}-${result.name}`, data: result.blob });
  }
  await checkpoint(job, 95);
  return { blob: await zipFiles(entries, job), name: "compressed-images.zip" };
}
