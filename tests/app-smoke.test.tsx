// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CatalogProvider } from "../src/data/CatalogProvider";
import { routes } from "../src/routes/routes";

beforeAll(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  // jsdom lacks layout APIs the lab uses for measuring and scrolling.
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView = () => {};
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement["getContext"];
  Element.prototype.getBoundingClientRect = function () {
    return { width: 960, height: 400, top: 0, left: 0, right: 960, bottom: 400, x: 0, y: 0, toJSON() {} } as DOMRect;
  };
  // The API is unreachable in tests, so the app must fall back to the bundled snapshot.
  vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("Network unavailable in tests"))));
});

afterEach(() => cleanup());

function renderAt(...initialEntries: string[]) {
  const router = createMemoryRouter(routes, { initialEntries });
  render(<CatalogProvider><RouterProvider router={router} /></CatalogProvider>);
  return router;
}

describe("application routes", () => {
  it("renders the collection ordered by the chosen algorithm", async () => {
    renderAt("/?key=durationMinutes&dir=asc&algo=quick");
    expect(await screen.findByRole("heading", { level: 1, name: /Ghibli films/i })).toBeTruthy();
    const grid = screen.getByRole("list", { name: /films in sorted order/i });
    expect(within(grid).getAllByRole("listitem").length).toBeGreaterThan(10);
    expect(screen.getByText(/Quick sort made \d+ comparisons/i)).toBeTruthy();
  });

  it("filters by a title fragment with linear search and explains the cost", async () => {
    const router = renderAt("/");
    fireEvent.change(await screen.findByRole("searchbox"), { target: { value: "castle" } });
    expect(await screen.findByText(/Linear search read all \d+ titles and found (one film|\d+ films)/i)).toBeTruthy();
    const list = screen.getByRole("list", { name: /films in sorted order/i });
    // Nonmatching cards remain mounted until their exit animation finishes.
    await waitFor(() => expect(list.children).toHaveLength(2));
    const items = within(list).getAllByRole("listitem");
    for (const item of items) expect(item.textContent?.toLowerCase()).toContain("castle");
    expect(screen.getByRole("link", { name: "Watch the search" }).getAttribute("href")).toBe("/sorting-lab/search?q=castle");
    expect(new URLSearchParams(router.state.location.search).get("q")).toBe("castle");
    fireEvent.click(within(list).getByRole("link", { name: /Castle in the Sky/ }));
    expect(await screen.findByRole("heading", { level: 1, name: "Castle in the Sky" })).toBeTruthy();
  });

  it("sorts from the column headers and flips direction on a second press", async () => {
    const router = renderAt("/?key=releaseYear");
    const byScore = await screen.findByRole("button", { name: /sort by score/i });
    await act(async () => { fireEvent.click(byScore); });
    expect(byScore.getAttribute("aria-pressed")).toBe("true");
    const scores = () => Array.from(document.querySelectorAll(".card-fact-rating .tabular")).map((cell) => Number(cell.textContent));
    const ascending = scores();
    expect(ascending).toHaveLength(22);
    expect(ascending).toEqual([...ascending].sort((a, b) => a - b));
    await act(async () => { fireEvent.click(byScore); });
    const descending = scores();
    expect(descending).toEqual([...ascending].reverse());
    expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toMatchObject({
      key: "rating", dir: "desc",
    });
    expect(screen.getAllByText(/highest first/i).length).toBeGreaterThan(0);
  });

  it("opens a film page by direct URL and reports unknown ids", async () => {
    renderAt("/films/2baf70d1-42bb-4437-b551-e5fed5a87abe");
    expect(await screen.findByRole("heading", { level: 1, name: "Castle in the Sky" })).toBeTruthy();
    cleanup();
    renderAt("/films/not-a-film");
    expect(await screen.findByText(/couldn’t find that film/i, {}, { timeout: 3000 })).toBeTruthy();
  });

  it.each(["bubble", "insertion", "merge", "quick"])("guides a %s sort through a comparison and the result", async algorithm => {
    renderAt(`/sorting-lab?algorithm=${algorithm}&size=8&shape=reversed`);
    fireEvent.click(await screen.findByRole("button", { name: /Step guide & code/ }));
    const guide = within(await screen.findByRole("region", { name: "Step guide" }));
    const next = guide.getByRole("button", { name: "Next comparison" });
    fireEvent.click(next);
    expect(guide.getByText(/^[<=>]$/)).toBeTruthy();
    const timeline = screen.getByRole("slider", { name: "Step timeline" }) as HTMLInputElement;
    const before = Number(timeline.value);
    fireEvent.click(guide.getByRole("button", { name: "Next move" }));
    expect(Number(timeline.value)).toBeGreaterThan(before);
    fireEvent.click(guide.getByRole("button", { name: "Result" }));
    expect(guide.getByText("In order!")).toBeTruthy();
    expect(next.hasAttribute("disabled")).toBe(true);
  });

  it("updates the narration as the walkthrough advances and the setup changes", async () => {
    renderAt("/sorting-lab?algorithm=bubble&size=8&shape=reversed");
    expect(await screen.findByRole("button", { name: "Play" })).toBeTruthy();
    expect(screen.getByText("Ready")).toBeTruthy();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByRole("region", { name: "Step guide" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Speed" })).toBeNull();
    expect(document.querySelector(".narration")?.getAttribute("aria-live")).toBe("polite");

    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(document.querySelector(".narration p")?.textContent).toMatch(/pass 1/i);
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(document.querySelector(".narration p")?.textContent).toMatch(/compare/i);
    fireEvent.click(screen.getByRole("button", { name: /Step guide & code/ }));
    expect(document.querySelector('.code-lines li[aria-current="step"]')).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Playback options" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to the start" }));
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));

    const sortBy = screen.getByRole("button", { name: /^Sort by/ });
    fireEvent.click(sortBy);
    const setup = within(screen.getByRole("group", { name: "Sort by" }));
    const title = setup.getByRole("button", { name: "Title" });
    title.focus();
    fireEvent.click(title);
    expect(document.activeElement).toBe(sortBy);
    expect(screen.getByText(/films by title/)).toBeTruthy();
    fireEvent.keyDown(sortBy, { key: "ArrowRight" });
    expect(screen.getByText("Ready")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    screen.getByRole("button", { name: "Play" }).focus();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.queryByText("Ready")).toBeNull();
  });

  it("wraps algorithm radio focus and uses the four playback speeds", async () => {
    renderAt("/sorting-lab?algorithm=bubble");
    fireEvent.click(await screen.findByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: /^Algorithm / }));
    const group = await screen.findByRole("radiogroup", { name: "Sorting algorithm" });
    const bubble = within(group).getByRole("radio", { name: "Bubble sort", checked: true });
    const quick = within(group).getByRole("radio", { name: "Quick sort", checked: false });
    bubble.focus();
    fireEvent.keyDown(bubble, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(quick);
    expect(quick.getAttribute("aria-checked")).toBe("true");
    expect(quick.tabIndex).toBe(0);
    expect(bubble.tabIndex).toBe(-1);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    screen.getByRole("button", { name: "Play" }).focus();
    expect((screen.getByRole("slider", { name: "Step timeline" }) as HTMLInputElement).value).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: /Step guide & code/ }));
    expect(within(screen.getByRole("list", { name: "Shelf key" })).getByText("Pivot")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Playback options" }));
    const speed = within(screen.getByRole("group", { name: "Speed" }));
    expect(speed.getByRole("button", { name: "Normal", pressed: true }).title).toBe("2 steps per second");
    fireEvent.keyDown(window, { key: "+", shiftKey: true });
    expect(speed.getByRole("button", { name: "Fast", pressed: true })).toBeTruthy();
    fireEvent.keyDown(window, { key: "=" });
    expect(speed.getByRole("button", { name: "Very fast", pressed: true })).toBeTruthy();
    fireEvent.keyDown(window, { key: "-" });
    expect(speed.getByRole("button", { name: "Fast", pressed: true })).toBeTruthy();
  });

  it("replaces the retired race URL and maps the legacy algorithm list", async () => {
    const router = renderAt("/", "/sorting-lab/race?size=8&algorithms=quick,merge,bubble&shape=reversed#comparison");
    fireEvent.click(await screen.findByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByRole("button", { name: /^Algorithm / }));
    expect(await screen.findByRole("radio", { name: "Quick sort", checked: true })).toBeTruthy();
    expect(router.state.historyAction).toBe("REPLACE");
    expect(router.state.location.pathname).toBe("/sorting-lab");
    expect(router.state.location.hash).toBe("#comparison");
    expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toEqual({
      size: "8", shape: "reversed", algorithm: "quick", compare: "merge,bubble",
    });
    expect(screen.getByRole("button", { name: "Merge sort", pressed: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bubble sort", pressed: true })).toBeTruthy();
    await act(async () => { await router.navigate(-1); });
    expect(router.state.location.pathname).toBe("/");
  });

  it("drives all comparison lanes with one clock and clamps finished lanes", async () => {
    const router = renderAt("/sorting-lab?algorithm=bubble&size=8&shape=sorted");
    fireEvent.click(await screen.findByRole("button", { name: "Next step" }));
    const demo = screen.getByRole("slider", { name: "Step timeline" }) as HTMLInputElement;
    fireEvent.click(screen.getByRole("tab", { name: "Race" }));
    const comparison = await screen.findByRole("tabpanel", { name: "Race on the same films" });
    const mergeChip = within(comparison).getByRole("button", { name: "Merge sort", pressed: true });
    expect(within(comparison).getByRole("button", { name: "Start race" })).toBeTruthy();
    expect(new URLSearchParams(router.state.location.search).get("compare")).toBe("merge");
    const lanes = within(comparison).getAllByRole("listitem");
    expect(lanes.map((lane) => within(lane).getByRole("heading").textContent)).toEqual(["Bubble sort", "Merge sort"]);
    const bubble = within(lanes[0]).getByRole("progressbar") as HTMLProgressElement;
    const merge = within(lanes[1]).getByRole("progressbar") as HTMLProgressElement;
    const timeline = screen.getByRole("slider", { name: "Race timeline" }) as HTMLInputElement;
    expect(timeline.value).toBe("0");
    expect(demo.value).toBe("1");
    expect(Number(demo.max)).toBe(bubble.max);
    expect(Number(timeline.max)).toBe(merge.max);
    expect(bubble.max).toBeLessThan(merge.max);

    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect([bubble.value, merge.value, Number(timeline.value)]).toEqual([1, 1, 1]);
    fireEvent.change(timeline, { target: { value: String(bubble.max) } });
    expect(within(lanes[0]).getByText("Finished 1st")).toBeTruthy();
    const bubbleCounts = within(lanes[0]).getByText(/comparisons \/ \d+ writes/).textContent;
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(bubble.value).toBe(bubble.max);
    fireEvent.click(screen.getByRole("tab", { name: "Walkthrough" }));
    expect(demo.value).toBe("1");
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(demo.value).toBe("2");
    fireEvent.click(screen.getByRole("tab", { name: "Race" }));
    expect(merge.value).toBe(bubble.max + 1);
    expect(within(lanes[0]).getByText(/comparisons \/ \d+ writes/).textContent).toBe(bubbleCounts);
    expect(within(comparison).queryByRole("table")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Playback options" }));
    fireEvent.click(screen.getByRole("button", { name: "Jump to the end" }));
    expect(within(lanes[1]).getByText("Finished 2nd")).toBeTruthy();
    const results = within(comparison).getByRole("table", { name: "Total work for n = 8" });
    expect(within(results).getByRole("columnheader", { name: "Swaps" })).toBeTruthy();
    expect(within(comparison).getByText(/Bubble sort won/)).toBeTruthy();
    fireEvent.click(mergeChip);
    expect(within(comparison).queryByRole("progressbar")).toBeNull();
    expect(new URLSearchParams(router.state.location.search).has("compare")).toBe(false);
  });

  it("keeps each task's query and never renders custom values or native selects", async () => {
    const router = renderAt("/sorting-lab?size=8&source=custom&values=1,2,3&direction=desc");
    fireEvent.click(await screen.findByRole("button", { name: "Settings" }));
    const setup = await screen.findByRole("region", { name: "The films on the shelf" });
    expect(screen.queryByText("My own values")).toBeNull();
    expect(screen.queryByRole("group", { name: "Direction" })).toBeNull();
    expect(document.querySelector(".lab textarea, .lab select")).toBeNull();
    expect(screen.getByText(/8 films by/)).toBeTruthy();
    fireEvent.click(within(setup).getByRole("button", { name: "Shuffle again" }));
    expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toEqual({ size: "8", seed: "8" });

    const tasks = () => within(screen.getByRole("navigation", { name: "Sorting Lab tasks" }));
    fireEvent.click(tasks().getByRole("link", { name: /^Find a film/ }));
    await screen.findByRole("searchbox");
    expect(screen.queryByRole("slider")).toBeNull();
    expect(tasks().getByRole("link", { name: /^Sort the films/ }).getAttribute("aria-current")).toBeNull();
    expect(tasks().getByRole("link", { name: /^Find a film/ }).getAttribute("aria-current")).toBe("page");
    expect(router.state.location.search).toBe("");
    expect(document.querySelector(".lab select")).toBeNull();
    expect(screen.getByRole("searchbox")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Castle" }));
    expect(screen.getByRole("heading", { name: /Searching for .*Castle/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    expect(document.querySelector(".film-index")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Binary search" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Why the counts differ" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Show steps" })).toBeNull();
    expect(screen.getByText(/Partial titles count/)).toBeTruthy();
    expect(screen.getByText(/Full title required/)).toBeTruthy();
    expect(screen.getByText(/Rule out this film and all later titles/)).toBeTruthy();
    expect(screen.getByText("3 films left")).toBeTruthy();
    expect(screen.getByText("7 films left")).toBeTruthy();

    fireEvent.click(tasks().getByRole("link", { name: /^Sort the films/ }));
    await screen.findByRole("button", { name: "Settings" });
    expect(router.state.location.search).toBe("?size=8&seed=8");
    fireEvent.click(tasks().getByRole("link", { name: /^Find a film/ }));
    await screen.findByRole("searchbox");
    expect(router.state.location.search).toBe("?q=Castle");
  });

  it("moves each pointer with its trace and restores the previous range when stepping back", async () => {
    renderAt("/sorting-lab/search?q=Spirited+Away");
    const next = await screen.findByRole("button", { name: "Next step" });
    const linear = screen.getByRole("list", { name: "Films in catalog order" });
    const binary = screen.getByRole("list", { name: "Films in alphabetical order" });
    expect(linear.children).toHaveLength(8);
    expect(binary.children).toHaveLength(8);
    expect(screen.getByText("Low 1")).toBeTruthy();
    expect(screen.getByText("Mid 4")).toBeTruthy();
    expect(screen.getByText("High 8")).toBeTruthy();
    fireEvent.click(next);
    fireEvent.click(next);
    expect(screen.getByText("Current 2")).toBeTruthy();
    expect(screen.getByText("Low 5")).toBeTruthy();
    expect(screen.getByText("Mid 6")).toBeTruthy();
    expect(binary.querySelectorAll('[data-state="discarded"]')).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: "Previous step" }));
    expect(screen.getByText("Mid 4")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "All 22" }));
    expect(binary.children).toHaveLength(22);
    expect(screen.getByText("High 22")).toBeTruthy();
    expect(screen.getByText("Current 1")).toBeTruthy();
  });

  it("links partial matches only from linear search and exact matches from both panels", async () => {
    renderAt("/sorting-lab/search?q=castle");
    fireEvent.click(await screen.findByRole("button", { name: "Playback options" }));
    fireEvent.click(screen.getByRole("button", { name: "Jump to the end" }));
    const linear = within(screen.getByRole("region", { name: "Linear search" }));
    const binary = within(screen.getByRole("region", { name: "Binary search" }));
    expect(linear.getAllByRole("link").length).toBeGreaterThan(1);
    expect(binary.queryByRole("link")).toBeNull();
    expect(binary.getByText("Title not found")).toBeTruthy();
    expect(binary.getByText(/Binary search needs a full title/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Examples" }));
    fireEvent.click(screen.getByRole("button", { name: "Ponyo" }));
    fireEvent.click(screen.getByRole("button", { name: "Jump to the end" }));
    expect(linear.getByRole("link", { name: "Ponyo" }).getAttribute("href"))
      .toBe(binary.getByRole("link", { name: "Ponyo" }).getAttribute("href"));
  });

  it("clears the draft and restores it when the current search is selected again", async () => {
    renderAt("/sorting-lab/search?q=Ponyo");
    const input = await screen.findByRole("searchbox") as HTMLInputElement;
    fireEvent.click(screen.getByRole("button", { name: "Clear title" }));
    expect(input.value).toBe("");
    expect(document.activeElement).toBe(input);
    fireEvent.click(screen.getByRole("button", { name: "Ponyo" }));
    expect(input.value).toBe("Ponyo");
  });

  it("runs a fresh title immediately after clearing a previous search", async () => {
    renderAt("/sorting-lab/search?q=castle");
    const input = await screen.findByRole("searchbox") as HTMLInputElement;
    fireEvent.click(screen.getByRole("button", { name: "Clear title" }));
    fireEvent.change(input, { target: { value: "The Tale of the Princess Kaguya" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await screen.findByRole("button", { name: "Pause" });
    expect(input.value).toBe("The Tale of the Princess Kaguya");
  });

  it("uses one shelf for merge sort and lets the chart change size and algorithm", async () => {
    renderAt("/sorting-lab?algorithm=merge&size=8");
    fireEvent.click(await screen.findByRole("button", { name: "Step guide & code" }));
    fireEvent.click(screen.getByRole("button", { name: "Next comparison" }));
    expect(document.querySelector(".shelf-aux")).toBeNull();
    expect(document.querySelectorAll(".stage .shelf")).toHaveLength(1);
    fireEvent.click(screen.getByRole("tab", { name: "Complexity" }));
    fireEvent.click(screen.getByRole("button", { name: /16 films, .* comparisons/ }));
    expect(screen.getByText("Same 16 films")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Quick sort/ }));
    expect(screen.getByRole("heading", { name: "Quick sort" })).toBeTruthy();
  });

  it("shows a friendly page for unknown addresses", async () => {
    renderAt("/no/such/page");
    expect(await screen.findByRole("heading", { name: /lost in the clouds/i })).toBeTruthy();
  });
});
