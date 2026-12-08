import type { WordBlock, WordParagraph, WordTable } from "./docx.ts";

export type PositionedLine = {
  text: string; size: number; left: number; right: number; baseline: number; bold: boolean; italic: boolean;
  rtl: boolean; font?: WordParagraph["font"];
};

const mark = /^([•▪◦]|(\d{1,2})([.)]))\s+(.+)$/u;

function paragraph(line: PositionedLine): WordParagraph {
  return { text: line.text, size: line.size, bold: line.bold, italic: line.italic, font: line.font };
}

function readColumnOrder(lines: PositionedLine[], width: number) {
  if (lines.some((line) => line.rtl)) return lines;
  const side = (line: PositionedLine) => line.right < width * 0.48 ? "left" : line.left > width * 0.52 ? "right" : "full";
  const left = lines.filter((line) => side(line) === "left");
  const right = lines.filter((line) => side(line) === "right");
  if (left.length < 2 || right.length < 2) return lines;
  const leftY = left.map((line) => line.baseline);
  const rightY = right.map((line) => line.baseline);
  const upper = Math.min(Math.max(...leftY), Math.max(...rightY));
  const lower = Math.max(Math.min(...leftY), Math.min(...rightY));
  const within = (line: PositionedLine) => line.baseline >= lower - line.size && line.baseline <= upper + line.size;
  if (lower >= upper || left.filter(within).length < 2 || right.filter(within).length < 2 ||
      lines.some((line) => within(line) && side(line) === "full")) return lines;

  const full = lines.filter((line) => side(line) === "full");
  const above = full.filter((line) => line.baseline > upper);
  const below = full.filter((line) => line.baseline < lower);
  const upperBoundary = above.reduce((boundary, line) => Math.min(boundary, line.baseline), Infinity);
  const lowerBoundary = below.reduce((boundary, line) => Math.max(boundary, line.baseline), -Infinity);
  const byBaseline = (a: PositionedLine, b: PositionedLine) => b.baseline - a.baseline;
  const body = (line: PositionedLine) => line.baseline < upperBoundary && line.baseline > lowerBoundary;
  return [...lines.filter((line) => line.baseline >= upperBoundary).sort(byBaseline),
    ...left.filter(body).sort(byBaseline), ...right.filter(body).sort(byBaseline),
    ...lines.filter((line) => line.baseline <= lowerBoundary).sort(byBaseline)];
}

function readRow(lines: PositionedLine[], start: number) {
  const first = lines[start];
  const row: PositionedLine[] = [];
  for (let i = start; i < lines.length && Math.abs(lines[i].baseline - first.baseline) <= 2; i++) {
    const cell = lines[i];
    if (row.length === 6 || cell.rtl || (row.length && cell.left <= row[row.length - 1].right + 12)) return [];
    row.push(cell);
  }
  return row;
}

function simpleTable(lines: PositionedLine[], start: number) {
  const header = readRow(lines, start);
  if (header.length < 3 || start > 0 && Math.abs(lines[start - 1].baseline - header[0].baseline) <= 2) return;
  const rows = [header];
  let cursor = start + header.length;
  while (cursor < lines.length && rows.length < 40) {
    const row = readRow(lines, cursor);
    const gap = rows.at(-1)![0].baseline - lines[cursor].baseline;
    if (row.length !== header.length || gap < 5 || gap > header[0].size * 3 ||
        row.some((cell, i) => Math.abs(cell.left - header[i].left) > 7)) break;
    rows.push(row);
    cursor += row.length;
  }
  // Require a repeated numeric data column before interpreting adjacent text as cells.
  if (rows.length < 3 || !header.some((_, i) =>
    rows.slice(1).every((row) => /^[-+]?\d[\d.,]*%?$/.test(row[i].text.trim())))) return;
  return { rows: rows.map((row) => row.map(paragraph)), end: cursor };
}

function sectionBlocks(lines: PositionedLine[], width: number, bodySize: number, nextList: () => number): WordParagraph[] {
  const blocks: WordParagraph[] = [];
  let previous: PositionedLine | undefined;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const listed = (line.rtl ? "" : line.text.trim()).match(mark);
    if (listed) {
      const sequence = [];
      for (let j = i; j < lines.length; j++) {
        const current = lines[j];
        const match = (current.rtl ? "" : current.text.trim()).match(mark);
        if (!match || match[3] !== listed[3] || Math.abs(current.left - line.left) > 6 ||
            (listed[2] ? Number(match[2]) !== sequence.length + 1 : match[1] !== listed[1])) break;
        if (j > i) {
          const gap = lines[j - 1].baseline - current.baseline;
          if (gap < current.size * 0.8 || gap > current.size * 2.5) break;
        }
        sequence.push({ ...paragraph(current), text: match[4] });
      }
      if (sequence.length > 1) {
        const list = listed[3]
          ? { kind: "decimal" as const, instance: nextList(), punctuation: listed[3] === ")" ? ")" as const : "." as const }
          : { kind: "bullet" as const };
        blocks.push(...sequence.map((item) => ({ ...item, list })));
        i += sequence.length - 1;
        previous = undefined;
        continue;
      }
    }

    const heading = line.size >= bodySize * 1.32 && line.text.length < 120;
    const alignment = Math.abs(line.left + line.right - width) < 18 && line.left > 60
      ? "center" : width - line.right < 60 && line.left > width / 2 ? "right" : undefined;
    const lastBlock = blocks.at(-1);
    const gap = previous ? previous.baseline - line.baseline : 0;
    if (previous && lastBlock && !heading && !lastBlock.heading && lastBlock.alignment === alignment &&
        gap >= line.size * 0.9 && gap <= line.size * 1.45 && Math.abs(previous.left - line.left) < 9 &&
        Math.abs(previous.size - line.size) < 0.75 && previous.bold === line.bold && previous.italic === line.italic &&
        previous.font === line.font && previous.rtl === line.rtl && !listed) {
      lastBlock.text += "\n" + line.text;
    } else {
      blocks.push({ ...paragraph(line), heading, alignment });
    }
    previous = listed ? undefined : line;
  }
  return blocks;
}

export function reconstructWordPage(lines: PositionedLine[], width: number, bodySize: number, nextList: () => number): WordBlock[] {
  const blocks: WordBlock[] = [];
  let start = 0;
  const addText = (end: number) => {
    blocks.push(...sectionBlocks(readColumnOrder(lines.slice(start, end), width), width, bodySize, nextList));
  };
  for (let i = 0; i < lines.length; i++) {
    const table = simpleTable(lines, i);
    if (!table) continue;
    addText(i);
    blocks.push({ rows: table.rows } satisfies WordTable);
    start = table.end;
    i = start - 1;
  }
  addText(lines.length);
  return blocks;
}
