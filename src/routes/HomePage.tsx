import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Clapperboard, ArrowDownWideNarrow, ArrowUpNarrowWide, CalendarDays, ChevronLeft, ChevronRight, Clock3, FlaskConical,
  Search, Star, Type, X, type LucideIcon,
} from "lucide-react";
import { ALGORITHMS, makeDataset, traceSearch, traceSort, type Film, type SortAlgorithmId, type SortDirection, type SortKey } from "../domain";
import { useCatalog } from "../data/CatalogProvider";
import { readParam } from "../ui/params";

const COLUMNS: { key: SortKey; label: string; icon: LucideIcon; ascending: string; descending: string }[] = [
  { key: "releaseYear", label: "Year", icon: CalendarDays, ascending: "earliest first", descending: "latest first" },
  { key: "title", label: "Title", icon: Type, ascending: "A to Z", descending: "Z to A" },
  { key: "durationMinutes", label: "Length", icon: Clock3, ascending: "shortest first", descending: "longest first" },
  { key: "rating", label: "Score", icon: Star, ascending: "lowest first", descending: "highest first" },
];

const ALGORITHM_IDS: SortAlgorithmId[] = ["bubble", "insertion", "merge", "quick"];

const shortMinutes = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;

function Hero({ films }: { films: Film[] }) {
  const { artwork } = useCatalog();
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(() => Math.max(0, films.findIndex(film => film.title === "My Neighbor Totoro")));
  const film = films[index % films.length];
  const go = (offset: number) => setIndex(value => (value + offset + films.length) % films.length);

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="page meadow">
        <motion.div className="hero-copy" initial="hidden" animate="shown"
          variants={{ shown: { transition: { staggerChildren: reduce ? 0 : 0.09 } } }}>
          <motion.h1 id="hero-title" variants={rise(reduce)}>The world of<br /><em>Ghibli films</em></motion.h1>
          <motion.p variants={rise(reduce)}>
            Explore {films.length} Studio Ghibli films and discover how algorithms sort and search the collection.
          </motion.p>
          <motion.div className="hero-actions" variants={rise(reduce)}>
            <a className="button button-primary" href="#films"><Clapperboard size={18} />Browse films</a>
            <Link className="button" to="/sorting-lab"><FlaskConical size={18} />Sorting Lab</Link>
          </motion.div>
        </motion.div>
        {film && <div className="spotlight">
          <button onClick={() => go(-1)} aria-label="Previous film"><ChevronLeft /></button>
          <Link to={`/films/${film.id}`} aria-live="polite">
            <img key={film.id} src={artwork(film).banner} alt="" />
            <span><small>Featured film · {film.releaseYear}</small>{film.title}</span>
          </Link>
          <button onClick={() => go(1)} aria-label="Next film"><ChevronRight /></button>
        </div>}
      </div>
    </section>
  );
}

function rise(reduce: boolean | null) {
  return {
    hidden: { opacity: 0, y: reduce ? 0 : 28 },
    shown: { opacity: 1, y: 0, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] as const } },
  };
}

function FilmCard({ film, position, sortKey, banner }: { film: Film; position: number; sortKey: SortKey; banner?: string }) {
  const facts: { key: SortKey; icon: LucideIcon; text: string; label: string }[] = [
    { key: "releaseYear", icon: CalendarDays, text: String(film.releaseYear), label: "Released" },
    { key: "durationMinutes", icon: Clock3, text: shortMinutes(film.durationMinutes), label: "Running time" },
    { key: "rating", icon: Star, text: String(film.rating), label: "Critics’ score" },
  ];
  return (
    <Link to={`/films/${film.id}`} className="card-link">
      <span className="card-art">
        {banner && <img src={banner} alt="" loading="lazy" decoding="async" width="1280" height="720" />}
        <span className="card-pos tabular" aria-label={`Number ${position}`}>{position}</span>

      </span>
      <span className="card-title" data-active={sortKey === "title" || undefined}>{film.title}</span>
      <span className="card-facts">
        {facts.map(({ key, icon: Icon, text, label }) => (
          <span key={key} className={`card-fact card-fact-${key}`} data-active={sortKey === key || undefined} title={label}>
            <Icon size={14} aria-hidden="true" /><span className="sr-only">{label} </span><span className="tabular">{text}</span>
          </span>
        ))}
      </span>
    </Link>
  );
}

export function HomePage() {
  const { status, artwork } = useCatalog();
  const films = status.catalog.films;
  const reduce = useReducedMotion();
  const [params, setParams] = useSearchParams();
  const key = readParam(params, "key", ["title", "releaseYear", "durationMinutes", "rating"] as const, "releaseYear");
  const direction = readParam(params, "dir", ["asc", "desc"] as const, "asc");
  const algorithm = readParam(params, "algo", ALGORITHM_IDS, "merge");
  const query = params.get("q") ?? "";
  const searchInput = useRef<HTMLInputElement>(null);

  const update = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const sortBy = (column: SortKey) => {
    const nextDirection: SortDirection = column === key ? (direction === "asc" ? "desc" : "asc") : "asc";
    update({ key: column, dir: nextDirection });
  };

  // The order shown is the real output of the chosen algorithm, and the lab can demonstrate its steps.
  const sorted = useMemo(() => {
    const dataset = makeDataset(films, { source: "films", key, size: films.length, shape: "catalog", seed: 1 });
    const trace = traceSort(algorithm, dataset, direction);
    const byId = new Map(films.map((film) => [film.id, film]));
    return { films: trace.output.map((id) => byId.get(id)).filter((film): film is Film => Boolean(film)), totals: trace.totals };
  }, [films, key, direction, algorithm]);

  const search = useMemo(() => {
    const needle = query.trim();
    if (!needle) return null;
    const trace = traceSearch("linear", films, needle);
    const ids = new Set(trace.result.map((index) => trace.items[index]?.filmId).filter(Boolean));
    return { ids, comparisons: trace.comparisons, found: trace.result.length };
  }, [films, query]);

  const visible = search ? sorted.films.filter((film) => search.ids.has(film.id)) : sorted.films;
  const positionOf = (film: Film) => sorted.films.indexOf(film) + 1;

  // Press "/" anywhere to start typing a search, as on most sites with one search field.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      event.preventDefault();
      searchInput.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const column = COLUMNS.find((entry) => entry.key === key)!;
  const orderPhrase = key === "title"
    ? (direction === "asc" ? "in A to Z order" : "in Z to A order")
    : `in order of ${column.label.toLowerCase()}, ${direction === "asc" ? column.ascending : column.descending}`;
  const labLink = `/sorting-lab?algorithm=${algorithm}&key=${key}&size=22`;
  const DirectionIcon = direction === "asc" ? ArrowUpNarrowWide : ArrowDownWideNarrow;

  return (
    <>
      <Hero films={films} />

      <section className="collection" id="films" aria-label="Films">
        <div className="collection-heading page">
          <label className="finder">
            <Search className="finder-icon" size={20} aria-hidden="true" />
            <span className="sr-only">Search film titles</span>
            <input ref={searchInput} type="search" value={query} autoComplete="off" spellCheck={false}
              placeholder="Search films by title" onChange={(event) => update({ q: event.target.value })}
              onKeyDown={(event) => { if (event.key === "Escape") update({ q: "" }); }} />
            {query ? (
              <button type="button" className="finder-clear" aria-label="Clear the search" onClick={() => { update({ q: "" }); searchInput.current?.focus(); }}>
                <X size={16} aria-hidden="true" />
              </button>
            ) : (
              <kbd className="finder-hint" aria-hidden="true">/</kbd>
            )}
          </label>
        </div>
        <div className="page filters">
            <div className="sorter" role="group" aria-label="Sort the films">
              {COLUMNS.map((entry) => {
                const active = entry.key === key;
                const Icon = entry.icon;
                return (
                  <button key={entry.key} type="button" className="sorter-option" aria-pressed={active}
                    aria-label={`Sort by ${entry.label.toLowerCase()}, ${active && direction === "asc" ? entry.descending : entry.ascending}`}
                    onClick={() => sortBy(entry.key)}>
                    <Icon size={16} aria-hidden="true" />
                    <span>{entry.label}</span>
                  </button>
                );
              })}
              <button type="button" className="sorter-direction" onClick={() => sortBy(key)}
                aria-label={`Reverse the order, now ${direction === "asc" ? column.ascending : column.descending}`}>
                <DirectionIcon size={16} aria-hidden="true" />
                <span>{direction === "asc" ? column.ascending : column.descending}</span>
              </button>
            </div>

          <div className="method" role="group" aria-label="Sorting algorithm">
            <span className="method-label">Sorted with</span>
            {ALGORITHM_IDS.map((id) => (
              <button key={id} type="button" className="method-option" data-algorithm={id} aria-pressed={id === algorithm}
                onClick={() => update({ algo: id })}>
                <span className="method-dot" aria-hidden="true" />{ALGORITHMS[id].name.replace(" sort", "")}
              </button>
            ))}
          </div>
        </div>
        <div className="collection-meta page">
          <p className="collection-note" role="status">
            {search
              ? `Linear search read all ${films.length} titles and found ${search.found === 0 ? "none" : search.found === 1 ? "one film" : `${search.found} films`}.`
              : `${ALGORITHMS[algorithm].name} made ${sorted.totals.comparisons} comparisons to put these films ${orderPhrase}.`}{" "}
            <Link to={search ? `/sorting-lab/search?q=${encodeURIComponent(query.trim())}` : labLink}>
              {search ? "Watch the search" : "Explore this algorithm"}
            </Link>
          </p>
        </div>

        <div className="page">
          {visible.length ? (
            <ol className="cards" aria-label="Films in sorted order">
              <AnimatePresence initial={false}>
                {visible.map((film) => (
                  <motion.li key={film.id} className="card" layout={reduce ? false : "position"}
                    initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 260, damping: 30, opacity: { duration: 0.2 } }}>
                    <FilmCard film={film} position={positionOf(film)} sortKey={key} banner={artwork(film).banner} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          ) : (
            <div className="cards-empty">
              <Search size={36} aria-hidden="true" />
              <h3>No film title contains “{query.trim()}”</h3>
              <p>Try a shorter word, such as “castle” or “sea”.</p>
              <button className="button is-small" type="button" onClick={() => update({ q: "" })}>Clear the search</button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
