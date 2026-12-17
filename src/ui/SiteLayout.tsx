import { useEffect } from "react";
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useRouteError } from "react-router";
import { useCatalog } from "../data/CatalogProvider";
import { ArrowUp, ArrowUpRight, Clapperboard, FlaskConical } from "lucide-react";

function ApiStatus() {
  const { status, retry } = useCatalog();
  const text = {
    loading: "Connecting to the API",
    ready: status.catalog.source === "cache" ? "Session cache" : "Live catalog",
    fallback: "Offline catalog",
  }[status.state];
  return (
    <p className="api-status" role="status" title={status.state === "fallback" ? status.error : undefined}>
      <span className="status-dot" data-state={status.state} aria-hidden="true" />
      <span>{text}</span>
      {status.state === "fallback" && <button type="button" onClick={retry}>Try again</button>}
    </p>
  );
}

function RouteError() {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : "Something went wrong while opening this page.";
  return (
    <div className="page empty-state">
      <h1>This page didn’t load</h1>
      <p>{message}</p>
      <Link className="button button-primary" to="/">Go to the films</Link>
    </div>
  );
}

export function SiteLayout({ error = false }: { error?: boolean }) {
  const { pathname } = useLocation();
  useEffect(() => {
    // Move focus to the page on navigation so screen reader users land on the new content.
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <Link className="brand" to="/" aria-label="Ghibli Explorer, home">
          <img src={`${import.meta.env.BASE_URL}director-cat.png`} alt="" width="44" height="44" />
          <span>Ghibli Explorer</span>
        </Link>
        <nav className="site-nav" aria-label="Main">
          <NavLink to="/" end><Clapperboard size={17} aria-hidden="true" />Films</NavLink>
          <NavLink to="/sorting-lab"><FlaskConical size={17} aria-hidden="true" />Sorting Lab</NavLink>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        {error ? <RouteError /> : <Outlet />}
      </main>
      <footer className="site-footer">
        <div className="page credits">
          <div className="credit-title">
            <img className="credit-kittens" src={`${import.meta.env.BASE_URL}cinema-kittens.webp`} alt="" width="164" height="82" loading="lazy" />
            <div>
              <strong>Ghibli Explorer</strong>
              <p>Film images © Studio Ghibli. For educational use.</p>
            </div>
          </div>
          <div className="credit-source">
            <a href="https://ghibliapi.vercel.app">Studio Ghibli API <ArrowUpRight size={14} aria-hidden="true" /></a>
            <ApiStatus />
          </div>
          <a className="to-top" href="#main" aria-label="Back to top" title="Back to top">
            <ArrowUp size={19} aria-hidden="true" />
          </a>
        </div>
      </footer>
      <ScrollRestoration />
    </>
  );
}
