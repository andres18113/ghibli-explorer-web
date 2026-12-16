import type { RouteObject } from "react-router";
import { SiteLayout } from "../ui/SiteLayout";
import { FilmPage } from "./FilmPage";
import { HomePage } from "./HomePage";
import { NotFoundPage } from "./NotFoundPage";
import { LabLayout } from "./lab/LabLayout";
import { LegacyRaceRedirect } from "./lab/LegacyRaceRedirect";
import { SearchLabPage } from "./lab/SearchLabPage";
import { SortLabPage } from "./lab/SortLabPage";

export const routes: RouteObject[] = [
  {
    element: <SiteLayout />,
    errorElement: <SiteLayout error />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "films/:filmId", element: <FilmPage /> },
      {
        path: "sorting-lab",
        element: <LabLayout />,
        children: [
          { index: true, element: <SortLabPage /> },
          { path: "race", element: <LegacyRaceRedirect /> },
          { path: "search", element: <SearchLabPage /> },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
