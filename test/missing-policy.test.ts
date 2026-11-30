import { expect, test } from "bun:test";
import { mean, median, quantile, linearRegression, polynomialRegression, nanmedian, nanmean } from "../src/istat";
import { evaluate } from "../src/core/parser";

test("descriptive statistics propagate missing observations without selecting a valid-looking value", () => {
  for (const missing of [NaN, null, undefined]) {
    const values = [1, missing, 3] as number[];
    expect(mean(values)).toBeNaN();
    expect(median(values)).toBeNaN();
    expect(quantile(values, 0)).toBeNaN();
    expect(quantile(values, 1)).toBeNaN();
    expect(nanmean(values)).toBe(2);
    expect(nanmedian(values)).toBe(2);
  }
  expect(evaluate("median([1 nan 3])").lastValue).toBeNaN();
});

test("regression rejects nonfinite observations before fitting", () => {
  for (const missing of [NaN, null, undefined, Infinity, -Infinity]) {
    const values = [1, missing, 3] as number[];
    for (const fit of [linearRegression, polynomialRegression]) {
      expect(() => fit([1, 2, 3], values)).toThrow("finite");
      expect(() => fit(values, [1, 2, 3])).toThrow("finite");
    }
  }
  expect(() => evaluate("linreg([1 2 3], [1 nan 3])")).toThrow("finite");
});
