import { assertEqualLengths, assertMinLength, assertFiniteData, assertFinite } from "../internal/validate";
import type { Data, PolynomialRegressionResult } from "../internal/types";
import { multipleRegression } from "./multiple";

/**
 * Fits y = a0 + a1*x + ... using Householder QR on centered, scaled predictors.
 * Coefficients are returned in ascending powers of the original x; predict()
 * uses the normalized polynomial to avoid cancellation for offset predictors.
 */
export function polynomialRegression(x: Data, y: Data, degree = 2): PolynomialRegressionResult {
  if (!Number.isSafeInteger(degree) || degree < 0) {
    throw new RangeError("polynomialRegression: degree must be a nonnegative safe integer");
  }
  assertEqualLengths(x, y, "polynomialRegression");
  assertMinLength(x, degree + 1, "polynomialRegression");
  assertFiniteData(x, "polynomialRegression");
  assertFiniteData(y, "polynomialRegression");
  let low = x[0]!, high = x[0]!;
  for (const value of x) { low = Math.min(low, value); high = Math.max(high, value); }
  const center = low / 2 + high / 2;
  const scale = Math.max(Math.abs(low - center), Math.abs(high - center)) || 1;
  const design = x.map(value => {
    const z = (value - center) / scale;
    const row = [1];
    for (let j = 1; j <= degree; j++) row.push(row[j - 1]! * z);
    return row;
  });
  const normalized = multipleRegression(design, y, false).coefficients;
  const predict = (value: number): number => {
    assertFinite(value, "x", "polynomialRegression.predict");
    const z = (value - center) / scale;
    let result = normalized[degree]!;
    for (let j = degree - 1; j >= 0; j--) result = result * z + normalized[j]!;
    if (!Number.isFinite(result)) throw new RangeError("polynomialRegression.predict: result exceeds numeric range");
    return result;
  };
  // Compose p((x-center)/scale) with Horner's rule to expose original-basis coefficients.
  let coefficients = [normalized[degree]!];
  for (let j = degree - 1; j >= 0; j--) {
    const next = new Array<number>(coefficients.length + 1).fill(0);
    coefficients.forEach((value, k) => {
      next[k] = next[k]! - (value / scale) * center;
      next[k + 1] = next[k + 1]! + value / scale;
    });
    next[0] = next[0]! + normalized[j]!;
    coefficients = next;
  }
  if (coefficients.some(value => !Number.isFinite(value))) {
    throw new RangeError("polynomialRegression: coefficients exceed numeric range");
  }
  // Scale responses before squaring to avoid overflowing sums of squares.
  let responseScale = 0;
  for (const value of y) responseScale = Math.max(responseScale, Math.abs(value));
  responseScale ||= 1;
  const average = y.reduce((sum, value) => sum + value / responseScale / y.length, 0);
  let total = 0, residual = 0;
  y.forEach((value, i) => {
    total += (value / responseScale - average) ** 2;
    residual += (value / responseScale - predict(x[i]!) / responseScale) ** 2;
  });
  const r2 = total === 0 ? (residual <= Number.EPSILON ** 2 * y.length * 256 ? 1 : 0) : 1 - residual / total;
  return { coefficients, degree, r2, predict };
}
