import { expect, test } from "bun:test";
import * as stats from "../src/istat";
import { evaluate } from "../src/core/parser";

test("Kruskal-Wallis uses pooled ranks, unequal groups and tie correction", () => {
  const r = stats.kruskalWallis([[1,2,3],[4,5,6],[7,8,9]]);
  expect(r.statistic).toBeCloseTo(7.2, 12);
  expect(r.pValue).toBeCloseTo(Math.exp(-3.6), 12);
  expect(r.degreesOfFreedom).toBe(2);
  expect(stats.kruskalWallis([[1,1],[2,2]]).statistic).toBeCloseTo(3, 12);
  expect(stats.kruskalWallis([[1,2],[1,2,3]]).groupSizes).toEqual([2,3]);
  expect(() => stats.kruskalWallis([[1],[1]])).toThrow();
  expect(() => stats.kruskalWallis([[1,NaN],[2]])).toThrow("finite");
  expect(evaluate("kruskalWallis([1 2 3; 4 5 6; 7 8 9]).statistic").lastValue).toBeCloseTo(7.2,12);
});

test("Friedman ranks within complete blocks and corrects tied ranks", () => {
  const blocks = Array.from({length:6},()=>[1,2,3]);
  const r = stats.friedmanTest(blocks);
  expect(r.statistic).toBeCloseTo(12,12);
  expect(r.pValue).toBeCloseTo(Math.exp(-6),12);
  expect(r.kendallsW).toBeCloseTo(1,12);
  expect(stats.friedmanTest(Array.from({length:6},()=>[1,1,3])).statistic).toBeCloseTo(12,12);
  expect(() => stats.friedmanTest([[1,2,3],[2,3]])).toThrow();
  expect(() => stats.friedmanTest([[1,1,1],[2,2,2]])).toThrow();
});

test("Dunn and Siegel-Castellan expose raw and multiplicity-adjusted comparisons", () => {
  const d = stats.dunnTest([[1,2,3],[4,5,6],[7,8,9]]);
  expect(d.comparisons).toHaveLength(3);
  const extreme = d.comparisons.find(c=>c.group1===1 && c.group2===3)!;
  expect(extreme.statistic).toBeCloseTo(6/Math.sqrt(5),12);
  expect(extreme.adjustedPValue).toBeCloseTo(Math.min(1,3*extreme.pValue),12);
  expect(d.adjustment).toBe("holm");
  const f = stats.friedmanPostHoc(Array.from({length:6},()=>[1,2,3]), "bonferroni");
  expect(f.comparisons[0]!.statistic).toBeCloseTo(Math.sqrt(3),12);
  f.comparisons.forEach(c=>expect(c.adjustedPValue).toBeCloseTo(Math.min(1,3*c.pValue),12));
  expect(() => stats.dunnTest([[1],[2]], "unknown" as any)).toThrow();
});
