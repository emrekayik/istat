import { boxSummary } from "../descriptive/box";
import type { Bin } from "../internal/types";

type Point = readonly [number, number];
export interface SvgPadding { readonly top: number; readonly right: number; readonly bottom: number; readonly left: number }
export interface SvgChartOptions {
  /** Export canvas dimensions, defaulting to 720 × 440 pixels. */
  readonly width?: number;
  readonly height?: number;
  readonly padding?: SvgPadding;
  readonly title?: string;
  readonly xLabel?: string;
  readonly yLabel?: string;
  readonly fill?: string;
  readonly stroke?: string;
  readonly fontSize?: number;
  /** Standalone SVG palette. Defaults to light. */
  readonly theme?: "light" | "dark";
  /** Show horizontal and numeric X-axis grid lines. Defaults to true. */
  readonly grid?: boolean;
  /** Line markers are automatic for up to 300 observations by default. */
  readonly markers?: boolean;
}

const palettes = {
  light: { background: "#ffffff", text: "#475569", axis: "#94a3b8", grid: "#e2e8f0", fill: "#6366f1" },
  dark: { background: "#111827", text: "#cbd5e1", axis: "#64748b", grid: "#293548", fill: "#a78bfa" },
};

function escapeXml(value: string): string {
  return String(value).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]!);
}
function fmt(value: number): string {
  if (value === 0) return "0";
  return Math.abs(value) >= 1e6 || Math.abs(value) < 1e-3
    ? value.toExponential(2).replace(/\.0+(?=e)/, "")
    : Number(value.toPrecision(6)).toString();
}
const px = (value: number) => value.toFixed(2);

/** Bounded, index-based ticks avoid floating point accumulation and hanging loops. */
function ticks(min: number, max: number, count: number): number[] {
  const raw = (max / count - min / count);
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw))) || Number.MIN_VALUE;
  const norm = raw / magnitude;
  const step = (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * magnitude;
  if (!Number.isFinite(step) || step <= 0) return [min, max];
  const start = Math.ceil(min / step) * step;
  const result: number[] = [];
  for (let i = 0; i < 30; i++) {
    const value = start + i * step;
    if (value > max) break;
    if (value >= min && value !== result.at(-1)) result.push(Object.is(value, -0) ? 0 : value);
  }
  return result.length ? result : [min, max];
}

function extent(values: Iterable<number>): [number, number] {
  let min = Infinity, max = -Infinity;
  for (const value of values) {
    if (!Number.isFinite(value)) throw new TypeError("Chart values must be finite numbers");
    min = Math.min(min, value); max = Math.max(max, value);
  }
  return [min, max];
}
function domain(min: number, max: number, includeZero = false): [number, number] {
  if (includeZero) { min = Math.min(min, 0); max = Math.max(max, 0); }
  if (min === max) {
    if (includeZero && min === 0) return [0, 1];
    const gap = Math.abs(min) * 0.1 || 1;
    return [Number.isFinite(min - gap) ? min - gap : min, Number.isFinite(max + gap) ? max + gap : max];
  }
  const gap = (max / 20 - min / 20);
  return [includeZero && min === 0 ? 0 : Number.isFinite(min - gap) ? min - gap : min,
    includeZero && max === 0 ? 0 : Number.isFinite(max + gap) ? max + gap : max];
}
function scale(value: number, min: number, max: number): number {
  const span = max - min;
  return Number.isFinite(span) ? (value - min) / span : (value / 2 - min / 2) / (max / 2 - min / 2);
}

function frame(options: SvgChartOptions, xDomain: [number, number], yDomain: [number, number], categories?: readonly string[]) {
  const width = options.width ?? 720, height = options.height ?? 440;
  const fontSize = options.fontSize ?? 12;
  const pad = options.padding ?? { top: options.title ? 52 : 28, right: 28, bottom: categories ? 84 : options.xLabel ? 68 : 48, left: options.yLabel ? 88 : 76 };
  for (const value of [width, height, fontSize]) if (!Number.isFinite(value) || value <= 0) throw new RangeError("Chart dimensions and font size must be positive finite numbers");
  for (const value of [pad.top, pad.right, pad.bottom, pad.left]) if (!Number.isFinite(value) || value < 0) throw new RangeError("Chart padding must be non-negative and finite");
  const plotW = width - pad.left - pad.right, plotH = height - pad.top - pad.bottom;
  if (plotW <= 0 || plotH <= 0) throw new RangeError("Chart padding leaves no plot area");
  if (options.theme !== undefined && options.theme !== "light" && options.theme !== "dark") throw new RangeError("Chart theme must be light or dark");
  const palette = palettes[options.theme ?? "light"];
  const fill = escapeXml(options.fill ?? palette.fill);
  const sx = (value: number) => pad.left + scale(value, ...xDomain) * plotW;
  const sy = (value: number) => pad.top + plotH - scale(value, ...yDomain) * plotH;
  const bottom = pad.top + plotH;
  const xt = categories ? [] : ticks(...xDomain, Math.max(2, Math.floor(plotW / 90)));
  const yt = ticks(...yDomain, Math.max(2, Math.floor(plotH / 65)));
  const text = (x: number, y: number, label: string, anchor = "middle", extra = "") =>
    `<text x="${px(x)}" y="${px(y)}" text-anchor="${anchor}" font-size="${fontSize}" ${extra}>${escapeXml(label)}</text>`;
  const line = (x1: number, y1: number, x2: number, y2: number, color: string) =>
    `<line x1="${px(x1)}" y1="${px(y1)}" x2="${px(x2)}" y2="${px(y2)}" stroke="${color}" vector-effect="non-scaling-stroke" />`;
  const grid = options.grid === false ? "" : `<g class="chart-grid" stroke-dasharray="3 5">${yt.map((v) => line(pad.left, sy(v), width - pad.right, sy(v), palette.grid)).join("")}${xt.map((v) => line(sx(v), pad.top, sx(v), bottom, palette.grid)).join("")}</g>`;
  const xlabels = xt.map((v) => text(sx(v), bottom + 22, fmt(v))).join("");
  // Category labels use nested titles while retaining ordinary text for export.
  const categoryLabels = categories ? categories.filter((_, i) => i % Math.max(1, Math.ceil(categories.length / Math.max(1, Math.floor(plotW / 70)))) === 0).map((label, j) => {
    const every = Math.max(1, Math.ceil(categories.length / Math.max(1, Math.floor(plotW / 70))));
    const x = sx(j * every + 0.5);
    return `<text x="${px(x)}" y="${px(bottom + 22)}" text-anchor="middle" font-size="${fontSize}"><title>${escapeXml(label)}</title>${escapeXml(label.length > 16 ? label.slice(0, 14) + "…" : label)}</text>`;
  }).join("") : xlabels;
  const axes = `${line(pad.left, bottom, width - pad.right, bottom, palette.axis)}${line(pad.left, pad.top, pad.left, bottom, palette.axis)}${categoryLabels}${yt.map((v) => text(pad.left - 12, sy(v) + fontSize / 3, fmt(v), "end")).join("")}`;
  const labels = `${options.title ? text(pad.left, 27, options.title, "start", 'font-weight="650"') : ""}${options.xLabel ? text(pad.left + plotW / 2, height - 15, options.xLabel) : ""}${options.yLabel ? `<text transform="translate(20 ${px(pad.top + plotH / 2)}) rotate(-90)" text-anchor="middle" font-size="${fontSize}">${escapeXml(options.yLabel)}</text>` : ""}`;
  const finish = (marks: string, kind: string, count: number) => {
    const title = options.title || kind;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}" style="background:${palette.background}" font-family="-apple-system,system-ui,sans-serif" fill="${palette.text}"><title>${escapeXml(title)}</title><desc>${kind}, ${count} observations. Hover marks for values.</desc><path d="M0 0H${width}V${height}H0Z" fill="${palette.background}" aria-hidden="true" />${grid}${axes}${marks}${labels}</svg>`;
  };
  return { sx, sy, fill, finish, plotW, plotH, pad, palette };
}

function pointChart(points: readonly Point[], options: SvgChartOptions, kind: "Line chart" | "Scatter plot"): string {
  const fn = kind === "Line chart" ? "lineToSvg" : "scatterToSvg";
  if (!points.length) throw new RangeError(`${fn}: points array cannot be empty`);
  if (points.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) throw new TypeError(`${fn}: points must contain finite numbers`);
  const f = frame(options, domain(...extent(points.map((p) => p[0]))), domain(...extent(points.map((p) => p[1]))));
  const line = kind === "Line chart" ? `<polyline points="${points.map(([x, y]) => `${px(f.sx(x))},${px(f.sy(y))}`).join(" ")}" fill="none" stroke="${escapeXml(options.stroke ?? options.fill ?? f.palette.fill)}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />` : "";
  const markers = kind === "Scatter plot" || (options.markers ?? points.length <= 300);
  const circles = markers ? points.map(([x, y]) => `<circle cx="${px(f.sx(x))}" cy="${px(f.sy(y))}" r="${kind === "Scatter plot" ? 4 : 3.5}" fill="${f.fill}" tabindex="0"><title>x: ${fmt(x)}, y: ${fmt(y)}</title></circle>`).join("") : "";
  return f.finish(line + circles, kind, points.length);
}

/** Renders finite XY observations with padded domains and value tooltips. */
export function scatterToSvg(points: readonly Point[], options: SvgChartOptions = {}): string {
  return pointChart(points, options, "Scatter plot");
}
/** Connects observations in input order; dense lines omit markers automatically. */
export function lineToSvg(points: readonly Point[], options: SvgChartOptions = {}): string {
  return pointChart(points, options, "Line chart");
}
/** Renders categorical values relative to zero, including negative observations. */
export function barToSvg(labels: readonly string[], values: readonly number[], options: SvgChartOptions = {}): string {
  if (!labels.length || !values.length) throw new RangeError("barToSvg: labels and values cannot be empty");
  if (labels.length !== values.length) throw new RangeError("barToSvg: labels and values must have equal lengths");
  if (values.some((value) => !Number.isFinite(value))) throw new TypeError("barToSvg: values must be finite numbers");
  const f = frame(options, [0, values.length], domain(...extent(values), true), labels);
  const baseline = f.sy(0), slot = f.plotW / values.length;
  const bars = values.map((value, i) => `<rect x="${px(f.sx(i + 0.15))}" y="${px(Math.min(f.sy(value), baseline))}" width="${px(slot * 0.7)}" height="${px(Math.abs(f.sy(value) - baseline))}" rx="3" fill="${f.fill}" tabindex="0"><title>${escapeXml(labels[i]!)}: ${fmt(value)}</title></rect>`).join("");
  const zero = `<line x1="${f.pad.left}" y1="${px(baseline)}" x2="${px(f.pad.left + f.plotW)}" y2="${px(baseline)}" stroke="${f.palette.axis}" />`;
  return f.finish(zero + bars, "Bar chart", values.length);
}
/** Renders ordered, non-overlapping bins with non-negative finite frequencies. */
export function histogramToSvg(bins: readonly Bin[], options: SvgChartOptions = {}): string {
  if (!bins.length) throw new RangeError("histogramToSvg: bins array cannot be empty");
  for (let i = 0; i < bins.length; i++) {
    const b = bins[i]!;
    if (![b.x0, b.x1, b.count].every(Number.isFinite) || b.x0 >= b.x1 || b.count < 0 || (i > 0 && b.x0 < bins[i - 1]!.x1)) throw new RangeError("histogramToSvg: bins must be finite, ordered, non-overlapping and have non-negative counts");
  }
  const f = frame(options, [bins[0]!.x0, bins.at(-1)!.x1], domain(0, extent(bins.map((b) => b.count))[1], true));
  const rects = bins.map((bin) => `<rect x="${px(f.sx(bin.x0))}" y="${px(f.sy(bin.count))}" width="${px(Math.max(0, f.sx(bin.x1) - f.sx(bin.x0) - 1))}" height="${px(f.sy(0) - f.sy(bin.count))}" rx="2" fill="${f.fill}" tabindex="0"><title>${fmt(bin.x0)}–${fmt(bin.x1)}: ${fmt(bin.count)}</title></rect>`).join("");
  return f.finish(rects, "Histogram", bins.length);
}

export interface DistributionChartOptions extends SvgChartOptions {
  /** Gaussian KDE bandwidth in data units. Default: robust Silverman rule. */
  readonly bandwidth?: number;
}

function distributionInputs(groups: readonly (readonly number[])[], labels?: readonly string[]) {
  if (!groups.length) throw new RangeError("Distribution charts require at least one group");
  const summaries=groups.map(boxSummary);
  const names=labels ?? groups.map((_,i)=>String(i+1));
  if (names.length!==groups.length) throw new RangeError("Distribution labels must match groups");
  return {summaries,names};
}

/** Tukey boxes with type-7 quartiles and individual outlier marks. */
export function boxPlotToSvg(groups: readonly (readonly number[])[], labels?: readonly string[], options: SvgChartOptions={}): string {
  const {summaries,names}=distributionInputs(groups,labels);
  const f=frame(options,[0,groups.length],domain(...extent(groups.flat())),names);
  const half=Math.min(30,f.plotW/groups.length*.28);
  const marks=summaries.map((s,i)=>{
    const x=f.sx(i+.5), q1=f.sy(s.q1),q3=f.sy(s.q3),median=f.sy(s.median);
    const tooltip=escapeXml(`${names[i]}: n=${s.count}, Q1=${fmt(s.q1)}, median=${fmt(s.median)}, Q3=${fmt(s.q3)}, whiskers=${fmt(s.lowerWhisker)}–${fmt(s.upperWhisker)}`);
    const whiskers=`<path d="M${px(x)} ${px(f.sy(s.lowerWhisker))}V${px(f.sy(s.upperWhisker))}M${px(x-half/2)} ${px(f.sy(s.lowerWhisker))}h${px(half)}M${px(x-half/2)} ${px(f.sy(s.upperWhisker))}h${px(half)}" fill="none" stroke="${f.fill}"/>`;
    const box=`<rect x="${px(x-half)}" y="${px(q3)}" width="${px(half*2)}" height="${px(Math.max(1,q1-q3))}" fill="${f.fill}" fill-opacity=".25" stroke="${f.fill}"/><path d="M${px(x-half)} ${px(median)}h${px(half*2)}" stroke="${f.fill}" stroke-width="2.5"/>`;
    const outliers=s.outliers.map(v=>`<circle cx="${px(x)}" cy="${px(f.sy(v))}" r="3" fill="${f.fill}" tabindex="0"><title>${escapeXml(names[i]!)}: ${fmt(v)} (outlier)</title></circle>`).join("");
    return `<g tabindex="0"><title>${tooltip}</title>${whiskers}${box}</g>${outliers}`;
  }).join("");
  return f.finish(marks,"Box plot",groups.reduce((n,g)=>n+g.length,0));
}

/** Gaussian kernel violins, independently normalized to equal maximum widths. */
export function violinPlotToSvg(groups: readonly (readonly number[])[], labels?: readonly string[], options: DistributionChartOptions={}): string {
  const {summaries,names}=distributionInputs(groups,labels);
  if (options.bandwidth!==undefined && (!Number.isFinite(options.bandwidth)||options.bandwidth<=0)) throw new RangeError("Violin bandwidth must be positive and finite");
  const distributions=groups.map((data,i)=>{
    const s=summaries[i]!;
    const average=data.reduce((sum,v)=>sum+v/data.length,0);
    const sd=data.length>1 ? Math.sqrt(data.reduce((sum,v)=>sum+(v-average)**2,0)/(data.length-1)) : 0;
    const spread=(s.q3-s.q1)/1.34;
    const robust=sd>0 && spread>0 ? Math.min(sd,spread) : sd;
    const bandwidth=options.bandwidth ?? (robust>0 ? .9*robust*data.length**(-.2) : Math.max(Math.abs(s.median)*.05,1));
    const [min,max]=extent(data),low=min-3*bandwidth,high=max+3*bandwidth;
    if (![bandwidth,low,high,high-low].every(Number.isFinite)||bandwidth<=0) throw new RangeError("Violin sample magnitude exceeds numeric range");
    const points=Array.from({length:81},(_,j)=>{
      const value=low+(high-low)*j/80;
      const density=data.reduce((sum,v)=>sum+Math.exp(-.5*((value-v)/bandwidth)**2),0)/data.length;
      return {value,density};
    });
    return {points,low,high,bandwidth};
  });
  const f=frame(options,[0,groups.length],domain(...extent(distributions.flatMap(d=>[d.low,d.high]))),names);
  const half=Math.min(70,f.plotW/groups.length*.4);
  const marks=distributions.map((d,i)=>{
    const peak=Math.max(...d.points.map(p=>p.density));
    const x=f.sx(i+.5);
    const sides=[...d.points.map(p=>[x-half*p.density/peak,f.sy(p.value)]),...d.points.toReversed().map(p=>[x+half*p.density/peak,f.sy(p.value)])];
    const path=sides.map(([a,b],j)=>`${j?'L':'M'}${px(a!)} ${px(b!)}`).join('')+'Z';
    const s=summaries[i]!;
    return `<g tabindex="0"><title>${escapeXml(names[i]!)}: n=${s.count}, median=${fmt(s.median)}, bandwidth=${fmt(d.bandwidth)}</title><path d="${path}" fill="${f.fill}" fill-opacity=".35" stroke="${f.fill}"/><path d="M${px(x)} ${px(f.sy(s.q1))}V${px(f.sy(s.q3))}" stroke="${f.palette.text}" stroke-width="3"/><circle cx="${px(x)}" cy="${px(f.sy(s.median))}" r="3" fill="${f.palette.background}" stroke="${f.palette.text}"/></g>`;
  }).join('');
  return f.finish(marks,"Violin plot",groups.reduce((n,g)=>n+g.length,0));
}
