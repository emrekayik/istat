import { logGamma } from "../probability/special";

// Regularized incomplete beta via a convergent continued fraction (Lentz).
function betaFraction(a: number, b: number, x: number): number {
  const tiny = 1e-300;
  const protect = (value: number) => Math.abs(value) < tiny ? (value < 0 ? -tiny : tiny) : value;
  let c = 1;
  let d = 1 / protect(1 - (a + b) * x / (a + 1));
  let h = d;
  for (let m = 1; m <= 1000; m++) {
    const even = m * (b - m) * x / ((a + 2 * m - 1) * (a + 2 * m));
    const odd = -(a + m) * (a + b + m) * x / ((a + 2 * m) * (a + 2 * m + 1));
    for (const [index, coefficient] of [even, odd].entries()) {
      d = 1 / protect(1 + coefficient * d);
      c = protect(1 + coefficient / c);
      const delta = d * c;
      h *= delta;
      if (index === 1 && Math.abs(delta - 1) < 3e-14) return h;
    }
  }
  throw new RangeError("Regularized beta did not converge");
}

export function regularizedBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const factor = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log1p(-x));
  return x < (a + 1) / (a + b + 2)
    ? factor * betaFraction(a, b, x) / a
    : 1 - factor * betaFraction(b, a, 1 - x) / b;
}

