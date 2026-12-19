function formatNumber(value: number): string {
  return Number(value.toPrecision(12)).toString();
}

export function formatValue(val: any, indent = "  "): string {
  if (val === undefined) return "";
  if (val === null) return "null";
  if (typeof val === "number") {
    if (Number.isInteger(val)) return val.toString();
    return formatNumber(val);
  }
  if (typeof val === "boolean") {
    return val ? "true" : "false";
  }
  if (typeof val === "string") {
    return val;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return "[]";
    if (Array.isArray(val[0])) {
      // 2D Matrix
      const rows = val.map(
        (row: any[]) =>
          `${indent}[ ${row.map((x: any) => (typeof x === "number" ? formatNumber(x) : String(x))).join(", ")} ]`,
      );
      return `[\n${rows.join(",\n")}\n]`;
    }
    // 1D Vector or list of objects
    const elements = val.map((x) => {
      if (typeof x === "number") return formatNumber(x);
      if (typeof x === "object" && x !== null) {
        return `{ ${Object.entries(x)
          .map(
            ([k, v]) =>
              `${k}: ${typeof v === "number" ? formatNumber(v) : v}`,
          )
          .join(", ")} }`;
      }
      return String(x);
    });
    if (typeof val[0] === "object" && val[0] !== null) {
      return `[\n${elements.map((e) => `${indent}${e}`).join("\n")}\n]`;
    }
    return `[ ${elements.join(", ")} ]`;
  }
  if (typeof val === "object") {
    const lines = Object.entries(val).map(
      ([k, v]) => `${indent}${k}: ${formatValue(v, indent + "  ")}`,
    );
    return `{\n${lines.join("\n")}\n}`;
  }
  return String(val);
}
