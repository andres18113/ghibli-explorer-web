import { traceDatasetSort } from "./sort-trace";
import { traceSort as traceFilmSort } from "./sorting";
import type { Dataset, SortAlgorithmId, SortTrace } from "./trace-types";
import type { Film, SortAlgorithmName, SortDirection, SortKey, SortTrace as LegacySortTrace } from "./types";

export * from "./types";
export * from "./trace-types";
export { ALGORITHMS, SEARCHES } from "./algorithm-info";
export { compareText, createFilmComparator } from "./compare";
export { validateAndNormalize } from "./normalize";
export { makeDataset, parseCustomValues } from "./dataset";
export { bubbleSort, insertionSort, mergeSort, quickSort, sortFilms } from "./sorting";
export { binarySearch, buildTitleIndex, linearSearch } from "./search";
export type { TitleIndexEntry } from "./search";
export { traceSearch } from "./search-trace";
export type { NormalizationReport } from "./normalize";
export type { SortTrace as LegacySortTrace } from "./types";
export type { SortTrace } from "./trace-types";

export function traceSort(algorithm: SortAlgorithmId, dataset: Dataset, direction?: SortDirection): SortTrace;
export function traceSort(
  films: Film[], algorithm: SortAlgorithmName, key: SortKey, direction: SortDirection,
): LegacySortTrace;
export function traceSort(
  ...args: Parameters<typeof traceDatasetSort> | Parameters<typeof traceFilmSort>
): SortTrace | LegacySortTrace {
  if (args.length === 4) {
    return traceFilmSort(...args);
  }
  return traceDatasetSort(...args);
}
