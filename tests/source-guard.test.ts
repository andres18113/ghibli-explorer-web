import { expect, it } from "vitest";

const sources = import.meta.glob<string>("../src/{domain,data}/**/*.{ts,tsx,js,jsx,mts,cts,mjs,cjs}", {
  eager: true,
  query: "?raw",
  import: "default",
});

it("keeps native sorting out of the domain and data layers", () => {
  expect(sources).not.toEqual({});
  const violations = Object.entries(sources)
    .filter(([, source]) => /\.\s*(?:sort|toSorted)\s*\(/u.test(source))
    .map(([path]) => path);
  expect(violations).toEqual([]);
});
