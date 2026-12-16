import { Link, NavLink, Outlet } from "react-router";

export function SiteLayout({ error = false }: { error?: boolean }) {
  return (
    <>
      <header className="site-header">
        <Link to="/">Ghibli Explorer</Link>
        <nav aria-label="Main navigation">
          <NavLink to="/" end>Films</NavLink>
          <NavLink to="/sorting-lab" end>Sorting Lab</NavLink>
          <NavLink to="/sorting-lab/search">Search Lab</NavLink>
        </nav>
      </header>
      <main>
        {error ? (
          <>
            <h1>Something went wrong</h1>
            <Link to="/">Return to the explorer</Link>
          </>
        ) : <Outlet />}
      </main>
    </>
  );
}
