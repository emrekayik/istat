/** Selects records without changing their order or the input table. */
export function filterRows<T>(rows: readonly T[], predicate: (row: T, index: number) => boolean): T[] {
  if (!Array.isArray(rows)) throw new TypeError("filterRows: rows must be an array");
  if (typeof predicate !== "function") throw new TypeError("filterRows: predicate must be a function");
  return rows.filter(predicate);
}

/** Groups records by a field or callback. Keys are converted to strings. */
export function groupBy<T>(rows: readonly T[], key: keyof T | ((row: T) => unknown)): Record<string, T[]> {
  if (!Array.isArray(rows)) throw new TypeError("groupBy: rows must be an array");
  const groups: Record<string, T[]> = Object.create(null);
  for (const row of rows) {
    let value: unknown;
    if (typeof key === "function") value = key(row);
    else {
      if (row === null || typeof row !== "object" || !Object.hasOwn(row, key)) {
        throw new ReferenceError(`groupBy: field '${String(key)}' is missing from a row`);
      }
      value = row[key];
    }
    if (value !== null && !["string", "number", "boolean"].includes(typeof value)) {
      throw new TypeError("groupBy: group keys must be strings, numbers, booleans, or null");
    }
    (groups[String(value)] ??= []).push(row);
  }
  return groups;
}
