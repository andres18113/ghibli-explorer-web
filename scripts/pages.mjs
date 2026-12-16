import { copyFile, mkdir, readFile } from "node:fs/promises";

const films = JSON.parse(await readFile("src/data/films.snapshot.json", "utf8"));
const routes = ["sorting-lab", "sorting-lab/search", "sorting-lab/race", ...films.map(film => "films/" + film.id)];

// Pages serves static directories, so each deep link needs a copy of the SPA entry.
for (const route of routes) {
  await mkdir("dist/" + route, { recursive: true });
  await copyFile("dist/index.html", "dist/" + route + "/index.html");
}
await copyFile("dist/index.html", "dist/404.html");
