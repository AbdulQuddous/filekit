import { FileJobError } from "./file-job.ts";

export const imageExtensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export type ImageMime = keyof typeof imageExtensions;
const maxPixels = 25_000_000;

export function checkImageDimensions(width: number, height: number) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1 ||
    width * height > maxPixels || Math.max(width, height) > 12000) {
    throw new FileJobError("Use an image with up to 25 megapixels and 12,000 pixels on either side.");
  }
}

export async function inspectImage(file: File) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const data = new DataView(buffer);
  const ascii = (offset: number, length = 4) => String.fromCharCode(...bytes.subarray(offset, offset + length));
  const info = (type: ImageMime, width: number, height: number) => {
    checkImageDimensions(width, height);
    return { type, width, height };
  };
  if (bytes[0] === 0x89 && ascii(1, 3) === "PNG" && ascii(12) === "IHDR" && bytes.length >= 24) {
    return info("image/png", data.getUint32(16), data.getUint32(20));
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let offset = 2; offset + 8 < bytes.length && bytes[offset] === 0xff;) {
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xda || marker === 0xd9 || offset + 2 > bytes.length) break;
      const length = data.getUint16(offset);
      if (length < 2 || offset + length > bytes.length) break;
      if (length >= 8 && marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return info("image/jpeg", data.getUint16(offset + 5), data.getUint16(offset + 3));
      }
      offset += length;
    }
  }
  if (ascii(0) === "RIFF" && ascii(8) === "WEBP" && bytes.length >= 25) {
    if (ascii(12) === "VP8X" && bytes.length >= 30) {
      const size = (offset: number) => 1 + (data.getUint32(offset - 1, true) >>> 8);
      return info("image/webp", size(24), size(27));
    }
    if (ascii(12) === "VP8 " && bytes.length >= 30 && ascii(23, 3) === "\x9d\x01\x2a") {
      return info("image/webp", data.getUint16(26, true) & 0x3fff, data.getUint16(28, true) & 0x3fff);
    }
    if (ascii(12) === "VP8L" && bytes[20] === 0x2f) {
      const size = data.getUint32(21, true);
      return info("image/webp", 1 + (size & 0x3fff), 1 + ((size >>> 14) & 0x3fff));
    }
  }
  throw new FileJobError("Choose a valid JPG, PNG, or WebP image.");
}
