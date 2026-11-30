import { expect, test } from "bun:test";
import * as stats from "../src/istat";
import { evaluate } from "../src/core/parser";

test("one-way ANOVA returns the F test and explained variance", () => {
  const result = stats.anovaOneWay([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
  expect(result.statistic).toBeCloseTo(27, 12);
  expect(result.pValue).toBeCloseTo(0.001, 12);
  expect(result.dfBetween).toBe(2);
  expect(result.dfWithin).toBe(6);
  expect(result.etaSquared).toBeCloseTo(0.9, 12);
  expect(result.groupMeans).toEqual([2, 5, 8]);
  expect(evaluate("anova([1 2 3; 4 5 6; 7 8 9]).pValue").lastValue).toBeCloseTo(0.001, 12);
});

test("ANOVA accepts unequal group sizes and validates observations", () => {
  expect(stats.anovaOneWay([[1, 2], [1, 2, 3, 4]]).dfWithin).toBe(4);
  expect(stats.anovaOneWay([[1, 2, 3], [1, 2, 3]]).pValue).toBe(1);
  expect(() => stats.anovaOneWay([[1, 2]])).toThrow();
  expect(() => stats.anovaOneWay([[1, NaN], [3, 4]])).toThrow("finite");
  expect(() => stats.anovaOneWay([[1, 1], [2, 2]])).toThrow("variance");
});

test("ANOVA effect size avoids overflow when total sums of squares exceed numeric range", () => {
  const result = stats.anovaOneWay([[-8e153, 8e153], [8e153, 8e153]]);
  expect(Number.isFinite(result.sumSquaresBetween)).toBe(true);
  expect(Number.isFinite(result.sumSquaresWithin)).toBe(true);
  expect(result.etaSquared).toBeCloseTo(1 / 3, 12);
});
