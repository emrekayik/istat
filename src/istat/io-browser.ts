import * as XLSX from "xlsx";
import {
  csvCell,
  fileExtension,
  tabularRows,
  type ReadDataOptions,
  type WriteDataOptions,
} from "./io-common";

export { column } from "./io-common";
export type { ReadDataOptions, WriteDataOptions } from "./io-common";

export type DownloadHandler = (
  path: string,
  data: string | Uint8Array,
  mimeType: string
) => void;

const virtualFiles = new Map<string, Uint8Array>();
let downloadHandler: DownloadHandler | undefined;

/**
 * Registers the files that `readData`, `readCsv`, `readXlsx`, and `readJson`
 * can access in the browser playground.
 */
export function setVirtualFiles(files: Record<string, Uint8Array | string>): void {
  virtualFiles.clear();
  for (const [path, data] of Object.entries(files)) {
    virtualFiles.set(
      normalizePath(path),
      typeof data === "string" ? new TextEncoder().encode(data) : data
    );
  }
}

/** Lists the paths that are currently available to the browser reader. */
export function getVirtualFileNames(): string[] {
  return [...virtualFiles.keys()].sort();
}

/** Adds a local file without discarding the bundled examples. */
export function addVirtualFile(path: string, data: Uint8Array | string): void {
  const name = normalizePath(path);
  if (!name) throw new TypeError("File path cannot be empty");
  virtualFiles.set(name, typeof data === "string" ? new TextEncoder().encode(data) : data);
}

/** Removes an imported file from the current browser session. */
export function removeVirtualFile(path: string): void {
  virtualFiles.delete(normalizePath(path));
}

/** Sets the function used by the writers to download a generated file. */
export function setDownloadHandler(handler: DownloadHandler): void {
  downloadHandler = handler;
}

/**
 * Reads a CSV, XLSX, or JSON file from the playground's virtual file system.
 * CSV and spreadsheet files return records keyed by their first row by default.
 */
export function readData(
  filePath: string,
  options: ReadDataOptions = {}
): unknown {
  const extension = fileExtension(filePath);

  if (extension === "json") {
    return readJson(filePath);
  }
  if (extension === "csv" || extension === "xlsx" || extension === "xls") {
    return readTabularFile(filePath, options);
  }
  throw new TypeError(
    `readData: unsupported file type '.${extension ?? ""}'. Supported types are .csv, .xlsx, .xls, and .json`
  );
}

export function readJson(filePath: string): unknown {
  const text = new TextDecoder().decode(lookupFile(filePath));
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new SyntaxError(`readJson: invalid JSON in '${filePath}': ${error.message}`);
    }
    throw error;
  }
}

export function readCsv(filePath: string, header = true): unknown[] {
  return readTabularFile(filePath, { header });
}

export function readXlsx(
  filePath: string,
  sheet?: string | number,
  header = true
): unknown[] {
  return readTabularFile(filePath, { sheet, header });
}

/**
 * Generates a CSV, XLSX, or JSON download, choosing the format from the extension.
 * CSV and spreadsheet writers accept arrays of records, arrays of rows, or a
 * single record.
 */
export function writeData(
  filePath: string,
  data: unknown,
  options: WriteDataOptions = {}
): string {
  const extension = fileExtension(filePath);

  if (extension === "json") {
    return writeJson(filePath, data);
  }
  if (extension === "csv") {
    return writeCsv(filePath, data, options.header ?? true);
  }
  if (extension === "xlsx" || extension === "xls") {
    return writeXlsx(filePath, data, options);
  }
  throw new TypeError(
    `writeData: unsupported file type '.${extension ?? ""}'. Supported types are .csv, .xlsx, .xls, and .json`
  );
}

export function writeJson(filePath: string, data: unknown): string {
  if (data === undefined) {
    throw new TypeError("writeJson: data cannot be undefined");
  }
  const content = JSON.stringify(data, null, 2) + "\n";
  download(filePath, content, "application/json");
  return `Downloaded JSON to ${filePath}`;
}

export function writeCsv(
  filePath: string,
  data: unknown,
  header = true
): string {
  const rows = tabularRows(data, "writeCsv", header);
  const content = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  download(filePath, content.length > 0 ? content + "\n" : "", "text/csv");
  return `Downloaded CSV to ${filePath}`;
}

export function writeXlsx(
  filePath: string,
  data: unknown,
  options: WriteDataOptions = {}
): string {
  const rows = tabularRows(data, "writeXlsx", options.header ?? true);
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, options.sheet ?? "Sheet1");
  const extension = fileExtension(filePath);
  const bookType = extension === "xls" ? "biff8" : "xlsx";
  const output = XLSX.write(workbook, { bookType, type: "array" }) as ArrayBuffer;
  download(filePath, new Uint8Array(output), "application/vnd.ms-excel");
  return `Downloaded ${extension === "xls" ? "XLS" : "XLSX"} to ${filePath}`;
}

function readTabularFile(
  filePath: string,
  options: ReadDataOptions
): unknown[] {
  const extension = fileExtension(filePath);
  const bytes = lookupFile(filePath);
  const workbook =
    extension === "csv"
      ? XLSX.read(new TextDecoder().decode(bytes), {
          type: "string",
          cellDates: true,
        })
      : XLSX.read(bytes, { type: "array", cellDates: true });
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

function lookupFile(filePath: string): Uint8Array {
  const normalized = normalizePath(filePath);
  const direct = virtualFiles.get(normalized);
  if (direct) return direct;

  const basename = normalized.split("/").pop();
  if (basename) {
    for (const [path, data] of virtualFiles) {
      if (path.split("/").pop() === basename) return data;
    }
  }

  const available = getVirtualFileNames();
  const suffix = available.length
    ? ` Available files: ${available.join(", ")}.`
    : " No files are bundled.";
  throw new Error(
    `readData: '${filePath}' is not available in the browser playground.${suffix}`
  );
}

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/").replace(/^(?:\.\/|\/)+/, "");
}

function download(
  path: string,
  data: string | Uint8Array,
  mimeType: string
): void {
  if (!downloadHandler) {
    throw new Error(
      "File downloads are not available in this environment. " +
        "Use the iStat CLI to write files directly."
    );
  }
  downloadHandler(path, data, mimeType);
}
