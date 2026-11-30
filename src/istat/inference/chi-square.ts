import type { Data, Matrix } from "../internal/types";
import { gammaQ } from "../internal/gamma";

export interface ChiSquareResult {
  statistic: number;
  pValue: number;
  degreesOfFreedom: number;
  expected: number[];
  minExpected: number;
  smallExpectedCount: number;
}
export interface ContingencyResult extends Omit<ChiSquareResult, "expected"> {
  expected: number[][];
  cramersV: number;
  correction: boolean;
}

function counts(data: Data): number {
  if (data.some((value) => !Number.isSafeInteger(value) || value < 0)) throw new RangeError("Chi-square observed counts must be non-negative safe integers");
  const total = data.reduce((sum, value) => sum + value, 0);
  if (!Number.isSafeInteger(total) || total <= 0) throw new RangeError("Chi-square count total must be a positive safe integer");
  return total;
}
function result(statistic: number, df: number, expected: number[]): ChiSquareResult {
  let minExpected = Infinity, smallExpectedCount = 0;
  for (const value of expected) { minExpected = Math.min(minExpected, value); if (value < 5) smallExpectedCount++; }
  return { statistic, pValue: gammaQ(df / 2, statistic / 2), degreesOfFreedom: df, expected, minExpected, smallExpectedCount };
}

/** Pearson goodness-of-fit test. Expected frequencies must sum to the observed total. */
export function chiSquareTest(observed: Data, expected?: Data): ChiSquareResult {
  if (observed.length < 2) throw new RangeError("chiSquareTest: at least two categories are required");
  const total = counts(observed);
  const target = expected ? [...expected] : observed.map(() => total / observed.length);
  if (target.length !== observed.length) throw new RangeError("chiSquareTest: category lengths must match");
  if (target.some((value) => !Number.isFinite(value) || value <= 0)) throw new RangeError("chiSquareTest: expected frequencies must be positive and finite");
  const targetTotal = target.reduce((sum, value) => sum + value, 0);
  if (Math.abs(targetTotal - total) > 1e-8 * total) throw new RangeError("chiSquareTest: expected and observed totals must match");
  const statistic = observed.reduce((sum, value, i) => sum + (value - target[i]!) ** 2 / target[i]!, 0);
  return result(statistic, observed.length - 1, target);
}

/** Pearson independence test; optional Yates correction applies only to 2×2 tables. */
export function chiSquareIndependence(table: Matrix, correction = false): ContingencyResult {
  const columns = table[0]?.length ?? 0;
  if (table.length < 2 || columns < 2 || table.some((row) => row.length !== columns)) throw new RangeError("chiSquareIndependence: expected a rectangular table of at least 2×2");
  const flat = table.flat();
  const total = counts(flat);
  const rowTotals = table.map((row) => row.reduce((sum, value) => sum + value, 0));
  const columnTotals = Array.from({ length: columns }, (_, j) => table.reduce((sum, row) => sum + row[j]!, 0));
  if ([...rowTotals, ...columnTotals].some((value) => value === 0)) throw new RangeError("chiSquareIndependence: every margin must be positive");
  const expected = rowTotals.map((row) => columnTotals.map((column) => row / total * column));
  const corrected = Boolean(correction) && table.length === 2 && columns === 2;
  let statistic = 0, uncorrected = 0;
  table.forEach((row, i) => row.forEach((observed, j) => {
    const e = expected[i]![j]!, difference = Math.abs(observed - e);
    uncorrected += difference ** 2 / e;
    statistic += Math.max(0, difference - (corrected ? 0.5 : 0)) ** 2 / e;
  }));
  return { ...result(statistic, (table.length - 1) * (columns - 1), expected.flat()), expected,
    cramersV: Math.sqrt(uncorrected / total / Math.min(table.length - 1, columns - 1)), correction: corrected };
}
