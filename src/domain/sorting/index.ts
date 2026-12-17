import {createFilmComparator} from "../compare";
import type {Film, SortAlgorithmName, SortDirection, SortEvent, SortKey, SortStep, SortTrace} from "../types";
import {bubbleSort} from "./bubble";
import {insertionSort} from "./insertion";
import {mergeSort} from "./merge";
import {quickSort} from "./quick";

export {bubbleSort, insertionSort, mergeSort, quickSort};

const sorters = {bubble: bubbleSort, insertion: insertionSort, merge: mergeSort, quick: quickSort};

export function sortFilms(
  films: readonly Film[], key: SortKey, direction: SortDirection, algorithm: SortAlgorithmName,
): Film[];
export function sortFilms(
  films: readonly Film[], algorithm: SortAlgorithmName, key: SortKey, direction: SortDirection,
): Film[];
export function sortFilms(
  films: readonly Film[], second: SortAlgorithmName | SortKey,
  third: SortKey | SortDirection, fourth: SortDirection | SortAlgorithmName,
): Film[] {
  if (third === "asc" || third === "desc") {
    // In the catalog signature, the direction is the third argument.
    return sorters[fourth as SortAlgorithmName](films, createFilmComparator(second as SortKey, third));
  }
  return sorters[second as SortAlgorithmName](films, createFilmComparator(third, fourth as SortDirection));
}

export function traceSort(
  films: Film[], algorithm: SortAlgorithmName, key: SortKey, direction: SortDirection,
): SortTrace {
  const input = films.map(({id}) => id);
  const steps: SortStep[] = [];
  const totals = {comparisons: 0, swaps: 0, writes: 0};
  const sorted = sorters[algorithm](films, createFilmComparator(key, direction), (event, working) => {
    const traceEvent: SortEvent = event.type === "write"
      ? {type: "write", index: event.index, id: event.value.id}
      : event;

    switch (traceEvent.type) {
      case "compare":
        totals.comparisons++;
        break;
      case "swap":
        totals.swaps++;
        totals.writes += 2;
        break;
      case "write":
        totals.writes++;
        break;
    }
    steps.push({event: traceEvent, order: working.map(({id}) => id), ...totals});
  });

  return {algorithm, key, direction, input, steps, output: sorted.map(({id}) => id), totals};
}
