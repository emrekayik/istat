import { mean } from "../descriptive/mean";
import type { Data } from "./types";

// Keep the low part of the center separate. Adding it back to a large
// mean can round it away again before the subtraction.
export function centered(data: Data) {
  const origin = mean(data);
  const values = data.map(x => x - origin);
  const offset = mean(values);
  for (let i = 0; i < values.length; i++) values[i] = values[i]! - offset;
  return { origin, offset, values };
}

// Rescale before squaring. Dimensionless statistics are invariant to this step.
export function scaledCenter(data: Data) {
  const center = centered(data);
  const { values } = center;
  let scale = 0;
  for (const x of values) scale = Math.max(scale, Math.abs(x));
  if (scale > 0) {
    for (let i = 0; i < values.length; i++) values[i] = values[i]! / scale;
  }
  return { ...center, scale: scale || 1 };
}
