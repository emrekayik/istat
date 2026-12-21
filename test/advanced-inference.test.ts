import { expect, test } from "bun:test";
import * as s from "../src/istat";
import { evaluate } from "../src/core/parser";

test("paired t tests preserve order and test a specified difference", () => {
  expect(s.pairedTTest([2,4,6], [1,2,3], 1, .9)).toEqual(s.tTest([1,2,3],1,.9));
  expect(() => s.pairedTTest([1,2],[1])).toThrow("equal");
  expect(() => s.pairedTTest([1,2],[1,2])).toThrow("variance");
  expect(() => s.pairedTTest([1,2],[NaN,2])).toThrow("finite");
});

test("pooled standardized differences preserve sign and correct small samples", () => {
  const x = [1,2,3], y = [2,3,4];
  expect(s.cohensD(x,y)).toBe(-1);
  expect(s.hedgesG(y,x)).toBeCloseTo(Math.sqrt(2/Math.PI),12);
  expect(() => s.cohensD([1,1],[2,2])).toThrow("variance");
  expect(() => s.hedgesG([1],[2,3])).toThrow();
});

test("Levene defaults to median and validates group spread", () => {
  const groups = [[1,3,4,7],[2,3,4,5]];
  expect(s.leveneTest(groups)).toEqual(s.leveneTest(groups,"median"));
  expect(() => s.leveneTest(groups, "bad" as "mean")).toThrow("center");
  expect(() => s.leveneTest([[1,1],[2,2]])).toThrow("variance");
});

test("Shapiro-Wilk covers the exact three-point case and both approximation regimes", () => {
  expect(s.shapiroWilk([3,1,2]).pValue).toBeCloseTo(1,12);
  expect(s.shapiroWilk([0,0,0,0,1]).pValue).toBeLessThan(.01);
  expect(() => s.shapiroWilk([1,2])).toThrow("5000");
  expect(() => s.shapiroWilk([1,1,1])).toThrow("constant");
  expect(() => s.shapiroWilk([0,NaN,1])).toThrow("finite");
  expect(() => s.shapiroWilk(Array(5001).fill(2))).toThrow("5000");
  const x = Array.from({length:5000}, (_,i)=>i);
  expect(s.shapiroWilk(x).statistic).toBeCloseTo(s.shapiroWilk(x.map(v=>v*1e150)).statistic,10);
});

test("binary logistic regression returns probabilities and rejects unidentified fits", () => {
  const x = [[0],[0],[0],[1],[1],[1]];
  const y = [0,0,1,0,1,1];
  const fit = s.logisticRegression(x,y);
  expect(fit.predict([0])).toBeCloseTo(1/3,12);
  expect(fit.predict([1])).toBeCloseTo(2/3,12);
  expect(fit.coefficients[0]).toBeCloseTo(Math.log(4),12);
  expect(() => fit.predict([NaN])).toThrow();
  expect(() => s.logisticRegression(x,[0,1,2,1,1,0])).toThrow("binary");
  expect(() => s.logisticRegression(x,[0,0,0,1,1,1])).toThrow("separation");
  expect(() => s.logisticRegression(x.map(([v])=>[v!,v!]),y)).toThrow("rank");
  expect(() => s.logisticRegression(x,[0,0,0,0,0,0])).toThrow();
});

test("Tukey-Kramer comparisons are signed, simultaneous and handle ties", () => {
  const x = [1,2,3], y = [3,4,5];
  const result = s.tukeyHSD([x,y], .90).comparisons[0]!;
  expect(result.adjustedPValue).toBeCloseTo(s.welchTTest(x,y).pValue,11);
  expect(result.difference).toBe(-2);
  expect(result.confidenceInterval.upper).toBeCloseTo(s.welchTTest(x,y,.90).confidenceInterval.upper,10);
  const equal = s.tukeyHSD([x,x,y]).comparisons[0]!;
  expect(equal.adjustedPValue).toBe(1);
  expect([equal.group1,equal.group2]).toEqual([1,2]);
  expect(() => s.tukeyHSD([x,y],1)).toThrow("level");
  expect(() => s.tukeyHSD([[1,1],[2,2]])).toThrow("variance");
});

test("new methods are callable from iStat scripts", () => {
  expect(evaluate("pairedTTest([3 5 8],[1 2 4]).estimate").lastValue).toBe(3);
  expect(evaluate("cohensD([1 2 3],[2 3 4])").lastValue).toBe(-1);
  expect(evaluate("hedgesG([1 2 3],[2 3 4])").lastValue).toBeCloseTo(-.79788456,7);
  expect(evaluate("shapiroWilk([1 2 3]).pValue").lastValue).toBeCloseTo(1);
  expect(evaluate('leveneTest([1 2 4;3 4 7],"mean").dfWithin').lastValue).toBe(4);
  expect(evaluate("tukeyHSD([1 2 3;3 4 5]).dfWithin").lastValue).toBe(4);
  expect(evaluate("m=logisticRegression([0;0;0;1;1;1],[0 0 1 0 1 1]); m.predict([1])").lastValue).toBeCloseTo(2/3);
});

test("group comparisons preserve differences after a large shared translation", () => {
  const groups = [[0,2,4,6], [2,4,6,8], [2,4,8,10]];
  const shifted = groups.map(row => row.map(v => 1e16 + v));
  for (const center of ["median","mean"] as const) {
    expect(s.leveneTest(shifted,center).statistic).toBeCloseTo(s.leveneTest(groups,center).statistic,10);
  }
  expect(s.cohensD(shifted[0]!, shifted[1]!)).toBeCloseTo(s.cohensD(groups[0]!,groups[1]!),10);
  expect(s.tukeyHSD(shifted).comparisons[0]!.difference).toBe(-2);
});
