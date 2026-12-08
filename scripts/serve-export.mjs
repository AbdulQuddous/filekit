import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";

const root = resolve("out");
const port = Number(process.env.FILEKIT_TEST_PORT ?? 4173);
const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
};
const [headerFile, redirectFile] = await Promise.all(["_headers", "_redirects"].map((file) => readFile(join(root, file), "utf8")));
const matches = (pattern, path) => pattern.endsWith("*") ? path.startsWith(pattern.slice(0, -1)) : path === pattern;
const headerRules = new Map();
let activeRule;
for (const line of headerFile.split(/\r?\n/)) {
  if (!line.trim() || line.trimStart().startsWith("#")) continue;
  if (!/^\s/.test(line)) {
    activeRule = line;
    headerRules.set(line, []);
  } else {
    const separator = line.indexOf(":");
    headerRules.get(activeRule).push([line.slice(0, separator).trim(), line.slice(separator + 1).trim()]);
  }
}
const redirects = new Map(redirectFile.split(/\r?\n/).map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#")).map((line) => {
    const [from, to, status] = line.split(/\s+/);
    return [from, { to, status: Number(status) }];
  }));

createServer(async (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  try {
    const url = new URL(request.url, "http://127.0.0.1");
    const pathname = decodeURIComponent(url.pathname);
    const redirect = redirects.get(pathname);
    if (redirect) {
      response.writeHead(redirect.status, { Location: redirect.to + url.search }).end();
      return;
    }
    response.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    for (const [pattern, headers] of headerRules) {
      if (!pattern.startsWith("/") || !matches(pattern, pathname)) continue;
      for (const [name, value] of headers) response.setHeader(name, value);
    }
    if (pathname === "/_headers" || pathname === "/_redirects") throw new Error("Hosting configuration");
    let file = resolve(root, "." + pathname);
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end();
      return;
    }
    if ((await stat(file)).isDirectory()) file = join(file, "index.html");
    const info = await stat(file);
    if (!info.isFile()) throw new Error("Not a public asset");
    response.writeHead(200, {
      "Content-Type": contentTypes[extname(file)] ?? "application/octet-stream", "Content-Length": info.size,
    });
    if (request.method === "HEAD") response.end();
    else createReadStream(file).on("error", () => response.destroy()).pipe(response);
  } catch {
    response.writeHead(404, { "Content-Type": contentTypes[".html"] });
    if (request.method === "HEAD") response.end();
    else createReadStream(join(root, "404.html")).on("error", () => response.end("Page not found")).pipe(response);
  }
}).listen(port, "127.0.0.1", () => {
  console.log(`FileKit export available at http://127.0.0.1:${port}/`);
});
