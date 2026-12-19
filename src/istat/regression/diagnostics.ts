import type { Data, LinearRegressionResult, Pair } from "../internal/types";
import { linearRegression } from "./linear";
import { centered } from "../internal/center";
import { normalQuantile } from "../probability/normal";

export interface RegressionDiagnostics extends LinearRegressionResult {
  fitted: number[];
  residuals: number[];
  standardizedResiduals: number[];
  leverage: number[];
  cooksDistance: number[];
  sumSquaresResidual: number;
  residualDegreesOfFreedom: number;
  residualStandardError: number;
  rmse: number;
}

/** Diagnostics for simple linear regression with an intercept (two fitted parameters). */
export function regressionDiagnostics(x: Data, y: Data): RegressionDiagnostics {
  if (x.length < 3 || x.length !== y.length) throw new RangeError("regressionDiagnostics: at least three paired observations are required");
  if (x.some((value) => !Number.isFinite(value)) || y.some((value) => !Number.isFinite(value))) throw new TypeError("regressionDiagnostics: observations must be finite");
  const model = linearRegression(x, y);
  const dx = centered(x).values;
  const dy = centered(y).values;
  const sxx = dx.reduce((sum, value) => sum + value ** 2, 0);
  const fitted = x.map(model.predict);
  const residuals = dy.map((value, i) => value - model.slope * dx[i]!);
  const sumSquaresResidual = residuals.reduce((sum, value) => sum + value ** 2, 0);
  const mse = sumSquaresResidual / (x.length - 2);
  if (![sxx, sumSquaresResidual, model.slope, model.intercept].every(Number.isFinite)) throw new RangeError("regressionDiagnostics: sample magnitude exceeds numeric range");
  const leverage = dx.map((value) => Math.max(0, Math.min(1, 1 / x.length + value ** 2 / sxx)));
  const standardizedResiduals = residuals.map((value, i) => mse > 0 && leverage[i]! < 1 ? value / Math.sqrt(mse * (1 - leverage[i]!)) : NaN);
  const cooksDistance = residuals.map((value, i) => mse > 0 && leverage[i]! < 1 ? (value ** 2 / mse) * leverage[i]! / (2 * (1 - leverage[i]!) ** 2) : NaN);
  return { ...model, fitted, residuals, standardizedResiduals, leverage, cooksDistance, sumSquaresResidual,
    residualDegreesOfFreedom: x.length - 2, residualStandardError: Math.sqrt(mse), rmse: Math.sqrt(sumSquaresResidual / x.length) };
}

/** Blom plotting positions against standard-normal theoretical quantiles. */
export function normalQQPoints(data: Data): Pair[] {
  if (data.length < 2 || data.some((value) => !Number.isFinite(value))) throw new TypeError("normalQQPoints: at least two finite observations are required");
  return [...data].sort((a, b) => a - b).map((value, i) => [normalQuantile((i + 1 - 0.375) / (data.length + 0.25)), value]);
}
