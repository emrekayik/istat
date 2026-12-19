import { expect, test } from "bun:test";
import { mean, variance, nanmean, nanvariance, tTest, linearRegression } from "../src/istat";

test("mean retains small terms across cancellation and avoids intermediate overflow", () => {
  expect(mean([1e16, 1, -1e16])).toBe(1 / 3);
  expect(mean([Number.MAX_VALUE, Number.MAX_VALUE])).toBe(Number.MAX_VALUE);
  expect(mean([1, Infinity])).toBe(Infinity);
  expect(mean([Infinity, -Infinity])).toBeNaN();
});

test("constant decimal observations have exactly zero variance", () => {
  const data = [0.1, 0.1, 0.1];
  expect(mean(data)).toBe(0.1);
  expect(variance(data)).toBe(0);
  expect(variance(data, false)).toBe(0);
});

test("tTest rejects constant decimal observations", () => {
  expect(() => tTest([0.1, 0.1, 0.1], 0.1)).toThrow("sample variance must be positive");
});

test("linear regression rejects constant decimal predictors", () => {
  expect(() => linearRegression([0.1, 0.1, 0.1], [1, 2, 3])).toThrow("variance of x");
});

test("variance accounts for a midpoint between representable numbers", () => {
  const pair = [1e16, 1e16 + 2];
  expect(variance(pair)).toBe(2);
  expect(variance(pair, false)).toBe(1);
  expect(variance([0.1, 0.1 + Number.EPSILON])).toBe(Number.EPSILON ** 2 / 2);
});

test("missing-data helpers apply the same precision after filtering", () => {
  expect(nanmean([1e16, null, 1, -1e16])).toBe(1 / 3);
  expect(nanvariance([0.1, NaN, 0.1, 0.1])).toBe(0);
  expect(nanvariance([1e16, null, 1e16 + 2])).toBe(2);
});

test("mean handles overflow in the corrected total and propagates missing slots", () => {
  const max = Number.MAX_VALUE;
  const quarterUlp = 2 ** 969;
  expect(mean([max, quarterUlp, quarterUlp, quarterUlp])).toBe(max / 4 + 2 ** 969);
  expect(mean([max, max, -max])).toBe(max / 3);
  const sparse = new Array<number>(3);
  sparse[0] = sparse[2] = 2;
  expect(mean(sparse)).toBeNaN();
});
