// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { CatalogProvider, useCatalog } from "../src/data/CatalogProvider";

const rawFilm = { id: "live", title: "Live Film", release_date: "2025", running_time: "80", rt_score: "70" };

function Wrapper({ children }: { children: ReactNode }) {
  return createElement(CatalogProvider, { children });
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it("uses snapshot while loading, ignores superseded loads, and aborts on unmount", async () => {
  const requests: { signal: AbortSignal; complete: (response: Response) => void }[] = [];
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockImplementation((_url, options) => new Promise((complete) => {
    requests.push({ signal: options?.signal as AbortSignal, complete });
  })));

  const { result, unmount } = renderHook(useCatalog, { wrapper: Wrapper, reactStrictMode: true });
  expect(result.current.status).toMatchObject({ state: "loading", catalog: { source: "snapshot" } });
  expect(requests[0].signal.aborted).toBe(true);
  const loadingFilm = result.current.status.catalog.films[0];
  expect(result.current.artwork(loadingFilm).banner).toBe(`/films/${loadingFilm.id}.webp`);

  act(() => result.current.retry());
  expect(requests[1].signal.aborted).toBe(true);
  await act(async () => {
    requests[2].complete(Response.json([rawFilm]));
  });
  await act(async () => {
    requests[0].complete(Response.json([{ ...rawFilm, title: "Old Film" }]));
    requests[1].complete(Response.json([{ ...rawFilm, title: "Old Film" }]));
  });
  expect(result.current.status).toMatchObject({ state: "ready", catalog: { source: "live" } });
  expect(result.current.filmById("live")?.title).toBe("Live Film");

  act(() => result.current.retry());
  unmount();
  expect(requests[3].signal.aborted).toBe(true);
  await act(async () => requests[3].complete(Response.json([rawFilm])));
});
