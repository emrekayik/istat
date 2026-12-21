import { inverse } from "../matrix";
import { scaledCenter } from "../internal/center";
import type { Matrix, Data } from "../internal/types";

function sigmoid(z: number) {
  const e = Math.exp(-Math.abs(z));
  return z >= 0 ? 1 / (1 + e) : e / (1 + e);
}

function dot(a: Data, b: Data) {
  return a.reduce((sum, v, j) => sum + v * b[j]!, 0);
}

function likelihood(rows: Matrix, y: Data, beta: Data) {
  return rows.reduce((sum, row, i) => {
    const margin = (2 * y[i]! - 1) * dot(row, beta);
    return sum + Math.min(0, margin) - Math.log1p(Math.exp(-Math.abs(margin)));
  }, 0);
}

/** Unpenalized binary logit with intercept, damped Newton steps and Fisher standard errors. */
export function logisticRegression(x: Matrix, y: Data) {
  const p = x[0]?.length ?? 0;
  if (!p || x.length !== y.length || x.length <= p + 1)
    throw new RangeError("logisticRegression: need matching rows and more observations than parameters");
  if (x.some(row => !Array.isArray(row) || row.length !== p || row.some(v => !Number.isFinite(v))))
    throw new TypeError("logisticRegression: expected rectangular finite predictors");
  if (y.some(v => v !== 0 && v !== 1) || !y.includes(0) || !y.includes(1))
    throw new RangeError("logisticRegression: binary response must contain both 0 and 1");

  const columns = Array.from({length:p}, (_, j) => scaledCenter(x.map(row => row[j]!)));
  const rows = x.map((_, i) => [1, ...columns.map(c => c.values[i]!)]);
  let beta = new Array<number>(p + 1).fill(0);
  let logLikelihood = likelihood(rows, y, beta);
  const failure = "logisticRegression: deficient rank, separation or non-convergence";
  for (let iteration = 0; iteration < 80; iteration++) {
    const score = beta.map(() => 0);
    const info = beta.map(() => beta.map(() => 0));
    rows.forEach((row, i) => {
      const z = dot(row, beta);
      const residual = y[i] === 1 ? sigmoid(-z) : -sigmoid(z);
      const weight = sigmoid(z) * sigmoid(-z);
      row.forEach((v, j) => {
        score[j] = score[j]! + v * residual;
        for (let k = 0; k <= p; k++) info[j]![k] = info[j]![k]! + weight * v * row[k]!;
      });
    });
    let cov: number[][];
    try { cov = inverse(info); }
    catch { throw new RangeError(failure); }
    if (cov.some((row,j) => !(row[j]! > 0) || row[j]! * x.length > 1e14)) throw new RangeError(failure);
    const step = cov.map(row => dot(row, score));
    if (step.every(v => Math.abs(v) <= 1e-11)) {
      const coefficients = columns.map((c,j) => beta[j+1]! / c.scale);
      const transform = [1, ...columns.map(c => -(c.origin + c.offset) / c.scale)];
      const intercept = dot(transform, beta);
      const standardErrors = [
        Math.sqrt(dot(transform, cov.map(row => dot(row, transform)))),
        ...columns.map((c,j) => Math.sqrt(cov[j+1]![j+1]!) / c.scale),
      ];
      const predict = (row: Data) => {
        if (row.length !== p || row.some(v => !Number.isFinite(v))) throw new RangeError("Expected finite predictor row");
        return sigmoid(columns.reduce((z,c,j) =>
          z + coefficients[j]! * ((row[j]! - c.origin) - c.offset), beta[0]!));
      };
      return { intercept, coefficients, standardErrors, logLikelihood, fitted: x.map(predict), predict };
    }
    let fraction = 1;
    for (;;) {
      const candidate = beta.map((v,j) => v + fraction * step[j]!);
      const next = likelihood(rows, y, candidate);
      if (next >= logLikelihood - 1e-13 * (1 + Math.abs(logLikelihood))) {
        beta = candidate;
        logLikelihood = next;
        break;
      }
      fraction /= 2;
      if (fraction < 1e-10) throw new RangeError(failure);
    }
  }
  throw new RangeError(failure);
}
