import { matchRoutes } from "react-router";
import { expect, it } from "vitest";
import { routes } from "../src/routes/routes";

it.each([
  ["/", true, undefined],
  ["/films/example-id", undefined, "films/:filmId"],
  ["/sorting-lab", true, undefined],
  ["/sorting-lab/search", undefined, "search"],
  ["/sorting-lab/race", undefined, "race"],
  ["/unknown", undefined, "*"],
] as const)("matches the route for %s", (pathname, index, path) => {
  const matches = matchRoutes(routes, pathname);
  expect(matches?.at(-1)?.route.index).toBe(index);
  expect(matches?.at(-1)?.route.path).toBe(path);

  if (pathname.startsWith("/sorting-lab")) {
    expect(matches?.at(-2)?.route.path).toBe("sorting-lab");
  }
});

it("reads the film ID from a direct URL", () => {
  expect(matchRoutes(routes, "/films/example-id")?.at(-1)?.params.filmId).toBe("example-id");
});
