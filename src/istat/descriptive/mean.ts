import { assertNonEmpty } from "../internal/validate";
import type { Data } from "../internal/types";

/**
 * Computes the arithmetic mean of a dataset.
 *
 * @param {Data} data - A non-empty readonly array of numbers (`number[]`).
 * @returns {number} The arithmetic mean.
 *
 * @example
 * ```ts
 * const values: number[] = [1, 2, 3, 4, 5];
 * const result = mean(values);
 * console.log(result); // => 3
 * ```
 */
export function mean(data: Data): number {
  assertNonEmpty(data, "mean");
  return compensatedMean(data, 1);
}

// Neumaier summation retains low-order terms when large values cancel.
function compensatedMean(data: Data, scale: number): number {
  const first = data[0]!;
  let constant = true;
  let sum = 0;
  let correction = 0;
  for (const value of data) {
    if (value == null || Number.isNaN(value)) return NaN;
    if (value !== first) constant = false;
    const x = value / scale;
    const next = sum + x;
    if (!Number.isFinite(next)) {
      if (Number.isFinite(sum) && Number.isFinite(x) && scale === 1) {
        // A power of two keeps the rescaling exact for normal numbers.
        return compensatedMean(data, 2 ** Math.ceil(Math.log2(data.length)));
      }
    } else {
      correction += Math.abs(sum) >= Math.abs(x)
        ? (sum - next) + x
        : (x - next) + sum;
    }
    sum = next;
  }
  if (constant) return first;
  const total = sum + correction;
  // The correction itself may push a finite sum past Number.MAX_VALUE.
  if (!Number.isFinite(total) && Number.isFinite(sum)) {
    return (sum / data.length + correction / data.length) * scale;
  }
  return (total / data.length) * scale;
}
