import { expect, test } from "bun:test";
import * as istat from "../src/istat";
import { evaluate } from "../src/core/parser";

test("Student t probabilities match Cauchy and tabulated critical values", () => {
  expect(istat.studentTCdf(1, 1)).toBeCloseTo(0.75, 12);
  expect(istat.studentTQuantile(0.975, 10)).toBeCloseTo(2.22813885196, 9);
  expect(istat.studentTCdf(-Infinity, 4)).toBe(0);
  expect(istat.studentTCdf(Infinity, 4)).toBe(1);
});

test("one-sample t tests report two-sided p values and confidence intervals", () => {
  const result = istat.tTest([1, 2, 3, 4, 5], 0);
  expect(result.statistic).toBeCloseTo(4.242640687, 8);
  expect(result.degreesOfFreedom).toBe(4);
  expect(result.pValue).toBeCloseTo(0.013235599563, 10);
  const ci = istat.meanConfidenceInterval([1, 2, 3, 4, 5]);
  expect(ci.lower).toBeCloseTo(1.0367568385, 8);
  expect(ci.upper).toBeCloseTo(4.9632431615, 8);
  expect(evaluate("tTest([1 2 3 4 5], 0).pValue").lastValue).toBeCloseTo(result.pValue, 12);
});

test("Welch tests support unequal variances and reject invalid samples", () => {
  const result = istat.welchTTest([1, 2, 3], [4, 5, 6]);
  expect(result.statistic).toBeCloseTo(-3.674234614, 8);
  expect(result.degreesOfFreedom).toBeCloseTo(4, 10);
  expect(result.pValue).toBeLessThan(0.05);
  expect(() => istat.tTest([1], 0)).toThrow();
  expect(() => istat.tTest([1, Infinity], 0)).toThrow();
  expect(() => istat.tTest([1, 1, 1], 0)).toThrow("variance");
  expect(() => istat.meanConfidenceInterval([1, 2], 1)).toThrow();
});
