import { expect, test } from "bun:test";
import * as stats from "../src/istat";
import { createEnvironment, evaluate } from "../src/core/parser";

test("bootstrap percentile intervals match an explicit resampling distribution", () => {
  const draws = [0, 0, 0, 0.9, 0.9, 0, 0.9, 0.9];
  let index = 0;
  const result = stats.bootstrapCI([0, 1], stats.mean, { resamples: 4, level: 0.5, random: () => draws[index++]! });
  expect(result.estimate).toBe(0.5);
  expect(result.lower).toBeCloseTo(0.375, 12);
  expect(result.upper).toBeCloseTo(0.625, 12);
  expect(result.standardError).toBeCloseTo(Math.sqrt(1 / 6), 12);
  expect(result.bias).toBe(0);
  expect(result.method).toBe("percentile");
});

test("bootstrap supports basic intervals and repeatable user-defined statistics", () => {
  const data = [1, 2, 4, 8];
  const a = stats.bootstrapCI(data, stats.median, { seed: 42, resamples: 200 });
  expect(stats.bootstrapCI(data, stats.median, { seed: 42, resamples: 200 })).toEqual(a);
  expect(data).toEqual([1, 2, 4, 8]);
  const basic = stats.bootstrapCI([0, 4], stats.mean, { method: "basic", resamples: 4, level: 0.5, random: (() => { let i = 0; return () => i++ < 6 ? 0 : 0.9; })() });
  expect(basic.lower).toBe(3);
  expect(basic.upper).toBe(4);
  const result = evaluate(`answer = bootstrapCI([1 2 4 8], midpoint, 200, 0.95, 42);
    function value = midpoint(data)
      value = median(data);
    end`).lastValue;
  expect(result).toEqual(a);
  const env = createEnvironment();
  evaluate("setSeed(7); first = bootstrapCI([1 2 4 8], mean, 100); setSeed(7); second = bootstrapCI([1 2 4 8], mean, 100);", env);
  expect(env.get("first")).toEqual(env.get("second"));
});

test("bootstrap rejects invalid output, random draws and excessive work", () => {
  expect(() => stats.bootstrapCI([1, 2], () => NaN)).toThrow("finite");
  expect(() => stats.bootstrapCI([1, 2], stats.mean, { random: () => 1 })).toThrow("random");
  expect(() => stats.bootstrapCI([1, 2], stats.mean, { level: 1 })).toThrow("level");
  expect(() => stats.bootstrapCI(Array(1000).fill(1), stats.mean, { resamples: 100000 })).toThrow("budget");
});
