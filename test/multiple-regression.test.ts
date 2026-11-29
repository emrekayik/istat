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
