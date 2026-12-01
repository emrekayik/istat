import { expect, test } from "bun:test";
import * as stats from "../src/istat";
import { createEnvironment, evaluate } from "../src/core/parser";
import { renderChart, chartToCsv } from "../web/chart-history";
import { renderChartRows, chartTitle } from "../src/commands/chart";

test("box summaries use type-7 quartiles and Tukey whiskers with explicit outliers", () => {
  const input = [1,2,3,4,100];
  expect(stats.boxSummary(input)).toEqual({count:5,q1:2,median:3,q3:4,lowerWhisker:1,upperWhisker:4,outliers:[100]});
  expect(() => stats.boxSummary([-1e308,1e308])).toThrow("range");
  expect(input).toEqual([1,2,3,4,100]);
  expect(stats.boxSummary([5]).median).toBe(5);
  expect(() => stats.boxSummary([1,NaN])).toThrow("finite");
});

test("box and violin SVGs share themes, accessibility and escaped group labels", () => {
  for (const render of [stats.boxPlotToSvg,stats.violinPlotToSvg]) {
    const svg = render([[1,2,3,4,100],[5,5,5]], ['<A>','B'], {theme:'dark',title:'Distribution'});
    expect(svg).toContain('role="img"');
    expect(svg).toContain('&lt;A&gt;');
    expect(svg).toContain('#111827');
    expect(svg).not.toMatch(/NaN|Infinity/);
    expect(() => render([[]])).toThrow();
    expect(() => render([[1]], ['A','B'])).toThrow();
  }
  expect(() => stats.violinPlotToSvg([[1,2]], ['A'], {bandwidth:0})).toThrow("bandwidth");
});

test("distribution charts retain raw observations through history and CSV exports", () => {
  const env = createEnvironment();
  evaluate('plotBox([1 2 3; 4 5 6], ["A" "B"]); plotViolin([1 2 3; 4 5 6], ["A" "B"]);',env);
  expect(env.getCharts()).toHaveLength(2);
  env.getCharts().forEach(chart=>{
    expect(renderChart(chart,{theme:'dark'})).toContain('#111827');
    expect(chartToCsv(chart)).toBe('group,value\nA,1\nA,2\nA,3\nB,4\nB,5\nB,6\n');
    expect(renderChartRows(chart,80,20).length).toBeGreaterThan(0);
    expect(chartTitle(chart)).toContain(chart.kind === 'box' ? 'Box' : 'Violin');
  });
});
