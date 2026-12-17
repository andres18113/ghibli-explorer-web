import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Film } from "../domain";
import { catalogArtwork, loadCatalog, snapshotCatalog } from "./catalog";
import type { CatalogStatus, FilmArtwork } from "./types";

interface CatalogContextValue {
  status: CatalogStatus;
  retry(): void;
  artwork(film: Film): FilmArtwork;
  filmById(id: string): Film | undefined;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<CatalogStatus>({ state: "loading", catalog: snapshotCatalog });
  const currentRequest = useRef<AbortController | null>(null);

  const requestCatalog = useCallback((forceRefresh: boolean) => {
    currentRequest.current?.abort();
    const controller = new AbortController();
    currentRequest.current = controller;
    setStatus(({ catalog }) => ({ state: "loading", catalog }));

    void loadCatalog({ signal: controller.signal, forceRefresh }).then(
      (nextStatus) => {
        if (!controller.signal.aborted) setStatus(nextStatus);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setStatus({
          state: "fallback",
          catalog: snapshotCatalog,
          error: error instanceof Error ? error.message : String(error),
        });
      },
    );
  }, []);

  useEffect(() => {
    requestCatalog(false);
    return () => currentRequest.current?.abort();
  }, [requestCatalog]);

  const value: CatalogContextValue = {
    status,
    retry: () => requestCatalog(true),
    artwork: (film) => catalogArtwork(status.catalog, film),
    filmById: (id) => status.catalog.films.find((film) => film.id === id),
  };
  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const value = useContext(CatalogContext);
  if (!value) throw new Error("useCatalog must be used within a CatalogProvider.");
  return value;
}
