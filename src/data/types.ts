// Integration contract for catalog loading.
import type { Film, NormalizationReport } from "../domain";

export type CatalogSource = "live" | "cache" | "snapshot";

export interface Catalog {
  films: Film[];
  report: NormalizationReport;
  source: CatalogSource;
  /** ISO time the data was fetched from the API (snapshot: the snapshot's capture time if known). */
  fetchedAt?: string;
}

export type CatalogStatus =
  | { state: "loading"; catalog: Catalog } // snapshot shown while the live API is contacted
  | { state: "ready"; catalog: Catalog }
  | { state: "fallback"; catalog: Catalog; error: string }; // API failed; snapshot in use

export interface FilmArtwork {
  /** Wide still (banner), local if bundled, else the API's TMDB URL. */
  banner?: string;
  /** Portrait poster (API image URL). */
  poster?: string;
}
