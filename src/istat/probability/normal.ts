import { SQRT_TWO_PI } from "./special";
import { assertFinite, assertPositive } from "./validation";
import { gammaQ } from "../internal/gamma";

/** Inverse normal CDF, using a rational approximation followed by tail refinement. */
export function normalQuantile(p: number, mean = 0, standardDeviation = 1): number {
  if (!Number.isFinite(p) || p < 0 || p > 1) throw new RangeError("normalQuantile: p must be within [0, 1]");
  assertFinite(mean, "mean", "normalQuantile");
  assertPositive(standardDeviation, "standardDeviation", "normalQuantile");
  if (p === 0) return -Infinity;
  if (p === 1) return Infinity;
  if (p === 0.5) return mean;
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924];
  const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857, 1];
  const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878];
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742, 1];
  const polynomial = (coefficients: number[], x: number) => coefficients.reduce((sum, coefficient) => sum * x + coefficient, 0);
  let z: number;
  if (p < 0.02425 || p > 0.97575) {
    const q = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p)));
    z = polynomial(c, q) / polynomial(d, q) * (p < 0.5 ? 1 : -1);
  } else {
    const q = p - 0.5;
    z = polynomial(a, q * q) * q / polynomial(b, q * q);
  }
  const probability = 0.5 * gammaQ(0.5, z * z / 2);
  const error = p < 0.5 ? probability - p : (1 - p) - probability;
  const density = Math.exp(-z * z / 2) / SQRT_TWO_PI;
  if (density > 0) z -= error / density;
  return mean + standardDeviation * z;
}

/**
 * Evaluates the probability density function of the normal distribution.
 *
 * @param x - Value at which to evaluate the density.
 * @param mean - Distribution mean. Defaults to `0`.
 * @param standardDeviation - Distribution standard deviation. Defaults to `1`.
 */
export function normalPdf(x: number, mean = 0, standardDeviation = 1): number {
  assertFinite(x, "x", "normalPdf");
  assertFinite(mean, "mean", "normalPdf");
  assertPositive(standardDeviation, "standardDeviation", "normalPdf");
  const z = (x - mean) / standardDeviation;
  return Math.exp(-0.5 * z * z) / (SQRT_TWO_PI * standardDeviation);
}

/**
 * Evaluates the cumulative distribution function of the normal distribution.
 *
 * @param x - Value at which to evaluate the cumulative probability.
 * @param mean - Distribution mean. Defaults to `0`.
 * @param standardDeviation - Distribution standard deviation. Defaults to `1`.
 */
export function normalCdf(x: number, mean = 0, standardDeviation = 1): number {
  assertFinite(x, "x", "normalCdf");
  assertFinite(mean, "mean", "normalCdf");
  assertPositive(standardDeviation, "standardDeviation", "normalCdf");
  const z = (x - mean) / standardDeviation;
  // Compute the smaller tail directly so cancellation cannot erase it.
  const tail = 0.5 * gammaQ(0.5, z * z / 2);
  return z < 0 ? tail : 1 - tail;
}
