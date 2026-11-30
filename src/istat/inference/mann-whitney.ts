import type { Data } from "../internal/types";
import { gammaQ } from "../internal/gamma";

export type MannWhitneyMethod = "auto" | "exact" | "asymptotic";
export interface MannWhitneyResult {
  statistic: number;
  u2: number;
  pValue: number;
  rankBiserial: number;
  method: "exact" | "asymptotic";
  ties: boolean;
  continuity: boolean;
  n1: number;
  n2: number;
}

function exactProbability(n1: number, n2: number, u: number): number {
  const k = Math.min(n1, n2), n = n1 + n2;
  const maxSum = k * (2 * n - k + 1) / 2;
  const counts = Array.from({ length: k + 1 }, () => new Float64Array(maxSum + 1));
  counts[0]![0] = 1;
  // Count rank subsets by cardinality and rank sum, without enumeration.
  for (let rank = 1; rank <= n; rank++) {
    for (let size = Math.min(k, rank); size >= 1; size--) {
      for (let sum = Math.min(maxSum, size * (2 * rank - size + 1) / 2); sum >= rank; sum--) {
        counts[size]![sum] = counts[size]![sum]! + counts[size - 1]![sum - rank]!;
      }
    }
  }
  const offset = k * (k + 1) / 2;
  let lowerTail = 0, total = 0;
  for (let sum = offset; sum <= maxSum; sum++) {
    total += counts[k]![sum]!;
    if (sum - offset <= u) lowerTail += counts[k]![sum]!;
  }
  return Math.min(1, 2 * lowerTail / total);
}

/** Two-sided Mann–Whitney U test, with average tied ranks and tie-corrected variance. */
export function mannWhitneyU(x: Data, y: Data, method: MannWhitneyMethod = "auto", continuity = true): MannWhitneyResult {
  if (!x.length || !y.length) throw new RangeError("mannWhitneyU: samples cannot be empty");
  if (x.some((v) => !Number.isFinite(v)) || y.some((v) => !Number.isFinite(v))) throw new TypeError("mannWhitneyU: observations must be finite");
  if (!["auto", "exact", "asymptotic"].includes(method)) throw new RangeError("mannWhitneyU: unknown method");
  const observations = [...x.map((value) => ({ value, first: true })), ...y.map((value) => ({ value, first: false }))].sort((a, b) => a.value - b.value);
  const n = observations.length, product = x.length * y.length;
  let rankSum = 0, tieCorrection = 0;
  for (let i = 0; i < n;) {
    let end = i + 1;
    while (end < n && observations[end]!.value === observations[i]!.value) end++;
    const count = end - i, rank = (i + 1 + end) / 2;
    for (let j = i; j < end; j++) if (observations[j]!.first) rankSum += rank;
    tieCorrection += count ** 3 - count;
    i = end;
  }
  const statistic = rankSum - x.length * (x.length + 1) / 2, u2 = product - statistic;
  const ties = tieCorrection > 0;
  const small = Math.min(x.length, y.length) <= 8 && n <= 60;
  const selected = method === "auto" ? (!ties && small ? "exact" : "asymptotic") : method;
  if (selected === "exact" && ties) throw new RangeError("mannWhitneyU: exact method does not support ties");
  if (selected === "exact" && !small) throw new RangeError("mannWhitneyU: exact method requires min(n1,n2) <= 8 and n1+n2 <= 60");
  let pValue: number;
  if (selected === "exact") pValue = exactProbability(x.length, y.length, Math.min(statistic, u2));
  else {
    const variance = product / 12 * (n + 1 - tieCorrection / (n * (n - 1)));
    const distance = Math.max(0, Math.abs(statistic - product / 2) - (continuity ? 0.5 : 0));
    pValue = variance <= 0 ? 1 : gammaQ(0.5, distance ** 2 / (2 * variance));
  }
  return { statistic, u2, pValue, method: selected, ties, continuity: selected === "asymptotic" && Boolean(continuity),
    rankBiserial: 2 * statistic / product - 1, n1: x.length, n2: y.length };
}
