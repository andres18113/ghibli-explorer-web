// Integration contract between the algorithm engine (src/domain) and the Sorting Lab UI.
// Everything here is plain data: traces are computed once, then the UI replays frames.

import type { SortDirection, SortKey } from "./types";

export type SortAlgorithmId = "bubble" | "insertion" | "merge" | "quick";
export type SearchAlgorithmId = "linear" | "binary";

/** One element the lab sorts: a film projected onto a sort key, or a custom value. */
export interface LabItem {
  /** Unique within a dataset (film id, or "v3" for the fourth custom value). */
  id: string;
  /** Human label, e.g. a film title or the value itself for custom input. */
  label: string;
  /** The sort key value. Strings compare by Unicode code point (see compareText). */
  value: number | string;
  /** Value formatted for people, e.g. "125 min", "1988", "96 / 100", "Castle in the Sky". */
  display: string;
  /** Film id when the item comes from the catalog (used for artwork). */
  filmId?: string;
}

export interface Dataset {
  /** Stable identity for memoisation, e.g. "films:durationMinutes:asc:12:seed42". */
  key: string;
  items: LabItem[];
  /** What the values mean, e.g. "Running time", for axis labels and narration. */
  valueLabel: string;
  /** Plain-English description, e.g. "12 films in catalog order". */
  description: string;
}

export type DatasetShape = "catalog" | "shuffled" | "sorted" | "reversed" | "nearlySorted" | "fewUnique";

export interface DatasetOptions {
  /** "films" projects catalog films onto `key`; "custom" uses `customText`. */
  source: "films" | "custom";
  key: SortKey;
  /** Number of items (films: 2..catalog size; ignored for custom). */
  size: number;
  shape: DatasetShape;
  /** Seed for deterministic shuffles. */
  seed: number;
  /** Comma/space/newline separated numbers or words, for source "custom". */
  customText?: string;
}

/** Index ranges are inclusive [lo, hi] positions in the main array. */
export type Range = readonly [lo: number, hi: number];

/** One elementary operation. Indices refer to positions in the main array at the moment of the operation. */
export type SortOp =
  | { kind: "start" }
  | { kind: "pass"; pass: number; range: Range } // bubble: begins pass `pass` (1-based) over range
  | { kind: "compare"; a: number; b: number; result: -1 | 0 | 1; against?: "held" } // result = sign(cmp(item[a], item[b])); against "held" = insertion key vs item[b] (a = -1)
  | { kind: "swap"; a: number; b: number }
  | { kind: "lift"; index: number } // insertion: key removed from `index` and held above the shelf
  | { kind: "shift"; from: number; to: number } // insertion: item moves one place right (to = from + 1)
  | { kind: "drop"; index: number } // insertion: held key written at `index`
  | { kind: "split"; range: Range; mid: number } // merge: range divided into [lo, mid] and [mid + 1, hi]
  | { kind: "copy"; range: Range } // merge: range copied into the auxiliary buffer
  | { kind: "merge"; index: number; from: "left" | "right"; source: number } // merge: aux[source] written to main[index]
  | { kind: "pivot"; index: number; range: Range } // quick: pivot chosen (Lomuto, last element) for range
  | { kind: "place"; index: number } // quick: pivot placed in its final position
  | { kind: "sorted"; indices: number[] } // positions now known to be final
  | { kind: "done" };

export interface OpCounts {
  comparisons: number;
  swaps: number;
  /** Array writes, counting each swap as two writes, each shift/drop/merge as one. */
  writes: number;
  /** Elementary operations so far (frame index). */
  steps: number;
}

/** Complete visual state after applying `op`. The UI renders a frame without knowing earlier frames. */
export interface SortFrame {
  op: SortOp;
  /** Item ids in the main array. With a held insertion key, its slot holds null. */
  order: (string | null)[];
  /** Merge sort auxiliary buffer (same length as order), null where empty. Absent for other algorithms. */
  aux?: (string | null)[];
  /** Insertion sort key currently lifted off the shelf. */
  held?: string | null;
  /** Active sub-array being processed (bubble pass, quick partition, merge range). */
  focus?: Range;
  /** Merge sort halves being merged. */
  halves?: { left: Range; right: Range };
  /** Quick sort: current pivot position and the Lomuto boundary (last index of the "smaller" region). */
  pivot?: number;
  boundary?: number;
  /** Positions whose items are in their final place. */
  sorted: number[];
  /** Zero-based index into AlgorithmInfo.pseudocode of the line executing. */
  line: number;
  counts: OpCounts;
  /** One or two plain-English sentences naming items by label and display value. */
  narration: string;
}

export interface SortTrace {
  algorithm: SortAlgorithmId;
  direction: SortDirection;
  dataset: Dataset;
  /** frames[0] is { kind: "start" } with the input order; the last frame is { kind: "done" }. */
  frames: SortFrame[];
  /** Final item ids. Must equal the output of the plain (unrecorded) algorithm. */
  output: string[];
  totals: OpCounts;
}

export interface AlgorithmInfo {
  id: SortAlgorithmId;
  name: string;
  /** One sentence describing the idea in plain language. */
  idea: string;
  pseudocode: string[];
  complexity: { best: string; average: string; worst: string; space: string };
  stable: boolean;
  inPlace: boolean;
  /** Short guidance on when the algorithm is a good or poor choice. */
  whenToUse: string;
  /** Accent token name used by the UI. */
  accent: "sky" | "meadow" | "ribbon" | "sun";
}

export type SearchOp =
  | { kind: "start" }
  | { kind: "check"; index: number; match: boolean } // linear: item[index] tested for a partial match
  | { kind: "probe"; lo: number; hi: number; mid: number; result: -1 | 0 | 1 } // binary: compare query with item[mid]
  | { kind: "narrow"; lo: number; hi: number } // binary: new bounds after a probe
  | { kind: "found"; indices: number[] }
  | { kind: "missing" };

export interface SearchFrame {
  op: SearchOp;
  /** Indices examined so far, in order. */
  visited: number[];
  matches: number[];
  lo?: number;
  hi?: number;
  mid?: number;
  comparisons: number;
  line: number;
  narration: string;
}

export interface SearchTrace {
  algorithm: SearchAlgorithmId;
  query: string;
  /** Linear: catalog order. Binary: title index sorted with the lab's own merge sort. */
  items: LabItem[];
  frames: SearchFrame[];
  result: number[];
  comparisons: number;
}

export interface SearchInfo {
  id: SearchAlgorithmId;
  name: string;
  idea: string;
  pseudocode: string[];
  complexity: { best: string; average: string; worst: string };
  requirement: string;
}
