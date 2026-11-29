export interface ReadDataOptions {
  /** Worksheet name or zero-based worksheet index. Defaults to the first sheet. */
  readonly sheet?: string | number;
  /** Interpret the first row as object keys. Defaults to `true`. */
  readonly header?: boolean;
}

export interface WriteDataOptions {
  /** Include a header row for record data. Defaults to `true`. */
  readonly header?: boolean;
  /** Worksheet name used when writing an XLSX file. Defaults to `Sheet1`. */
  readonly sheet?: string;
}

/** Returns the lower-case extension of a path, without the leading dot. */
export function fileExtension(path: string): string | undefined {
  return path.split(".").pop()?.toLowerCase();
}

/** Extracts a named field from records or a 1-based column from array rows. */
export function column(
  rows: readonly unknown[],
  key: string | number
): unknown[] {
  if (rows.length === 0) throw new RangeError("column: input cannot be empty");
  if (typeof key === "number" && (!Number.isInteger(key) || key < 1)) {
    throw new RangeError("column: numeric column index must be a positive 1-based integer");
  }
  return rows.map((row, index) => {
    if (Array.isArray(row)) {
      if (typeof key !== "number") {
        throw new TypeError("column: array rows require a numeric column index");
      }
      const value = row[key - 1];
      if (value === undefined) {
        throw new RangeError(`column: index ${key} is missing from row ${index + 1}`);
      }
      return value;
    }
    if (typeof row === "object" && row !== null) {
      if (typeof key !== "string") {
        throw new TypeError("column: object rows require a string column name");
      }
      if (!Object.hasOwn(row, key)) {
        throw new ReferenceError(`column: column '${key}' not found in row ${index + 1}`);
      }
      return (row as Record<string, unknown>)[key];
    }
    throw new TypeError(`column: row ${index + 1} is not a record or array`);
  });
}

/** Normalizes supported data values into rows for CSV and spreadsheet output. */
export function tabularRows(
  data: unknown,
  fn: string,
  header: boolean
): unknown[][] {
  if (Array.isArray(data)) {
    if (data.length === 0) return [];
    if (data.every((row) => Array.isArray(row))) {
      return data.map((row) => [...(row as unknown[])]);
    }
    if (
      data.every(
        (row) =>
          !Array.isArray(row) && typeof row === "object" && row !== null
      )
    ) {
      const headers: string[] = [];
      for (const row of data) {
        for (const key of Object.keys(row as Record<string, unknown>)) {
          if (!headers.includes(key)) headers.push(key);
        }
      }
      const rows = data.map((row) =>
        headers.map((key) => (row as Record<string, unknown>)[key])
      );
      return header ? [headers, ...rows] : rows;
    }
    if (data.every((value) => typeof value !== "object" || value === null)) {
      const rows = data.map((value) => [value]);
      return header ? [["value"], ...rows] : rows;
    }
    throw new TypeError(
      `${fn}: data must contain rows of the same shape (all arrays or all records)`
    );
  }

  if (typeof data === "object" && data !== null) {
    const record = data as Record<string, unknown>;
    const headers = Object.keys(record);
    const values = headers.map((key) => record[key]);
    return header ? [headers, values] : [values];
  }

  throw new TypeError(`${fn}: data must be an array or record`);
}

/** Formats a single CSV cell, quoting values when required. */
export function csvCell(value: unknown): string {
  if (
    value === null ||
    value === undefined ||
    (typeof value === "number" && Number.isNaN(value))
  ) {
    return "";
  }

  let text =
    value instanceof Date
      ? value.toISOString()
      : typeof value === "object"
        ? (JSON.stringify(value) ?? String(value))
        : String(value);
  if (/[",\n\r]/.test(text) || /^\s|\s$/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}
