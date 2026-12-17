import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { catalogArtwork, filmArtwork, loadCatalog, snapshotCatalog } from "../src/data/catalog";
import { fetchFilms } from "../src/data/ghibliApi";

const film = {
  id: "new-film",
  title: "A New Film",
  release_date: "2025",
  running_time: "90",
  rt_score: "95",
  movie_banner: "https://image.tmdb.org/t/p/banner.jpg",
  image: "https://image.tmdb.org/t/p/poster.jpg",
};
const fetchMock = vi.fn<typeof fetch>();
const storage = new Map<string, string>();

beforeEach(() => {
  fetchMock.mockReset();
  storage.clear();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T12:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("fetchFilms", () => {
  it("requests JSON from the configured URL with trailing slashes removed", async () => {
    vi.stubEnv("VITE_GHIBLI_API_BASE_URL", "https://example.test/api///");
    fetchMock.mockResolvedValueOnce(Response.json([film]));
    expect(await fetchFilms()).toEqual([film]);
    expect(fetchMock).toHaveBeenCalledWith("https://example.test/api/films", expect.objectContaining({ method: "GET" }));
  });

  it("aborts after eight seconds", async () => {
    fetchMock.mockImplementationOnce((_url, options) => new Promise((_resolve, reject) => {
      const signal = options?.signal;
      signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
    }));

    const check = expect(fetchFilms()).rejects.toThrow("The Studio Ghibli API did not respond within 8 seconds.");
    await vi.advanceTimersByTimeAsync(8000);
    await check;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries 5xx once after a delay and returns JSON on recovery", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(Response.json([film]));
    const result = fetchFilms();
    await vi.advanceTimersByTimeAsync(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.runAllTimersAsync();
    expect(await result).toEqual([film]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries a network error once and describes the final HTTP error", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Network error")).mockResolvedValueOnce(new Response(null, { status: 503 }));
    const check = expect(fetchFilms()).rejects.toThrow("The Studio Ghibli API returned 503.");
    await vi.runAllTimersAsync();
    await check;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("cancels retry backoff when the caller aborts", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 503 }));
    const controller = new AbortController();
    const check = expect(fetchFilms({ signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(0);
    controller.abort();
    await check;
    await vi.runAllTimersAsync();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reports a client error or invalid JSON without retrying", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
    await expect(fetchFilms()).rejects.toThrow("The Studio Ghibli API returned 404.");
    fetchMock.mockResolvedValueOnce(new Response("<html>broken response</html>"));
    await expect(fetchFilms()).rejects.toThrow("The Studio Ghibli API returned invalid JSON.");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("loadCatalog", () => {
  it("validates records and restores fresh cache entries with their artwork", async () => {
    fetchMock.mockResolvedValueOnce(Response.json([null, { ...film, id: " new-film " }]));
    const live = await loadCatalog();
    expect(live).toMatchObject({
      state: "ready",
      catalog: { source: "live", report: { received: 2, accepted: 1 } },
    });

    const cached = await loadCatalog();
    expect(cached).toMatchObject({
      state: "ready",
      catalog: { source: "cache", fetchedAt: live.catalog.fetchedAt },
    });
    expect(catalogArtwork(cached.catalog, cached.catalog.films[0])).toEqual({
      banner: film.movie_banner,
      poster: film.image,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("refreshes a cache entry at the one-hour expiry", async () => {
    fetchMock.mockResolvedValueOnce(Response.json([film]));
    await loadCatalog();
    vi.setSystemTime(Date.now() + 60 * 60 * 1000);
    fetchMock.mockResolvedValueOnce(Response.json([{ ...film, title: "Updated" }]));
    const refreshed = await loadCatalog();
    expect(refreshed.catalog.source).toBe("live");
    expect(refreshed.catalog.films[0].title).toBe("Updated");
  });

  it("recovers from corrupt storage and allows a manual refresh", async () => {
    fetchMock.mockImplementation(async () => Response.json([film]));
    await loadCatalog();
    const [key] = storage.keys();
    storage.set(key, "{bad json");
    expect((await loadCatalog()).catalog.source).toBe("live");
    expect((await loadCatalog({ forceRefresh: true })).catalog.source).toBe("live");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("shows live data when storage reads and writes throw", async () => {
    const denied = () => { throw new Error("Storage unavailable"); };
    vi.stubGlobal("sessionStorage", { getItem: denied, setItem: denied });
    fetchMock.mockResolvedValueOnce(Response.json([film]));
    expect((await loadCatalog()).catalog.source).toBe("live");
  });

  it.each([{ raw: {} }, { raw: [] }, { raw: [null] }])("falls back to the bundled snapshot for an invalid payload %#", async ({ raw }) => {
    fetchMock.mockResolvedValueOnce(Response.json(raw));
    const status = await loadCatalog();
    expect(status).toMatchObject({ state: "fallback", error: expect.stringMatching(/film payload/) });
    expect(status.catalog).toBe(snapshotCatalog);
    expect(storage.size).toBe(0);
  });

  it("reports an API failure alongside the snapshot", async () => {
    fetchMock.mockImplementation(async () => new Response(null, { status: 503 }));
    const result = loadCatalog();
    await vi.runAllTimersAsync();
    expect(await result).toEqual({
      state: "fallback",
      catalog: snapshotCatalog,
      error: "The Studio Ghibli API returned 503.",
    });
  });

  it("prefers bundled banners and accepts artwork only from the HTTPS TMDB origin", () => {
    const bundled = snapshotCatalog.films[0];
    expect(catalogArtwork(snapshotCatalog, bundled)).toMatchObject({
      banner: `/films/${bundled.id}.webp`,
      poster: expect.stringMatching(/^https:\/\/image\.tmdb\.org\//),
    });

    const unbundled = { ...bundled, id: film.id };
    const unsafe = new Map([[film.id, {
      image: "http://image.tmdb.org/t/p/poster.jpg",
      movie_banner: "https://image.tmdb.org.example.com/banner.jpg",
    }]]);
    expect(filmArtwork(unbundled, unsafe)).toEqual({ banner: undefined, poster: undefined });
  });
});
