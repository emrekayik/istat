import { expect, test } from "bun:test";
import * as stats from "../src/istat";
import { evaluate } from "../src/core/parser";

test("Mann-Whitney computes exact two-sided probabilities for small untied samples", () => {
  const result = stats.mannWhitneyU([1, 2, 3], [4, 5, 6]);
  expect(result.statistic).toBe(0);
  expect(result.u2).toBe(9);
  expect(result.pValue).toBeCloseTo(0.1, 12);
  expect(result.method).toBe("exact");
  expect(result.rankBiserial).toBe(-1);
  expect(stats.mannWhitneyU([4, 5, 6], [1, 2, 3]).pValue).toBeCloseTo(0.1, 12);
  expect(stats.mannWhitneyU([1, 4], [2, 3, 5]).pValue).toBeCloseTo(0.8, 12);
  expect(stats.mannWhitneyU([1, 3, 5], [2, 4, 6]).pValue).toBeCloseTo(0.7, 12);
  expect(evaluate("mannWhitneyU([1 2 3], [4 5 6]).pValue").lastValue).toBeCloseTo(0.1, 12);
});

test("Mann-Whitney adjusts tied ranks and handles equal observations", () => {
  const result = stats.mannWhitneyU([1, 2, 2], [2, 3, 4]);
  expect(result.statistic).toBe(1);
  expect(result.method).toBe("asymptotic");
  expect(result.pValue).toBeGreaterThan(0.16);
  expect(result.pValue).toBeLessThan(0.17);
  expect(stats.mannWhitneyU([2, 2], [2, 2]).pValue).toBe(1);
  expect(() => stats.mannWhitneyU([1, 2], [2, 3], "exact")).toThrow("ties");
  expect(() => stats.mannWhitneyU([], [1, 2])).toThrow();
  expect(() => stats.mannWhitneyU([NaN], [1, 2])).toThrow("finite");
});
