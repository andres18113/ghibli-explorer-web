import { expect, it } from "vitest";
import rawFilms from "../src/data/films.snapshot.json";
import { buildTitleIndex, SEARCHES, traceSearch, validateAndNormalize } from "../src/domain";

const { films } = validateAndNormalize(rawFilms);

it("checks both titles and returns all matches in catalog order", () => {
  const inputs = [
    { ...films[0], originalTitle: "Àlpha" },
    { ...films[1], title: "An Àlpha Story", originalTitle: "Another Àlpha" },
    { ...films[2], title: "Beta" },
  ];
  const trace = traceSearch("linear", inputs, "ÀLPH");
  expect(trace.items.map(({ id }) => id)).toEqual(inputs.map(({ id }) => id));
  expect(trace.result).toEqual([0, 1]);
  expect(trace.comparisons).toBe(3);
  expect(trace.frames.map(({ op }) => op)).toEqual([
    { kind: "start" },
    { kind: "check", index: 0, match: true },
    { kind: "check", index: 1, match: true },
    { kind: "check", index: 2, match: false },
    { kind: "found", indices: [0, 1] },
  ]);
  expect(trace.frames.map(({ visited }) => visited)).toEqual([[], [0], [0, 1], [0, 1, 2], [0, 1, 2]]);
  expect(trace.frames.map(({ matches }) => matches)).toEqual([[], [0], [0, 1], [0, 1], [0, 1]]);
  expect(traceSearch("linear", [], "Ponyo").frames.at(-1)?.op).toEqual({ kind: "missing" });
});

it("uses the sorted index for binary probes and explains the narrowed bounds", () => {
  const trace = traceSearch("binary", films, "  PoNYo ");
  expect(trace.items.map(({ id }) => id)).toEqual(buildTitleIndex(films).map(({ id }) => id));
  expect(trace.items[trace.result[0]].label).toBe("Ponyo");
  expect(trace.frames.at(-1)?.op).toEqual({ kind: "found", indices: trace.result });
  expect(trace.comparisons).toBeLessThanOrEqual(Math.ceil(Math.log2(films.length + 1)));

  let comparisons = 0;
  const visited: number[] = [];
  trace.frames.forEach(({ op, line, comparisons: count, visited: snapshot, narration }, index) => {
    expect(line).toBeGreaterThanOrEqual(0);
    expect(line).toBeLessThan(SEARCHES.binary.pseudocode.length);
    if (op.kind === "probe") {
      comparisons++;
      visited.push(op.mid);
      if (op.result !== 0) {
        const expected = op.result < 0 ? { lo: op.lo, hi: op.mid - 1 } : { lo: op.mid + 1, hi: op.hi };
        expect(trace.frames[index + 1].op).toEqual({ kind: "narrow", ...expected });
        expect(narration).toContain(op.result < 0 ? "comes before" : "comes after");
      }
    }
    expect(snapshot).toEqual(visited);
    expect(count).toBe(comparisons);
  });
  expect(trace.comparisons).toBe(comparisons);
});

it("ends binary misses after exhausting the search window", () => {
  const trace = traceSearch("binary", films, "Pony");
  expect(trace.result).toEqual([]);
  expect(trace.frames.at(-1)?.op).toEqual({ kind: "missing" });
  const lastProbe = trace.frames.at(-2);
  expect(lastProbe?.op.kind).toBe("narrow");
  expect(lastProbe?.lo).toBeGreaterThan(lastProbe?.hi ?? Infinity);
  expect(traceSearch("binary", [], "Ponyo").comparisons).toBe(0);
});
