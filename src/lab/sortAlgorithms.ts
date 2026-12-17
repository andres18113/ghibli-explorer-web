import type { SortAlgorithmId } from "../domain";

export const SORT_ALGORITHMS: readonly SortAlgorithmId[] = ["bubble", "insertion", "merge", "quick"];

function isAlgorithm(value: string): value is SortAlgorithmId {
  return SORT_ALGORITHMS.some((id) => id === value);
}

export function readComparison(value: string | null, main: SortAlgorithmId): SortAlgorithmId[] {
  const ids = new Set(value?.split(","));
  return [...ids].filter(isAlgorithm).filter((id) => id !== main);
}
