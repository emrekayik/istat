import { expect, test } from "bun:test";
import { histogramToSvg, scatterToSvg, lineToSvg, barToSvg } from "../src/istat/render/svg";

test("all chart types have accessible labels, grid and native value tooltips", () => {
  for (const svg of [
    lineToSvg([[1, 2], [2, 4]], { title: "Trend" }),
    scatterToSvg([[1, 2]]), barToSvg(["A"], [4]),
    histogramToSvg([{ x0: 0, x1: 1, count: 4 }]),
  ]) {
    expect(svg).toContain('role="img"');
    expect(svg).toContain("<title>");
    expect(svg).toContain('class="chart-grid"');
    expect(svg).not.toMatch(/(?:NaN|Infinity)/);
  }
  expect(lineToSvg([[1, 2]])).toContain("x: 1, y: 2");
});

test("constant scatter data is centered and invalid data is rejected", () => {
  const svg = scatterToSvg([[5, 5]]);
  const cx = Number(svg.match(/cx="([^"]+)"/)![1]);
  expect(cx).toBeGreaterThan(200);
  expect(cx).toBeLessThan(450);
  expect(() => scatterToSvg([[1, NaN]])).toThrow("finite");
  expect(() => histogramToSvg([{ x0: 0, x1: 1, count: -1 }])).toThrow();
  expect(() => barToSvg(["A"], [1], { width: 0 })).toThrow();
  expect(() => barToSvg(["A"], [1], { padding: { top: 1 } as any })).toThrow("padding");
});

test("charts support dark theme, escaped colors and optional grids", () => {
  expect(lineToSvg([[1, 2]], { theme: "dark" })).toContain("#111827");
  expect(lineToSvg([[1, 2]], { grid: false })).not.toContain('class="chart-grid"');
  expect(barToSvg(["<x>"], [1], { fill: 'red" onload="alert(1)' })).not.toContain('onload="');
});

test("large coordinate arrays do not overflow the call stack", () => {
  const points = Array.from({ length: 200_000 }, (_, i) => [i, i % 10] as const);
  const svg = lineToSvg(points);
  expect(svg).toContain("<polyline");
  expect(svg.length).toBeLessThan(5_000_000);
});
