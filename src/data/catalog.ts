import { validateAndNormalize, type Film } from "../domain";
import snapshot from "./films.snapshot.json";
import { fetchFilms } from "./ghibliApi";
import type { Catalog, CatalogStatus, FilmArtwork } from "./types";

const CACHE_KEY = "ghibli-explorer:catalog:v1";
const CACHE_TTL_MS = 60 * 60 * 1000;
const bundledIds = new Set(snapshot.map(({ id }) => id));

type RawRecord = Record<string, unknown>;
type RawRecords = ReadonlyMap<string, RawRecord>;

const recordsByCatalog = new WeakMap<Catalog, RawRecords>();

interface LoadCatalogOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  forceRefresh?: boolean;
}

function makeCatalog(raw: unknown, source: Catalog["source"], fetchedAt?: string): Catalog {
  if (!Array.isArray(raw)) throw new Error("The film payload must be an array of records.");
  const { films, report } = validateAndNormalize(raw);
  if (films.length === 0) throw new Error("The film payload did not contain any valid films.");

  const rejected = new Set(report.rejected.map(({ index }) => index));
  const records = new Map<string, RawRecord>();
  let filmIndex = 0;
  raw.forEach((record: RawRecord, index) => {
    if (rejected.has(index)) return;
    const { id } = films[filmIndex++];
    if (!records.has(id)) records.set(id, record);
  });

  const catalog: Catalog = { films, report, source, fetchedAt };
  recordsByCatalog.set(catalog, records);
  return catalog;
}

export const snapshotCatalog = makeCatalog(snapshot, "snapshot");

function readCache(): Catalog | undefined {
  try {
    const entry = globalThis.sessionStorage.getItem(CACHE_KEY);
    if (entry === null) return;
    const cached = JSON.parse(entry);
    if (typeof cached?.fetchedAt !== "string") return;
    const age = Date.now() - Date.parse(cached.fetchedAt);
    if (age >= 0 && age < CACHE_TTL_MS) return makeCatalog(cached.raw, "cache", cached.fetchedAt);
  } catch {
    // Storage can be unavailable or contain invalid data.
  }
}

function writeCache(raw: unknown, fetchedAt: string): void {
  try {
    globalThis.sessionStorage.setItem(CACHE_KEY, JSON.stringify({ raw, fetchedAt }));
  } catch {
    // Storage failure should never prevent a live catalog from being shown.
  }
}

export async function loadCatalog({
  signal,
  timeoutMs,
  forceRefresh = false,
}: LoadCatalogOptions = {}): Promise<CatalogStatus> {
  signal?.throwIfAborted();
  const cached = forceRefresh ? undefined : readCache();
  if (cached) return { state: "ready", catalog: cached };

  try {
    const raw = await fetchFilms({ signal, timeoutMs });
    signal?.throwIfAborted();
    const fetchedAt = new Date().toISOString();
    const catalog = makeCatalog(raw, "live", fetchedAt);
    writeCache(raw, fetchedAt);
    return { state: "ready", catalog };
  } catch (error) {
    signal?.throwIfAborted();
    return {
      state: "fallback",
      catalog: snapshotCatalog,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function tmdbUrl(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("https://image.tmdb.org/")) return;
  try {
    const url = new URL(value);
    if (url.origin === "https://image.tmdb.org") return url.href;
  } catch {
    // Ignore malformed artwork URLs.
  }
}

export function filmArtwork(film: Film, rawRecords: RawRecords): FilmArtwork {
  const raw = rawRecords.get(film.id);
  const banner = bundledIds.has(film.id) ? `${import.meta.env.BASE_URL}films/${film.id}.webp` : tmdbUrl(raw?.movie_banner);
  return { banner, poster: tmdbUrl(raw?.image) };
}

export function catalogArtwork(catalog: Catalog, film: Film): FilmArtwork {
  return filmArtwork(film, recordsByCatalog.get(catalog) ?? new Map());
}
