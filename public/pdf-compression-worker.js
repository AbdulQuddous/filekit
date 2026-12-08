const input = "/input.pdf";
const output = "/output.pdf";

self.onmessage = async ({ data: { bytes, assets, level, maxPages } }) => {
  const fail = (message) => self.postMessage({ message });
  try {
    self.importScripts(assets + "qpdf-core.js");
    let stdout = "";
    const core = await self.createQpdfCore({
      locateFile: () => assets + "qpdf-core.wasm",
      thisProgram: "qpdf",
      noInitialRun: true,
      print: (line) => { if (stdout.length < 128) stdout += line + "\n"; },
      printErr: () => {},
    });
    const run = (...args) => {
      stdout = "";
      try {
        return core.callMain(args) ?? 0;
      } catch (error) {
        if (typeof error?.status === "number") return error.status;
        throw error;
      }
    };
    core.FS.writeFile(input, new Uint8Array(bytes), { canOwn: true });
    // QPDF uses exit code 2 for an unencrypted PDF. The next commands also verify readability.
    if (run("--is-encrypted", input) === 0) return fail("Choose an unlocked PDF.");
    if (run("--suppress-recovery", "--show-npages", input) !== 0) return fail("Could not read this PDF.");
    const pages = Number(stdout.trim());
    if (!Number.isSafeInteger(pages) || pages < 1) return fail("Choose a PDF that contains at least one page.");
    if (pages > maxPages) return fail(`Choose a PDF with up to ${maxPages} pages.`);
    const form = "/form.json";
    if (run("--suppress-recovery", "--json", "--json-key=acroform", input, form) !== 0) {
      return fail("Could not verify this PDF's form or signature information.");
    }
    if (core.FS.stat(form).size > 2 * 1024 * 1024) return fail("This PDF has too much form information to verify.");
    const { acroform } = JSON.parse(core.FS.readFile(form, { encoding: "utf8" }));
    core.FS.unlink(form);
    if (!Array.isArray(acroform?.fields)) return fail("Could not verify this PDF's form or signature information.");
    if (acroform.fields.some((field) => field.fieldtype === "/Sig")) {
      return fail("PDFs with digital signature fields cannot be compressed safely.");
    }
    self.postMessage({ progress: 45 });
    if (run("--suppress-recovery", "--object-streams=generate", "--compress-streams=y", "--recompress-flate",
      `--compression-level=${level}`, input, output) !== 0) {
      return fail("Could not compress this PDF without warnings. Keep the original.");
    }
    self.postMessage({ progress: 85 });
    if (run("--suppress-recovery", "--check", output) !== 0 ||
        run("--suppress-recovery", "--show-npages", output) !== 0 || Number(stdout.trim()) !== pages) {
      return fail("Could not verify the compressed PDF. Keep the original.");
    }
    const size = core.FS.stat(output).size;
    if (size >= bytes.byteLength) return self.postMessage({ keptOriginal: true });
    const result = core.FS.readFile(output);
    self.postMessage({ result: result.buffer }, [result.buffer]);
  } catch {
    fail("PDF compression could not finish in this browser. Try a simpler or smaller unlocked PDF.");
  }
};
