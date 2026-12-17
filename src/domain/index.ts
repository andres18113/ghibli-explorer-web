export * from "./types";
export * from "./trace-types";
export { compareText, createFilmComparator } from "./compare";
export { validateAndNormalize } from "./normalize";
export { makeDataset, parseCustomValues } from "./dataset";
export { bubbleSort, insertionSort, mergeSort, quickSort, sortFilms, traceSort } from "./sorting";
export type { NormalizationReport } from "./normalize";
export type { SortTrace as LegacySortTrace } from "./types";
export type { SortTrace } from "./trace-types";
