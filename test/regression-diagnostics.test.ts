import { expect, test } from "bun:test";
import * as stats from "../src/istat";
import { createEnvironment, evaluate } from "../src/core/parser";
import { renderChart } from "../web/chart-history";

test("regression diagnostics report residuals, leverage and influence", () => {
  const result = stats.regressionDiagnostics([1, 2, 3, 4], [1, 3, 2, 5]);
  expect(result.slope).toBeCloseTo(1.1, 12);
  expect(result.sumSquaresResidual).toBeCloseTo(2.7, 12);
  expect(result.residualStandardError).toBeCloseTo(Math.sqrt(1.35), 12);
  expect(result.rmse).toBeCloseTo(Math.sqrt(0.675), 12);
  expect(result.leverage[0]).toBeCloseTo(0.7, 12);
  expect(result.cooksDistance[0]).toBeCloseTo(0.02880658436214, 12);
  expect(result.residuals.reduce((sum, value) => sum + value, 0)).toBeCloseTo(0, 12);
  expect(result.leverage.reduce((sum, value) => sum + value, 0)).toBeCloseTo(2, 12);
});

test("normal quantiles and QQ points preserve sample values", () => {
  expect(stats.normalQuantile(0.975)).toBeCloseTo(1.95996398454, 8);
  expect(stats.normalQuantile(0.025)).toBeCloseTo(-1.95996398454, 8);
  expect(stats.normalQuantile(0.5)).toBe(0);
  const sample = [3, 1, 2];
  expect(stats.normalQQPoints(sample).map((point) => point[1])).toEqual([1, 2, 3]);
  expect(sample).toEqual([3, 1, 2]);
});

test("diagnostic plots register with chart history and handle exact fits", () => {
  const env = createEnvironment();
  evaluate('plotResiduals([1 2 3 4], [1 3 2 5]); plotQQ([3 1 2]);', env);
  expect(env.getCharts()).toHaveLength(2);
  expect(env.getCharts()[0]!.kind).toBe("scatter");
  expect(renderChart(env.getCharts()[0]!)).toContain(">Fitted value</text>");
  expect(stats.residualPlotToSvg([1, 2, 3, 4], [1, 3, 2, 5])).toContain("Residual");
  expect(stats.qqPlotToSvg([1, 2, 3])).toContain("Theoretical");
  const perfect = stats.regressionDiagnostics([1, 2, 3], [3, 5, 7]);
  expect(perfect.residualStandardError).toBe(0);
  expect(perfect.cooksDistance.every(Number.isNaN)).toBe(true);
  expect(() => stats.regressionDiagnostics([1, 2], [1, 2])).toThrow();
  expect(() => stats.normalQQPoints([1, NaN])).toThrow("finite");
});
