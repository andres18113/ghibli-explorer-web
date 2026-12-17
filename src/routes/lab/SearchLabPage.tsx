import "../../lab/search.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowUpRight, Pencil } from "lucide-react";
import { SEARCHES, traceSearch, type SearchFrame, type SearchTrace } from "../../domain";
import { useCatalog } from "../../data/CatalogProvider";
import { SortControls } from "../../lab/SortControls";
import { PRESETS, SearchBanner } from "../../lab/SearchBanner";
import { useLabPlayback } from "../../lab/useLabPlayback";
import { SearchStrip } from "../../lab/SearchStrip";

// A fixed sample keeps both algorithms on the same films across the three examples.
const SAMPLE = new Set(["Arrietty", "Castle in the Sky", "Howl's Moving Castle", "Kiki's Delivery Service",
  "My Neighbor Totoro", "Ponyo", "Princess Mononoke", "Spirited Away"]);

function SearchPanel({ trace, frame, playing, speed }: {
  trace: SearchTrace; frame: SearchFrame; playing: boolean; speed: number;
}) {
  const linear = trace.algorithm === "linear";
  const { op, comparisons, matches } = frame;
  const { items } = trace;
  const finished = op.kind === "found" || op.kind === "missing";
  const index = op.kind === "check" ? op.index : linear ? 0 :
    Math.floor(((frame.lo ?? 0) + (frame.hi ?? items.length - 1)) / 2);
  const item = items[index];
  const remaining = op.kind === "probe" ? op.result < 0 ? op.mid - op.lo : op.hi - op.mid
    : op.kind === "narrow" ? op.hi - op.lo + 1 : items.length - comparisons;
  const empty = op.kind === "narrow" && remaining === 0;
  const outcome = op.kind === "check"
    ? op.match ? remaining ? "Match saved. Keep looking." : "Last film saved." : remaining ? "No match. Move right." : "Last film checked."
    : op.kind === "probe" ? op.result === 0 ? "The full title matches. Stop here."
      : op.result < 0 ? "Target comes earlier. Rule out this film and all later titles."
      : "Target comes later. Rule out this film and all earlier titles."
    : op.kind === "narrow" ? empty ? "No titles remain between Low and High." : "Check the new middle."
    : op.kind === "missing" ? linear ? "No title contains the search text."
      : "Binary search needs a full title. No title matches exactly."
    : op.kind === "found" ? linear ? "Every film has been checked." : "Mid matches the full title."
    : linear ? "Start at the first film and move right." : "Low and High mark the ends. Check Mid first.";
  const showCount = !finished && !(op.kind === "probe" && op.result === 0);
  return (
    <section className="search-panel" aria-labelledby={trace.algorithm + "-title"}>
      <div className="search-summary">
        <header>
          <h2 id={trace.algorithm + "-title"}>{SEARCHES[trace.algorithm].name}</h2>
          <span className="checks tabular">{comparisons} {comparisons === 1 ? "check" : "checks"}</span>
        </header>
        <p className="search-rule">{linear ? "Catalog order · Partial titles count" : "Alphabetical · Full title required"}</p>
        <div className="inspection" aria-live={playing ? "off" : "polite"}>
          <h3>{op.kind === "missing" || empty ? "Title not found" : finished
            ? matches.length === 1 ? "One match" : `${matches.length} matches` : item?.label}</h3>
          <p>{outcome} {showCount && <b>{remaining} {remaining === 1 ? "film" : "films"} left</b>}</p>
        </div>
        {finished && matches.length > 0 && (
          <div className="result-links">
            {matches.map(i => (
              <Link key={items[i].id} to={`/films/${items[i].filmId}`}>{items[i].label}<ArrowUpRight size={15} aria-hidden="true" /></Link>
            ))}
          </div>
        )}
      </div>
      <SearchStrip trace={trace} frame={frame} speed={speed} />
    </section>
  );
}

export function SearchLabPage() {
  const { status } = useCatalog();
  const catalog = status.catalog.films;
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") ?? "").trim();
  const [editing, setEditing] = useState(false);
  const workspace = useRef<HTMLDivElement>(null);
  const [start, setStart] = useState("");
  const sample = useMemo(() => catalog.filter(film => SAMPLE.has(film.title)), [catalog]);
  const canSample = sample.length === 8 && catalog.length > 8;
  const example = PRESETS.some(title => title.toLowerCase() === query.toLowerCase());
  const small = canSample && (params.get("size") === "8" || (!params.has("size") && example));
  const films = small ? sample : catalog;
  const traces = useMemo(() => query ? [traceSearch("linear", films, query), traceSearch("binary", films, query)] : [], [films, query]);
  const length = Math.max(1, ...traces.map(trace => trace.frames.length));
  const playback = useLabPlayback(length, traces, true, false, 1);
  const { play, reset } = playback;
  useEffect(() => {
    if (!start || start !== query) return;
    reset();
    play();
    setStart("");
  }, [start, query, reset, play]);

  return (
    <div ref={workspace} className="page search-workspace" data-editing={editing}>
      <SearchBanner query={query} onSearch={value => {
        setParams(value ? { q: value } : {}, { replace: true, preventScrollReset: true });
        setEditing(false);
        setStart(value);
      }} />
      {query && (
        <section className="search-results">
          <div className="search-target">
            <h2><span>{playback.atEnd ? "Results for" : "Searching for"}</span> “{query}”</h2>
            <button className="edit-target" aria-label="Edit title" aria-expanded={editing} onClick={() => {
              playback.pause();
              setEditing(!editing);
              if (!editing) requestAnimationFrame(() => workspace.current?.querySelector("input")?.focus());
            }}><Pencil size={15} /></button>
            {canSample && (
              <div role="group" aria-label="Films to search">
                <button aria-pressed={small} onClick={() => setParams({ q: query, size: "8" }, { replace: true, preventScrollReset: true })}>8 films</button>
                <button aria-pressed={!small} onClick={() => setParams({ q: query, size: "all" }, { replace: true, preventScrollReset: true })}>All {catalog.length}</button>
              </div>
            )}
          </div>
          <SortControls playback={playback} last={length - 1} />
          <div className="search-pair">
            {traces.map(trace => (
              <SearchPanel key={trace.algorithm} trace={trace} playing={playback.playing} speed={playback.speed}
                frame={trace.frames[Math.min(playback.index, trace.frames.length - 1)]} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
