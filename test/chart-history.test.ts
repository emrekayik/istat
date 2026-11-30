import { expect, test } from "bun:test";
import { ChartHistory, chartToCsv, renderChart } from "../web/chart-history";
import { createEnvironment, evaluate } from "../src/core/parser";

test("chart history retains all plots, navigates and bounds memory", () => {
  const env = createEnvironment();
  evaluate('plotLine([1 2]); bar(["A" "B"], [3 4]);', env);
  const history = new ChartHistory(2);
  history.add(env.getCharts());
  expect(history.charts.length).toBe(2);
  expect(history.current?.kind).toBe("bar");
  history.select(0);
  expect(history.current?.kind).toBe("line");
  history.add([]);
  expect(history.current?.kind).toBe("line");
  evaluate("scatter([1 2], [3 4]);", env);
  history.add([env.getCharts().at(-1)!]);
  expect(history.charts.length).toBe(2);
  expect(history.current?.kind).toBe("scatter");
  expect(renderChart(history.current!, { theme: "dark" })).toContain("#111827");
  history.clear();
  expect(history.current).toBeUndefined();
});

test("chart CSV preserves original values and escapes category labels", () => {
  const env = createEnvironment();
  evaluate('bar(["A,B" "C"], [1.23456789 2]);', env);
  expect(chartToCsv(env.getCharts()[0]!)).toBe('label,value\n"A,B",1.23456789\nC,2\n');
});
