import type { Film, SortKey } from "../domain";

export const formatMinutes = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours} h ${String(rest).padStart(2, "0")} min` : `${rest} min`;
};

/** The value of a film for a sort key, written for people. */
export function filmValue(film: Film, key: SortKey): string {
  switch (key) {
    case "title": return film.title;
    case "releaseYear": return String(film.releaseYear);
    case "durationMinutes": return formatMinutes(film.durationMinutes);
    case "rating": return `${film.rating} / 100`;
  }
}

export const KEY_NOUN: Record<SortKey, string> = {
  title: "Title",
  releaseYear: "Year",
  durationMinutes: "Running time",
  rating: "Critics’ score",
};

export const ordinal = (n: number) => {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return `${n}th`;
  return `${n}${{ 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th"}`;
};
