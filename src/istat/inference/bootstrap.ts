import type { Data } from "../internal/types";
import { mean } from "../descriptive/mean";
import { variance } from "../descriptive/variance";
import { quantile } from "../descriptive/quantile";
import { createRandom, runif } from "../probability/random";

export interface BootstrapOptions {
  resamples?: number;
  level?: number;
  seed?: number;
  random?: () => number;
  method?: "percentile" | "basic";
}
export interface BootstrapResult {
  estimate: number;
  lower: number;
  upper: number;
  level: number;
  standardError: number;
  bias: number;
  resamples: number;
  method: "percentile" | "basic";
}

/** Nonparametric bootstrap of a scalar statistic, sampling observations with replacement. */
export function bootstrapCI(data: Data, statistic: (sample: number[]) => number = mean, options: BootstrapOptions = {}): BootstrapResult {
  if (data.length < 2 || data.some((value) => !Number.isFinite(value))) throw new TypeError("bootstrapCI: at least two finite observations are required");
  if (typeof statistic !== "function") throw new TypeError("bootstrapCI: statistic must be a function");
  const { resamples = 2000, level = 0.95, method = "percentile" } = options;
  if (!Number.isInteger(resamples) || resamples < 2 || resamples > 100000) throw new RangeError("bootstrapCI: resamples must be an integer in [2, 100000]");
  if (!Number.isFinite(level) || level <= 0 || level >= 1) throw new RangeError("bootstrapCI: level must be strictly between 0 and 1");
  if (resamples * data.length > 10_000_000) throw new RangeError("bootstrapCI: resampling budget exceeds 10,000,000 draws");
  if (method !== "percentile" && method !== "basic") throw new RangeError("bootstrapCI: method must be percentile or basic");
  if (options.seed !== undefined && options.random !== undefined) throw new TypeError("bootstrapCI: choose either seed or random");
  const random = options.seed === undefined ? options.random ?? runif : createRandom(options.seed).runif;
  if (typeof random !== "function") throw new TypeError("bootstrapCI: random must be a function");
  const compute = (sample: number[]) => {
    const value = statistic(sample);
    if (!Number.isFinite(value)) throw new TypeError("bootstrapCI: statistic must return a finite number");
    return value;
  };
  const estimate = compute([...data]);
  const distribution: number[] = [];
  const sample = new Array<number>(data.length);
  for (let i = 0; i < resamples; i++) {
    sample.length = data.length;
    for (let j = 0; j < data.length; j++) {
      const draw = random();
      if (!Number.isFinite(draw) || draw < 0 || draw >= 1) throw new RangeError("bootstrapCI: random draws must be in [0, 1)");
      sample[j] = data[Math.floor(draw * data.length)]!;
    }
    distribution.push(compute(sample));
  }
  const alpha = (1 - level) / 2;
  const lowerPercentile = quantile(distribution, alpha), upperPercentile = quantile(distribution, 1 - alpha);
  const lower = method === "basic" ? 2 * estimate - upperPercentile : lowerPercentile;
  const upper = method === "basic" ? 2 * estimate - lowerPercentile : upperPercentile;
  const standardError = Math.sqrt(variance(distribution)), bias = mean(distribution) - estimate;
  if (![lower, upper, standardError, bias].every(Number.isFinite)) throw new RangeError("bootstrapCI: statistic magnitude exceeds numeric range");
  return { estimate, lower, upper, level, standardError, bias, resamples, method };
}
