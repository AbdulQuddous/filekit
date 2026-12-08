import { AlignmentType, Document, HeadingLevel, LevelFormat, Packer, Paragraph, Tab, Table, TableCell, TableRow, TextRun, WidthType } from "docx";

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export type WordParagraph = {
  text: string;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  heading?: boolean;
  alignment?: "center" | "right";
  font?: "Arial" | "Times New Roman" | "Courier New";
  list?: { kind: "bullet" } | { kind: "decimal"; instance: number; punctuation: "." | ")" };
};

export type WordTable = { rows: WordParagraph[][] };
export type WordBlock = WordParagraph | WordTable;

function decimalList(punctuation: "." | ")") {
  return {
    reference: `pdf-decimal-${punctuation}`,
    levels: [{ level: 0, format: LevelFormat.DECIMAL, text: `%1${punctuation}`,
      alignment: AlignmentType.START, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }],
  };
}

function cleanText(text: string) {
  return text.replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "\uFFFD");
}

function paragraph(input: string | WordParagraph, startNewPage: boolean) {
  const line = typeof input === "string" ? { text: input } : input;
  const firstLetter = line.text.match(/\p{Letter}/u)?.[0] ?? "";
  const rtl = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u.test(firstLetter);
  const runs = cleanText(line.text).split(/\r\n|\r|\n/).map((part, index) => new TextRun({
    break: index ? 1 : undefined,
    children: part.split(/(\t)/).map((token) => token === "\t" ? new Tab() : token),
    size: line.size ? Math.round(Math.max(8, Math.min(42, line.size)) * 2) : undefined,
    bold: line.bold || undefined,
    italics: line.italic || undefined,
    font: line.font,
  }));
  return new Paragraph({
    children: runs,
    pageBreakBefore: startNewPage || undefined,
    bidirectional: rtl || undefined,
    heading: line.heading ? HeadingLevel.HEADING_1 : undefined,
    alignment: line.alignment === "center" ? AlignmentType.CENTER : line.alignment === "right" ? AlignmentType.RIGHT : undefined,
    bullet: line.list?.kind === "bullet" ? { level: 0 } : undefined,
    numbering: line.list?.kind === "decimal"
      ? { reference: decimalList(line.list.punctuation), level: 0, instance: line.list.instance } : undefined,
    spacing: { after: line.heading ? 140 : 40 },
  });
}

export function buildDocx(pages: readonly (readonly (string | WordBlock)[])[]): Promise<ArrayBuffer> {
  const children: (Paragraph | Table)[] = [];
  for (const [pageIndex, page] of (pages.length ? pages : [[]]).entries()) {
    for (const [index, block] of (page.length ? page : [""]).entries()) {
      const startNewPage = pageIndex > 0 && index === 0;
      if (typeof block === "string" || !("rows" in block)) children.push(paragraph(block, startNewPage));
      else {
        if (startNewPage) children.push(paragraph("", true));
        children.push(new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: block.rows.map((row) => new TableRow({
            cantSplit: true,
            children: row.map((cell) => new TableCell({ children: [paragraph(cell, false)] })),
          })),
        }));
      }
    }
  }
  return Packer.toArrayBuffer(new Document({
    creator: "FileKit",
    description: "Editable document generated locally by FileKit.",
    sections: [{ children }],
  }));
}
