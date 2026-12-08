import { buildDocx, DOCX_MIME } from "./docx";
import { baseName, checkpoint, type FileJob } from "./file-job";
import { withPdf } from "./open-pdf";
import { readPdfLayout } from "./pdf-text";

export async function convertPdfToWord(file: File, job: FileJob) {
  const pages = await withPdf(file, job.signal, (pdf) => readPdfLayout(pdf, job), true);
  await checkpoint(job, 95);
  const bytes = await buildDocx(pages);
  const blankPages = pages.filter((lines) => lines.length === 0).length;
  const warning = blankPages === 0 ? "" : blankPages === 1
    ? " One source page had no extractable text and was left blank."
    : ` ${blankPages} source pages had no extractable text and were left blank.`;
  return {
    blob: new Blob([bytes], { type: DOCX_MIME }),
    name: `${baseName(file.name)}.docx`,
    message: `Your Word document is ready.${warning}`,
  };
}
