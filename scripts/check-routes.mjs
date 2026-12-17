import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createDistServer } from "./serve-dist.mjs";

const index = await readFile(new URL("../dist/index.html", import.meta.url), "utf8");
assert.match(index, /<html\b[^>]*\btranslate="no"/i, "The app must opt out of browser DOM translation");
assert.match(index, /<meta\b[^>]*name="google"[^>]*content="notranslate"/i, "Chrome must receive the translation opt-out");
const scriptPath = index.match(/<script\b[^>]*\bsrc="(\/assets\/[^"]+\.js)"/)?.[1];
assert.ok(scriptPath, "Expected a built JavaScript entry in dist/index.html");

const host = "127.0.0.1";
const server = createDistServer();
server.listen(0, host);
await once(server, "listening");
const baseURL = `http://${host}:${server.address().port}`;

try {
  const filmId = "2baf70d1-42bb-4437-b551-e5fed5a87abe";
  const routes = ["/", "/sorting-lab", "/sorting-lab/race", "/sorting-lab/search", `/films/${filmId}`, "/missing-page"];
  for (const route of routes) {
    const response = await fetch(baseURL + route);
    assert.equal(response.status, 200, route);
    assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/, route);
    assert.equal(await response.text(), index, route);
  }

  for (const [path, mimeType] of [[scriptPath, /^text\/javascript\b/], [`/films/${filmId}.webp`, /^image\/webp$/]]) {
    const response = await fetch(baseURL + path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type") ?? "", mimeType, path);
    assert.ok((await response.arrayBuffer()).byteLength > 0, path);
  }

  const missing = await fetch(baseURL + "/assets/missing.js");
  assert.equal(missing.status, 404);
  assert.notEqual(await missing.text(), index);
  console.log("Verified SPA routes, built JavaScript, bundled artwork, and missing asset handling.");
} finally {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
