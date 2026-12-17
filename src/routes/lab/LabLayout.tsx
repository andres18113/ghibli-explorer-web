import "../../lab/lab.css";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router";
import { ArrowUpDown, Search } from "lucide-react";

export function LabLayout() {
  const { search, pathname } = useLocation();
  const inSearch = pathname.replace(/\/+$/, "").toLowerCase() === "/sorting-lab/search";
  const [sortParams, setSortParams] = useState("");
  const [searchParams, setSearchParams] = useState("");

  useEffect(() => {
    document.title = inSearch ? "Find a film · Ghibli Explorer" : "Sorting Lab · Ghibli Explorer";
    return () => { document.title = "Ghibli Explorer"; };
  }, [inSearch]);

  useEffect(() => {
    if (inSearch) setSearchParams(search);
    else if (pathname.replace(/\/+$/, "").toLowerCase() === "/sorting-lab") setSortParams(search);
  }, [inSearch, pathname, search]);

  const tasks = (
    <nav className="lab-tabs" aria-label="Sorting Lab tasks">
      <NavLink className="lab-tab" to={{ pathname: "/sorting-lab", search: inSearch ? sortParams : search }} end>
        <ArrowUpDown size={18} aria-hidden="true" />Sort the films
      </NavLink>
      <NavLink className="lab-tab" to={{ pathname: "/sorting-lab/search", search: inSearch ? search : searchParams }}>
        <Search size={18} aria-hidden="true" />Find a film
      </NavLink>
    </nav>
  );

  return (
    <div className="lab">
      {inSearch && <div className="page search-nav">{tasks}</div>}
      <Outlet context={searchParams} />
    </div>
  );
}
