import { logGamma } from "../probability/special";

/** Upper regularized gamma Q(a,x); computes the small upper tail directly. */
export function gammaQ(a: number, x: number): number {
  if (a <= 0 || !Number.isFinite(a) || x < 0 || Number.isNaN(x)) throw new RangeError("Invalid gamma parameters");
  if (x === 0) return 1;
  if (x === Infinity) return 0;
  const factor = Math.exp(a * Math.log(x) - x - logGamma(a));
  const clamp = (value: number) => Math.max(0, Math.min(1, value));
  if (x < a + 1) {
    let term = 1 / a, sum = term;
    for (let i = 1; i <= 10_000; i++) {
      term *= x / (a + i); sum += term;
      if (Math.abs(term) <= Math.abs(sum) * 2e-14) return clamp(1 - sum * factor);
    }
  } else {
    const protect = (value: number) => Math.abs(value) < 1e-300 ? (value < 0 ? -1e-300 : 1e-300) : value;
    let b = x + 1 - a, c = 1e300, d = 1 / protect(b), h = d;
    for (let i = 1; i <= 10_000; i++) {
      const an = -i * (i - a); b += 2;
      d = 1 / protect(an * d + b); c = protect(b + an / c);
      const delta = d * c; h *= delta;
      if (Math.abs(delta - 1) <= 2e-14) return clamp(factor * h);
    }
  }
  throw new RangeError("Gamma probability did not converge");
}
