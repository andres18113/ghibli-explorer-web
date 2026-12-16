/** Reads a URL search parameter constrained to a set of allowed values. */
export function readParam<T extends string>(params: URLSearchParams, name: string, allowed: readonly T[], fallback: T): T {
  const value = params.get(name);
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

/** Reads an integer URL search parameter clamped to [min, max]. */
export function readInt(params: URLSearchParams, name: string, min: number, max: number, fallback: number): number {
  const value = Number.parseInt(params.get(name) ?? "", 10);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}
