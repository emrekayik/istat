import type { Data, Matrix } from "../internal/types";
import { studentTCdf, studentTQuantile, type ConfidenceInterval } from "../inference";
import { mean } from "../descriptive/mean";

export interface RegressionParameterStatistics {
  readonly term: string;
  readonly estimate: number;
  readonly standardError: number;
  readonly statistic: number;
  readonly pValue: number;
  readonly confidenceInterval: ConfidenceInterval;
}

export interface MultipleRegressionResult {
  readonly adjustedR2: number;
  readonly residualDegreesOfFreedom: number;
  readonly residualStandardError: number;
  readonly parameterStatistics: RegressionParameterStatistics[];
  readonly vif: number[];
  readonly coefficients: number[];
  readonly intercept: number;
  readonly r2: number;
  predict(row: Data): number;
}

/** Fits y = intercept + X * coefficients using scaled Householder QR. */
export function multipleRegression(x: Matrix, y: Data, includeIntercept = true, level = 0.95): MultipleRegressionResult {
  if (!Number.isFinite(level) || level <= 0 || level >= 1) throw new RangeError("multipleRegression: level must be strictly between 0 and 1");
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
  const r2 = total === 0 ? (residual < tolerance ? 1 : 0) : 1 - residual / total;
  const residualDegreesOfFreedom = x.length - columns;
  const mse = residualDegreesOfFreedom > 0 ? residual / residualDegreesOfFreedom : NaN;
  // Invert the triangular QR factor; covariance = MSE * R^-1 R^-T,
  // with each original parameter's column scale restored afterwards.
  const inverse = Array.from({ length: columns }, () => new Array<number>(columns).fill(0));
  for (let j = 0; j < columns; j++) {
    for (let i = columns - 1; i >= 0; i--) {
      let value = i === j ? 1 : 0;
      for (let k = i + 1; k < columns; k++) value -= a[i]![k]! * inverse[k]![j]!;
      inverse[i]![j] = value / a[i]![i]!;
    }
  }
  const unscaledErrors = inverse.map((row, i) => row.reduce((norm, value) => Math.hypot(norm, value), 0) / scales[i]!);
  const critical = residualDegreesOfFreedom > 0 ? -studentTQuantile((1 - level) / 2, residualDegreesOfFreedom) : NaN;
  const parameterStatistics = raw.map((estimate, i) => {
    const standardError = Math.sqrt(mse) * unscaledErrors[i]!;
    const statistic = standardError > 0 ? estimate / standardError : NaN;
    const pValue = Number.isNaN(statistic) ? NaN : 2 * studentTCdf(-Math.abs(statistic), residualDegreesOfFreedom);
    const margin = critical * standardError;
    return { term: includeIntercept && i === 0 ? "intercept" : `x${i + Number(!includeIntercept)}`,
      estimate, standardError, statistic, pValue,
      confidenceInterval: { lower: estimate - margin, upper: estimate + margin, level } };
  });
  const vif = Array.from({ length: features }, (_, j) => {
    const average = includeIntercept ? x.reduce((sum, row) => sum + row[j]! / x.length, 0) : 0;
    const norm = x.reduce((sum, row) => Math.hypot(sum, row[j]! - average), 0);
    return (unscaledErrors[j + Number(includeIntercept)]! * norm) ** 2;
  });
  return { coefficients, intercept, r2, predict, parameterStatistics, vif,
    residualDegreesOfFreedom, residualStandardError: Math.sqrt(mse),
    adjustedR2: residualDegreesOfFreedom > 0 ? 1 - (1 - r2) * (x.length - Number(includeIntercept)) / residualDegreesOfFreedom : NaN };

}
