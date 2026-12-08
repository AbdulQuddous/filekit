import { FileJobError } from "./file-job.ts";

export function pageIndexes(input: string, count: number, rejectDuplicates = false) {
  const indexes = new Set<number>();
  for (const part of input.split(",")) {
    const range = /^(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(part.trim());
    if (!range) throw new FileJobError("Enter page numbers or ranges, such as 2, 4-6.");
    const first = Number(range[1]);
    const last = Number(range[2] ?? range[1]);
    if (first < 1 || last < first || last > count) {
      throw new FileJobError(`Use page numbers from 1 to ${count} and put the smaller number first in each range.`);
    }
    for (let page = first; page <= last; page++) {
      if (rejectDuplicates && indexes.has(page - 1)) throw new FileJobError("Include each page once in the new order.");
      indexes.add(page - 1);
    }
  }
  return [...indexes];
}
