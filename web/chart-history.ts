import type { ChartInfo } from "../src/core/charts";
import { boxPlotToSvg, violinPlotToSvg, barToSvg, histogramToSvg, lineToSvg, scatterToSvg, type SvgChartOptions } from "../src/istat/render/svg";

export class ChartHistory {
  readonly charts: ChartInfo[] = [];
  index = -1;
  constructor(private readonly limit = 50) {}
  get current(): ChartInfo | undefined { return this.charts[this.index]; }
  add(charts: readonly ChartInfo[]): void {
    for (const chart of charts) {
      const existing = this.charts.findIndex((entry) => entry.svg === chart.svg);
      if (existing >= 0) this.index = existing;
      else {
        this.charts.push(chart);
        if (this.charts.length > this.limit) this.charts.shift();
        this.index = this.charts.length - 1;
      }
    }
  }
  select(index: number): void {
    if (index >= 0 && index < this.charts.length) this.index = index;
  }
  clear(): void { this.charts.length = 0; this.index = -1; }
}

export function renderChart(chart: ChartInfo, options: SvgChartOptions = {}): string {
  const style = { title: chart.title, xLabel: chart.xLabel, yLabel: chart.yLabel, ...options };
  switch (chart.kind) {
    case "box": return boxPlotToSvg(chart.groups, chart.labels, style);
    case "violin": return violinPlotToSvg(chart.groups, chart.labels, { ...style, bandwidth: chart.bandwidth });
    case "line": return lineToSvg(chart.points, style);
    case "scatter": return scatterToSvg(chart.points, style);
    case "bar": return barToSvg(chart.labels, chart.values, style);
    case "histogram": return histogramToSvg(chart.bins, style);
  }
}

export function chartToCsv(chart: ChartInfo): string {
  const rows: (string | number)[][] = chart.kind === "box" || chart.kind === "violin"
    ? [["group", "value"], ...chart.groups.flatMap((group, i) => group.map(value => [chart.labels[i]!, value]))]
    : chart.kind === "bar"
    ? [["label", "value"], ...chart.labels.map((label, i) => [label, chart.values[i]!])]
    : chart.kind === "histogram"
      ? [["x0", "x1", "count"], ...chart.bins.map((bin) => [bin.x0, bin.x1, bin.count])]
      : [["x", "y"], ...chart.points.map(([x, y]) => [x, y])];
  return rows.map((row) => row.map((value) => {
    const text = String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }).join(",")).join("\n") + "\n";
}
