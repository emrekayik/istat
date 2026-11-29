import { expect, test } from "bun:test";
import * as istat from "../src/istat";
import { createEnvironment, evaluate } from "../src/core/parser";

test("seeded random streams reproduce samples independently", () => {
  const first = istat.createRandom(42);
  const second = istat.createRandom(42);
  expect(first.runifArray(5)).toEqual(second.runifArray(5));
  expect(first.rnorm(5, 10, 2)).toEqual(second.rnorm(5, 10, 2));
  expect(() => first.setSeed(NaN)).toThrow("seed");
  expect(() => first.runif(0, Infinity)).toThrow();
  expect(() => first.rnormSingle(0, NaN)).toThrow();
});

test("language seeds are local to each environment", () => {
  const first = createEnvironment();
  const second = createEnvironment();
  evaluate("setSeed(42);", first);
  evaluate("setSeed(42);", second);
  const a = evaluate("rnorm(4)", first).lastValue;
  expect(evaluate("rnorm(4)", second).lastValue).toEqual(a);
  evaluate("runifArray(10);", first);
  evaluate("setSeed(42);", first);
  expect(evaluate("rnorm(4)", first).lastValue).toEqual(a);
});
