interface ChartLabels {
  readonly xLabel?: string;
  readonly yLabel?: string;
}

export interface HistogramChartInfo extends ChartLabels {
  readonly kind: "histogram";
  readonly title?: string;
  readonly bins: readonly {
    readonly x0: number;
    readonly x1: number;
    readonly count: number;
  }[];
  readonly svg: string;
}

export interface ScatterChartInfo extends ChartLabels {
  readonly kind: "scatter";
  readonly title?: string;
  readonly points: readonly (readonly [number, number])[];
  readonly svg: string;
}

export interface LineChartInfo extends ChartLabels {
  readonly kind: "line";
  readonly title?: string;
  readonly points: readonly (readonly [number, number])[];
  readonly svg: string;
}

export interface BarChartInfo extends ChartLabels {
  readonly kind: "bar";
  readonly title?: string;
  readonly labels: readonly string[];
  readonly values: readonly number[];
  readonly svg: string;
}

export interface DistributionChartInfo extends ChartLabels {
  readonly kind: "box" | "violin";
  readonly title?: string;
  readonly groups: readonly (readonly number[])[];
  readonly labels: readonly string[];
  readonly bandwidth?: number;
  readonly svg: string;
}

export type ChartInfo =
  | (DistributionChartInfo & { readonly kind: "box" })
  | (DistributionChartInfo & { readonly kind: "violin" })
  | HistogramChartInfo
  | ScatterChartInfo
  | LineChartInfo
  | BarChartInfo;
