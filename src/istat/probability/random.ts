/** Independent random stream. A seed makes simulations reproducible. */
export function createRandom(seed?: number) {
  let state: number | undefined;
  const setSeed = (value: number): void => {
    if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
      throw new RangeError("setSeed: seed must be an integer in [0, 4294967295]");
    }
    state = value >>> 0;
  };
  if (seed !== undefined) setSeed(seed);
  // Mulberry32; arithmetic is intentionally performed in unsigned 32 bits.
  const random = (): number => {
    if (state === undefined) return Math.random();
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const runif = (min = 0, max = 1): number => {
    if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max || !Number.isFinite(max - min)) {
      throw new RangeError("runif: bounds must be finite and max must be greater than min");
    }
    return random() * (max - min) + min;
  };
  const rnormSingle = (mean = 0, std = 1): number => {
    if (!Number.isFinite(mean) || !Number.isFinite(std) || std <= 0) {
      throw new RangeError("rnormSingle: mean must be finite and standard deviation must be positive and finite");
    }
    const z = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
    return z * std + mean;
  };
  const length = (n: number): void => {
    if (!Number.isInteger(n) || n < 1 || n > 1_000_000) {
      throw new RangeError("random sample size must be an integer in [1, 1000000]");
    }
  };
  const rnorm = (n: number, mean = 0, std = 1): number[] => {
    length(n);
    return Array.from({ length: n }, () => rnormSingle(mean, std));
  };
  const runifArray = (n: number, min = 0, max = 1): number[] => {
    length(n);
    return Array.from({ length: n }, () => runif(min, max));
  };
  return { setSeed, runif, rnormSingle, rnorm, runifArray };
}

const defaultRandom = createRandom();
export const { setSeed, runif, rnormSingle, rnorm, runifArray } = defaultRandom;
