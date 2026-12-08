export const MAX_INPUT_MIB = 25;
export const MAX_INPUT_BYTES = MAX_INPUT_MIB * 1024 * 1024;
export const MAX_PDF_PAGES = 100;
export const MAX_EXPORT_PAGES = 25;
export const MAX_ZIP_BYTES = 60 * 1024 * 1024;

export class FileJobError extends Error {}

export interface FileJob {
  signal: AbortSignal;
  report: (percent: number) => void;
}

export interface FileResult {
  blob: Blob;
  name: string;
  message?: string;
  additional?: readonly { blob: Blob; name: string }[];
}

export async function checkpoint(job: FileJob, percent: number) {
  job.signal.throwIfAborted();
  job.report(percent);
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  job.signal.throwIfAborted();
}

export function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N}._() -]/gu, "-").trim().replace(/^\.+|[. ]+$/g, "")
    .slice(0, 100) || "converted";
}

export function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${bytes} B`;
}
