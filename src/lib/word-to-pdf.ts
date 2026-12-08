import { baseName, checkpoint, FileJobError, type FileJob } from "./file-job";
import { openZip, readZipEntry } from "./open-zip";
import { textToPdf } from "./pdf-edit";

const wordNamespace = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";

export async function wordToPdf(file: File, job: FileJob) {
  const archive = await openZip(file, job.signal);
  const entry = archive.get("word/document.xml");
  if (!entry) throw new FileJobError("Choose a Word DOCX document.");
  const xml = await (await readZipEntry(entry, 5 * 1024 * 1024, job.signal)).text();
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new FileJobError("The Word document uses unsupported XML features.");
  const parsed = new DOMParser().parseFromString(xml, "application/xml");
  if (parsed.documentElement.namespaceURI !== wordNamespace || parsed.documentElement.localName !== "document") {
    throw new FileJobError("The Word document is invalid or has an unsupported format.");
  }
  const paragraphs = Array.from(parsed.getElementsByTagNameNS(wordNamespace, "p"));
  const lines = paragraphs.map((paragraph) => Array.from(paragraph.getElementsByTagNameNS(wordNamespace, "*"))
    .map((element) => element.localName === "t" ? element.textContent : element.localName === "tab" ? "\t" : element.localName === "br" ? "\n" : "").join(""));
  const text = lines.join("\n");
  if (!text.trim()) throw new FileJobError("There is no editable text to convert in this DOCX.");
  if (text.length > 100000) throw new FileJobError("The text exceeds the 100,000 character limit.");
  await checkpoint(job, 75);
  const pdf = await textToPdf(text);
  job.signal.throwIfAborted();
  return { ...pdf, name: `${baseName(file.name)}.pdf` };
}
