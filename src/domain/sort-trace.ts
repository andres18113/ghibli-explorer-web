import { ALGORITHMS } from "./algorithm-info";
import { compareLabValues } from "./dataset";
import type { Dataset, LabItem, OpCounts, SortAlgorithmId, SortFrame, SortOp, SortTrace } from "./trace-types";
import type { SortDirection } from "./types";

type VisualState = Pick<SortFrame, "focus" | "halves" | "pivot" | "boundary">;
type ItemOrder = -1 | 0 | 1;

function describeItem({ label, display }: LabItem): string {
  return `“${label}” (${display})`;
}

function positions(lo: number, hi: number): string {
  return lo === hi ? String(lo + 1) : `${lo + 1}–${hi + 1}`;
}

class SortRecording {
  readonly order: (LabItem | null)[];
  readonly frames: SortFrame[] = [];
  readonly aux?: (LabItem | null)[];
  readonly finalPositions: boolean[];
  held?: LabItem | null;
  visual: VisualState = {};
  private readonly counts: OpCounts = { comparisons: 0, swaps: 0, writes: 0, steps: 0 };

  constructor(algorithm: SortAlgorithmId, dataset: Dataset, readonly direction: SortDirection) {
    this.order = dataset.items.slice();
    this.finalPositions = this.order.map(() => false);
    if (algorithm === "merge") this.aux = this.order.map(() => null);
    if (algorithm === "insertion") this.held = null;
  }

  item(index: number): LabItem {
    const item = this.order[index];
    if (!item) throw new Error(`No item at position ${index + 1}.`);
    return item;
  }

  compare(a: LabItem, b: LabItem): ItemOrder {
    const result = compareLabValues(a.value, b.value);
    if (this.direction === "asc" || result === 0) return result;
    return result === -1 ? 1 : -1;
  }

  record(op: SortOp, line: number, narration: string): void {
    switch (op.kind) {
      case "compare":
        this.counts.comparisons++;
        break;
      case "swap":
        this.counts.swaps++;
        this.counts.writes += 2;
        break;
      case "shift":
      case "drop":
      case "merge":
        this.counts.writes++;
        break;
    }
    this.counts.steps = this.frames.length;
    this.frames.push({
      op,
      order: this.order.map((item) => item?.id ?? null),
      ...(this.aux && { aux: this.aux.map((item) => item?.id ?? null) }),
      ...(this.held !== undefined && { held: this.held?.id ?? null }),
      ...this.visual,
      sorted: this.finalPositions.flatMap((final, index) => final ? [index] : []),
      line,
      counts: { ...this.counts },
      narration,
    });
  }

  swap(a: number, b: number, line: number, reason: string): void {
    if (a === b) return;
    const left = this.item(a);
    const right = this.item(b);
    [this.order[a], this.order[b]] = [right, left];
    this.record({ kind: "swap", a, b }, line, `Swap ${describeItem(left)} and ${describeItem(right)}. ${reason}`);
  }

  markFinal(indices: number[], line: number, narration: string): void {
    for (const index of indices) this.finalPositions[index] = true;
    this.record({ kind: "sorted", indices }, line, narration);
  }
}

function recordBubble(trace: SortRecording): void {
  const length = trace.order.length;
  for (let end = length - 1; end > 0; end--) {
    const pass = length - end;
    const range = [0, end] as const;
    trace.visual = { focus: range };
    trace.record({ kind: "pass", pass, range }, 1, `Begin pass ${pass} over positions ${positions(0, end)}.`);
    let swapped = false;
    for (let a = 0; a < end; a++) {
      const b = a + 1;
      const left = trace.item(a);
      const right = trace.item(b);
      const result = trace.compare(left, right);
      const reason = result > 0 ? "They are out of order." : "They stay in order.";
      trace.record({ kind: "compare", a, b, result }, 2, `Compare ${describeItem(left)} with ${describeItem(right)}. ${reason}`);
      if (result > 0) {
        trace.swap(a, b, 3, trace.direction === "asc" ? "The larger value moves right." : "The smaller value moves right.");
        swapped = true;
      }
    }
    if (!swapped) {
      const remaining = Array.from({ length: end + 1 }, (_, index) => index);
      trace.markFinal(remaining, 5, `Pass ${pass} made no swaps, so the list is already sorted.`);
      return;
    }
    trace.markFinal([end], 4, `${describeItem(trace.item(end))} is in its final place at position ${end + 1}.`);
  }
}

function recordInsertion(trace: SortRecording): void {
  for (let index = 1; index < trace.order.length; index++) {
    trace.visual = { focus: [0, index] };
    const held = trace.item(index);
    trace.held = held;
    trace.order[index] = null;
    const neighbors = index === 1 ? "the item on its left" : `the ${index} items on its left`;
    trace.record({ kind: "lift", index }, 1, `Lift ${describeItem(held)} and look for its place among ${neighbors}.`);

    let gap = index;
    while (gap > 0) {
      const b = gap - 1;
      const left = trace.item(b);
      const result = trace.compare(held, left);
      const reason = result < 0 ? "The held item belongs before it." : "The held item can stay after it.";
      trace.record({ kind: "compare", a: -1, b, result, against: "held" }, 2,
        `Compare the held item ${describeItem(held)} with ${describeItem(left)}. ${reason}`);
      if (result >= 0) break;
      trace.order[gap] = left;
      trace.order[b] = null;
      trace.record({ kind: "shift", from: b, to: gap }, 3, `Shift ${describeItem(left)} right into position ${gap + 1}.`);
      gap = b;
    }

    trace.order[gap] = held;
    trace.held = null;
    trace.record({ kind: "drop", index: gap }, 5, `Drop ${describeItem(held)} into position ${gap + 1}.`);
  }
}

function recordMerge(trace: SortRecording): void {
  const aux = trace.aux;
  if (!aux) throw new Error("Merge sort requires an auxiliary buffer.");

  const mergeRange = (lo: number, hi: number): void => {
    if (lo >= hi) return;
    const mid = lo + Math.floor((hi - lo) / 2);
    const range = [lo, hi] as const;
    const halves = { left: [lo, mid] as const, right: [mid + 1, hi] as const };
    trace.visual = { focus: range, halves };
    trace.record({ kind: "split", range, mid }, 1,
      `Split positions ${positions(lo, hi)} into ${positions(lo, mid)} and ${positions(mid + 1, hi)}.`);
    mergeRange(lo, mid);
    mergeRange(mid + 1, hi);

    trace.visual = { focus: range, halves };
    for (let index = lo; index <= hi; index++) aux[index] = trace.item(index);
    trace.record({ kind: "copy", range }, 2, `Copy both ordered halves into the buffer at positions ${positions(lo, hi)}.`);

    let left = lo;
    let right = mid + 1;
    for (let index = lo; index <= hi; index++) {
      const canTakeLeft = left <= mid;
      const canTakeRight = right <= hi;
      const rightPosition = index + mid + 1 - left;
      let takeLeft = canTakeLeft;
      let reason = "Only this half has items left.";
      if (canTakeLeft && canTakeRight) {
        const first = trace.item(index);
        const second = trace.item(rightPosition);
        const result = trace.compare(first, second);
        trace.record({ kind: "compare", a: index, b: rightPosition, result }, 3,
          `Compare the first remaining items, ${describeItem(first)} on the left and ${describeItem(second)} on the right.`);
        takeLeft = result <= 0;
        const earlier = takeLeft ? first : second;
        const later = takeLeft ? second : first;
        reason = result === 0 ? "The values tie, so the left item goes first."
          : `${earlier.display} comes before ${later.display} in this order.`;
      }

      const from = takeLeft ? "left" : "right";
      const source = takeLeft ? left++ : right++;
      const currentPosition = takeLeft ? index : rightPosition;
      const item = aux[source];
      if (!item) throw new Error(`No buffered item at position ${source + 1}.`);

      // The shelf shows the written prefix followed by the remaining items in buffer order.
      // Moving the next item into the prefix represents one write from the buffer.
      trace.order.splice(index, currentPosition - index + 1, item, ...trace.order.slice(index, currentPosition));
      trace.record({ kind: "merge", index, from, source }, canTakeLeft && canTakeRight ? 4 : 5,
        `Take ${describeItem(item)} from the ${from} half. ${reason}`);
    }
  };

  mergeRange(0, trace.order.length - 1);
  if (trace.order.length > 1) {
    trace.markFinal(trace.order.map((_, index) => index), 6, "The outermost merge is complete, so every item is in its final place.");
  }
}

function recordQuick(trace: SortRecording): void {
  const ranges: [number, number][] = [[0, trace.order.length - 1]];
  while (ranges.length > 0) {
    const range = ranges.pop();
    if (!range) break;
    const [lo, hi] = range;
    if (lo > hi) continue;
    if (lo === hi) {
      trace.visual = { focus: range };
      trace.markFinal([lo], 1, `${describeItem(trace.item(lo))} is alone in this range and is in its final place.`);
      continue;
    }

    const pivot = trace.item(hi);
    let next = lo;
    trace.visual = { focus: range, pivot: hi, boundary: lo - 1 };
    trace.record({ kind: "pivot", index: hi, range }, 2,
      `Choose ${describeItem(pivot)} as the pivot. Values that come before it or tie it go to its left.`);
    for (let index = lo; index < hi; index++) {
      const item = trace.item(index);
      const result = trace.compare(item, pivot);
      const reason = result <= 0 ? "It belongs in the left region." : "It belongs in the right region.";
      if (result <= 0 && next === index) trace.visual.boundary = next;
      trace.record({ kind: "compare", a: index, b: hi, result }, 3,
        `Compare ${describeItem(item)} with the pivot ${describeItem(pivot)}. ${reason}`);
      if (result <= 0) {
        trace.visual.boundary = next;
        trace.swap(next++, index, 4, "The item that comes before or ties the pivot joins the left region.");
      }
    }

    trace.visual.pivot = next;
    trace.swap(next, hi, 5, "The pivot moves just after the left region.");
    trace.finalPositions[next] = true;
    trace.record({ kind: "place", index: next }, 6, `${describeItem(pivot)} is final at position ${next + 1}.`);
    if (next < hi) ranges.push([next + 1, hi]);
    if (lo < next) ranges.push([lo, next - 1]);
  }
}

const recordings = { bubble: recordBubble, insertion: recordInsertion, merge: recordMerge, quick: recordQuick };

export function traceDatasetSort(algorithm: SortAlgorithmId, dataset: Dataset, direction: SortDirection = "asc"): SortTrace {
  if (dataset.items.length > 64) throw new RangeError("Sorting traces support at most 64 items.");

  const trace = new SortRecording(algorithm, dataset, direction);
  trace.record({ kind: "start" }, 0, `Start ${ALGORITHMS[algorithm].name.toLowerCase()} with ${dataset.items.length} items.`);
  recordings[algorithm](trace);
  trace.visual = {};
  trace.finalPositions.fill(true);
  trace.record({ kind: "done" }, ALGORITHMS[algorithm].pseudocode.length - 1, "Sorting is complete. Every position is final.");
  const done = trace.frames[trace.frames.length - 1];
  return {
    algorithm, direction, dataset, frames: trace.frames,
    output: trace.order.map((_, index) => trace.item(index).id),
    totals: { ...done.counts },
  };
}
