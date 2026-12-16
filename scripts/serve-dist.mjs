import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const spaRewrite = /^[^.]+$|\.(?!(css|gif|ico|jpg|js|png|txt|svg|woff|woff2|ttf|map|json|webp|webmanifest)$)([^.]+$)/;
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".map": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

async function readAsset(file) {
  try {
    return await readFile(file);
  } catch (error) {
    if (!["ENOENT", "EISDIR", "ENOTDIR"].includes(error.code)) throw error;
  }
}

export function createDistServer() {
  return createServer(async (request, response) => {
    if (request.method !== "GET" && request.method !== "HEAD") {
      response.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }

    let pathname;
    try {
      if (!request.url?.startsWith("/")) {
        response.writeHead(400).end("Bad request");
        return;
      }
      pathname = decodeURIComponent(new URL(`http://localhost${request.url}`).pathname);
    } catch {
      response.writeHead(400).end("Bad request");
      return;
    }
    let file = resolve(dist, `.${pathname}`);
    const localPath = relative(dist, file);
    if (localPath === ".." || localPath.startsWith(`..${sep}`) || isAbsolute(localPath) || /[\\\0]/.test(pathname)) {
      response.writeHead(400).end("Bad request");
      return;
    }

    try {
      let body = await readAsset(file);
      if (body === undefined && spaRewrite.test(pathname)) {
        file = resolve(dist, "index.html");
        body = await readAsset(file);
      }
      if (body === undefined) {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
        return;
      }

      response.writeHead(200, {
        "Content-Type": contentTypes[extname(file)] ?? "application/octet-stream",
        "Content-Length": body.length,
      }).end(request.method === "HEAD" ? undefined : body);
    } catch (error) {
      console.error(error);
      response.writeHead(500).end("Internal server error");
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await readFile(resolve(dist, "index.html"));
  const host = "127.0.0.1";
  const port = Number(process.env.PORT || 4173);
  const server = createDistServer();
  server.listen(port, host, () => {
    console.log(`Serving dist at http://${host}:${server.address().port}`);
  });
}
