import { normalCdf, normalQuantile } from "../probability/normal";
import { scaledCenter } from "../internal/center";
import { assertFiniteData } from "../internal/validate";
import type { Data } from "../internal/types";

function poly(x: number, ...coefficients: number[]): number {
  return coefficients.reduceRight((sum, coefficient) => sum * x + coefficient, 0);
}

function weights(n: number) {
  if (n === 3) return [Math.SQRT1_2];
  const a = Array.from({ length: Math.floor(n / 2) }, (_, i) => -normalQuantile((i + .625) / (n + .25)));
  const norm2 = 2 * a.reduce((sum, v) => sum + v * v, 0);
  const t = 1 / Math.sqrt(n);
  const extreme = [a[0]! / Math.sqrt(norm2) + poly(t, 0, .221157, -.147981, -2.07119, 4.434685, -2.706056)];
  if (n > 5) extreme.push(a[1]! / Math.sqrt(norm2) + poly(t, 0, .042981, -.293762, -1.752461, 5.682633, -3.582633));
  // Preserve unit norm after replacing the outer one or two order statistics.
  const remaining = extreme.reduce((s, v) => s - 2 * v * v, 1);
  const original = extreme.reduce((s, _, i) => s - 2 * a[i]! ** 2, norm2);
  return a.map((v, i) => extreme[i] ?? v * Math.sqrt(remaining / original));
}

function significance(w: number, n: number) {
  if (n === 3) return Math.max(0, 1 - 6 * Math.acos(Math.sqrt(w)) / Math.PI);
  const y = Math.log1p(-w);
  if (n <= 11) {
    const delta = .459 * n - 2.273 - y;
    if (delta <= 0) return 1e-19;
    const m = poly(n, .544, -.39978, .025054, -.0006714);
    const sd = Math.exp(poly(n, 1.3822, -.77857, .062767, -.0020322));
    return normalCdf((m + Math.log(delta)) / sd);
  }
  const l = Math.log(n);
  const m = poly(l, -1.5861, -.31082, -.083751, .0038915);
  const sd = Math.exp(poly(l, -.4803, -.082676, .0030302));
  return normalCdf((m - y) / sd);
}

/** Shapiro-Wilk normality test, complete samples only (Royston AS R94). */
export function shapiroWilk(data: Data) {
  const n = data.length;
  if (n < 3 || n > 5000) throw new RangeError("shapiroWilk: expected 3 to 5000 observations");
  assertFiniteData(data, "shapiroWilk");
  const x = scaledCenter(data).values.sort((a, b) => a - b);
  const ss = x.reduce((s, v) => s + v * v, 0);
  if (!ss) throw new RangeError("shapiroWilk: constant data or unsupported magnitude");
  const projection = weights(n).reduce((s, a, i) => s + a * (x[n - 1 - i]! - x[i]!), 0);
  const statistic = Math.min(1, projection ** 2 / ss);
  return { statistic, pValue: statistic === 1 ? 1 : significance(statistic, n), n };
}
