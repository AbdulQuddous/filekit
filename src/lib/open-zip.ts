import JSZip, { type JSZipObject, type JSZipStreamHelper } from "jszip";
import { baseName, checkpoint, FileJobError, MAX_INPUT_BYTES, MAX_ZIP_BYTES, type FileJob } from "./file-job.ts";

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value;
});

function crc32(bytes: Uint8Array, initial = 0xffffffff) {
  let value = initial;
  for (const byte of bytes) value = (value >>> 8) ^ crcTable[(value ^ byte) & 255];
  return value;
}

type EntryIntegrity = { crc: number; size: number };
type ZipEntry = { file: JSZipObject; integrity: EntryIntegrity };

function entryName(bytes: DataView, offset: number, nameLength: number, extraLength: number) {
  const raw = new Uint8Array(bytes.buffer, offset + 46, nameLength);
  const decode = new TextDecoder("utf-8", { ignoreBOM: true });
  const extraEnd = offset + 46 + nameLength + extraLength;
  if (!(bytes.getUint16(offset + 8, true) & 0x800)) {
    for (let extra = offset + 46 + nameLength; extra + 4 <= extraEnd;) {
      const type = bytes.getUint16(extra, true);
      const length = bytes.getUint16(extra + 2, true);
      extra += 4;
      if (extra + length > extraEnd) throw new FileJobError("The ZIP directory is damaged.");
      if (type === 0x7075 && length >= 5 && bytes.getUint8(extra) === 1 &&
        bytes.getUint32(extra + 1, true) === ((crc32(raw) ^ 0xffffffff) >>> 0)) {
        return decode.decode(new Uint8Array(bytes.buffer, extra + 5, length - 5));
      }
      extra += length;
    }
  }
  return decode.decode(raw);
}

function validateDirectory(buffer: ArrayBuffer) {
  const bytes = new DataView(buffer);
  let end = bytes.byteLength - 22;
  const minimum = Math.max(0, end - 65535);
  while (end >= minimum) {
    if (bytes.getUint32(end, true) === 0x06054b50 && end + 22 + bytes.getUint16(end + 20, true) === bytes.byteLength) break;
    end--;
  }
  if (end < minimum || bytes.getUint32(end + 4, true) !== 0) throw new FileJobError("Choose a standard single-part ZIP archive.");
  const count = bytes.getUint16(end + 10, true);
  const directorySize = bytes.getUint32(end + 12, true);
  const directoryStart = bytes.getUint32(end + 16, true);
  let offset = directoryStart;
  if (count < 1 || count > 100 || count !== bytes.getUint16(end + 8, true) || offset + directorySize !== end) {
    throw new FileJobError("Use a ZIP containing 1–100 entries.");
  }
  let total = 0;
  const entries = new Map<string, EntryIntegrity>();
  const names = new Set<string>();
  for (let entry = 0; entry < count; entry++) {
    if (offset + 46 > end || bytes.getUint32(offset, true) !== 0x02014b50) throw new FileJobError("The ZIP directory is damaged.");
    if (bytes.getUint16(offset + 8, true) & 1) throw new FileJobError("Password-protected ZIP archives are unsupported.");
    const size = bytes.getUint32(offset + 24, true);
    total += size;
    if (total > MAX_ZIP_BYTES) throw new FileJobError("The ZIP expands beyond the 60 MiB extraction limit.");
    const nameLength = bytes.getUint16(offset + 28, true);
    const extraLength = bytes.getUint16(offset + 30, true);
    const next = offset + 46 + nameLength + extraLength + bytes.getUint16(offset + 32, true);
    const local = bytes.getUint32(offset + 42, true);
    if (next > end || local + 30 > directoryStart || bytes.getUint32(local, true) !== 0x04034b50) {
      throw new FileJobError("The ZIP directory is damaged.");
    }
    const localNameLength = bytes.getUint16(local + 26, true);
    const dataOffset = local + 30 + localNameLength + bytes.getUint16(local + 28, true);
    if (dataOffset + bytes.getUint32(offset + 20, true) > directoryStart || localNameLength !== nameLength ||
      new Uint8Array(buffer, local + 30, localNameLength).some((value, index) => value !== bytes.getUint8(offset + 46 + index))) {
      throw new FileJobError("A ZIP entry does not match the archive directory.");
    }
    const name = entryName(bytes, offset, nameLength, extraLength);
    if (name.includes("\\") || name.includes("\0") || /^[a-z]:/i.test(name) ||
      name.replace(/\/$/, "").split("/").some((segment) => !segment || segment === "." || segment === "..") || names.has(name)) {
      throw new FileJobError("The ZIP contains an unsafe or duplicate file path.");
    }
    names.add(name);
    const crc = bytes.getUint32(offset + 16, true);
    const directory = name.endsWith("/") || !!(bytes.getUint32(offset + 38, true) & 0x10);
    if (directory && (size || crc)) throw new FileJobError("The ZIP contains an invalid folder entry.");
    if (!directory) entries.set(name, { size, crc });
    offset = next;
  }
  if (offset !== end) throw new FileJobError("The ZIP directory is damaged.");
  return entries;
}

export async function openZip(file: File, signal: AbortSignal) {
  if (file.size > MAX_INPUT_BYTES) throw new FileJobError("Choose a ZIP of up to 25 MiB.");
  const buffer = await file.arrayBuffer();
  signal.throwIfAborted();
  const directory = validateDirectory(buffer);
  let archive: JSZip;
  try { archive = await JSZip.loadAsync(buffer); }
  catch { throw new FileJobError("The archive is damaged or uses unsupported ZIP features."); }
  const files = new Map<string, ZipEntry>();
  for (const entry of Object.values(archive.files)) {
    if (entry.dir) continue;
    const integrity = directory.get(entry.name);
    if (!integrity || entry.unsafeOriginalName !== entry.name || files.has(entry.name)) {
      throw new FileJobError("A ZIP entry does not match the archive directory.");
    }
    files.set(entry.name, { file: entry, integrity });
  }
  if (directory.size !== files.size) {
    throw new FileJobError("A ZIP entry is missing or duplicated.");
  }
  return files;
}

export async function readZipEntry({ file: entry, integrity }: ZipEntry, limit: number, signal: AbortSignal) {
  signal.throwIfAborted();
  if (integrity.size > limit) throw new FileJobError("The extracted files exceed the size limit.");
  // JSZip exposes this browser streaming method but omits it from JSZipObject's declarations.
  const streamable = entry as JSZipObject & { internalStream(type: "uint8array"): JSZipStreamHelper<Uint8Array> };
  if (typeof streamable.internalStream !== "function") throw new FileJobError("ZIP streaming is unavailable.");
  const stream = streamable.internalStream("uint8array");
  return new Promise<Blob>((resolve, reject) => {
    const pieces: ArrayBuffer[] = [];
    let total = 0;
    let crc = 0xffffffff;
    let stopped = false;
    const stop = (reason: unknown) => {
      if (stopped) return;
      stopped = true;
      stream.pause();
      signal.removeEventListener("abort", abort);
      reject(reason);
    };
    const abort = () => stop(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
    stream.on("data", (chunk: Uint8Array) => {
      if (stopped) return;
      total += chunk.byteLength;
      if (total > integrity.size || total > limit) { stop(new FileJobError("A ZIP entry expanded beyond its recorded size.")); return; }
      crc = crc32(chunk, crc);
      pieces.push(Uint8Array.from(chunk).buffer);
    }).on("error", () => stop(new FileJobError("Could not read an archive entry."))).on("end", () => {
      if (stopped) return;
      if (total !== integrity.size || ((crc ^ 0xffffffff) >>> 0) !== integrity.crc) {
        stop(new FileJobError(`The checksum for “${entry.name}” did not match. The ZIP may be corrupted.`));
        return;
      }
      signal.removeEventListener("abort", abort);
      resolve(new Blob(pieces, { type: "application/octet-stream" }));
    }).resume();
  });
}

export async function extractZip(file: File, job: FileJob) {
  const archive = await openZip(file, job.signal);
  const entries = [...archive.entries()];
  if (!entries.length) throw new FileJobError("This archive contains no files.");
  const outputs = [];
  let total = 0;
  for (const [index, [path, entry]] of entries.entries()) {
    await checkpoint(job, index / entries.length * 95);
    const blob = await readZipEntry(entry, MAX_ZIP_BYTES - total, job.signal);
    total += blob.size;
    const name = path.split("/").at(-1) ?? "file";
    const extension = /\.[a-z0-9]{1,12}$/i.exec(name)?.[0] ?? "";
    outputs.push({ blob, name: `${index + 1}-${baseName(name)}${extension}` });
  }
  const [first, ...additional] = outputs;
  return { ...first, additional, message: `${outputs.length} extracted ${outputs.length === 1 ? "file" : "files"} ready to download.` };
}
