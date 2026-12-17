import { compareText } from "./compare";
import { mergeSort } from "./sorting/merge";
import type { Dataset, DatasetOptions, DatasetShape, LabItem } from "./trace-types";
import type { Film, SortKey } from "./types";

const valueLabels: Record<SortKey, string> = {
  title: "Title",
  releaseYear: "Release year",
  durationMinutes: "Running time",
  rating: "Rating",
};

const shapeDescriptions: Record<DatasetShape, string> = {
  catalog: "in input order",
  shuffled: "in shuffled order",
  sorted: "in ascending order",
  reversed: "in descending order",
  nearlySorted: "in nearly sorted order",
  fewUnique: "with repeated values",
};

export function compareLabValues(a: LabItem["value"], b: LabItem["value"]): -1 | 0 | 1 {
  if (typeof a === "string" && typeof b === "string") {
    const result = compareText(a, b);
    return result < 0 ? -1 : result > 0 ? 1 : 0;
  }
  if (typeof a === "string") return 1;
  if (typeof b === "string") return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export function projectFilm(film: Film, key: SortKey, roundRating = false): LabItem {
  const value = roundRating ? Math.round(film.rating / 10) * 10 : film[key];
  const display = key === "durationMinutes" ? `${value} min`
    : key === "rating" ? `${value} / 100`
    : String(value);
  return { id: film.id, label: film.title, value, display, filmId: film.id };
}

const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;

export function parseCustomValues(text: string): { items: LabItem[]; errors: string[] } {
  const tokens = text.split(/[,\s]+/u).filter(Boolean);
  if (tokens.length < 2) return { items: [], errors: ["Enter at least 2 values."] };
  if (tokens.length > 32) return { items: [], errors: ["Use at most 32 values."] };

  const numeric = tokens.every((token) => decimal.test(token));
  const values = numeric ? tokens.map(Number) : tokens;
  if (numeric && values.some((value) => !Number.isFinite(value))) {
    return { items: [], errors: ["Use numbers within the supported range."] };
  }

  return {
    items: values.map((value, index) => ({
      id: `v${index}`, label: String(value), value, display: String(value),
    })),
    errors: [],
  };
}

// Mulberry32 supplies repeatable unsigned 32-bit values for a given seed.
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 0x100000000;
  };
}

function shuffle<T>(items: T[], random: () => number): T[] {
  for (let end = items.length - 1; end > 0; end--) {
    const other = Math.floor(random() * (end + 1));
    [items[end], items[other]] = [items[other], items[end]];
  }
  return items;
}

function shapeItems(items: LabItem[], shape: DatasetShape, random: () => number): LabItem[] {
  if (shape === "catalog") return items;
  if (shape === "shuffled") return shuffle(items, random);
  if (shape === "fewUnique") {
    const distinct = new Map<string | number, LabItem>();
    for (const item of items) distinct.set(typeof item.value === "string" ? item.value.toLowerCase() : item.value, item);
    const choices = shuffle([...distinct.values()], random).slice(0, 3 + Math.floor(random() * 2));
    return items.map(({ id }, index) => {
      const choice = index < choices.length ? choices[index] : choices[Math.floor(random() * choices.length)];
      return { ...choice, id };
    });
  }

  const ordered = mergeSort(items, (a, b) => compareLabValues(a.value, b.value));
  if (shape === "reversed") return ordered.reverse();
  if (shape === "nearlySorted" && ordered.length > 1) {
    const offsets = shuffle(Array.from({ length: ordered.length - 1 }, (_, index) => index), random);
    for (const left of offsets.slice(0, Math.max(1, Math.round(ordered.length / 10)))) {
      [ordered[left], ordered[left + 1]] = [ordered[left + 1], ordered[left]];
    }
  }
  return ordered;
}

export function makeDataset(films: readonly Film[], options: DatasetOptions): Dataset {
  const { source, key, size, shape, seed, customText } = options;
  const random = seededRandom(seed);
  const identity = [source, key, size, shape, seed, customText];
  if (source === "custom") {
    const { items, errors } = parseCustomValues(customText ?? "");
    const shaped = shapeItems(items, shape, random);
    return {
      key: JSON.stringify(identity),
      items: shaped,
      valueLabel: "Custom value",
      description: errors[0] ?? `${shaped.length} custom values ${shapeDescriptions[shape]}`,
    };
  }

  const roundRating = shape === "fewUnique";
  const filmKey = roundRating ? "rating" : key;
  const projected = films.map((film) => projectFilm(film, filmKey, roundRating));
  const shaped = roundRating ? projected : shapeItems(projected, shape, random);
  const items = shaped.slice(0, Math.max(2, Math.trunc(size)));
  const order = shape === "catalog" ? "in catalog order"
    : roundRating ? "with ratings rounded to the nearest ten"
    : shapeDescriptions[shape];
  return {
    key: JSON.stringify([...identity, items.map(({ id, label, value }) => [id, label, value])]),
    items,
    valueLabel: roundRating ? "Rounded rating" : valueLabels[filmKey],
    description: `${items.length} ${items.length === 1 ? "film" : "films"} ${order}`,
  };
}
