import type { SearchFrame, SortFrame } from "../domain";
import type { TickKind } from "./Transport";

export function sortTick(frame: SortFrame): TickKind {
  switch (frame.op.kind) {
    case "compare": return "compare";
    case "swap": case "shift": case "drop": case "merge": case "lift": return "write";
    case "pivot": case "place": return "pivot";
    default: return "structure";
  }
}

export function searchTick(frame: SearchFrame): TickKind {
  switch (frame.op.kind) {
    case "check": case "probe": return "compare";
    case "found": return "pivot";
    default: return "structure";
  }
}

/** Short name for the operation on screen, shown next to the narration. */
export function opName(frame: SortFrame): string {
  return {
    start: "Start", pass: "New pass", compare: "Compare", swap: "Swap", lift: "Lift", shift: "Shift", drop: "Insert",
    split: "Split", copy: "Copy", merge: "Merge", pivot: "Pivot", place: "Place pivot", sorted: "Settled", done: "Done",
  }[frame.op.kind];
}
