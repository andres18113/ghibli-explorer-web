import { ArrowDown, ArrowUp, Check } from "lucide-react";
import { useCatalog } from "../data/CatalogProvider";
import type { SearchFrame, SearchTrace } from "../domain";
import "./search-strip.css";

interface StripProps {
  trace: SearchTrace;
  frame: SearchFrame;
  speed: number;
}

export function SearchStrip({ trace, frame, speed }: StripProps) {
  const { artwork, filmById } = useCatalog();
  const { items } = trace;
  const { op, matches } = frame;
  const linear = trace.algorithm === "linear";
  const found = op.kind === "found";
  const done = found || op.kind === "missing";
  const lo = frame.lo ?? 0;
  const hi = frame.hi ?? items.length - 1;
  const mid = Math.floor((lo + hi) / 2);
  const current = linear ? (op.kind === "check" ? op.index : 0) : mid;
  const active = !done && lo <= hi;
  const center = (i: number) => (i + .5) * 100 / items.length + "%";
  const duration = Math.min(.46, .65 / speed) + "s";

  function pointer(label: string, index: number, below = false) {
    const Arrow = below ? ArrowUp : ArrowDown;
    return (
      <span className="strip-pointer" data-pointer={label} data-below={below} style={{ left: center(index), transitionDuration: duration }}>
        <Arrow size={15} strokeWidth={3} aria-hidden="true" />
        <span className="sr-only">{label} {index + 1}, {items[index]?.label}</span>
      </span>
    );
  }
  function label(text: string, index: number, offset = "0px", below = false) {
    return (
      <span className="strip-label" data-below={below} aria-hidden="true"
        style={{ left: `clamp(22px, calc(${center(index)} + ${offset}), 100% - 22px)`, transitionDuration: duration }}>
        {text} {index + 1}
      </span>
    );
  }

  // Keep the arrows on their films even when two neighboring labels need extra space.
  const gap = `${100 * (hi - lo) / items.length}%`;
  const pushLow = hi > items.length / 2 ? `min(0px, ${gap} - 56px, 100% - ${center(lo)} - 78px)` : "0px";
  const pushHigh = hi <= items.length / 2 ? `max(0px, 56px - ${gap}, 78px - ${center(hi)})` : "0px";

  return (
    <div className="search-strip" data-linear={linear} data-dense={items.length > 8}>
      {active && (linear ? <>
        {pointer("Current", current)}
        {label("Current", current)}
      </> : <>
        {lo === hi ? <>
          {pointer("Low and High", lo)}
          {label("Low = High", lo)}
        </> : <>
          {pointer("Low", lo)}
          {label("Low", lo, pushLow)}
          {pointer("High", hi)}
          {label("High", hi, pushHigh)}
        </>}
        {pointer("Mid", mid, true)}
        {label("Mid", mid, "0px", true)}
      </>)}
      <ol aria-label={linear ? "Films in catalog order" : "Films in alphabetical order"}>
        {items.map((item, i) => {
          const film = item.filmId && filmById(item.filmId);
          const match = matches.includes(i) || (op.kind === "probe" && op.result === 0 && i === mid);
          const skipped = linear ? i < current : i < lo || i > hi;
          const leaving = op.kind === "probe" && (op.result < 0 ? i >= mid : op.result > 0 && i <= mid);
          const state = match ? "match" : skipped || done ? "discarded" : current === i ? "current" : leaving ? "leaving" : "waiting";
          return (
            <li key={item.id} data-state={state} aria-current={active && i === current ? "step" : undefined}
              title={`${i + 1}. ${item.label}`} aria-label={`${i + 1}. ${item.label}, ${state}`}>
              {film && <img src={artwork(film).banner} alt="" />}
              {match && <Check size={14} strokeWidth={3} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
