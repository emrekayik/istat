import { StyledText, fg, type TextChunk } from "@opentui/core";
import type { ChartRow, ChartTone } from "./chart";

export const colors = {
  background: "#111827",
  panel: "#172033",
  border: "#334155",
  borderActive: "#0e7490",
  text: "#e2e8f0",
  muted: "#94a3b8",
  accent: "#67e8f9",
  prompt: "#a78bfa",
  result: "#facc15",
  error: "#fb7185",
  success: "#4ade80",
  bar: "#22d3ee",
  point: "#fbbf24",
  axis: "#475569",
};

const chartToneColors: Record<ChartTone, string> = {
  title: colors.accent,
  axis: colors.axis,
  bar: colors.bar,
  point: colors.point,
  label: colors.muted,
  muted: colors.border,
};

export function rowsToStyledText(rows: readonly ChartRow[]): StyledText {
  const chunks: TextChunk[] = [];
  rows.forEach((row, rowIndex) => {
    if (rowIndex > 0) chunks.push(fg(colors.text)("\n"));
    for (const segment of row) {
      chunks.push(fg(chartToneColors[segment.tone])(segment.text));
    }
  });
  return new StyledText(chunks);
}

export function wrapStyledText(content: StyledText, width: number): StyledText[] {
  const limit = Math.max(1, width);
  const lines: TextChunk[][] = [[]];
  let column = 0;

  const push = (chunk: TextChunk, text: string) => {
    if (text.length === 0) return;
    const line = lines[lines.length - 1]!;
    const previous = line[line.length - 1];
    if (
      previous &&
      previous.fg === chunk.fg &&
      previous.bg === chunk.bg &&
      previous.attributes === chunk.attributes &&
      previous.link === chunk.link
    ) {
      previous.text += text;
    } else {
      line.push({ ...chunk, text });
    }
  };

  for (const chunk of content.chunks) {
    const text = chunk.text;
    let index = 0;

    while (index < text.length) {
      const char = text[index]!;
      if (char === "\n") {
        lines.push([]);
        column = 0;
        index += 1;
        continue;
      }

      let end = index;
      const whitespace = char === " " || char === "\t";
      while (
        end < text.length &&
        text[end] !== "\n" &&
        (text[end] === " " || text[end] === "\t") === whitespace
      ) {
        end += 1;
      }

      let token = text.slice(index, end);
      index = end;

      if (whitespace) {
        if (column === 0) continue;
        if (column + token.length > limit) {
          lines.push([]);
          column = 0;
          continue;
        }
        push(chunk, token);
        column += token.length;
        continue;
      }

      if (column > 0 && column + token.length > limit) {
        lines.push([]);
        column = 0;
      }

      while (token.length > 0) {
        const room = limit - column;
        if (room <= 0) {
          lines.push([]);
          column = 0;
          continue;
        }
        const part = token.slice(0, room);
        push(chunk, part);
        column += part.length;
        token = token.slice(room);
        if (token.length > 0) {
          lines.push([]);
          column = 0;
        }
      }
    }
  }

  return lines.map((line) =>
    line.length > 0
      ? new StyledText(line)
      : new StyledText([fg(colors.text)("")]),
  );
}

export function joinStyledLines(lines: readonly StyledText[]): StyledText {
  if (lines.length === 0) return new StyledText([fg(colors.text)("")]);
  const chunks: TextChunk[] = [];
  lines.forEach((line, index) => {
    if (index > 0) chunks.push(fg(colors.text)("\n"));
    chunks.push(...line.chunks);
  });
  return new StyledText(chunks);
}

export function variableLines(
  variables: Map<string, any>,
  width: number,
): StyledText[] {
  if (variables.size === 0) {
    return [
      new StyledText([fg(colors.muted)("No variables yet.")]),
      new StyledText([fg(colors.text)("")]),
      new StyledText([
        fg(colors.muted)("Try "),
        fg(colors.accent)("x = 1:2:9"),
      ]),
      new StyledText([
        fg(colors.muted)("or "),
        fg(colors.accent)("summary([2, 4, 4, 8])"),
      ]),
    ];
  }

  const lines: StyledText[] = [];
  for (const [name, value] of variables) {
    const nameText = fitText(name, Math.max(4, width - 12));
    const typeText = fitText(
      typeLabel(value),
      Math.max(4, width - nameText.length - 2),
    );
    lines.push(
      new StyledText([
        fg(colors.prompt)(nameText),
        fg(colors.muted)(`  ${typeText}`),
      ]),
    );
    lines.push(
      new StyledText([
        fg(colors.text)(
          `  ${fitText(formatSummary(value), Math.max(8, width - 2))}`,
        ),
      ]),
    );
  }
  return lines;
}

export function typeLabel(value: any): string {
  if (Array.isArray(value)) {
    if (value.length > 0 && Array.isArray(value[0])) {
      return `matrix ${value.length}×${value[0].length}`;
    }
    return `vector [${value.length}]`;
  }
  if (value === null) return "null";
  if (typeof value === "function") return "function";
  if (typeof value === "object") return "object";
  return typeof value;
}

export function formatSummary(value: unknown): string {
  if (Array.isArray(value)) {
    if (value.length <= 6) return `[ ${value.join(", ")} ]`;
    return `[ ${value.slice(0, 3).join(", ")}, …, ${value.slice(-2).join(", ")} ]`;
  }
  if (typeof value === "string") {
    if (value.startsWith("<svg")) return `<svg · ${value.length} chars>`;
    return value;
  }
  if (typeof value === "object" && value !== null) return JSON.stringify(value);
  return String(value);
}

export function fitText(text: string, width: number): string {
  const singleLine = text.replace(/\s+/g, " ").trim();
  if (singleLine.length <= width) return singleLine;
  if (width <= 1) return singleLine.slice(0, width);
  return singleLine.slice(0, width - 1) + "…";
}
