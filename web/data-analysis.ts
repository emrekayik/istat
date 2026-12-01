import { summary } from "../src/istat/descriptive/summary";
import { histogram } from "../src/istat/descriptive/histogram";
import { boxPlotToSvg, violinPlotToSvg, histogramToSvg, scatterToSvg } from "../src/istat/render/svg";
import type { ChartInfo } from "../src/core/charts";

export type AnalysisAction = "summary" | "histogram" | "box" | "violin" | "scatter";
export type MissingPolicy = "omit" | "reject";
export interface AnalysisColumn {
  key: string;
  values: number[];
  omitted: number;
  summary: ReturnType<typeof summary>;
}
export interface PreviewAnalysis {
  columns: AnalysisColumn[];
  totalRows: number;
  chart?: ChartInfo;
}

function cell(row: unknown, key: string): unknown {
  if (row !== null && typeof row === "object") return Object.hasOwn(row,key) ? (row as Record<string,unknown>)[key] : undefined;
  return key === "value" ? row : undefined;
}
function numeric(value: unknown): number | undefined {
  if (typeof value === "string" && value.trim() !== "") value = Number(value);
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
export function inspectColumns(rows: readonly unknown[]): { key: string; numericCount: number }[] {
  const keys = new Set<string>();
  for (const row of rows) {
    if (row !== null && typeof row === "object") Object.keys(row).forEach(key=>keys.add(key));
    else keys.add("value");
  }
  return [...keys].map(key=>({ key, numericCount: rows.reduce<number>((n,row)=>n+Number(numeric(cell(row,key))!==undefined),0) }));
}

/** Scatter drops incomplete pairs; independent column summaries/plots filter each column separately. */
export function analyzeData(rows: readonly unknown[], keys: readonly string[], action: AnalysisAction, policy: MissingPolicy): PreviewAnalysis {
  if (!keys.length || new Set(keys).size!==keys.length) throw new RangeError("Select distinct numeric columns");
  if (!["summary","histogram","box","violin","scatter"].includes(action)) throw new RangeError("Unknown analysis action");
  if (policy!=="omit" && policy!=="reject") throw new RangeError("Unknown missing-data policy");
  if (action === "scatter" && keys.length!==2) throw new RangeError("Scatter requires exactly two columns (X then Y)");
  if (action === "histogram" && keys.length!==1) throw new RangeError("Histogram requires exactly one column");
  const values = keys.map(()=>[] as number[]);
  for (const row of rows) {
    const cells = keys.map(key=>numeric(cell(row,key)));
    if (policy === "reject" && cells.some(v=>v===undefined)) throw new TypeError("Selected columns contain missing or nonnumeric values");
    if (action === "scatter" && cells.some(v=>v===undefined)) continue;
    cells.forEach((v,i)=>{if(v!==undefined) values[i]!.push(v);});
  }
  const columns = keys.map((key,i)=>{
    if (!values[i]!.length) throw new RangeError(`No finite numeric observations: ${key}`);
    return { key, values: values[i]!, omitted: rows.length-values[i]!.length, summary:summary(values[i]!) };
  });
  let chart: ChartInfo | undefined;
  const title = keys.join(" / ");
  if (action === "histogram") {
    const bins=histogram(values[0]!);
    chart={kind:"histogram",bins,title,xLabel:keys[0],yLabel:"Count",svg:histogramToSvg(bins,{title,xLabel:keys[0],yLabel:"Count"})};
  } else if(action === "box" || action === "violin") {
    const svg=(action === "box" ? boxPlotToSvg : violinPlotToSvg)(values,keys,{title});
    chart={kind:action,groups:values,labels:[...keys],title,svg};
  } else if(action === "scatter") {
    const points: [number,number][]=values[0]!.map((v,i)=>[v,values[1]![i]!]);
    chart={kind:"scatter",points,title,xLabel:keys[0],yLabel:keys[1],svg:scatterToSvg(points,{title,xLabel:keys[0],yLabel:keys[1]})};
  }
  return {columns,totalRows:rows.length,chart};
}
