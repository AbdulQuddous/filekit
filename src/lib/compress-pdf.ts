import { dependencies } from "../../package.json";
import { baseName, checkpoint, FileJobError, formatSize, MAX_INPUT_BYTES, MAX_INPUT_MIB, MAX_PDF_PAGES,
  type FileJob, type FileResult } from "./file-job";

type CompressionResponse = { message: string } | { progress: number } | { result: ArrayBuffer } | { keptOriginal: true };
const compressionLevels: Readonly<Record<string, number>> = { low: 3, balanced: 6, high: 9 };

function optimize(bytes: ArrayBuffer, level: number, job: FileJob) {
  job.signal.throwIfAborted();
  return new Promise<ArrayBuffer | undefined>((resolve, reject) => {
    const worker = new Worker("/pdf-compression-worker.js");
    const assets = new URL(`/qpdf/${dependencies["@wasm-zoo/qpdf"]}/`, location.origin).href;
    const timer = setTimeout(() => finish(new FileJobError("Compression took too long. Try a smaller or simpler PDF.")), 45_000);
    const abort = () => finish(job.signal.reason);

    function finish(error?: Error, result?: ArrayBuffer) {
      clearTimeout(timer);
      job.signal.removeEventListener("abort", abort);
      worker.terminate();
      if (error) reject(error);
      else resolve(result);
    }

    worker.onmessage = ({ data }: MessageEvent<CompressionResponse>) => {
      if ("progress" in data) job.report(data.progress);
      else if ("message" in data) finish(new FileJobError(data.message));
      else finish(undefined, "result" in data ? data.result : undefined);
    };
    const failed = () => finish(new FileJobError("The PDF compression engine could not run in this browser."));
    worker.onerror = failed;
    worker.onmessageerror = failed;
    job.signal.addEventListener("abort", abort, { once: true });
    try {
      worker.postMessage({ bytes, assets, level, maxPages: MAX_PDF_PAGES }, [bytes]);
    } catch {
      failed();
    }
  });
}

export async function compressPdf(file: File, preset: string, job: FileJob): Promise<FileResult> {
  if (!file.size || file.size > MAX_INPUT_BYTES) throw new FileJobError(`Choose a PDF up to ${MAX_INPUT_MIB} MiB.`);
  await checkpoint(job, 8);
  if (!new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer()).includes("%PDF-")) {
    throw new FileJobError("Choose a valid PDF file.");
  }
  const result = await optimize(await file.arrayBuffer(), compressionLevels[preset] ?? 6, job);
  const size = formatSize(file.size);
  const name = baseName(file.name);
  if (!result) return { blob: file, name: `${name}.pdf`, message: `Original: ${size}. Download: ${size}. No reduction. FileKit kept the original.` };
  const saved = ((file.size - result.byteLength) / file.size * 100).toFixed(1);
  return { blob: new Blob([result], { type: "application/pdf" }), name: `${name}-compressed.pdf`,
    message: `Original: ${size}. Download: ${formatSize(result.byteLength)}. Size reduced by ${saved}%.` };
}
