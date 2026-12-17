import { useMemo } from "react";
import { useSearchParams } from "react-router";
import { makeDataset } from "../domain";
import { useCatalog } from "../data/CatalogProvider";
import { readInt, readParam } from "../ui/params";

export const KEYS = [
  { value: "durationMinutes", label: "Running time" },
  { value: "releaseYear", label: "Year" },
  { value: "rating", label: "Critics' score" },
  { value: "title", label: "Title" },
] as const;

export const SIZES = ["8", "12", "16", "22"] as const;

export const SHAPES = [
  { value: "shuffled", label: "Shuffled" },
  { value: "nearlySorted", label: "Nearly sorted" },
  { value: "reversed", label: "Reversed" },
  { value: "sorted", label: "Already sorted" },
] as const;

export function useLabDataset() {
  const { status } = useCatalog();
  const films = status.catalog.films;
  const [params, setParams] = useSearchParams();
  const key = readParam(params, "key", KEYS.map((option) => option.value), "durationMinutes");
  const size = readParam(params, "size", SIZES, "12");
  const shape = readParam(params, "shape", SHAPES.map((option) => option.value), "shuffled");
  const seed = readInt(params, "seed", 1, 9999, 7);

  const dataset = useMemo(
    () => makeDataset(films, { source: "films", key, size: Number(size), shape, seed }),
    [films, key, size, shape, seed],
  );

  function update(changes: Record<string, string | number | null>) {
    const next = new URLSearchParams(params);
    for (const obsolete of ["source", "values", "direction"]) next.delete(obsolete);
    for (const [name, value] of Object.entries(changes)) {
      if (value === null) next.delete(name);
      else next.set(name, String(value));
    }
    setParams(next, { replace: true, preventScrollReset: true });
  }

  return { dataset, key, size, shape, seed, params, update };
}

export type LabDataset = ReturnType<typeof useLabDataset>;
