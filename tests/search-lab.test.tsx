// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogProvider } from "../src/data/CatalogProvider";
import { routes } from "../src/routes/routes";

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 400 })));
});

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

async function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  await act(async () => {
    render(<CatalogProvider><RouterProvider router={router} /></CatalogProvider>);
  });
  return router;
}

function finishSearch() {
  const end = screen.queryByRole("button", { name: "Jump to the end" });
  if (!end) fireEvent.click(screen.getByRole("button", { name: "Playback options" }));
  fireEvent.click(screen.getByRole("button", { name: "Jump to the end" }));
}

describe("search lab route", () => {
  it("preserves each task's query while switching tabs", async () => {
    const router = await renderAt("/sorting-lab?size=8");
    const tasks = () => within(screen.getByRole("navigation", { name: "Sorting Lab tasks" }));
    fireEvent.click(tasks().getByRole("link", { name: "Find a film" }));
    fireEvent.click(screen.getByRole("button", { name: "Castle" }));
    expect(router.state.location.search).toBe("?q=Castle");

    fireEvent.click(tasks().getByRole("link", { name: "Sort the films" }));
    expect(router.state.location.search).toBe("?size=8");
    fireEvent.click(tasks().getByRole("link", { name: "Find a film" }));
    expect(router.state.location.search).toBe("?q=Castle");
  });

  it("restores the previous binary range when stepping back", async () => {
    await renderAt("/sorting-lab/search?q=Spirited+Away");
    const next = screen.getByRole("button", { name: "Next step" });
    expect(screen.getByText("Mid 4")).toBeTruthy();
    fireEvent.click(next);
    fireEvent.click(next);
    expect(screen.getByText("Current 2")).toBeTruthy();
    expect(screen.getByText("Low 5")).toBeTruthy();
    expect(screen.getByText("Mid 6")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Previous step" }));
    expect(screen.getByText("Mid 4")).toBeTruthy();
  });

  it.each([
    ["castle", true, false],
    ["Ponyo", true, true],
    ["missing title", false, false],
  ] as const)("shows the expected result links for %s", async (query, linearHit, binaryHit) => {
    await renderAt(`/sorting-lab/search?q=${encodeURIComponent(query)}`);
    finishSearch();
    const linear = within(screen.getByRole("region", { name: "Linear search" }));
    const binary = within(screen.getByRole("region", { name: "Binary search" }));

    expect(linear.queryAllByRole("link").length > 0).toBe(linearHit);
    expect(binary.queryAllByRole("link").length > 0).toBe(binaryHit);
    if (!linearHit) expect(linear.getByText("Title not found")).toBeTruthy();
    if (!binaryHit) expect(binary.getByText("Title not found")).toBeTruthy();
    if (binaryHit) {
      expect(binary.getByRole("link", { name: query }).getAttribute("href"))
        .toBe(linear.getByRole("link", { name: query }).getAttribute("href"));
    }
  });
});
