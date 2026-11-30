import { expect, test } from "bun:test";
import * as istat from "../src/istat";
import { evaluate } from "../src/core/parser";

test("multiple regression recovers independent effects and predicts new rows", () => {
  const model = istat.multipleRegression([[0, 0], [1, 0], [0, 1], [1, 1], [2, 3]], [1, 3, 4, 6, 14]);
  expect(model.intercept).toBeCloseTo(1, 10);
  expect(model.coefficients[0]).toBeCloseTo(2, 10);
  expect(model.coefficients[1]).toBeCloseTo(3, 10);
  expect(model.r2).toBeCloseTo(1, 10);
  expect(model.predict([3, 4])).toBeCloseTo(19, 10);
  expect(() => model.predict([1])).toThrow("predict");
  expect(evaluate("m = multireg([0 0; 1 0; 0 1; 1 1], [1 3 4 6]); m.predict([3 4])").lastValue).toBeCloseTo(19);
});

test("multiple regression rejects unidentified or nonfinite models", () => {
  expect(() => istat.multipleRegression([[1, 2], [2, 4], [3, 6]], [1, 2, 3])).toThrow("rank");
  expect(() => istat.multipleRegression([[1], [NaN]], [1, 2])).toThrow("finite");
  expect(() => istat.multipleRegression([[1], [2]], [1])).toThrow("length");
  expect(istat.multipleRegression([[1], [2], [3]], [2, 4, 6], false).coefficients[0]).toBeCloseTo(2);
});

test("OLS inference agrees with an orthogonal design and Student t intervals", () => {
  const x = [[-1,-1],[-1,1],[1,-1],[1,1]];
  // Residual [1,-1,-1,1] is orthogonal to intercept and predictors.
  const m = istat.multipleRegression(x, [-3,1,-1,7]);
  expect(m.residualDegreesOfFreedom).toBe(1);
  expect(m.residualStandardError).toBeCloseTo(2, 12);
  expect(m.adjustedR2).toBeCloseTo(11/14, 12);
  expect(m.vif).toEqual([1, 1]);
  m.parameterStatistics.forEach((term, i) => {
    expect(term.estimate).toBeCloseTo([1,2,3][i]!, 12);
    expect(term.standardError).toBeCloseTo(1, 12);
    expect(term.statistic).toBeCloseTo([1,2,3][i]!, 12);
    expect(term.pValue).toBeCloseTo(1 - 2 * Math.atan([1,2,3][i]!) / Math.PI, 12);
    expect(term.confidenceInterval.lower).toBeCloseTo(term.estimate - 12.7062047361747, 9);
  });
  expect(evaluate("multireg([-1,-1; -1,1; 1,-1; 1,1], [-3, 1, -1, 7]).residualDegreesOfFreedom").lastValue).toBe(1);
});

test("inference handles saturated and no-intercept models and custom confidence levels", () => {
  const saturated = istat.multipleRegression([[0], [1]], [1, 2]);
  expect(saturated.residualDegreesOfFreedom).toBe(0);
  expect(saturated.parameterStatistics[0]!.standardError).toBeNaN();
  expect(saturated.parameterStatistics[1]!.pValue).toBeNaN();
  expect(saturated.adjustedR2).toBeNaN();
  const m = istat.multipleRegression([[1],[2],[3]], [2,3,7], false, .9);
  expect(m.parameterStatistics).toHaveLength(1);
  expect(m.parameterStatistics[0]!.term).toBe("x1");
  expect(m.parameterStatistics[0]!.confidenceInterval.level).toBe(.9);
  expect(m.vif[0]).toBeCloseTo(1, 12);
  expect(m.adjustedR2).toBeCloseTo(1 - (1-m.r2)*3/2, 12);
  expect(() => istat.multipleRegression([[1],[2]], [1,2], true, 1)).toThrow("level");
});

test("VIF detects correlated predictors without using the response", () => {
  const x = [[-1,-2],[-1,0],[1,0],[1,2]];
  const m = istat.multipleRegression(x, [1,3,2,5]);
  m.vif.forEach(value => expect(value).toBeCloseTo(2, 12));
});
