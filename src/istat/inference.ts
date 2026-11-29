import type { Data } from "./internal/types";
import { mean } from "./descriptive/mean";
import { variance } from "./descriptive/variance";
import { logGamma } from "./probability/special";

export interface ConfidenceInterval { lower: number; upper: number; level: number }
export interface TTestResult {
  statistic: number;
  degreesOfFreedom: number;
  pValue: number;
  estimate: number;
  nullValue: number;
  confidenceInterval: ConfidenceInterval;
}

// Regularized incomplete beta via a convergent continued fraction (Lentz).
function betaFraction(a: number, b: number, x: number): number {
  const tiny = 1e-300;
  const protect = (value: number) => Math.abs(value) < tiny ? (value < 0 ? -tiny : tiny) : value;
  let c = 1;
  let d = 1 / protect(1 - (a + b) * x / (a + 1));
  let h = d;
  for (let m = 1; m <= 1000; m++) {
    const even = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m));
    const odd = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1));
    for (const [index, coefficient] of [even, odd].entries()) {
      d = 1 / protect(1 + coefficient * d);
      c = protect(1 + coefficient / c);
      const delta = d * c;
      h *= delta;
      if (index === 1 && Math.abs(delta - 1) < 3e-14) return h;
    }
  }
  throw new RangeError("Student t probability did not converge");
}

function beta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const factor = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
  return x < (a + 1) / (a + b + 2)
    ? factor * betaFraction(a, b, x) / a
    : 1 - factor * betaFraction(b, a, 1 - x) / b;
}

function degrees(df: number): void {
  if (!Number.isFinite(df) || df <= 0) throw new RangeError("Student t degrees of freedom must be positive and finite");
}

function tail(t: number, df: number): number {
  if (!Number.isFinite(t)) return 0;
  const square = t * t;
  let probability: number;
  if (square < df) probability = 0.5 * (1 - beta(square / (df + square), 0.5, df / 2));
  else {
    const x = df / (df + square);
    const a = df / 2;
    probability = x > 0 ? 0.5 * beta(x, a, 0.5) :
      Math.exp(logGamma(a + 0.5) - logGamma(a) - logGamma(0.5) + a * (Math.log(df) - 2 * Math.log(t)) - Math.log(a) - Math.log(2));
  }
  return Math.max(0, Math.min(0.5, probability));
}

/** Student t CDF; df may be fractional (as required by Welch's test). */
export function studentTCdf(t: number, df: number): number {
  degrees(df);
  if (Number.isNaN(t)) throw new RangeError("Student t value cannot be NaN");
  return t < 0 ? tail(-t, df) : 1 - tail(t, df);
}

/** Inverse Student t CDF, computed against the smaller tail. */
export function studentTQuantile(p: number, df: number): number {
  degrees(df);
  if (!Number.isFinite(p) || p < 0 || p > 1) throw new RangeError("Student t probability must be within [0, 1]");
  if (p === 0) return -Infinity;
  if (p === 1) return Infinity;
  if (p === 0.5) return 0;
  const target = Math.min(p, 1 - p);
  let low = 0;
  let high = 1;
  for (let i = 0; tail(high, df) > target; i++) {
    if (i >= 1023) throw new RangeError("Student t quantile exceeds the finite numeric range");
    high *= 2;
  }
  for (let i = 0; i < 100; i++) {
    const middle = low + (high - low) / 2;
    if (tail(middle, df) > target) low = middle; else high = middle;
  }
  return (p < 0.5 ? -1 : 1) * (low + (high - low) / 2);
}

function sample(data: Data): { average: number; variance: number; n: number } {
  if (data.length < 2) throw new RangeError("Inference requires at least two observations");
  if (data.some((value) => !Number.isFinite(value))) throw new TypeError("Inference requires finite observations; clean missing data first");
  const result = { average: mean(data), variance: variance(data), n: data.length };
  if (!Number.isFinite(result.average) || !Number.isFinite(result.variance)) throw new RangeError("Inference sample magnitude exceeds numeric range");
  return result;
}

function interval(estimate: number, se: number, df: number, level: number): ConfidenceInterval {
  if (!Number.isFinite(level) || level <= 0 || level >= 1) throw new RangeError("Confidence level must be strictly between 0 and 1");
  const margin = -studentTQuantile((1 - level) / 2, df) * se;
  return { lower: estimate - margin, upper: estimate + margin, level };
}

/** Two-sided Student t confidence interval for a population mean. */
export function meanConfidenceInterval(data: Data, level = 0.95): ConfidenceInterval {
  const stats = sample(data);
  return interval(stats.average, Math.sqrt(stats.variance / stats.n), stats.n - 1, level);
}

/** Two-sided one-sample t test of H0: population mean = nullMean. */
export function tTest(data: Data, nullMean = 0, level = 0.95): TTestResult {
  if (!Number.isFinite(nullMean)) throw new RangeError("tTest: null mean must be finite");
  const stats = sample(data);
  if (stats.variance === 0) throw new RangeError("tTest: sample variance must be positive");
  const se = Math.sqrt(stats.variance / stats.n);
  const statistic = (stats.average - nullMean) / se;
  const df = stats.n - 1;
  return { statistic, degreesOfFreedom: df, pValue: 2 * tail(Math.abs(statistic), df), estimate: stats.average, nullValue: nullMean,
    confidenceInterval: interval(stats.average, se, df, level) };
}

/** Two-sided Welch test of H0: independent population means are equal. */
export function welchTTest(x: Data, y: Data, level = 0.95): TTestResult {
  const a = sample(x), b = sample(y);
  const vx = a.variance / a.n, vy = b.variance / b.n;
  if (vx + vy === 0) throw new RangeError("welchTTest: combined sample variance must be positive");
  const estimate = a.average - b.average;
  const se = Math.sqrt(vx + vy);
  // Normalize first to avoid squaring very large/small variances.
  const ratio = vx / (vx + vy);
  const df = 1 / (ratio ** 2 / (a.n - 1) + (1 - ratio) ** 2 / (b.n - 1));
  const statistic = estimate / se;
  return { statistic, degreesOfFreedom: df, pValue: 2 * tail(Math.abs(statistic), df), estimate, nullValue: 0,
    confidenceInterval: interval(estimate, se, df, level) };
}
