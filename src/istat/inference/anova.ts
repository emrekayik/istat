import { centered } from "../internal/center";
import { median } from "../descriptive/median";
import { assertFiniteData } from "../internal/validate";
import type { Data } from "../internal/types";
import { mean } from "../descriptive/mean";
import { regularizedBeta } from "../internal/beta";

export interface AnovaResult {
  statistic: number;
  pValue: number;
  dfBetween: number;
  dfWithin: number;
  sumSquaresBetween: number;
  sumSquaresWithin: number;
  etaSquared: number;
  groupMeans: number[];
  groupSizes: number[];
}

/** Classical one-way ANOVA; each row is an independent group. */
export function anovaOneWay(groups: readonly Data[]): AnovaResult {
  if (!Array.isArray(groups) || groups.length < 2) throw new RangeError("anovaOneWay: at least two groups are required");
  for (const group of groups) {
    if (!Array.isArray(group) || !group.length) throw new RangeError("anovaOneWay: groups cannot be empty");
    if (group.some((value) => !Number.isFinite(value))) throw new TypeError("anovaOneWay: observations must be finite");
  }
  const groupSizes = groups.map((group) => group.length);
  const total = groupSizes.reduce((sum, count) => sum + count, 0);
  if (total <= groups.length) throw new RangeError("anovaOneWay: residual degrees of freedom must be positive");
  const groupMeans = groups.map(mean);
  // Weight before summing to avoid overflowing count * mean.
  const grandMean = groupMeans.reduce((sum, value, i) => sum + value * (groupSizes[i]! / total), 0);
  let between = 0, within = 0;
  groups.forEach((group, i) => {
    between += group.length * (groupMeans[i]! - grandMean) ** 2;
    for (const value of group) within += (value - groupMeans[i]!) ** 2;
  });
  if (![between, within].every(Number.isFinite)) throw new RangeError("anovaOneWay: sample magnitude exceeds numeric range");
  if (within === 0) throw new RangeError("anovaOneWay: within-group variance must be positive");
  const dfBetween = groups.length - 1, dfWithin = total - groups.length;
  const statistic = (between / dfBetween) / (within / dfWithin);
  const pValue = regularizedBeta(dfWithin / (dfWithin + dfBetween * statistic), dfWithin / 2, dfBetween / 2);
  return { statistic, pValue, dfBetween, dfWithin, sumSquaresBetween: between,
    sumSquaresWithin: within, etaSquared: between === 0 ? 0 : 1 / (1 + within / between), groupMeans, groupSizes };
}

/** Levene test, or the Brown-Forsythe variant when centered at the median. */
export function leveneTest(groups: readonly Data[], center: "median" | "mean" = "median") {
  if (center !== "median" && center !== "mean") throw new RangeError("leveneTest: center must be median or mean");
  const deviations = groups.map(group => {
    if (!Array.isArray(group) || group.length < 2) throw new RangeError("leveneTest: need two observations per group");
    assertFiniteData(group, "leveneTest");
    const { values } = centered(group);
    const location = center === "median" ? median(values) : 0;
    return values.map(value => Math.abs(value - location));
  });
  const { statistic, pValue, dfBetween, dfWithin } = anovaOneWay(deviations);
  return { statistic, pValue, dfBetween, dfWithin, center };
}
