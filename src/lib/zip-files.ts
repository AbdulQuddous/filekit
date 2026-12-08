import { FileJobError, MAX_ZIP_BYTES, type FileJob } from "./file-job.ts";

export async function zipFiles(entries: readonly { name: string; data: Blob | ArrayBuffer }[], job: FileJob) {
  const { default: JSZip } = await import("jszip");
  const archive = new JSZip();
  let total = 0;
  for (const { name, data } of entries) {
    job.signal.throwIfAborted();
    const bytes = data instanceof Blob ? await data.arrayBuffer() : data;
    total += bytes.byteLength;
    if (total > MAX_ZIP_BYTES) {
      throw new FileJobError("The results would make a ZIP larger than 60 MiB. Try fewer pages or a smaller PDF.");
    }
    archive.file(name, bytes);
  }
  const blob = await archive.generateAsync({ type: "blob" });
  job.signal.throwIfAborted();
  return blob;
}
