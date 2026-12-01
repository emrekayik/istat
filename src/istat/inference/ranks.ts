import type { Data, Matrix } from "../internal/types";
import { gammaQ } from "../internal/gamma";
import { assertFiniteData } from "../internal/validate";

export type PAdjustment = "holm" | "bonferroni";
export interface RankTestResult {
  statistic: number;
  pValue: number;
  degreesOfFreedom: number;
  meanRanks: number[];
  tieCorrection: number;
}
export interface PairwiseRankComparison {
  /** One-based input group indices. */
  group1: number;
  group2: number;
  statistic: number;
  pValue: number;
  adjustedPValue: number;
}
export interface RankPostHocResult {
  method: "dunn" | "siegel-castellan";
  adjustment: PAdjustment;
  comparisons: PairwiseRankComparison[];
}

function ranks(data: Data): { values: number[]; ties: number } {
  const order = data.map((value, i) => ({ value, i })).sort((a,b)=>a.value-b.value);
  const values = new Array<number>(data.length);
  let ties = 0;
  for (let i = 0; i < order.length;) {
    let end = i+1;
    while (end < order.length && order[end]!.value === order[i]!.value) end++;
    for (let j=i;j<end;j++) values[order[j]!.i] = (i+1+end)/2;
    ties += (end-i)**3-(end-i);
    i=end;
  }
  return { values, ties };
}
function pooled(groups: readonly Data[]) {
  if (!Array.isArray(groups) || groups.length < 2) throw new RangeError("Rank tests require at least two groups");
  for (const group of groups) {
    if (!Array.isArray(group) || !group.length) throw new RangeError("Rank groups cannot be empty");
    assertFiniteData(group, "Rank tests");
  }
  const data = groups.flat(), ranked = ranks(data), n = data.length;
  const correction = 1-ranked.ties/(n**3-n);
  if (correction <= 0) throw new RangeError("Rank tests require observations that are not all identical");
  let offset = 0;
  const meanRanks = groups.map(group => {
    let sum=0;
    for(let j=0;j<group.length;j++) sum+=ranked.values[offset++]!;
    return sum/group.length;
  });
  return { meanRanks, correction, n };
}

/** Independent groups; each input row is a sample (unequal sizes allowed). */
export function kruskalWallis(groups: readonly Data[]): RankTestResult & { groupSizes: number[] } {
  const {meanRanks, correction, n} = pooled(groups);
  const statistic = Math.max(0, (12/(n*(n+1))*groups.reduce((s,g,i)=>s+g.length*meanRanks[i]!**2,0)-3*(n+1))/correction);
  const degreesOfFreedom = groups.length-1;
  return { statistic, pValue: gammaQ(degreesOfFreedom/2,statistic/2), degreesOfFreedom,
    meanRanks, tieCorrection: correction, groupSizes: groups.map(g=>g.length) };
}

/** Complete repeated-measures design: rows = independent blocks, columns = treatments. */
export function friedmanTest(blocks: Matrix): RankTestResult & { blocks: number; treatments: number; kendallsW: number } {
  const n=blocks.length, k=blocks[0]?.length ?? 0;
  if (n<2 || k<3) throw new RangeError("friedmanTest: at least two blocks and three treatments are required");
  const sums = new Array<number>(k).fill(0);
  let ties=0;
  for (const block of blocks) {
    if (!Array.isArray(block) || block.length!==k) throw new RangeError("friedmanTest: complete equal-length blocks are required");
    assertFiniteData(block,"friedmanTest");
    const ranked=ranks(block);
    ties+=ranked.ties;
    ranked.values.forEach((v,i)=>{sums[i]=sums[i]!+v;});
  }
  const correction=1-ties/(n*(k**3-k));
  if (correction<=0) throw new RangeError("friedmanTest: no within-block rank variation");
  const statistic=Math.max(0,(12/(n*k*(k+1))*sums.reduce((s,v)=>s+v*v,0)-3*n*(k+1))/correction);
  return {statistic,pValue:gammaQ((k-1)/2,statistic/2),degreesOfFreedom:k-1,
    meanRanks:sums.map(v=>v/n),tieCorrection:correction,blocks:n,treatments:k,kendallsW:Math.min(1,statistic/(n*(k-1)))};
}

function comparisons(meanRanks: number[], variance: (i:number,j:number)=>number, adjustment: PAdjustment): PairwiseRankComparison[] {
  if (adjustment!=="holm" && adjustment!=="bonferroni") throw new RangeError("Unknown p-value adjustment; use holm or bonferroni");
  const result: PairwiseRankComparison[]=[];
  for (let i=0;i<meanRanks.length;i++) for(let j=i+1;j<meanRanks.length;j++) {
    const statistic=Math.abs(meanRanks[i]!-meanRanks[j]!)/Math.sqrt(variance(i,j));
    const pValue=gammaQ(.5,statistic**2/2);
    result.push({group1:i+1,group2:j+1,statistic,pValue,adjustedPValue:0});
  }
  const sorted=[...result].sort((a,b)=>a.pValue-b.pValue);
  let previous=0;
  sorted.forEach((c,i)=>{
    const corrected=Math.min(1,c.pValue*(adjustment==="holm" ? result.length-i : result.length));
    c.adjustedPValue=adjustment==="holm" ? Math.max(previous,corrected) : corrected;
    previous=c.adjustedPValue;
  });
  return result;
}

/** Dunn all-pairs comparisons using pooled average ranks and tie-corrected variance. */
export function dunnTest(groups: readonly Data[], adjustment: PAdjustment="holm"): RankPostHocResult {
  const {meanRanks,correction,n}=pooled(groups);
  return {method:"dunn",adjustment,comparisons:comparisons(meanRanks,(i,j)=>n*(n+1)/12*correction*(1/groups[i]!.length+1/groups[j]!.length),adjustment)};
}

/** Siegel–Castellan normal all-pairs approximation. Requires untied within-block ranks. */
export function friedmanPostHoc(blocks: Matrix, adjustment: PAdjustment="holm"): RankPostHocResult {
  const result=friedmanTest(blocks);
  if (result.tieCorrection!==1) throw new RangeError("friedmanPostHoc: Siegel-Castellan comparisons require no within-block ties");
  const k=result.treatments,n=result.blocks;
  return {method:"siegel-castellan",adjustment,comparisons:comparisons(result.meanRanks,()=>k*(k+1)/(6*n),adjustment)};
}
