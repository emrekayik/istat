import type { Matrix } from "../internal/types";
import { assertFiniteData } from "../internal/validate";
import { normalCdf, normalPdf } from "../probability/normal";
import { anovaOneWay } from "./anova";
import { studentTCdf, studentTQuantile } from "../inference";

// Positive nodes and weights of the 16-point Gauss-Legendre rule.
const rule = [
  [.09501250983763744, .1894506104550685], [.2816035507792589, .1826034150449236],
  [.4580167776572274, .16915651939500254], [.6178762444026438, .14959598881657673],
  [.755404408355003, .12462897125553387], [.8656312023878318, .09515851168249278],
  [.9445750230732326, .06225352393864789], [.9894009349916499, .027152459411754095],
] as const;

function quadrature(lo: number, hi: number, width: number) {
  const points: { x: number; weight: number }[] = [];
  const count = Math.ceil((hi - lo) / width);
  const half = (hi - lo) / (2 * count);
  for (let i = 0; i < count; i++) {
    const midpoint = lo + (2 * i + 1) * half;
    for (const [node, weight] of rule) {
      points.push({ x: midpoint - half * node, weight: weight * half },
                  { x: midpoint + half * node, weight: weight * half });
    }
  }
  return points;
}

// Condition on the minimum of k standard normals and on sqrt(chi-square/df).
// Integrating the survival probability directly avoids subtracting a CDF near 1.
function studentizedRangeTail(k: number, df: number) {
  if (k === 2) return (q: number) => 2 * studentTCdf(-q / Math.SQRT2, df);
  const minima = quadrature(-11, 9, 2).map(({x,weight}) => {
    const above = normalCdf(-x);
    return { x, above, mass: weight * k * normalPdf(x) * above ** (k - 1) };
  });
  const mode = Math.sqrt(df - 1);
  const lower = Math.max(0, mode - 10);
  const upper = mode + 10;
  // Relative chi density, normalized numerically to avoid large gamma factors.
  const density = (x: number) => Math.exp((df - 1) * Math.log(x / mode) - (x - mode) * (x + mode) / 2);
  const nodes = quadrature(lower, upper, 1.5);
  const norm = nodes.reduce((s, {x,weight}) => s + weight * density(x), 0);
  return (q: number) => {
    if (q === 0) return 1;
    const scale = q / Math.sqrt(df);
    // For large q only the left edge of the chi distribution contributes.
    const limit = Math.min(upper, 22 / scale);
    if (limit <= lower) return 0;
    const points = limit === upper && scale <= 1 ? nodes :
      quadrature(lower, limit, Math.min(1.5, 2 / scale));
    let tail = 0;
    for (const {x, weight} of points) {
      let conditional = 0;
      for (const m of minima) {
        const ratio = normalCdf(-m.x - scale * x) / m.above;
        conditional -= m.mass * Math.expm1((k - 1) * Math.log1p(-Math.min(1, ratio)));
      }
      tail += weight * density(x) * conditional;
    }
    return Math.min(1, tail / norm);
  };
}

/** Simultaneous all-pairs intervals under equal variances, with unequal group sizes allowed. */
export function tukeyHSD(groups: Matrix, level = .95) {
  if (!(level > 0 && level < 1) || !Number.isFinite(level)) throw new RangeError("tukeyHSD: invalid confidence level");
  if (groups.some(row => !Array.isArray(row) || row.length < 2))
    throw new RangeError("tukeyHSD: need at least two observations per group");
  // A common origin preserves small contrasts when the means themselves round.
  const origin = groups[0]?.[0] ?? 0;
  const shifted = groups.map(row => {
    assertFiniteData(row, "tukeyHSD");
    return row.map(value => value - origin);
  });
  const { groupMeans, groupSizes, dfWithin, sumSquaresWithin } = anovaOneWay(shifted);
  const mse = sumSquaresWithin / dfWithin;
  const tail = studentizedRangeTail(groups.length, dfWithin);
  let low = 0, high = 2;
  if (groups.length === 2) high = -Math.SQRT2 * studentTQuantile((1 - level) / 2, dfWithin);
  else {
    while (tail(high) > 1 - level) high *= 2;
    for (let i = 0; i < 42; i++) {
      const q = (low + high) / 2;
      if (tail(q) > 1 - level) low = q;
      else high = q;
    }
  }
  const comparisons = [];
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const difference = groupMeans[i]! - groupMeans[j]!;
      const se = Math.sqrt(mse * (1 / groupSizes[i]! + 1 / groupSizes[j]!) / 2);
      const statistic = Math.abs(difference) / se;
      const margin = high * se;
      comparisons.push({
        group1: i + 1, group2: j + 1, difference, statistic, adjustedPValue: tail(statistic),
        confidenceInterval: { lower: difference - margin, upper: difference + margin, level },
      });
    }
  }
  return { comparisons, dfWithin, criticalValue: high };
}
