import * as istat from "../istat";
import { writeTextFile } from "./runtime";
import type { ChartInfo } from "./charts";
import type {
  Program,
  Statement,
  Expression,
  BinaryExpression,
  UnaryExpression,
  RangeExpression,
  ArrayLiteral,
  CallExpression,
  Identifier,
  NumberLiteral,
  StringLiteral,
  BooleanLiteral,
  IndexExpression,
  PropertyAccess,
} from "./ast";

export interface ExecutionResult {
  /** The value of the last evaluated statement. */
  lastValue: any;
  /** Log outputs formatted for display (statements not terminated with semicolon). */
  outputs: { name?: string; value: any; formatted: string }[];
}

export class Environment {
  private variables = new Map<string, any>();
  private functions = new Map<string, (...args: any[]) => any>();
  private charts = new Map<string, ChartInfo>();
  private outputSink?: ExecutionResult["outputs"];
  private remainingSteps = 1_000_000;
  private callDepth = 0;

  constructor(private readonly parent?: Environment) {
    if (!parent) {
      this.registerBuiltins();
    }
  }

  createChild(): Environment {
    return new Environment(this);
  }

  captureOutput<T>(outputs: ExecutionResult["outputs"], run: () => T): T {
    if (this.parent) return this.parent.captureOutput(outputs, run);
    // Nested user functions share the caller's display stream.
    if (this.outputSink) return run();
    this.remainingSteps = 1_000_000;
    this.outputSink = outputs;
    try { return run(); } finally { this.outputSink = undefined; }
  }

  consumeStep(): void {
    if (this.parent) return this.parent.consumeStep();
    if (--this.remainingSteps < 0) throw new RangeError("Maximum execution budget exceeded (1,000,000 steps)");
  }

  call<T>(fn: () => T): T {
    if (this.parent) return this.parent.call(fn);
    if (this.callDepth >= 128) throw new RangeError("Maximum function call depth (128) exceeded");
    this.callDepth++;
    try { return fn(); } finally { this.callDepth--; }
  }

  private display(message: string): void {
    if (this.parent) return this.parent.display(message);
    this.outputSink?.push({ value: message, formatted: message });
  }

  /** Stores structured chart data alongside the SVG string produced by a plot function. */
  registerChart(chart: ChartInfo): void {
    if (this.parent) {
      this.parent.registerChart(chart);
      return;
    }
    this.charts.set(chart.svg, chart);
    if (this.charts.size > 100) this.charts.delete(this.charts.keys().next().value!);
  }

  /** Returns the structured chart that produced an SVG string, when available. */
  getChart(svg: unknown): ChartInfo | undefined {
    if (typeof svg !== "string") return undefined;
    return this.charts.get(svg) ?? this.parent?.getChart(svg);
  }

  /** Returns every chart generated in this session. */
  getCharts(): ChartInfo[] {
    return this.parent ? this.parent.getCharts() : [...this.charts.values()];
  }

  set(name: string, value: any): void {
    this.variables.set(name, value);
  }

  get(name: string): any {
    if (this.variables.has(name)) {
      return this.variables.get(name);
    }
    if (this.functions.has(name)) {
      return this.functions.get(name);
    }
    if (this.parent?.hasFunction(name)) {
      return this.parent.getFunction(name);
    }
    if (name === "pi") return Math.PI;
    if (name === "e") return Math.E;
    if (name === "inf" || name === "Inf") return Infinity;
    if (name === "nan" || name === "NaN") return NaN;

    throw new ReferenceError(`Undefined variable or function '${name}'`);
  }

  has(name: string): boolean {
    return (
      this.variables.has(name) ||
      this.functions.has(name) ||
      Boolean(this.parent?.hasFunction(name)) ||
      name === "pi" ||
      name === "e" ||
      name === "inf" ||
      name === "nan"
    );
  }

  getVariables(): Map<string, any> {
    return new Map(this.variables);
  }

  clearVariables(): void {
    this.variables.clear();
  }

  registerFunction(name: string, fn: (...args: any[]) => any): void {
    this.functions.set(name, fn);
  }

  private hasFunction(name: string): boolean {
    return this.functions.has(name) || Boolean(this.parent?.hasFunction(name));
  }

  private getFunction(name: string): (...args: any[]) => any {
    const fn = this.functions.get(name);
    if (fn) return fn;
    if (this.parent) return this.parent.getFunction(name);
    throw new ReferenceError(`Undefined function '${name}'`);
  }

  private registerBuiltins(): void {
    // --- istat Descriptive Statistics ---
    this.registerFunction("mean", (data) => istat.mean(toArray(data)));
    this.registerFunction("median", (data) => istat.median(toArray(data)));
    this.registerFunction("variance", (data, sample = true) =>
      istat.variance(toArray(data), Boolean(sample)),
    );
    this.registerFunction("var", (data, sample = true) =>
      istat.variance(toArray(data), Boolean(sample)),
    );
    this.registerFunction("stdev", (data, sample = true) =>
      istat.stdev(toArray(data), Boolean(sample)),
    );
    this.registerFunction("std", (data, sample = true) =>
      istat.stdev(toArray(data), Boolean(sample)),
    );
    this.registerFunction("quantile", (data, p, method = "linear") =>
      istat.quantile(toArray(data), Number(p), { method: method as any }),
    );
    this.registerFunction("summary", (data) => istat.summary(toArray(data)));
    this.registerFunction("readData", (path, sheet) =>
      istat.readData(
        String(path),
        sheet === undefined ? {} : { sheet: sheet as string | number },
      ),
    );
    this.registerFunction("readCsv", (path, header = true) =>
      istat.readCsv(String(path), Boolean(header)),
    );
    this.registerFunction("readXlsx", (path, sheet, header = true) =>
      istat.readXlsx(
        String(path),
        sheet === undefined ? undefined : (sheet as string | number),
        Boolean(header),
      ),
    );
    this.registerFunction("readJson", (path) => istat.readJson(String(path)));
    this.registerFunction("writeData", (path, data, header = true) =>
      istat.writeData(String(path), data, { header: Boolean(header) }),
    );
    this.registerFunction("writeCsv", (path, data, header = true) =>
      istat.writeCsv(String(path), data, Boolean(header)),
    );
    this.registerFunction("writeJson", (path, data) =>
      istat.writeJson(String(path), data),
    );
    this.registerFunction("writeXlsx", (path, data, sheet?, header = true) =>
      istat.writeXlsx(String(path), data, {
        sheet: sheet === undefined ? undefined : String(sheet),
        header: Boolean(header),
      }),
    );
    this.registerFunction("column", (rows, key) =>
      istat.column(rows, key as string | number),
    );
    this.registerFunction("filterRows", (rows, predicate) => {
      if (typeof predicate !== "function") throw new TypeError("filterRows: predicate must be a function");
      return istat.filterRows(rows, (row) => isTruthy(this.call(() => predicate(row))));
    });
    this.registerFunction("groupBy", (rows, key) =>
      istat.groupBy(rows, typeof key === "function" ? (row) => this.call(() => key(row)) : key),
    );
    this.registerFunction("now", () => istat.now());
    this.registerFunction("tic", () => istat.tic());
    this.registerFunction("toc", (startTime) => istat.toc(Number(startTime)));
    this.registerFunction(
      "benchmark",
      (callback, iterations = 100, warmup = 1) =>
        istat.benchmark(callback, Number(iterations), Number(warmup)),
    );
    this.registerFunction("mode", (data) => istat.mode(toArray(data)));
    this.registerFunction("skewness", (data) => istat.skewness(toArray(data)));
    this.registerFunction("kurtosis", (data) => istat.kurtosis(toArray(data)));
    this.registerFunction("zscore", (data) => istat.zscore(toArray(data)));
    this.registerFunction("covarianceMatrix", (data, sample = true) =>
      istat.covarianceMatrix(data, Boolean(sample)),
    );
    this.registerFunction("isnan", (data) => istat.isnan(data));
    this.registerFunction("isna", (data) => istat.isna(data));
    this.registerFunction("dropna", (data) =>
      istat.dropna(toUnknownArray(data)),
    );
    this.registerFunction("fillna", (data, value) =>
      istat.fillna(toUnknownArray(data), Number(value)),
    );
    this.registerFunction("nancount", (data) =>
      istat.nancount(toUnknownArray(data)),
    );
    this.registerFunction("nanmean", (data) =>
      istat.nanmean(toUnknownArray(data)),
    );
    this.registerFunction("nansum", (data) =>
      istat.nansum(toUnknownArray(data)),
    );
    this.registerFunction("nanmin", (data) =>
      istat.nanmin(toUnknownArray(data)),
    );
    this.registerFunction("nanmax", (data) =>
      istat.nanmax(toUnknownArray(data)),
    );
    this.registerFunction("nanmedian", (data) =>
      istat.nanmedian(toUnknownArray(data)),
    );
    this.registerFunction("nanvariance", (data, sample = true) =>
      istat.nanvariance(toUnknownArray(data), Boolean(sample)),
    );
    this.registerFunction("nanvar", (data, sample = true) =>
      istat.nanvariance(toUnknownArray(data), Boolean(sample)),
    );
    this.registerFunction("nanstdev", (data, sample = true) =>
      istat.nanstdev(toUnknownArray(data), Boolean(sample)),
    );
    this.registerFunction("nanstd", (data, sample = true) =>
      istat.nanstdev(toUnknownArray(data), Boolean(sample)),
    );
    this.registerFunction("nanquantile", (data, p, method = "linear") =>
      istat.nanquantile(toUnknownArray(data), Number(p), {
        method: method as any,
      }),
    );
    this.registerFunction("histogram", (data, bins = "sturges") =>
      istat.histogram(toArray(data), {
        bins: typeof bins === "number" ? bins : (bins as any),
      }),
    );
    this.registerFunction("hist", (data, bins = "sturges") =>
      istat.histogram(toArray(data), {
        bins: typeof bins === "number" ? bins : (bins as any),
      }),
    );

    // --- istat Correlation ---
    this.registerFunction("anovaOneWay", (groups) => istat.anovaOneWay(groups));
    this.registerFunction("anova", (groups) => istat.anovaOneWay(groups));
    this.registerFunction("regressionDiagnostics", (x, y) => istat.regressionDiagnostics(toArray(x), toArray(y)));
    this.registerFunction("normalQuantile", (p, mean = 0, sd = 1) => istat.normalQuantile(Number(p), Number(mean), Number(sd)));
    this.registerFunction("boxSummary", data => istat.boxSummary(toArray(data)));
    this.registerFunction("plotBox", (data, labels?, title = "Box plot") => {
      const groups: number[][] = Array.isArray(data[0]) ? data.map(toArray) : [toArray(data)];
      const names = labels === undefined ? groups.map((_, i) => String(i + 1)) : toUnknownArray(labels).map(String);
      const svg = istat.boxPlotToSvg(groups, names, { title });
      this.registerChart({ kind: "box", groups, labels: names, title, svg });
      return svg;
    });
    this.registerFunction("plotViolin", (data, labels?, title = "Violin plot", bandwidth?) => {
      const groups: number[][] = Array.isArray(data[0]) ? data.map(toArray) : [toArray(data)];
      const names = labels === undefined ? groups.map((_, i) => String(i + 1)) : toUnknownArray(labels).map(String);
      const svg = istat.violinPlotToSvg(groups, names, { title, bandwidth });
      this.registerChart({ kind: "violin", groups, labels: names, title, svg, bandwidth });
      return svg;
    });
    this.registerFunction("plotResiduals", (x, y, title = "Residuals vs fitted") => {
      const diagnostics = istat.regressionDiagnostics(toArray(x), toArray(y));
      const points: [number, number][] = diagnostics.fitted.map((value, i) => [value, diagnostics.residuals[i]!]);
      const svg = istat.scatterToSvg(points, { title, xLabel: "Fitted value", yLabel: "Residual" });
      this.registerChart({ kind: "scatter", points, title, xLabel: "Fitted value", yLabel: "Residual", svg });
      return svg;
    });
    this.registerFunction("plotQQ", (data, title = "Normal Q-Q plot") => {
      const points = istat.normalQQPoints(toArray(data));
      const svg = istat.scatterToSvg(points, { title, xLabel: "Theoretical normal quantile", yLabel: "Sample quantile" });
      this.registerChart({ kind: "scatter", points, title, xLabel: "Theoretical normal quantile", yLabel: "Sample quantile", svg });
      return svg;
    });
    this.registerFunction("kruskalWallis", groups => istat.kruskalWallis(groups));
    this.registerFunction("friedmanTest", blocks => istat.friedmanTest(blocks));
    this.registerFunction("dunnTest", (groups, adjustment = "holm") => istat.dunnTest(groups, adjustment));
    this.registerFunction("friedmanPostHoc", (blocks, adjustment = "holm") => istat.friedmanPostHoc(blocks, adjustment));
    this.registerFunction("bootstrapCI", (data, statistic = istat.mean, resamples = 2000, level = 0.95, seed?, method = "percentile") => {
      if (typeof statistic !== "function") throw new TypeError("bootstrapCI: statistic must be a function");
      return istat.bootstrapCI(toArray(data), (sample) => this.call(() => statistic(sample)), {
        resamples: Number(resamples), level: Number(level), method,
        ...(seed === undefined ? { random: () => random.runif() } : { seed: Number(seed) }),
      });
    });
    this.registerFunction("mannWhitneyU", (x, y, method = "auto", continuity = true) => istat.mannWhitneyU(toArray(x), toArray(y), method, Boolean(continuity)));
    this.registerFunction("chiSquareTest", (observed, expected?) => istat.chiSquareTest(toArray(observed), expected === undefined ? undefined : toArray(expected)));
    this.registerFunction("chiSquareIndependence", (table, correction = false) => istat.chiSquareIndependence(table, Boolean(correction)));
    this.registerFunction("studentTCdf", (t, df) => istat.studentTCdf(Number(t), Number(df)));
    this.registerFunction("studentTQuantile", (p, df) => istat.studentTQuantile(Number(p), Number(df)));
    this.registerFunction("meanConfidenceInterval", (data, level = 0.95) => istat.meanConfidenceInterval(toArray(data), Number(level)));
    this.registerFunction("tTest", (data, nullMean = 0, level = 0.95) => istat.tTest(toArray(data), Number(nullMean), Number(level)));
    this.registerFunction("welchTTest", (x, y, level = 0.95) => istat.welchTTest(toArray(x), toArray(y), Number(level)));

    this.registerFunction("covariance", (x, y, sample = true) =>
      istat.covariance(toArray(x), toArray(y), Boolean(sample)),
    );
    this.registerFunction("cov", (x, y, sample = true) =>
      istat.covariance(toArray(x), toArray(y), Boolean(sample)),
    );
    this.registerFunction("pearson", (x, y) =>
      istat.pearson(toArray(x), toArray(y)),
    );
    this.registerFunction("corr", (x, y) =>
      istat.pearson(toArray(x), toArray(y)),
    );
    this.registerFunction("spearman", (x, y) =>
      istat.spearman(toArray(x), toArray(y)),
    );

    // --- istat Regression ---
    this.registerFunction("linreg", (x, y) =>
      istat.linearRegression(toArray(x), toArray(y)),
    );
    this.registerFunction("linearRegression", (x, y) =>
      istat.linearRegression(toArray(x), toArray(y)),
    );
    this.registerFunction("polyfit", (x, y, degree = 2) =>
      istat.polynomialRegression(toArray(x), toArray(y), Number(degree)),
    );
    this.registerFunction("polyreg", (x, y, degree = 2) =>
      istat.polynomialRegression(toArray(x), toArray(y), Number(degree)),
    );

    // --- Matrix and Linear Algebra ---
    this.registerFunction("multireg", (x, y, intercept = true, level = 0.95) =>
      istat.multipleRegression(x, toArray(y), Boolean(intercept), Number(level)),
    );
    this.registerFunction("multipleRegression", (x, y, intercept = true, level = 0.95) =>
      istat.multipleRegression(x, toArray(y), Boolean(intercept), Number(level)),
    );

    this.registerFunction("transpose", (data) => istat.transpose(data));
    this.registerFunction("matmul", (a, b) => istat.matmul(a, b));
    this.registerFunction("dot", (a, b) => istat.dot(toArray(a), toArray(b)));
    this.registerFunction("eye", (size) => istat.identity(Number(size)));
    this.registerFunction("diag", (data) => istat.diagonal(data));
    this.registerFunction("trace", (data) => istat.trace(data));
    this.registerFunction("det", (data) => istat.determinant(data));
    this.registerFunction("inv", (data) => istat.inverse(data));
    this.registerFunction("solve", (a, b) => istat.solve(a, b));

    // --- Probability distributions ---
    this.registerFunction("normalPdf", (x, mean = 0, sd = 1) =>
      istat.normalPdf(Number(x), Number(mean), Number(sd)),
    );
    this.registerFunction("normalCdf", (x, mean = 0, sd = 1) =>
      istat.normalCdf(Number(x), Number(mean), Number(sd)),
    );
    this.registerFunction("binomialPmf", (k, n, p) =>
      istat.binomialPmf(Number(k), Number(n), Number(p)),
    );
    this.registerFunction("binomialCdf", (k, n, p) =>
      istat.binomialCdf(Number(k), Number(n), Number(p)),
    );
    this.registerFunction("poissonPmf", (k, rate) =>
      istat.poissonPmf(Number(k), Number(rate)),
    );
    this.registerFunction("poissonCdf", (k, rate) =>
      istat.poissonCdf(Number(k), Number(rate)),
    );
    this.registerFunction("uniformPdf", (x, min = 0, max = 1) =>
      istat.uniformPdf(Number(x), Number(min), Number(max)),
    );
    this.registerFunction("uniformCdf", (x, min = 0, max = 1) =>
      istat.uniformCdf(Number(x), Number(min), Number(max)),
    );

    // --- istat Random ---
    const random = istat.createRandom();
    this.registerFunction("setSeed", (seed) => random.setSeed(Number(seed)));
    this.registerFunction("runif", (min = 0, max = 1) =>
      random.runif(Number(min), Number(max)),
    );
    this.registerFunction("rnormSingle", (mean = 0, std = 1) =>
      random.rnormSingle(Number(mean), Number(std)),
    );
    this.registerFunction("rnorm", (n, mean = 0, std = 1) =>
      random.rnorm(Number(n), Number(mean), Number(std)),
    );
    this.registerFunction("runifArray", (n, min = 0, max = 1) =>
      random.runifArray(Number(n), Number(min), Number(max)),
    );

    // --- istat Sorting ---
    this.registerFunction("sort", (data, asc = true) =>
      istat.numericSort(toArray(data), Boolean(asc)),
    );
    this.registerFunction("quickselect", (data, k) =>
      istat.quickselect([...toArray(data)], Number(k)),
    );

    // --- Math & Array Utilities ---
    this.registerFunction("sum", (data) => {
      const arr = toArray(data);
      let s = 0;
      for (const x of arr) s += x;
      return s;
    });
    this.registerFunction("min", (data) => Math.min(...toArray(data)));
    this.registerFunction("max", (data) => Math.max(...toArray(data)));
    this.registerFunction("length", (data) =>
      Array.isArray(data) ? data.length : 1,
    );
    this.registerFunction("size", (data) => {
      if (!Array.isArray(data)) return [1, 1];
      if (Array.isArray(data[0])) return [data.length, data[0].length];
      return [1, data.length];
    });

    this.registerFunction("zeros", (n: number, m?: number) => {
      const rows = Number(n);
      const cols = m !== undefined ? Number(m) : rows;
      if (m === undefined) {
        return new Array(rows).fill(0);
      }
      return Array.from({ length: rows }, () => new Array(cols).fill(0));
    });

    this.registerFunction("ones", (n: number, m?: number) => {
      const rows = Number(n);
      const cols = m !== undefined ? Number(m) : rows;
      if (m === undefined) {
        return new Array(rows).fill(1);
      }
      return Array.from({ length: rows }, () => new Array(cols).fill(1));
    });

    this.registerFunction(
      "linspace",
      (start: number, end: number, num = 100) => {
        const n = Math.max(2, Math.round(Number(num)));
        const step = (end - start) / (n - 1);
        const result: number[] = [];
        for (let i = 0; i < n; i++) {
          result.push(start + i * step);
        }
        return result;
      },
    );

    // Vectorizable Math functions
    const unaryMath = (fn: (x: number) => number) => (val: any) =>
      mapElements(val, (value) => fn(Number(value)));

    this.registerFunction("sqrt", unaryMath(Math.sqrt));
    this.registerFunction("abs", unaryMath(Math.abs));
    this.registerFunction("sin", unaryMath(Math.sin));
    this.registerFunction("cos", unaryMath(Math.cos));
    this.registerFunction("tan", unaryMath(Math.tan));
    this.registerFunction("log", unaryMath(Math.log));
    this.registerFunction("log10", unaryMath(Math.log10));
    this.registerFunction("log2", unaryMath(Math.log2));
    this.registerFunction("exp", unaryMath(Math.exp));
    this.registerFunction("round", unaryMath(Math.round));
    this.registerFunction("floor", unaryMath(Math.floor));
    this.registerFunction("ceil", unaryMath(Math.ceil));
    this.registerFunction(
      "mod",
      (a, b) => ((Number(a) % Number(b)) + Number(b)) % Number(b),
    );
    this.registerFunction("rem", (a, b) => Number(a) % Number(b));

    // --- Visualization & I/O ---
    this.registerFunction(
      "plotHist",
      (dataOrBins, binsCountOrTitle?: any, title?: string) => {
        const first = Array.isArray(dataOrBins) ? dataOrBins[0] : undefined;
        const isBins =
          typeof first === "object" && first !== null && "count" in first;
        const chartTitle =
          typeof binsCountOrTitle === "string" ? binsCountOrTitle : title;
        const numBins =
          typeof binsCountOrTitle === "number" ? binsCountOrTitle : undefined;

        const bins = isBins
          ? dataOrBins
          : istat.histogram(
              toArray(dataOrBins),
              numBins ? { bins: numBins } : {},
            );
        const svg = istat.histogramToSvg(bins, { title: chartTitle });
        this.registerChart({ kind: "histogram", title: chartTitle, bins, svg });
        return svg;
      },
    );

    this.registerFunction("scatter", (x, y, title?: string) => {
      const ax = toArray(x);
      const ay = toArray(y);
      if (ax.length !== ay.length) {
        throw new RangeError(`scatter: x and y must have equal lengths (x: ${ax.length}, y: ${ay.length})`);
      }
      const points: [number, number][] = ax.map((v, i) => [v, ay[i]!]);
      const svg = istat.scatterToSvg(points, { title });
      this.registerChart({ kind: "scatter", title, points, svg });
      return svg;
    });

    this.registerFunction("plotLine", (x, y, title?: string) => {
      let xs: number[];
      let ys: number[];
      let chartTitle = title;

      if (y === undefined || typeof y === "string") {
        ys = toArray(x);
        xs = ys.map((_, index) => index + 1);
        chartTitle = title ?? (typeof y === "string" ? y : undefined);
      } else {
        xs = toArray(x);
        ys = toArray(y);
      }

      if (xs.length !== ys.length) {
        throw new RangeError(
          `plotLine: x and y must have equal lengths (x: ${xs.length}, y: ${ys.length})`,
        );
      }

      const points: [number, number][] = xs.map((value, index) => [
        value,
        ys[index]!,
      ]);
      const svg = istat.lineToSvg(points, { title: chartTitle });
      this.registerChart({ kind: "line", title: chartTitle, points, svg });
      return svg;
    });

    const barChart = (
      labelsOrValues: any,
      valuesOrTitle?: any,
      title?: string,
    ) => {
      let labels: string[];
      let values: number[];
      let chartTitle = title;

      if (Array.isArray(valuesOrTitle) || typeof valuesOrTitle === "number") {
        labels = toLabelArray(labelsOrValues);
        values = toArray(valuesOrTitle);
      } else {
        values = toArray(labelsOrValues);
        labels = values.map((_, index) => String(index + 1));
        chartTitle =
          title ??
          (typeof valuesOrTitle === "string" ? valuesOrTitle : undefined);
      }

      if (labels.length !== values.length) {
        throw new RangeError(
          `bar: labels and values must have equal lengths (labels: ${labels.length}, values: ${values.length})`,
        );
      }

      const svg = istat.barToSvg(labels, values, { title: chartTitle });
      this.registerChart({
        kind: "bar",
        title: chartTitle,
        labels,
        values,
        svg,
      });
      return svg;
    };

    this.registerFunction("bar", barChart);
    this.registerFunction("plotBar", barChart);

    this.registerFunction("saveSvg", (filepath: string, svgContent: string) => {
      writeTextFile(String(filepath), String(svgContent));
      return `Saved SVG to ${filepath}`;
    });

    this.registerFunction("disp", (...args: any[]) => {
      const msg = args.map((a) => formatValue(a)).join(" ");
      this.display(msg);
      return msg;
    });
  }
}

class BreakSignal extends Error {}
class ContinueSignal extends Error {}

function isTruthy(val: any): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0 && !Number.isNaN(val);
  if (Array.isArray(val))
    return val.length > 0 && val.every((x) => isTruthy(x));
  if (typeof val === "string") return val.length > 0;
  return Boolean(val);
}

function* iterateRange(
  node: RangeExpression,
  env: Environment,
): Generator<number> {
  const start = Number(evalExpr(node.start, env));
  const end = Number(evalExpr(node.end, env));
  const step = node.step
    ? Number(evalExpr(node.step, env))
    : start <= end
      ? 1
      : -1;

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    !Number.isFinite(step)
  ) {
    throw new RangeError("Range bounds and step must be finite numbers");
  }
  if (step === 0) throw new RangeError("Range step cannot be 0");

  const epsilon = Math.abs(step) * 1e-9;
  for (let index = 0; ; index++) {
    const value = start + index * step;
    if (step > 0 ? value > end + epsilon : value < end - epsilon) break;
    yield Math.abs(value - end) <= epsilon ? end : value;
    if (value + step === value) {
      throw new RangeError(
        `Range step ${step} is too small to advance from ${value}`,
      );
    }
  }
}

function toArray(data: any): number[] {
  if (Array.isArray(data)) {
    return data.map((v) => v === null || v === undefined ? NaN : Number(v));
  }
  if (typeof data === "number") {
    return [data];
  }
  throw new TypeError(`Expected an array of numbers, got ${typeof data}`);
}

function toUnknownArray(data: any): any[] {
  return Array.isArray(data) ? data : [data];
}

function mapElements(value: any, fn: (value: any) => any): any {
  return Array.isArray(value)
    ? value.map((item) => mapElements(item, fn))
    : fn(value);
}

function toLabelArray(data: any): string[] {
  if (Array.isArray(data)) {
    return data.map((value) => String(value));
  }
  if (typeof data === "string" || typeof data === "number") {
    return [String(data)];
  }
  throw new TypeError(`Expected an array of labels, got ${typeof data}`);
}

export function evaluate(
  program: Program,
  env = new Environment(),
): ExecutionResult {
  let lastValue: any = undefined;
  const outputs: { name?: string; value: any; formatted: string }[] = [];
  let loopDepth = 0;

  for (const stmt of program.body) {
    if (stmt.type !== "FunctionDeclaration") continue;
    env.registerFunction(stmt.name, (...args) => {
      if (args.length !== stmt.parameters.length) {
        throw new TypeError(
          `Function '${stmt.name}' expects ${stmt.parameters.length} argument(s), got ${args.length}`,
        );
      }

      const localEnv = env.createChild();
      stmt.parameters.forEach((parameter, index) => {
        localEnv.set(parameter, args[index]);
      });

      try {
        evaluate({ type: "Program", body: stmt.body }, localEnv);
      } catch (error) {
        if (error instanceof BreakSignal) {
          throw new SyntaxError("'break' cannot escape a function");
        }
        if (error instanceof ContinueSignal) {
          throw new SyntaxError("'continue' cannot escape a function");
        }
        throw error;
      }

      if (!localEnv.getVariables().has(stmt.output)) {
        throw new ReferenceError(
          `Function '${stmt.name}' did not assign its output '${stmt.output}'`,
        );
      }
      return localEnv.get(stmt.output);
    });
  }

  function executeStatementList(statements: Statement[]): any {
    for (const stmt of statements) {
      if (stmt.type === "FunctionDeclaration") continue;
      lastValue = executeStatement(stmt);
    }
    return lastValue;
  }

  function executeStatement(stmt: Statement): any {
    env.consumeStep();
    switch (stmt.type) {
      case "BreakStatement":
        if (loopDepth === 0)
          throw new SyntaxError("'break' can only be used inside a loop");
        throw new BreakSignal();
      case "ContinueStatement":
        if (loopDepth === 0)
          throw new SyntaxError("'continue' can only be used inside a loop");
        throw new ContinueSignal();

      case "AssignmentStatement": {
        const val = evalExpr(stmt.value, env);
        env.set(stmt.name, val);
        env.set("ans", val);
        if (!stmt.suppressOutput) {
          outputs.push({
            name: stmt.name,
            value: val,
            formatted: `${stmt.name} =\n${formatValue(val)}`,
          });
        }
        return val;
      }

      case "ExpressionStatement": {
        const val = evalExpr(stmt.expression, env);
        env.set("ans", val);
        if (!stmt.suppressOutput) {
          outputs.push({
            value: val,
            formatted: `ans =\n${formatValue(val)}`,
          });
        }
        return val;
      }

      case "IfStatement": {
        const cond = evalExpr(stmt.test, env);
        if (isTruthy(cond)) {
          return executeStatementList(stmt.consequent);
        } else if (stmt.alternate) {
          return executeStatementList(stmt.alternate);
        }
        return undefined;
      }

      case "ForStatement": {
        const iterable =
          stmt.iterable.type === "RangeExpression"
            ? iterateRange(stmt.iterable, env)
            : evalExpr(stmt.iterable, env);
        let items: Iterable<any>;
        if (typeof iterable === "number") {
          items = [iterable];
        } else if (
          iterable !== null &&
          iterable !== undefined &&
          typeof iterable[Symbol.iterator] === "function"
        ) {
          items = iterable;
        } else {
          throw new TypeError(`Cannot iterate over ${typeof iterable}`);
        }
        let loopVal: any = undefined;
        loopDepth++;
        try {
          for (const item of items) {
            env.consumeStep();
            env.set(stmt.variable, item);
            try {
              loopVal = executeStatementList(stmt.body);
            } catch (e) {
              if (e instanceof BreakSignal) {
                break;
              } else if (e instanceof ContinueSignal) {
                continue;
              } else {
                throw e;
              }
            }
          }
        } finally {
          loopDepth--;
        }
        return loopVal;
      }

      case "WhileStatement": {
        let loopVal: any = undefined;
        let iterations = 0;
        const maxIterations = 1_000_000;

        loopDepth++;
        try {
          while (isTruthy(evalExpr(stmt.test, env))) {
            env.consumeStep();
            if (++iterations > maxIterations) {
              throw new RangeError(
                "Maximum loop iterations (1,000,000) exceeded",
              );
            }
            try {
              loopVal = executeStatementList(stmt.body);
            } catch (e) {
              if (e instanceof BreakSignal) {
                break;
              } else if (e instanceof ContinueSignal) {
                continue;
              } else {
                throw e;
              }
            }
          }
        } finally {
          loopDepth--;
        }
        return loopVal;
      }

      default:
        throw new Error(`Unknown statement type: ${(stmt as any).type}`);
    }
  }

  return env.captureOutput(outputs, () => {
    executeStatementList(program.body);
    return { lastValue, outputs };
  });
}

function evalExpr(node: Expression, env: Environment): any {
  try {
    env.consumeStep();
    return evaluateExpression(node, env);
  } catch (error) {
    if (
      error instanceof Error &&
      node.location &&
      !("sourceLocation" in error)
    ) {
      const { start, text } = node.location;
      const snippet = text.replace(/\s+/g, " ").trim();
      error.message = `${error.message} in expression '${snippet}' (line ${start.line}, column ${start.column})`;
      Object.defineProperty(error, "sourceLocation", {
        value: node.location,
        configurable: true,
      });
    }
    throw error;
  }
}

function evaluateExpression(node: Expression, env: Environment): any {
  switch (node.type) {
    case "NumberLiteral":
      return node.value;
    case "StringLiteral":
      return node.value;
    case "BooleanLiteral":
      return node.value;
    case "Identifier":
      return env.get(node.name);

    case "RangeExpression": {
      const values: number[] = [];
      for (const value of iterateRange(node, env)) {
        if (values.length >= 1_000_000) throw new RangeError("Range exceeds the 1,000,000 element limit");
        values.push(value);
      }
      return values;
    }

    case "ArrayLiteral": {
      const matrix = node.rows.map((row) =>
        row.flatMap((item) => {
          const val = evalExpr(item, env);
          return Array.isArray(val) ? val : [val];
        }),
      );
      return matrix.length === 1 ? matrix[0]! : matrix;
    }

    case "UnaryExpression": {
      const arg = evalExpr(node.argument, env);
      if (node.operator === "-") {
        return mapElements(arg, (x) => -x);
      }
      if (node.operator === "+") {
        return mapElements(arg, (x) => +x);
      }
      if (node.operator === "!" || node.operator === "~") {
        return Array.isArray(arg) ? mapElements(arg, (x) => isTruthy(x) ? 0 : 1) : !isTruthy(arg);
      }
      throw new Error(`Unsupported unary operator '${node.operator}'`);
    }

    case "BinaryExpression": {
      const left = evalExpr(node.left, env);
      if (node.operator === "&&" && !Array.isArray(left) && !isTruthy(left)) {
        return 0;
      }
      if (node.operator === "||" && !Array.isArray(left) && isTruthy(left)) {
        return 1;
      }
      const right = evalExpr(node.right, env);
      return applyBinaryOp(node.operator, left, right);
    }

    case "CallExpression": {
      // 1. Method call: obj.method(args)
      if (node.callee.type === "PropertyAccess") {
        const obj = evalExpr(node.callee.object, env);
        if (obj === null || obj === undefined) {
          throw new TypeError(
            `Cannot call method '${node.callee.property}' of ${obj}`,
          );
        }
        const method = obj[node.callee.property];
        if (typeof method !== "function") {
          throw new TypeError(`'${node.callee.property}' is not a function`);
        }
        const args = node.args.map((a) => evalExpr(a, env));
        return env.call(() => method.apply(obj, args));
      }

      // 2. Direct identifier call: fn(args) or array index: arr(1) / mat(2, 1)
      if (node.callee.type === "Identifier") {
        const target = env.get(node.callee.name);
        if (typeof target === "function") {
          const args = node.args.map((a) => evalExpr(a, env));
          return env.call(() => target(...args));
        }
        if (Array.isArray(target)) {
          if (node.args.length === 1) {
            const idx = Number(evalExpr(node.args[0]!, env));
            validateIndex(idx);
            const val = target[idx - 1];
            if (val === undefined) {
              throw new RangeError(
                `Index ${idx} out of bounds (valid range: 1-${target.length})`,
              );
            }
            return val;
          }
          if (node.args.length === 2) {
            const r = Number(evalExpr(node.args[0]!, env));
            const c = Number(evalExpr(node.args[1]!, env));
            validateIndex(r);
            validateIndex(c);
            const row = target[r - 1];
            if (!Array.isArray(row)) {
              throw new RangeError(
                `Row index ${r} out of bounds (valid range: 1-${target.length})`,
              );
            }
            const val = row[c - 1];
            if (val === undefined) {
              throw new RangeError(
                `Column index ${c} out of bounds (valid range: 1-${row.length})`,
              );
            }
            return val;
          }
        }
        throw new TypeError(`'${node.callee.name}' is not callable`);
      }

      // 3. General expression call
      const fn = evalExpr(node.callee, env);
      if (typeof fn !== "function") {
        throw new TypeError("Expression is not callable");
      }
      const args = node.args.map((a) => evalExpr(a, env));
      return env.call(() => fn(...args));
    }

    case "IndexExpression": {
      const obj = evalExpr(node.object, env);
      if (!Array.isArray(obj)) {
        throw new TypeError("Cannot index a non-array value");
      }
      if (node.index.length === 1) {
        const idx = Number(evalExpr(node.index[0]!, env));
        validateIndex(idx);
        // Language indices are 1-based.
        const val = obj[idx - 1];
        if (val === undefined) {
          throw new RangeError(
            `Index ${idx} out of bounds (valid range: 1-${obj.length})`,
          );
        }
        return val;
      }
      if (node.index.length === 2) {
        const r = Number(evalExpr(node.index[0]!, env));
        const c = Number(evalExpr(node.index[1]!, env));
        validateIndex(r);
        validateIndex(c);
        const row = obj[r - 1];
        if (!Array.isArray(row)) {
          throw new RangeError(
            `Row index ${r} out of bounds (valid range: 1-${obj.length})`,
          );
        }
        const val = row[c - 1];
        if (val === undefined) {
          throw new RangeError(
            `Column index ${c} out of bounds (valid range: 1-${row.length})`,
          );
        }
        return val;
      }
      throw new Error("Multi-dimensional indexing beyond 2D is not supported");
    }

    case "PropertyAccess": {
      const obj = evalExpr(node.object, env);
      if (obj === null || obj === undefined) {
        throw new TypeError(
          `Cannot read property '${node.property}' of ${obj}`,
        );
      }
      return obj[node.property];
    }

    default:
      throw new Error(`Unknown node type: ${(node as any).type}`);
  }
}

function validateIndex(index: number): void {
  if (!Number.isInteger(index) || index < 1) {
    throw new RangeError(
      `Invalid index ${index}: indices must be positive integers (iStat uses 1-based indexing)`,
    );
  }
}

function applyBinaryOp(op: string, left: any, right: any): any {
  const isArrL = Array.isArray(left);
  const isArrR = Array.isArray(right);

  if (op === "*" && isArrL && isArrR) {
    return istat.matmul(left, right);
  }
  if (
    op === "/" &&
    isArrL &&
    isArrR &&
    isMatrixValue(left) &&
    isMatrixValue(right)
  ) {
    return istat.matmul(left, istat.inverse(right));
  }
  if (
    op === "^" &&
    isArrL &&
    isMatrixValue(left) &&
    typeof right === "number"
  ) {
    return istat.matrixPower(left, right);
  }

  // Vectorized element-wise operations
  if (isArrL && isArrR) {
    if (left.length !== right.length) {
      throw new RangeError(
        `Vector dimension mismatch: (${left.length}) vs (${right.length})`,
      );
    }
    return left.map((val: any, i: number) => applyBinaryOp(op, val, right[i]));
  }
  if (isArrL && !isArrR) {
    return left.map((val: any) => applyBinaryOp(op, val, right));
  }
  if (!isArrL && isArrR) {
    return right.map((val: any) => applyBinaryOp(op, left, val));
  }

  // Scalar operations
  switch (op) {
    case "+":
      return left + right;
    case "-":
      return left - right;
    case "*":
    case ".*":
      return left * right;
    case "/":
    case "./":
      return left / right;
    case "%":
      return left % right;
    case "^":
    case ".^":
      return Math.pow(left, right);
    case "==":
      return left === right ? 1 : 0;
    case "!=":
    case "~=":
      return left !== right ? 1 : 0;
    case "<":
      return left < right ? 1 : 0;
    case "<=":
      return left <= right ? 1 : 0;
    case ">":
      return left > right ? 1 : 0;
    case ">=":
      return left >= right ? 1 : 0;
    case "&&":
    case "&":
      return left && right ? 1 : 0;
    case "||":
    case "|":
      return left || right ? 1 : 0;
    default:
      throw new Error(`Unknown binary operator '${op}'`);
  }
}

function isMatrixValue(value: unknown[]): value is number[][] {
  return value.length > 0 && value.every((row) => Array.isArray(row));
}

function formatNumber(value: number): string {
  return Number(value.toPrecision(12)).toString();
}

export function formatValue(val: any, indent = "  "): string {
  if (val === undefined) return "";
  if (val === null) return "null";
  if (typeof val === "number") {
    if (Number.isInteger(val)) return val.toString();
    return formatNumber(val);
  }
  if (typeof val === "boolean") {
    return val ? "true" : "false";
  }
  if (typeof val === "string") {
    return val;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return "[]";
    if (Array.isArray(val[0])) {
      // 2D Matrix
      const rows = val.map(
        (row: any[]) =>
          `${indent}[ ${row.map((x: any) => (typeof x === "number" ? formatNumber(x) : String(x))).join(", ")} ]`,
      );
      return `[\n${rows.join(",\n")}\n]`;
    }
    // 1D Vector or list of objects
    const elements = val.map((x) => {
      if (typeof x === "number") return formatNumber(x);
      if (typeof x === "object" && x !== null) {
        return `{ ${Object.entries(x)
          .map(
            ([k, v]) =>
              `${k}: ${typeof v === "number" ? formatNumber(v) : v}`,
          )
          .join(", ")} }`;
      }
      return String(x);
    });
    if (typeof val[0] === "object" && val[0] !== null) {
      return `[\n${elements.map((e) => `${indent}${e}`).join("\n")}\n]`;
    }
    return `[ ${elements.join(", ")} ]`;
  }
  if (typeof val === "object") {
    const lines = Object.entries(val).map(
      ([k, v]) => `${indent}${k}: ${formatValue(v, indent + "  ")}`,
    );
    return `{\n${lines.join("\n")}\n}`;
  }
  return String(val);
}
