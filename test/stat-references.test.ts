import { expect, test } from "bun:test";
import * as istat from "../src/istat";
import fixture from "./fixtures/stat-references.json";

type Case = [string, unknown[], string, number, number];
const cases = fixture.cases as Case[];
const functions = istat as unknown as Record<string, (...args: unknown[]) => unknown>;

for (const name of new Set(cases.map(row => row[0]))) {
  test(`${name} agrees with R and SciPy/NumPy`, () => {
    const failures: string[] = [];
    const cache = new Map<string, unknown>();
    for (const [fn, args, field, scipy, r] of cases) {
      if (fn !== name) continue;
      const key = JSON.stringify(args);
      if (!cache.has(key)) cache.set(key, functions[fn]!(...args));
      let value = cache.get(key);
      if (field) {
        for (const key of field.split(".")) value = (value as Record<string, unknown>)[key];
      }
      // An absolute tolerance would accept zero for tiny but representable tails.
      const probability = /Cdf$|Pmf$|Pdf$/.test(fn) || field === "pValue";
      for (const [source, expected] of [["R", r], ["SciPy/NumPy", scipy]] as const) {
        // R uses an approximate qtukey inversion and the previous IRLS weights in vcov.
        const rTukey = source === "R" && fn === "tukeyHSD" && field.includes("confidenceInterval");
        const rLogit = source === "R" && fn === "logisticRegression" && field.startsWith("standardErrors");
        const tolerance = rTukey ? 3e-8 : rLogit ? 5e-10 :
          Math.max(probability ? 0 : 1e-12, 1e-10 * Math.abs(expected));
        if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value - expected) > tolerance) {
          failures.push(`${fn}(${JSON.stringify(args)}) ${field}: ${value} vs ${source} ${expected}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
}
