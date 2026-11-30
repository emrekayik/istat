import { expect, test } from "bun:test";
import * as stats from "../src/istat";
import { evaluate } from "../src/core/parser";

test("chi-square goodness of fit uses expected frequencies and a stable upper tail", () => {
  const result = stats.chiSquareTest([10, 20, 30]);
  expect(result.statistic).toBeCloseTo(10, 12);
  expect(result.pValue).toBeCloseTo(Math.exp(-5), 12);
  expect(result.degreesOfFreedom).toBe(2);
  expect(result.expected).toEqual([20, 20, 20]);
  expect(stats.chiSquareTest([10, 20, 30], [10, 20, 30]).pValue).toBe(1);
  expect(evaluate("chiSquareTest([10 20 30]).statistic").lastValue).toBe(10);
});

test("contingency tests return expected counts and Cramer's V", () => {
  const result = stats.chiSquareIndependence([[10, 20, 30], [20, 20, 20]]);
  expect(result.statistic).toBeCloseTo(16 / 3, 12);
  expect(result.pValue).toBeCloseTo(Math.exp(-8 / 3), 12);
  expect(result.expected).toEqual([[15, 20, 25], [15, 20, 25]]);
  expect(result.cramersV).toBeCloseTo(Math.sqrt((16 / 3) / 120), 12);
  const raw = stats.chiSquareIndependence([[10, 20], [20, 10]]);
  const corrected = stats.chiSquareIndependence([[10, 20], [20, 10]], true);
  expect(corrected.statistic).toBeLessThan(raw.statistic);
  expect(corrected.cramersV).toBe(raw.cramersV);
});

test("chi-square tests reject invalid counts and expose small expected cells", () => {
  expect(stats.chiSquareTest([1, 2, 3]).smallExpectedCount).toBe(3);
  expect(() => stats.chiSquareTest([1.5, 2])).toThrow("integer");
  expect(() => stats.chiSquareTest([1, 2], [1, 1])).toThrow("total");
  expect(() => stats.chiSquareTest([1, 2], [0, 3])).toThrow("positive");
  expect(() => stats.chiSquareIndependence([[0, 0], [1, 2]])).toThrow("margin");
  expect(() => stats.chiSquareIndependence([[1, 2], [3]])).toThrow();
});
