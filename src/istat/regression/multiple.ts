import type { Data, Matrix } from "../internal/types";
import { mean } from "../descriptive/mean";

export interface MultipleRegressionResult {
  readonly coefficients: number[];
  readonly intercept: number;
  readonly r2: number;
  predict(row: Data): number;
}

/** Fits y = intercept + X * coefficients using scaled Householder QR. */
export function multipleRegression(x: Matrix, y: Data, includeIntercept = true): MultipleRegressionResult {
  if (x.length !== y.length) throw new RangeError("multipleRegression: x and y lengths must match");
  const features = x[0]?.length ?? 0;
  const columns = features + Number(includeIntercept);
  if (!features || x.length < columns) throw new RangeError("multipleRegression: insufficient observations or empty predictors");
  if (x.some((row) => row.length !== features)) throw new RangeError("multipleRegression: rows must have equal lengths");
  if (y.some((value) => !Number.isFinite(value)) || x.some((row) => row.some((value) => !Number.isFinite(value)))) {
    throw new TypeError("multipleRegression: all values must be finite");
  }
  const a = x.map((row) => includeIntercept ? [1, ...row] : [...row]);
  const b = [...y];
  const scales = Array.from({ length: columns }, (_, column) =>
    a.reduce((norm, row) => Math.hypot(norm, row[column]!), 0));
  const tolerance = Number.EPSILON * Math.max(x.length, columns) * 16;
  for (let j = 0; j < columns; j++) {
    if (!scales[j] || !Number.isFinite(scales[j])) throw new RangeError("multipleRegression: predictor matrix has deficient rank or magnitude");
    for (const row of a) row[j] = row[j]! / scales[j]!;
  }
  for (let k = 0; k < columns; k++) {
    const v = a.slice(k).map((row) => row[k]!);
    const norm = v.reduce((total, value) => Math.hypot(total, value), 0);
    if (norm <= tolerance) throw new RangeError("multipleRegression: predictor matrix has deficient rank");
    const diagonal = v[0]! >= 0 ? -norm : norm;
    v[0] = v[0]! - diagonal;
    const denominator = v.reduce((sum, value) => sum + value * value, 0);
    for (let j = k; j < columns; j++) {
      const factor = 2 * v.reduce((sum, value, i) => sum + value * a[k + i]![j]!, 0) / denominator;
      v.forEach((value, i) => { a[k + i]![j] = a[k + i]![j]! - factor * value; });
    }
    const factor = 2 * v.reduce((sum, value, i) => sum + value * b[k + i]!, 0) / denominator;
    v.forEach((value, i) => { b[k + i] = b[k + i]! - factor * value; });
    a[k]![k] = diagonal;
  }
  const fitted = new Array<number>(columns).fill(0);
  for (let i = columns - 1; i >= 0; i--) {
    let value = b[i]!;
    for (let j = i + 1; j < columns; j++) value -= a[i]![j]! * fitted[j]!;
    fitted[i] = value / a[i]![i]!;
  }
  const raw = fitted.map((value, i) => value / scales[i]!);
  const intercept = includeIntercept ? raw[0]! : 0;
  const coefficients = includeIntercept ? raw.slice(1) : raw;
  const predict = (row: Data): number => {
    if (row.length !== features || row.some((value) => !Number.isFinite(value))) {
      throw new RangeError(`multipleRegression.predict: expected ${features} finite features`);
    }
    return coefficients.reduce((sum, value, i) => sum + value * row[i]!, intercept);
  };
  const average = includeIntercept ? mean(y) : 0;
  const total = y.reduce((sum, value) => sum + (value - average) ** 2, 0);
  const residual = y.reduce((sum, value, i) => sum + (value - predict(x[i]!)) ** 2, 0);
  return { coefficients, intercept, r2: total === 0 ? (residual < tolerance ? 1 : 0) : 1 - residual / total, predict };
}
