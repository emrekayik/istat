import type { Data } from "../internal/types";
import { assertFiniteData, assertNonEmpty } from "../internal/validate";
import { quantile } from "./quantile";

export interface BoxSummary {
  count: number;
  q1: number;
  median: number;
  q3: number;
  lowerWhisker: number;
  upperWhisker: number;
  outliers: number[];
}

/** Type-7 quartiles; whiskers end at observed values inside 1.5 IQR fences. */
export function boxSummary(data: Data): BoxSummary {
  assertNonEmpty(data,"boxSummary");
  assertFiniteData(data,"boxSummary");
  const sorted=[...data].sort((a,b)=>a-b);
  const q1=quantile(sorted,.25), median=quantile(sorted,.5), q3=quantile(sorted,.75);
  if (![q1,median,q3].every(Number.isFinite)) throw new RangeError("boxSummary: sample magnitude exceeds numeric range");
  const iqr=q3-q1, low=q1-1.5*iqr, high=q3+1.5*iqr;
  const inside=sorted.filter(v=>v>=low && v<=high);
  return {count:data.length,q1,median,q3,lowerWhisker:inside[0]!,upperWhisker:inside.at(-1)!,outliers:sorted.filter(v=>v<low || v>high)};
}
