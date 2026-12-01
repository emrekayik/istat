/** Preserve textarea cursor movement; only traverse history on the first/last line. */
export function historyDirection(key: string, value: string, start: number, end: number): -1 | 0 | 1 {
  if (start !== end) return 0;
  if (key === "ArrowUp" && !value.slice(0,start).includes("\n")) return -1;
  if (key === "ArrowDown" && !value.slice(end).includes("\n")) return 1;
  return 0;
}
