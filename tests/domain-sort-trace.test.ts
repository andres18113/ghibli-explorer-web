import { describe, expect, it } from "vitest";
import rawFilms from "../src/data/films.snapshot.json";
import {
  ALGORITHMS, bubbleSort, compareText, createFilmComparator, insertionSort, makeDataset, mergeSort,
  quickSort, sortFilms, traceSort, validateAndNormalize,
} from "../src/domain";
import type { Dataset, LabItem, SortAlgorithmId, SortDirection, SortTrace } from "../src/domain";

const { films } = validateAndNormalize(rawFilms);
const sorters = { bubble: bubbleSort, insertion: insertionSort, merge: mergeSort, quick: quickSort };
const algorithms = Object.keys(sorters) as SortAlgorithmId[];

function compare(a: LabItem, b: LabItem, direction: SortDirection): number {
  const result = typeof a.value === "number" && typeof b.value === "number"
    ? a.value - b.value : compareText(String(a.value), String(b.value));
  return Math.sign(result) * (direction === "asc" ? 1 : -1) || 0;
}

function checkFrames(trace: SortTrace): void {
  const { algorithm, dataset, direction, frames, output, totals } = trace;
  const ids = new Set(dataset.items.map(({ id }) => id));
  const items = new Map(dataset.items.map((item) => [item.id, item]));
  const finalized = new Set<number>();
  const counts = { comparisons: 0, swaps: 0, writes: 0, steps: 0 };
  expect(frames[0].op.kind).toBe("start");
  expect(frames[0].order).toEqual([...ids]);
  expect(frames.at(-1)?.op.kind).toBe("done");
  frames.forEach((frame, index) => {
    const { op, order, aux, held, sorted, line, narration } = frame;
    expect(order).toHaveLength(ids.size);
    expect(new Set(order.map((id) => id ?? held))).toEqual(ids);
    expect(order.filter((id) => id === null)).toHaveLength(held ? 1 : 0);
    expect(line).toBeGreaterThanOrEqual(0);
    expect(line).toBeLessThan(ALGORITHMS[algorithm].pseudocode.length);
    expect(narration.length).toBeGreaterThan(0);

    if (op.kind === "compare") {
      counts.comparisons++;
      const left = items.get((op.against === "held" ? held : order[op.a]) ?? "");
      const right = items.get(order[op.b] ?? "");
      expect(left).toBeDefined();
      expect(right).toBeDefined();
      if (left && right) expect(op.result).toBe(compare(left, right, direction));
    }
    if (op.kind === "swap") {
      const previous = frames[index - 1].order;
      expect(op.a).not.toBe(op.b);
      expect(order[op.a]).toBe(previous[op.b]);
      expect(order[op.b]).toBe(previous[op.a]);
      counts.swaps++;
      counts.writes += 2;
    }
    if (op.kind === "shift" || op.kind === "drop" || op.kind === "merge") counts.writes++;
    if (op.kind === "merge") {
      expect(aux).toHaveLength(ids.size);
      expect(order[op.index]).toBe(aux?.[op.source]);
    }
    counts.steps = index;
    expect(frame.counts).toEqual(counts);
    expect(new Set(sorted).size).toBe(sorted.length);
    for (const position of finalized) expect(sorted).toContain(position);
    for (const position of sorted) {
      expect(order[position]).toBe(output[position]);
      finalized.add(position);
    }
  });
  expect(finalized.size).toBe(ids.size);
  expect(frames.at(-1)?.order).toEqual(output);
  expect(totals).toEqual(counts);
}

describe.each(algorithms)("%s sorting trace", (algorithm) => {
  const values = "9 2 6 -2 1 7 6 9 3 0 -2 6 3 7 0 2 9 2 3 6 4 4 -1 0 2 9 1 -2 6 3 8 .5";
  const options = { key: "durationMinutes", size: 22, shape: "shuffled", seed: 42 } as const;
  const datasets = [
    makeDataset(films, { ...options, source: "films" }),
    makeDataset(films, { ...options, key: "title", source: "films" }),
    makeDataset(films, { ...options, source: "custom", customText: values }),
    makeDataset(films, { ...options, source: "custom", customText: values, shape: "fewUnique" }),
    makeDataset(films, { ...options, source: "custom", customText: "alpha Éclair zulu Zulu 中 カ Açaí alpha" }),
  ];

  it.each(["asc", "desc"] as const)("matches the plain implementation in %s direction", (direction) => {
    for (const dataset of datasets) {
      const original = dataset.items.slice();
      const trace = traceSort(algorithm, dataset, direction);
      const expected = sorters[algorithm](original, (a, b) => compare(a, b, direction)).map(({ id }) => id);
      expect(trace.output).toEqual(expected);
      expect(trace.frames.length).toBeLessThan(25_000);
      expect(dataset.items).toEqual(original);
      checkFrames(trace);
    }
  });

  it("handles an empty or singleton dataset and caps the trace at 64 items", () => {
    const dataset = datasets[0];
    for (const size of [0, 1, 64]) {
      const items = Array.from({ length: size }, (_, index) => ({
        id: String(index), label: String(index), value: index, display: String(index),
      }));
      const trace = traceSort(algorithm, { ...dataset, items });
      expect(trace.output).toEqual(items.map(({ id }) => id));
      if (size < 2) checkFrames(trace);
    }
    const oversized = { ...dataset, items: Array.from({ length: 65 }, () => dataset.items[0]) };
    expect(() => traceSort(algorithm, oversized)).toThrow("at most 64 items");
  });

  it("keeps ordered and reversed 32-item inputs below the frame limit", () => {
    const items = Array.from({ length: 32 }, (_, value) => ({
      id: String(value), label: String(value), value, display: String(value),
    }));
    for (const input of [items, [...items].reverse()]) {
      const trace = traceSort(algorithm, { ...datasets[0], items: input });
      expect(trace.frames.length).toBeLessThan(25_000);
      expect(trace.output).toEqual(items.map(({ id }) => id));
    }
  });

  it("orders catalog films with the existing tie-breaks using the new argument order", () => {
    const expected = sorters[algorithm](films, createFilmComparator("rating", "desc"));
    expect(sortFilms(films, "rating", "desc", algorithm)).toEqual(expected);
  });
});

it("marks final positions at the appropriate stages", () => {
  const items = [4, 3, 1, 2].map((value) => ({
    id: String(value), label: String(value), value, display: String(value),
  }));
  const dataset: Dataset = { key: "stages", items, valueLabel: "Value", description: "Four values" };
  const insertion = traceSort("insertion", dataset);
  expect(insertion.frames.slice(0, -1).every(({ sorted }) => sorted.length === 0)).toBe(true);
  expect(insertion.frames.filter(({ op }) => op.kind === "lift").map(({ focus }) => focus)).toEqual([[0, 1], [0, 2], [0, 3]]);
  const merge = traceSort("merge", dataset);
  expect(merge.frames.slice(0, -2).every(({ sorted }) => sorted.length === 0)).toBe(true);
  expect(merge.frames.at(-2)?.sorted).toEqual([0, 1, 2, 3]);
  const quick = traceSort("quick", dataset);
  expect(quick.frames.filter(({ op }) => op.kind === "place").every(({ op, sorted }) =>
    op.kind === "place" && sorted.includes(op.index))).toBe(true);
  expect(quick.frames.some(({ op }) => op.kind === "sorted")).toBe(true);

  const ordered = mergeSort(items, (a, b) => compare(a, b, "asc"));
  const bubble = traceSort("bubble", { ...dataset, items: ordered });
  expect(bubble.frames.filter(({ op }) => op.kind === "pass")).toHaveLength(1);
  expect(bubble.frames.at(-2)?.sorted).toEqual([0, 1, 2, 3]);
  expect(bubble.frames.at(-2)?.narration).toContain("made no swaps");
});
