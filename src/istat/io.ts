import * as XLSX from "xlsx";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  csvCell,
  fileExtension,
  tabularRows,
  type ReadDataOptions,
  type WriteDataOptions,
} from "./io-common";

export { column } from "./io-common";
export type { ReadDataOptions, WriteDataOptions } from "./io-common";

/**
 * Reads a CSV, XLSX, or JSON file from disk.
 * CSV and spreadsheet files return records keyed by their first row by default.
 */
export function readData(
  filePath: string,
  options: ReadDataOptions = {}
): unknown {
  const path = resolve(filePath);
  const extension = fileExtension(path);

  if (extension === "json") {
    return readJson(path);
  }
  if (extension === "csv") {
    return readTabularFile(path, options);
  }
  if (extension === "xlsx" || extension === "xls") {
    return readTabularFile(path, options);
  }
  throw new TypeError(
    `readData: unsupported file type '.${extension ?? ""}'. Supported types are .csv, .xlsx, .xls, and .json`
  );
}

export function readJson(filePath: string): unknown {
  const path = resolve(filePath);
  const text = readFileSync(path, "utf8");
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new SyntaxError(`readJson: invalid JSON in '${path}': ${error.message}`);
    }
    throw error;
  }
}

export function readCsv(filePath: string, header = true): unknown[] {
  return readTabularFile(resolve(filePath), { header });
}

export function readXlsx(
  filePath: string,
  sheet?: string | number,
  header = true
): unknown[] {
  return readTabularFile(resolve(filePath), { sheet, header });
}

/**
 * Writes a CSV, XLSX, or JSON file, choosing the format from the extension.
 * CSV and spreadsheet writers accept arrays of records, arrays of rows, or a
 * single record.
 */
export function writeData(
  filePath: string,
  data: unknown,
  options: WriteDataOptions = {}
): string {
  const path = resolve(filePath);
  const extension = fileExtension(path);

  if (extension === "json") {
    return writeJson(path, data);
  }
  if (extension === "csv") {
    return writeCsv(path, data, options.header ?? true);
  }
  if (extension === "xlsx" || extension === "xls") {
    return writeXlsx(path, data, options);
  }
  throw new TypeError(
    `writeData: unsupported file type '.${extension ?? ""}'. Supported types are .csv, .xlsx, .xls, and .json`
  );
}

export function writeJson(filePath: string, data: unknown): string {
  const path = resolve(filePath);
  if (data === undefined) {
    throw new TypeError("writeJson: data cannot be undefined");
  }
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n", "utf8");
  return `Saved JSON to ${path}`;
}

export function writeCsv(
  filePath: string,
  data: unknown,
  header = true
): string {
  const path = resolve(filePath);
  const rows = tabularRows(data, "writeCsv", header);
  const content = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  writeFileSync(path, content.length > 0 ? content + "\n" : "", "utf8");
  return `Saved CSV to ${path}`;
}

export function writeXlsx(
  filePath: string,
  data: unknown,
  options: WriteDataOptions = {}
): string {
  const path = resolve(filePath);
  const rows = tabularRows(data, "writeXlsx", options.header ?? true);
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, options.sheet ?? "Sheet1");
  const extension = fileExtension(path);
  XLSX.writeFile(
    workbook,
    path,
    extension === "xls" ? { bookType: "biff8" } : undefined
  );
  return `Saved ${extension === "xls" ? "XLS" : "XLSX"} to ${path}`;
}

function readTabularFile(
  filePath: string,
  options: ReadDataOptions
): unknown[] {
  const workbook = XLSX.readFile(filePath, { cellDates: true });
  const sheetName =
    typeof options.sheet === "string"
      ? options.sheet
      : workbook.SheetNames[options.sheet ?? 0];
  if (!sheetName || !workbook.Sheets[sheetName]) {
    throw new RangeError(`readData: worksheet '${String(options.sheet)}' not found`);
  }

  const worksheet = workbook.Sheets[sheetName]!;
  if (options.header === false) {
    return XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      defval: null,
      raw: true,
    });
  }
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: null,
    raw: true,
  });
}
