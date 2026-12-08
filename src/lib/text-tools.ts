import { FileJobError } from "./file-job.ts";
import type { ToolOptions } from "./tool-settings.ts";

export type TextResult = { text?: string; blob?: Blob; name?: string };

function exportText(text: string, name: string, type = "text/plain") {
  return { text, name, blob: new Blob([text], { type: `${type};charset=utf-8` }) };
}

function jsonError() {
  return new FileJobError("This text is not valid JSON. Check quotes, brackets, and trailing commas.");
}

async function parseJson(text: string) {
  const { parse, stringify, LosslessNumber } = await import("lossless-json");
  try {
    return { value: parse(text) as unknown, stringify, LosslessNumber };
  } catch {
    throw jsonError();
  }
}

const safeCsvString = (value: string) => /^[=+\-@\t\r\n]/.test(value) ? "'" + value : value;

export async function processText(id: string, text: string, options: ToolOptions): Promise<TextResult> {
  if (!text.length || text.length > 100_000) throw new FileJobError("Enter up to 100,000 characters of text.");
  switch (id) {
    case "text-to-word": {
      const { buildDocx, DOCX_MIME } = await import("./docx.ts");
      return { blob: new Blob([await buildDocx([text.split(/\r\n?|\n/).flatMap((line) => line ? line.match(/[\s\S]{1,10000}/gu) ?? [line] : [""])])], { type: DOCX_MIME }), name: "text.docx" };
    }
    case "text-to-pdf": {
      const { textToPdf } = await import("./pdf-edit.ts");
      return textToPdf(text);
    }
    case "word-counter": {
      let words = 0;
      for (const segment of new Intl.Segmenter("en", { granularity: "word" }).segment(text)) {
        if (segment.isWordLike) words++;
      }
      return { text: `${words} words · ${text.split(/\r\n?|\n/).length} lines` };
    }
    case "character-counter": {
      let characters = 0;
      let nonWhitespace = 0;
      for (const { segment } of new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)) {
        characters++;
        if (/\S/u.test(segment)) nonWhitespace++;
      }
      return { text: `${characters} characters · ${nonWhitespace} excluding whitespace` };
    }
    case "case-converter": {
      const converted = options.case === "lower" ? text.toLowerCase() : options.case === "title"
        ? text.toLowerCase().replace(/(^|[^\p{L}\p{M}])(\p{L})/gu, (_, prefix: string, letter: string) => prefix + letter.toUpperCase())
        : text.toUpperCase();
      return exportText(converted, "converted-text.txt");
    }
    case "remove-duplicate-lines":
      return exportText([...new Set(text.split(/\r\n?|\n/))].join("\n"), "unique-lines.txt");
    case "json-formatter": {
      const { value, stringify } = await parseJson(text);
      const formatted = stringify(value, null, 2);
      if (formatted === undefined) throw jsonError();
      return exportText(formatted, "formatted.json", "application/json");
    }
    case "csv-to-json": {
      const { default: Papa } = await import("papaparse");
      const source = text.replace(/^\uFEFF/, "");
      const rows: Record<string, string>[] = [];
      let cursor = 0;
      let headings: string[] | undefined;
      let invalid = false;
      Papa.parse<string[]>(source, {
        step({ data, errors, meta }, parser) {
          const raw = source.slice(cursor, meta.cursor);
          cursor = meta.cursor;
          if (errors.some(({ code }) => code !== "UndetectableDelimiter")) {
            invalid = true;
          } else if (!raw.trim()) {
            return;
          } else if (!headings) {
            headings = data;
            invalid = data.some((name) => !name.trim()) || new Set(data).size !== data.length;
          } else if (data.length !== headings.length) {
            invalid = true;
          } else {
            rows.push(Object.fromEntries(headings.map((name, index) => [name, data[index]])));
          }
          if (invalid) parser.abort();
        },
      });
      if (invalid || !headings) {
        throw new FileJobError("Choose valid CSV with unique headers and consistent row lengths.");
      }
      return exportText(JSON.stringify(rows, null, 2), "converted.json", "application/json");
    }
    case "json-to-csv": {
      const { value: records, LosslessNumber } = await parseJson(text);
      if (!Array.isArray(records) || !records.length ||
        records.some((item) => !item || Array.isArray(item) || typeof item !== "object" ||
          item instanceof LosslessNumber ||
          Object.values(item).some((value) => value !== null && typeof value === "object" && !(value instanceof LosslessNumber)))) {
        throw new FileJobError("Enter a JSON array of records with string, number, Boolean, or null values.");
      }
      const { default: Papa } = await import("papaparse");
      const rows = records as Record<string, unknown>[];
      const fields = [...new Set(rows.flatMap(Object.keys))];
      const data = rows.map((record) => fields.map((field) => {
        const value = Object.hasOwn(record, field) ? record[field] : null;
        if (value instanceof LosslessNumber) return value.toString();
        return typeof value === "string" ? safeCsvString(value) : value;
      }));
      return exportText(Papa.unparse({ fields: fields.map(safeCsvString), data }), "converted.csv", "text/csv");
    }
    case "base64-encoder": {
      const bytes = new TextEncoder().encode(text);
      let binary = "";
      for (let index = 0; index < bytes.length; index += 8192) {
        binary += String.fromCharCode(...bytes.subarray(index, index + 8192));
      }
      return exportText(btoa(binary), "encoded-base64.txt");
    }
    case "base64-decoder": {
      try {
        const decoded = Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
        return exportText(new TextDecoder("utf-8", { fatal: true }).decode(decoded), "decoded-text.txt");
      } catch {
        throw new FileJobError("Enter valid Base64 encoded from UTF-8 text.");
      }
    }
    case "qr-code-generator": {
      if (new TextEncoder().encode(text).length > 1024) throw new FileJobError("Use a shorter QR code destination (up to 1,024 UTF-8 bytes).");
      const { default: qr } = await import("qrcode");
      const canvas = document.createElement("canvas");
      try {
        await qr.toCanvas(canvas, text, { errorCorrectionLevel: "M", width: 384, margin: 4 });
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!blob) throw new FileJobError("The browser could not write the QR code image.");
        return { blob, name: "qr-code.png" };
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    }
    default:
      throw new FileJobError("This text tool is unavailable.");
  }
}
