import { expect, test } from "bun:test";
import { polynomialRegression } from "../src/istat";
import { evaluate } from "../src/core/parser";

test("polynomial degree must be a nonnegative safe integer with enough observations", () => {
  for (const degree of [-1, 0.5, NaN, Infinity, 2 ** 53]) {
    expect(() => polynomialRegression([1, 2, 3], [1, 2, 3], degree)).toThrow("degree");
  }
  expect(() => polynomialRegression([1, 2], [1, 2], 2)).toThrow();
  const constant = polynomialRegression([2, 2, 2], [1, 2, 3], 0);
  expect(constant.coefficients[0]).toBeCloseTo(2, 12);
  expect(constant.predict(200)).toBeCloseTo(2, 12);
  expect(constant.r2).toBeCloseTo(0, 12);
});

test("scaled QR fits offset predictors and predicts in normalized coordinates", () => {
  const offsets = [-3, -2, -1, 0, 1, 2, 3];
  const x = offsets.map(t => 1e9 + t);
  const y = offsets.map(t => 2 + 3 * t + 4 * t * t);
  const model = polynomialRegression(x, y, 2);
  x.forEach((value, i) => expect(model.predict(value)).toBeCloseTo(y[i]!, 9));
  expect(model.predict(1e9 + 4)).toBeCloseTo(78, 9);
  expect(model.r2).toBeCloseTo(1, 12);
  const small = polynomialRegression([-2, -1, 0, 1, 2], [11, 2, 1, 8, 23], 2);
  small.coefficients.forEach((v, i) => expect(v).toBeCloseTo([1, 3, 4][i]!, 10));
  expect(evaluate("polyreg([-2, -1, 0, 1, 2], [4 1 0 1 4], 2).predict(3)").lastValue).toBeCloseTo(9, 10);
});

test("polynomial fitting rejects unidentified models and invalid predictions", () => {
  expect(() => polynomialRegression([1, 1, 2], [1, 2, 3], 2)).toThrow("rank");
  expect(() => polynomialRegression([2, 2, 2], [1, 2, 3], 1)).toThrow();
  const model = polynomialRegression([0, 1, 2], [1, 2, 3], 1);
  expect(() => model.predict(NaN)).toThrow("finite");
});
