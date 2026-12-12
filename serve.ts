// serve.ts — a tiny static server for local play: `node serve.ts`, then
// open http://localhost:8080. Serves game/ only; no dependencies.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Only game/ is public; the rest of the repo stays off the wire.
const gameRoot = join(dirname(fileURLToPath(import.meta.url)), "game");
const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

const server = createServer(async (request, response) => {
  const urlPath = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  const relative = normalize(urlPath === "/" ? "index.html" : urlPath.slice(1));
  if (relative.startsWith("..")) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const body = await readFile(join(gameRoot, relative));
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[extname(relative)] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(body);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
  }
});

server.listen(8080, () => console.log("Tideledger sailing at http://localhost:8080"));
