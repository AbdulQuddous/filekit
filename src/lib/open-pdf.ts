import type { PDFDocumentProxy } from "pdfjs-dist";
import { FileJobError, MAX_INPUT_BYTES, MAX_INPUT_MIB } from "./file-job";

export async function withPdf<T>(file: File, signal: AbortSignal, run: (pdf: PDFDocumentProxy) => Promise<T>, textLayout = false) {
  if (!file.size) throw new FileJobError("This file is empty. Choose a PDF.");
  if (file.size > MAX_INPUT_BYTES) throw new FileJobError(`Choose a PDF up to ${MAX_INPUT_MIB} MiB.`);

  const pdfjs = await import("pdfjs-dist");
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const assets = `/pdfjs/${pdfjs.version}/`;
  pdfjs.GlobalWorkerOptions.workerSrc = `${assets}pdf.worker.min.mjs`;
  const task = pdfjs.getDocument({
    data,
    cMapUrl: `${assets}cmaps/`,
    standardFontDataUrl: `${assets}standard_fonts/`,
    wasmUrl: `${assets}wasm/`,
    iccUrl: `${assets}iccs/`,
    enableXfa: false,
    maxImageSize: 25_000_000,
    stopAtErrors: true,
    fontExtraProperties: textLayout,
  });

  let closing: Promise<void> | undefined;
  const close = () => closing ??= task.destroy();
  const abort = () => { void close().catch(() => {}); };
  signal.addEventListener("abort", abort, { once: true });
  try {
    const pdf = await task.promise;
    signal.throwIfAborted();
    return await run(pdf);
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof Error && error.name === "PasswordException") {
      throw new FileJobError("This PDF is password-protected. Choose an unlocked copy.");
    }
    if (error instanceof Error && error.name === "InvalidPDFException") {
      throw new FileJobError("Could not read this PDF. Try another PDF.");
    }
    throw error;
  } finally {
    signal.removeEventListener("abort", abort);
    await close();
  }
}
