import { useEffect, useMemo } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ArrowRight, CalendarDays, Clapperboard, Clock3, Sparkles, Star, Trophy, UserRound } from "lucide-react";
import { sortFilms, type Film, type SortKey } from "../domain";
import { useCatalog } from "../data/CatalogProvider";
import { formatMinutes, ordinal } from "../ui/format";

const STANDINGS: { key: SortKey; describe: (place: number, total: number) => string }[] = [
  { key: "releaseYear", describe: (place, total) => place === 1 ? "The earliest film in the collection" : `The ${ordinal(place)} of ${total} films to be released` },
  { key: "durationMinutes", describe: (place, total) => place === 1 ? "The longest film in the collection" : `The ${ordinal(place)} longest of ${total} films` },
  { key: "rating", describe: (place, total) => place === 1 ? "The highest critics’ score in the collection" : `The ${ordinal(place)} highest critics’ score of ${total}` },
];

export function FilmPage() {
  const { filmId = "" } = useParams();
  const { status, artwork, filmById } = useCatalog();
  const films = status.catalog.films;
  const film = filmById(filmId);

  const neighbours = useMemo(() => {
    const byTitle = sortFilms(films, "title", "asc", "merge");
    const index = byTitle.findIndex((candidate) => candidate.id === filmId);
    return { previous: byTitle[index - 1] as Film | undefined, next: byTitle[index + 1] as Film | undefined };
  }, [films, filmId]);

  const standings = useMemo(() => STANDINGS.map(({ key, describe }) => {
    const order = sortFilms(films, key, key === "releaseYear" ? "asc" : "desc", "merge");
    const place = order.findIndex((candidate) => candidate.id === filmId) + 1;
    return { key, text: place ? describe(place, order.length) : "" };
  }), [films, filmId]);

  useEffect(() => {
    document.title = film ? `${film.title} · Ghibli Explorer` : "Film · Ghibli Explorer";
    return () => { document.title = "Ghibli Explorer"; };
  }, [film]);

  if (!film) {
    return (
      <div className="page empty-state film-missing">
        {status.state === "loading" ? (
          <p role="status">Looking for this film in the live catalog…</p>
        ) : (
          <>
            <h1>We couldn’t find that film</h1>
            <p>The link may be mistyped, or the film is no longer in the Studio Ghibli API.</p>
            <Link className="button button-primary" to="/">Browse all films</Link>
          </>
        )}
      </div>
    );
  }

  const art = artwork(film);
  return (
    <article className="film-page" aria-labelledby="film-title">
      <div className="film-hero">
        {art.banner && <img className="film-hero-image" src={art.banner} alt="" width="1280" height="720" />}
        <div className="film-hero-veil" />
        <div className="page film-hero-inner">
          <Link className="back-link" to="/#films"><ArrowLeft size={16} aria-hidden="true" /> All films</Link>
          <h1 id="film-title">{film.title}</h1>
        </div>
      </div>
      <div className="page film-layout">
        <dl className="film-facts">
          <div><CalendarDays size={18} aria-hidden="true" /><dt>Released</dt><dd className="tabular">{film.releaseYear}</dd></div>
          <div><Clock3 size={18} aria-hidden="true" /><dt>Running time</dt><dd className="tabular">{formatMinutes(film.durationMinutes)}</dd></div>
          <div><Star size={18} aria-hidden="true" /><dt>Critics’ score</dt><dd className="tabular">{film.rating} / 100</dd></div>
          <div><Clapperboard size={18} aria-hidden="true" /><dt>Director</dt><dd>{film.director}</dd></div>
          <div><UserRound size={18} aria-hidden="true" /><dt>Producer</dt><dd>{film.producer}</dd></div>
        </dl>
        {art.poster && (
          <img key={art.poster} className="film-poster" src={art.poster} alt={`Poster for ${film.title}`}
            width="300" height="450" onError={event => { event.currentTarget.hidden = true; }} />
        )}
        <div className="film-main">
          <p className="film-description">{film.description}</p>
          <section className="film-standing" aria-labelledby="standing-title">
            <h2 id="standing-title">Where it stands</h2>
            <ul>
              {standings.map(({ key, text }) => text && <li key={key}><Trophy size={18} aria-hidden="true" />{text}</li>)}
            </ul>
            <p className="film-standing-note"><Sparkles size={14} aria-hidden="true" /> Ranked with this project’s merge sort. <Link to={`/sorting-lab?algorithm=merge&key=durationMinutes&size=${Math.min(films.length, 32)}`}>Explore merge sort</Link></p>
          </section>
        </div>
      </div>
      <nav className="page film-neighbours" aria-label="Neighbouring films, by title">
        {neighbours.previous ? <Link to={`/films/${neighbours.previous.id}`} rel="prev">
          <img src={artwork(neighbours.previous).banner} alt="" loading="lazy" />
          <span><ArrowLeft size={14} aria-hidden="true" />Before, by title</span>{neighbours.previous.title}</Link> : <span />}
        {neighbours.next && <Link to={`/films/${neighbours.next.id}`} rel="next" className="is-next">
          <img src={artwork(neighbours.next).banner} alt="" loading="lazy" />
          <span>After, by title<ArrowRight size={14} aria-hidden="true" /></span>{neighbours.next.title}</Link>}
      </nav>
    </article>
  );
}
