import { expect, it } from "vitest";
import rawFilms from "../src/data/films.snapshot.json";
import { makeDataset, parseCustomValues, validateAndNormalize } from "../src/domain";
import type { DatasetOptions } from "../src/domain";

const { films } = validateAndNormalize(rawFilms);
const defaults: DatasetOptions = { source: "films", key: "durationMinutes", size: 4, shape: "catalog", seed: 42 };

it("projects each film key and preserves catalog order", () => {
  const film = films[0];
  for (const [key, display] of [
    ["title", film.title], ["releaseYear", String(film.releaseYear)],
    ["durationMinutes", `${film.durationMinutes} min`], ["rating", `${film.rating} / 100`],
  ] as const) {
    const dataset = makeDataset(films, { ...defaults, key });
    expect(dataset.items.map(({ id }) => id)).toEqual(films.slice(0, 4).map(({ id }) => id));
    expect(dataset.items[0]).toEqual({ id: film.id, label: film.title, value: film[key], display, filmId: film.id });
  }
});

it("shapes the full catalog before taking the selected sample", () => {
  const sorted = makeDataset(films, { ...defaults, shape: "sorted" });
  const reversed = makeDataset(films, { ...defaults, shape: "reversed" });
  const minutes = films.map(({ durationMinutes }) => durationMinutes).sort((a, b) => a - b);
  expect(sorted.items.map(({ value }) => value)).toEqual(minutes.slice(0, 4));
  expect(reversed.items.map(({ value }) => value)).toEqual(minutes.slice(-4).reverse());

  const shuffled = { ...defaults, shape: "shuffled" } as const;
  const full = makeDataset(films, { ...shuffled, size: films.length });
  const sampled = makeDataset(films, shuffled);
  expect(sampled.items).toEqual(full.items.slice(0, 4));
  expect(makeDataset(films, shuffled)).toEqual(sampled);
  expect(makeDataset(films, { ...shuffled, seed: 43 }).items).not.toEqual(sampled.items);
  const updated = [{ ...films[0], durationMinutes: films[0].durationMinutes + 1 }, ...films.slice(1)];
  expect(makeDataset(updated, defaults).key).not.toBe(makeDataset(films, defaults).key);
});

it("makes deterministic adjacent perturbations and rounds film ratings for ties", () => {
  const options = { ...defaults, size: films.length };
  const nearOptions = { ...options, shape: "nearlySorted" } as const;
  const sorted = makeDataset(films, { ...options, shape: "sorted" });
  const nearlySorted = makeDataset(films, nearOptions);
  const changed = sorted.items.filter(({ id }, index) => id !== nearlySorted.items[index].id);
  expect(changed.length).toBeGreaterThan(0);
  expect(changed.length).toBeLessThanOrEqual(2 * Math.round(films.length / 10));
  expect(makeDataset(films, nearOptions)).toEqual(nearlySorted);

  const rounded = makeDataset(films, { ...options, shape: "fewUnique" });
  expect(rounded.items.map(({ value }) => value)).toEqual(films.map(({ rating }) => Math.round(rating / 10) * 10));
  expect(new Set(rounded.items.map(({ value }) => value)).size).toBeLessThan(films.length);
  expect(rounded.items[0].display).toBe(`${rounded.items[0].value} / 100`);
});

it("parses signed decimals, words and mixed input without changing types mid-list", () => {
  const numeric = parseCustomValues(" +1, -3.5\n.75\t2. ");
  expect(numeric.errors).toEqual([]);
  expect(numeric.items.map(({ value }) => value)).toEqual([1, -3.5, 0.75, 2]);
  expect(numeric.items.map(({ id }) => id)).toEqual(["v0", "v1", "v2", "v3"]);
  expect(parseCustomValues("Ponyo, トトロ").items.map(({ value }) => value)).toEqual(["Ponyo", "トトロ"]);
  expect(parseCustomValues("001 Ponyo -3.5").items.map(({ value }) => value)).toEqual(["001", "Ponyo", "-3.5"]);
});

it("returns user-facing messages for invalid length and non-finite numbers", () => {
  expect(parseCustomValues(",  ")).toEqual({ items: [], errors: ["Enter at least 2 values."] });
  expect(parseCustomValues("Ponyo").errors).toEqual(["Enter at least 2 values."]);
  expect(parseCustomValues("1 ".repeat(32)).items).toHaveLength(32);
  expect(parseCustomValues("1 ".repeat(33)).errors).toEqual(["Use at most 32 values."]);
  expect(parseCustomValues("1e9999 0").errors).toEqual(["Use numbers within the supported range."]);
});

it("uses 3–4 seeded choices in a custom ties dataset and keys every option", () => {
  const options = { ...defaults, source: "custom", shape: "fewUnique", customText: "1 2 3 4 5 6 7 8" } as const;
  const dataset = makeDataset(films, options);
  const distinct = new Set(dataset.items.map(({ value }) => value));
  expect(distinct.size).toBeGreaterThanOrEqual(3);
  expect(distinct.size).toBeLessThanOrEqual(4);
  expect(dataset.items).toHaveLength(8);
  expect(new Set(dataset.items.map(({ id }) => id)).size).toBe(8);
  expect(makeDataset(films, options)).toEqual(dataset);
  for (const changed of [
    { source: "films" }, { key: "title" }, { size: 3 }, { shape: "sorted" }, { seed: 9 }, { customText: "1 2" },
  ] satisfies Partial<DatasetOptions>[]) {
    expect(makeDataset(films, { ...options, ...changed }).key).not.toBe(dataset.key);
  }
});
