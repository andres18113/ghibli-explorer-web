import "./shelf.css";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Dataset, LabItem, SortFrame } from "../domain";
import { compareText } from "../domain";
import { SootSprite } from "../ui/art";

type Role = "comparing" | "swapping" | "moving" | "placed" | "pivot";

interface ShelfProps {
  dataset: Dataset;
  frame: SortFrame;
  /** Seconds one operation lasts on screen; movement durations follow it. */
  stepSeconds: number;
  artworkFor?: (filmId: string) => string | undefined;
  compact?: boolean;
  guided?: boolean;
  /** Accessible name for the whole visual. */
  label: string;
}

/** Height ratio (0.2–1) per item id: numeric values scale linearly, text values by alphabetical rank. */
function useHeights(items: LabItem[]) {
  return useMemo(() => {
    const heights = new Map<string, number>();
    const numeric = items.every((item) => typeof item.value === "number");
    if (numeric) {
      const values = items.map((item) => item.value as number);
      const min = Math.min(...values);
      const max = Math.max(...values);
      for (const item of items) heights.set(item.id, max === min ? 0.6 : 0.2 + 0.8 * (((item.value as number) - min) / (max - min)));
    } else {
      // Rank by counting smaller values: O(n²) over at most 64 items, and no reliance on a built-in sort.
      for (const item of items) {
        let smaller = 0;
        for (const other of items) if (compareText(String(other.value), String(item.value)) < 0) smaller++;
        heights.set(item.id, 0.2 + 0.8 * (items.length > 1 ? smaller / (items.length - 1) : 0.5));
      }
    }
    return heights;
  }, [items]);
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    setWidth(node.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Roles of main-array positions for the current operation. */
function rolesFor(frame: SortFrame): Map<number, Role> {
  const roles = new Map<number, Role>();
  const op = frame.op;
  switch (op.kind) {
    case "compare":
      if (op.a >= 0) roles.set(op.a, "comparing");
      roles.set(op.b, "comparing");
      break;
    case "swap":
      roles.set(op.a, "swapping");
      roles.set(op.b, "swapping");
      break;
    case "shift":
      roles.set(op.to, "moving");
      break;
    case "drop":
    case "place":
      roles.set(op.index, "placed");
      break;
    case "merge":
      roles.set(op.index, "moving");
      break;
    default:
      break;
  }
  if (frame.pivot !== undefined && !roles.has(frame.pivot)) roles.set(frame.pivot, "pivot");
  return roles;
}

export function Shelf({ dataset, frame, stepSeconds, artworkFor, compact = false, guided = false, label }: ShelfProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const heights = useHeights(dataset.items);
  const byId = useMemo(() => new Map(dataset.items.map((item) => [item.id, item])), [dataset.items]);
  const n = frame.order.length;
  const slot = n ? width / n : 0;
  const spine = Math.min(compact ? 30 : 70, slot * 0.8);
  const shelfHeight = compact ? 116 : guided ? (width < 540 ? 100 : 166) : width < 300 ? 135 : width < 540 ? 166 : 208;
  const airHeight = compact ? 38 : guided ? 64 : 84;

  const roles = rolesFor(frame);
  const sorted = new Set(frame.sorted);
  const numeric = typeof dataset.items[0]?.value === "number";
  const narrow = slot < 58;
  const vertical = slot < 29;
  const labelSpace = vertical ? 52 : 36;
  const duration = Math.min(0.42, Math.max(0.05, stepSeconds * 0.8));
  const x = (position: number) => position * slot + (slot - spine) / 2;
  const op = frame.op;

  // The trace keeps the merged prefix followed by the two remaining queues.
  const groups: { label: string; start: number; end: number; tone: string }[] = [];
  if (frame.halves) {
    const { left: [lo, mid], right: [, hi] } = frame.halves;
    const start = op.kind === "merge" ? op.index + 1 : op.kind === "compare" ? op.a : lo;
    const left = new Set(frame.aux?.slice(lo, mid + 1));
    let boundary = start;
    if (op.kind === "split") boundary = mid + 1;
    else while (boundary <= hi && left.has(frame.order[boundary])) boundary++;
    if (start > lo) groups.push({ label: "merged", start: lo, end: start - 1, tone: "merged" });
    if (boundary > start) groups.push({ label: "left", start, end: boundary - 1, tone: "left" });
    if (boundary <= hi) groups.push({ label: "right", start: boundary, end: hi, tone: "right" });
  }

  const heldId = frame.held ?? null;
  const heldPosition = heldId === null ? -1 : frame.order.indexOf(null);

  // Follow the inspected film through a swap, even when the two positions are far apart.
  const activePosition = (() => {
    switch (op.kind) {
      case "compare": return op.a < 0 ? op.b : op.a;
      case "swap": return op.b;
      case "shift": return op.to;
      case "lift": return heldPosition;
      case "drop": case "place": case "pivot": case "merge": return op.index;
      default: return -1;
    }
  })();
  const spriteSize = Math.min(compact ? 18 : 42, Math.max(16, slot + 2));
  const heldLift = airHeight - spriteSize - (compact ? 6 : 14);

  const itemStyle = (position: number, lift: number, id: string): CSSProperties & { "--lift": string } => ({
    width: spine,
    height: Math.max(compact ? 10 : 22, (heights.get(id) ?? 0.5) * shelfHeight),
    transform: `translate3d(${x(position)}px, 0, 0)`,
    "--lift": `${-lift}px`,
    transitionDuration: `${duration}s`,
  });

  const renderSpine = (item: LabItem, style: CSSProperties, className: string, key: string, position: number) => {
    const art = item.filmId ? artworkFor?.(item.filmId) : undefined;
    const caption = numeric ? (narrow ? item.value : item.display) : item.label;
    const description = numeric ? `${item.label} · ${item.display}` : item.label;
    return (
      <div key={key} className={className} style={style} title={description}>
        {position === activePosition && (
          <div className="shelf-sprite">
            <SootSprite size={spriteSize} looking={op.kind === "compare" ? (op.b > op.a && op.a >= 0 ? 1 : -1) : 0} />
          </div>
        )}
        <div className="spine-face" style={art ? { backgroundImage: `url(${art})` } : undefined} />
        {!compact && (
          <span className="spine-value tabular" data-vertical={vertical || undefined}
            style={{ width: slot - 2, fontSize: slot < 35 ? 11 : 13 }}>{caption}</span>
        )}
      </div>
    );
  };

  const range = (lo: number, hi: number) => ({ left: lo * slot, width: (hi - lo + 1) * slot });

  return (
    <div className={compact ? "shelf is-compact" : "shelf"} role="img" aria-label={label}>
      <div className="shelf-stage" ref={ref} style={{ height: airHeight + shelfHeight + (compact ? 14 : labelSpace + (width < 540 ? 12 : 30)) }}>
        {width > 0 && (
          <>
            {/* Region washes: the active range, merge halves, the quick sort "smaller than pivot" region. */}
            <div className="shelf-washes" style={{ top: airHeight, height: shelfHeight }}>
              {frame.focus && <div className="wash wash-focus" style={range(frame.focus[0], frame.focus[1])} />}
              {groups.map(group => (
                <div key={group.tone} className={`wash wash-${group.tone}`} style={range(group.start, group.end)} />
              ))}
              {frame.boundary !== undefined && frame.focus && frame.boundary >= frame.focus[0] && (
                <div className="wash wash-smaller" style={range(frame.focus[0], frame.boundary)} />
              )}
            </div>

            <div className="shelf-items" style={{ top: airHeight, height: shelfHeight }}>
              {frame.order.map((id, position) => {
                if (!id) return null;
                const item = byId.get(id);
                if (!item) return null;
                const role = roles.get(position);
                const lift = role === "swapping" ? (compact ? 10 : 30) : role === "comparing" ? (compact ? 5 : 14) : 0;
                const classes = ["spine", role ? `is-${role}` : "", sorted.has(position) ? "is-sorted" : ""].join(" ");
                return renderSpine(item, itemStyle(position, lift, id), classes, id, position);
              })}
              {heldId !== null && byId.get(heldId) && renderSpine(
                byId.get(heldId)!,
                itemStyle(Math.max(0, heldPosition), heldLift, heldId),
                `spine is-held${op.kind === "compare" ? " is-comparing" : ""}`,
                `held-${heldId}`, heldPosition,
              )}
            </div>

            <div className="shelf-plank" style={{ top: airHeight + shelfHeight }} />

            {(frame.focus || frame.halves) && !compact && (
              <div className="shelf-brackets" style={{ top: airHeight + shelfHeight + labelSpace }}>
                {frame.halves ? groups.map(group => (
                  <div key={group.tone} className="bracket" style={range(group.start, group.end)}>
                    {(group.end - group.start + 1) * slot > 54 && <span>{group.label}</span>}
                  </div>
                )) : frame.focus && (
                  <div className="bracket" style={range(frame.focus[0], frame.focus[1])}>
                    <span>{frame.boundary !== undefined ? "partition" : "working range"}</span>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
