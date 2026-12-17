import { projectFilm } from "./dataset";
import { binarySearch, buildTitleIndex, linearSearch } from "./search";
import type { LabItem, SearchAlgorithmId, SearchFrame, SearchOp, SearchTrace } from "./trace-types";
import type { Film } from "./types";

function traceLinearSearch(films: readonly Film[], query: string): SearchTrace {
  const items = films.map((film) => projectFilm(film, "title"));
  const { steps } = linearSearch(films, query);
  const visited: number[] = [];
  const matches: number[] = [];
  const frames: SearchFrame[] = [];

  function record(op: SearchOp, line: number, narration: string): void {
    frames.push({
      op, visited: visited.slice(), matches: matches.slice(),
      comparisons: visited.length, line, narration,
    });
  }

  record({ kind: "start" }, 0, `Look for “${query}” in the title and original title of each film.`);
  for (const { index, matched } of steps) {
    visited.push(index);
    if (matched) matches.push(index);
    const outcome = matched ? "A title contains the query." : "Neither title contains the query.";
    record({ kind: "check", index, match: matched }, 2, `Check “${items[index].label}”. ${outcome}`);
  }
  if (matches.length > 0) {
    const titleCount = matches.length === 1 ? "1 film" : `${matches.length} films`;
    record({ kind: "found", indices: matches.slice() }, 5, `Finished scanning and found ${titleCount} matching “${query}”.`);
  } else {
    record({ kind: "missing" }, 5, `No film has a title containing “${query}”.`);
  }

  return { algorithm: "linear", query, items, frames, result: matches, comparisons: visited.length };
}

function traceBinarySearch(films: readonly Film[], query: string): SearchTrace {
  const index = buildTitleIndex(films);
  const items: LabItem[] = index.map(({ id, title }) => ({ id, label: title, value: title, display: title, filmId: id }));
  const { steps, foundAt, comparisons } = binarySearch(index, query);
  const visited: number[] = [];
  const frames: SearchFrame[] = [];
  const needle = query.trim();
  let lo = 0;
  let hi = items.length - 1;

  function record(op: SearchOp, line: number, narration: string, mid?: number, matches: number[] = []): void {
    frames.push({
      op, visited: visited.slice(), matches, lo, hi,
      ...(mid !== undefined && { mid }),
      comparisons: visited.length, line, narration,
    });
  }

  record({ kind: "start" }, 0, `Look for the full title “${needle}” in the alphabetically ordered index.`);
  for (const { mid, outcome } of steps) {
    visited.push(mid);
    const title = items[mid].label;
    const result = outcome === "match" ? 0 : outcome === "go-left" ? -1 : 1;
    const conclusion = result === 0 ? `“${needle}” matches “${title}”.`
      : result < 0 ? `“${needle}” comes before “${title}” alphabetically, so discard the middle and right half.`
      : `“${needle}” comes after “${title}” alphabetically, so discard the middle and left half.`;
    record({ kind: "probe", lo, hi, mid, result }, 1, conclusion, mid);
    if (result === 0) break;

    if (result < 0) hi = mid - 1;
    else lo = mid + 1;
    const remaining = lo <= hi
      ? `The search continues from position ${lo + 1} to position ${hi + 1}.`
      : "No positions remain in the search range.";
    record({ kind: "narrow", lo, hi }, result < 0 ? 3 : 4, remaining);
  }

  const result = foundAt < 0 ? [] : [foundAt];
  if (foundAt < 0) {
    record({ kind: "missing" }, 6, `The index has no title matching “${needle}”.`);
  } else {
    record({ kind: "found", indices: [foundAt] }, 2,
      `Found “${items[foundAt].label}” at position ${foundAt + 1} in the title index.`, foundAt, [foundAt]);
  }

  return { algorithm: "binary", query, items, frames, result, comparisons };
}

export function traceSearch(algorithm: SearchAlgorithmId, films: readonly Film[], query: string): SearchTrace {
  return algorithm === "linear" ? traceLinearSearch(films, query) : traceBinarySearch(films, query);
}
