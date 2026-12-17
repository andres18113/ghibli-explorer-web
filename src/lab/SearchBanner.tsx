import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Film, Search, X } from "lucide-react";
import { useCatalog } from "../data/CatalogProvider";

export const PRESETS = ["Spirited Away", "Castle", "Ponyo"];

export function SearchBanner({ query, onSearch }: { query: string; onSearch: (query: string) => void }) {
  const { status, artwork } = useCatalog();
  const [draft, setDraft] = useState(query);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const examples = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const submitted = useRef(query);
  useEffect(() => {
    if (query !== submitted.current) setDraft(query);
    submitted.current = query;
  }, [query]);

  useEffect(() => {
    if (!examplesOpen) return;
    function outside(event: PointerEvent) {
      if (!examples.current?.contains(event.target as Node)) setExamplesOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [examplesOpen]);

  const samples = PRESETS.map(title => {
    const film = status.catalog.films.find(item => item.title === (title === "Castle" ? "Castle in the Sky" : title));
    return { title, image: film && artwork(film).banner };
  });

  function select(value: string) {
    setExamplesOpen(false);
    submitted.current = value;
    setDraft(value);
    onSearch(value);
  }

  return (
    <header className="search-banner" data-active={!!query}>
      {!query && samples[0].image && <img className="search-backdrop" src={samples[0].image} alt="" />}
      <div>
        <h1 className={query ? "sr-only" : undefined}>Find a film</h1>
        {!query && <p>Watch two algorithms look for the same title.</p>}
        <form onSubmit={event => { event.preventDefault(); select(draft.trim()); }}>
          <div className="title-field">
            <Search size={19} aria-hidden="true" />
            <div className="title-measure">
              <span aria-hidden="true">{draft || "Enter a film title"}</span>
              <input type="search" ref={input} aria-label="Find a film by title" value={draft}
                placeholder="Enter a film title" autoComplete="off" spellCheck={false}
                onChange={event => setDraft(event.target.value)} />
            </div>
            {draft && <button type="button" aria-label="Clear title" onClick={() => {
              select("");
              input.current?.focus();
            }}><X size={16} /></button>}
          </div>
          <button className="button button-primary" aria-label="Search" disabled={!draft.trim()} type="submit">
            <span>Search</span><ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
        <div className="search-examples" ref={examples}
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setExamplesOpen(false); }}
          onKeyDown={event => {
            if (event.key === "Escape") {
              setExamplesOpen(false);
              examples.current?.querySelector("button")?.focus();
            }
          }}>
          {query && (
            <button className="examples-toggle" aria-label="Examples" aria-expanded={examplesOpen}
              onClick={() => setExamplesOpen(!examplesOpen)}>
              <span className="example-art" aria-hidden="true">
                {samples.map(sample => sample.image && <img key={sample.title} src={sample.image} alt="" />)}
              </span>
              <Film size={18} aria-hidden="true" /><span>Examples</span><ChevronDown size={15} aria-hidden="true" />
            </button>
          )}
          {(!query || examplesOpen) && (
            <div className="search-samples" role="group" aria-label="Example searches">
              {!query && <span>Try</span>}
              {samples.map(({ title, image }) => (
                <button key={title} type="button" aria-pressed={title.toLowerCase() === query.toLowerCase() && draft === query}
                  onClick={() => {
                    select(title);
                    examples.current?.querySelector<HTMLButtonElement>(".examples-toggle")?.focus();
                  }}>
                  {query && image && <img src={image} alt="" />}
                  {title}
                  {query.toLowerCase() === title.toLowerCase() && <Check size={16} aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
