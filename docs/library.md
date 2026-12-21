# TypeScript library reference

The statistical library is exported from `src/istat/index.ts`. It offers both flat named exports and module namespaces.

```ts
import { mean, descriptive, regression } from "./src/istat";

mean([1, 2, 3]);                     // 2
descriptive.median([1, 2, 3]);       // 2
regression.linearRegression([1, 2, 3], [3, 5, 7]).predict(4); // 9
```

The common input type is `Data`, a readonly array of numbers (`readonly number[]`). Functions validate their inputs and throw on invalid data.

## Descriptive statistics

Exports: `mean`, `median`, `variance`, `stdev`, `quantile`, `summary`, `histogram`, `mode`, `skewness`, `kurtosis`, `zscore`, and `covarianceMatrix`.

- `variance(data, sample = true)` and `stdev(data, sample = true)` use sample statistics by default. Pass `false` for population variance or standard deviation.
- `quantile(data, p, options?)` accepts `p` in `[0, 1]`; its interpolation method is `linear` by default. Other methods are `lower`, `higher`, `nearest`, and `midpoint`.
- `histogram(data, options?)` returns `Bin[]` values shaped as `{ x0, x1, count }`. `options.bins` accepts a bin count or `"sturges"`, `"freedman-diaconis"`, `"scott"`, or `"sqrt"`. Bounds can be set with `min` and `max`.
- `summary(data)` returns count, minimum, maximum, sum, mean, variance, standard deviation, and median.
- `mode(data)` returns every value tied for the highest frequency, in ascending order.
- `skewness(data)` returns the population standardized third central moment; `kurtosis(data)` returns excess population kurtosis (normal distribution = 0).
- `zscore(data)` standardizes values using the population mean and standard deviation. Constant input is rejected because its standard deviation is zero.
- `covarianceMatrix(observations, sample = true)` treats each row as an observation and each column as a variable.

```ts
import { histogram, mean, quantile, summary } from "./src/istat";

const data = [1, 2, 2, 3, 4];
mean(data);                           // 2.4
quantile(data, 0.5);                  // 2
summary(data);
histogram(data, { bins: "sqrt" });
```

## Matrix and linear algebra

The `matrix` namespace and flat exports provide `transpose`, `matmul`, `dot`, `identity`, `diagonal`, `trace`, `determinant`, `inverse`, `solve`, and `matrixPower`. Matrices are rectangular arrays of finite numbers. `matmul` follows 1-D/2-D array semantics: vector × vector produces a scalar, matrix × vector produces a vector, and vector × matrix produces a vector. `solve(A, b)` solves `A * x = b`; `inverse` and `matrixPower` require square matrices. Singular systems throw a `RangeError`.

```ts
import { determinant, inverse, matmul, solve, transpose } from "./src/istat";

const a = [[3, 1], [1, 2]];
matmul(a, [2, 3]);            // [9, 8]
solve(a, [9, 8]);              // [2, 3]
determinant(a);                // 5
inverse(a);
transpose(a);
```

## Probability distributions

The `probability` namespace and flat exports provide probability density (`Pdf`) and cumulative distribution (`Cdf`) functions:

- `normalPdf(x, mean = 0, standardDeviation = 1)` and `normalCdf(...)`
- `binomialPmf(k, trials, probability)` and `binomialCdf(...)`
- `poissonPmf(k, rate)` and `poissonCdf(...)`
- `uniformPdf(x, min = 0, max = 1)` and `uniformCdf(...)`

Discrete distribution counts must be integers, probabilities are in `[0, 1]`, and distribution parameters are validated. `normalCdf` uses a numerical approximation to the error function.

The implementation is split by distribution under `src/istat/probability/`: `normal.ts`, `binomial.ts`, `poisson.ts`, `uniform.ts`, and shared numerical helpers in `special.ts`. The folder's `index.ts` preserves the existing flat and namespace exports.

```ts
import { binomialPmf, normalCdf, poissonPmf, uniformCdf } from "./src/istat";

normalCdf(0);                 // approximately 0.5
binomialPmf(2, 5, 0.5);      // 0.3125
poissonPmf(2, 3);             // approximately 0.22404
uniformCdf(0.25, 0, 2);      // 0.125
```

## Correlation and regression

Exports: `covariance`, `pearson`, `spearman`, `linearRegression`, and `polynomialRegression`.

The two-series functions require equal-length inputs. `covariance(x, y, sample = true)` uses sample covariance by default. Linear and polynomial regression return model objects with an `r2` value and a `predict(x)` method. Linear regression also returns `slope` and `intercept`; polynomial regression returns coefficients ordered from constant term upward.

```ts
import { linearRegression, pearson, polynomialRegression } from "./src/istat";

const x = [1, 2, 3, 4];
const y = [3, 5, 7, 9];

pearson(x, y);                       // 1
linearRegression(x, y).predict(5);   // 11
polynomialRegression(x, y, 1).r2;   // 1
```

`multipleRegression(X, y, includeIntercept = true)` accepts a matrix of predictor
rows and a response vector. Its result contains slope `coefficients`, `intercept`,
`r2`, and `predict(row)`. It uses scaled Householder QR and rejects rank-deficient
models. Without an intercept, R² uses the uncentered total sum of squares.

## Statistical inference

Flat exports: `tTest`, `welchTTest`, `meanConfidenceInterval`, `studentTCdf`,
and `studentTQuantile`.

`tTest(data, nullMean = 0, level = 0.95)` performs a two-sided one-sample t test.
`welchTTest(x, y, level = 0.95)` compares independent means without requiring equal
variances. Both return `TTestResult`: `statistic`, `degreesOfFreedom`, `pValue`,
`estimate`, `nullValue`, and `confidenceInterval`. The latter has `lower`, `upper`
and `level` fields. `meanConfidenceInterval(data, level = 0.95)` returns the same
interval shape for one population mean. Inputs need at least two finite values;
tests require positive standard error. Clean missing observations explicitly.
The level must be strictly between zero and one.

Student t inference assumes independent observations and approximately normal
populations for small samples. See the [language reference](language.md#hypothesis-tests-and-confidence-intervals)
for assumptions, examples and numerical references.

## Random sampling

`createRandom(seed?)` creates an independent stream exposing `setSeed`, `runif`,
`runifArray`, `rnormSingle`, and `rnorm`. Repeating an unsigned 32-bit seed
reproduces samples. Flat sampling functions use a default stream controlled by
the flat `setSeed` export. Calls with no seed use `Math.random`; seeded streams
use Mulberry32. Sampling is limited to one million elements per call.

```ts
import { createRandom } from "./src/istat";
const simulation = createRandom(42);
simulation.rnorm(5, 10, 2);
```

## Record tables

`filterRows(rows, predicate)` returns matching records in their original order.
`groupBy(rows, fieldOrCallback)` returns groups keyed by string representations of
field or callback values. Keys may be strings, numbers, booleans or null. Missing
fields throw; empty input returns an empty collection. Both preserve the input
and retain references to its original records.

```ts
import { filterRows, groupBy } from "./src/istat";
const rows = [{ team: "A", score: 10 }, { team: "B", score: 20 }];
filterRows(rows, row => row.score >= 15);
groupBy(rows, "team");
```

## Data import and export

The `io` namespace and flat exports provide `readData`, `readCsv`, `readXlsx`, `readJson`, `writeData`, `writeCsv`, `writeXlsx`, `writeJson`, and `column`. Relative paths are resolved from `process.cwd()`. `readData` and `writeData` infer CSV, XLSX/XLS, or JSON from the file extension. CSV and spreadsheet readers return row records by default, using the first row as headers; pass `false` for the `header` argument to get arrays instead. `readXlsx` accepts an optional worksheet name or zero-based index (default: first sheet). `column(rows, key)` extracts a record field by name or an array-row column by 1-based numeric index.

```ts
import { column, mean, readData, writeData } from "./src/istat";

const rows = readData("examples/measurements.csv");
mean(column(rows, "score") as number[]); // 15.65
writeData("clean.csv", rows);
```

The writers accept an array of records, an array of rows, or a single record. Record keys form the header row unless `header` is `false`. `writeXlsx(path, data, { sheet: "Scores" })` selects the worksheet name. Each writer returns a `Saved <FORMAT> to <path>` confirmation string.

`readJson(path)` returns the parsed JSON value. File access, unsupported extensions, invalid JSON, and missing columns throw errors.

## Missing data

The missing-data helpers accept vectors containing `number`, `null`, or `undefined` values; non-numeric cells are treated as missing.

- `isnan(value)` returns `true` only for `NaN`; `isna(value)` also treats `null` and `undefined` as missing. Both work element-wise on vectors and matrices.
- `dropna(data)` removes missing entries, or matrix rows containing a missing entry.
- `fillna(data, value)` replaces missing entries with `value`.
- `nancount`, `nanmean`, `nanmedian`, `nansum`, `nanmin`, `nanmax`, `nanvariance` / `nanvar`, `nanstdev` / `nanstd`, and `nanquantile` ignore missing entries.

```ts
import { dropna, fillna, nanmean, isna } from "./src/istat";

const values = [2, Number.NaN, 4, 6];
isna(values);        // [false, true, false, false]
dropna(values);      // [2, 4, 6]
fillna(values, 0);   // [2, 0, 4, 6]
nanmean(values);     // 4
```

`nanmean`, `nanmedian`, `nanvariance`, `nanstdev`, and `nanquantile` return `NaN` when no valid values remain; `nansum` returns `0`; `nanmin` and `nanmax` throw a `RangeError`.

## Timing and benchmarking

The `time` namespace and flat exports provide `now`, `tic`, `toc`, and `benchmark`. `now()` and `tic()` return monotonic high-resolution timestamps in milliseconds; `toc(start)` returns elapsed seconds. `benchmark(callback, iterations = 100, warmup = 1)` repeatedly invokes a synchronous callback and returns a `BenchmarkResult` containing total, mean, median, minimum, and maximum milliseconds plus operations per second. Warm-up calls are excluded from measurements, and callback errors propagate.

```ts
import { benchmark, mean, time } from "./src/istat";

const result = time.benchmark(() => mean([1, 2, 3]), 1000, 10);
result.meanMs;
```

## Streaming

`MeanAccumulator` and `VarianceAccumulator` update statistics as values arrive. Both expose `add(value)` and `count`; the `add` method is chainable. `MeanAccumulator.mean` is `NaN` before any values are added.

`VarianceAccumulator(sample = true)` exposes `mean`, `variance`, and `stdev`. The one-pass helpers `meanStream(iterable)` and `varianceStream(iterable, sample = true)` accept any `Iterable<number>`.

```ts
import { MeanAccumulator, VarianceAccumulator } from "./src/istat";

const mean = new MeanAccumulator().add(10).add(20).add(30).mean; // 20
const variance = new VarianceAccumulator(false);
[2, 4, 4, 4, 5, 5, 7, 9].forEach((value) => variance.add(value));
variance.variance; // 4 (population variance)
```

## Sorting and selection

- `numericSort(data, ascending = true)` returns a sorted copy and leaves the input unchanged.
- `quickselect(array, k)` returns the `k`th smallest element for zero-based `k`. It may mutate the provided array.

## SVG charts

`histogramToSvg(bins, options?)`, `lineToSvg(points, options?)`, `barToSvg(labels, values, options?)`, and `scatterToSvg(points, options?)` return standalone SVG strings. Line and scatter points are `[x, y]` tuples. Bar values may be negative and are drawn relative to zero. `SvgChartOptions` supports `width`, `height`, `padding`, `title`, `xLabel`, `yLabel`, `fill`, `stroke`, and `fontSize`.

```ts
import { barToSvg, histogram, histogramToSvg, lineToSvg } from "./src/istat";

const bins = histogram([1, 2, 2, 3, 4], { bins: 4 });
const svg = histogramToSvg(bins, {
  title: "Distribution",
  xLabel: "Value",
  yLabel: "Count",
});

lineToSvg([[1, 3], [2, 5], [3, 4]], { title: "Trend" });
barToSvg(["A", "B", "C"], [4, 7, 2], { title: "Counts" });
```

## Namespaces and types

The entry point exports `descriptive`, `correlation`, `regression`, `streaming`, `sorting`, `internal`, `render`, `matrix`, `probability`, `io`, and `time` namespaces. It also re-exports public functions and types, including `Data`, `Bin`, `BenchmarkResult`, `DescriptiveSummary`, `LinearRegressionResult`, and `PolynomialRegressionResult`.

Implementation modules are organized under `src/istat/`; their `index.ts` files define the corresponding namespace exports.

SVG charts share validated dimensions, axis spacing, finite-value checks, grids,
accessible titles and native value tooltips. `SvgChartOptions` also accepts
`theme: "light" | "dark"`, `grid: boolean`, and `markers: boolean` for line charts.
The default canvas is 720 × 440. Line markers are shown automatically for up to
300 points; larger lines retain every data point in the polyline without adding
thousands of circle elements. Long category labels are abbreviated with full
labels in their tooltips. Exported SVGs include their background color.

## Additional statistical methods

The library exports `anovaOneWay`, `chiSquareTest`, `chiSquareIndependence`,
`mannWhitneyU`, `bootstrapCI`, `normalQuantile`, `regressionDiagnostics`,
`normalQQPoints`, `residualPlotToSvg` and `qqPlotToSvg`.

```ts
import { anovaOneWay, bootstrapCI, median, regressionDiagnostics, residualPlotToSvg } from "./src/istat";
anovaOneWay([[1, 2, 3], [4, 5, 6], [7, 8, 9]]);
bootstrapCI([1, 2, 4, 8], median, { resamples: 2000, level: 0.95, seed: 42, method: "percentile" });
regressionDiagnostics([1, 2, 3, 4], [1, 3, 2, 5]);
residualPlotToSvg([1, 2, 3, 4], [1, 3, 2, 5], { theme: "dark" });
```

Unlike the language's positional bootstrap arguments, the library accepts a
`BootstrapOptions` object. It also accepts `random: () => number` for a custom
source returning values in [0, 1); do not combine `random` and `seed`.
The `anova` alias and `plotResiduals`/`plotQQ` names belong to the language;
use `anovaOneWay` and the SVG functions in TypeScript.
See [language reference](language.md#additional-inference-and-diagnostics) for
signatures, result fields, assumptions and numerical limits.

## Policy for missing observations

`mean`, `median` and `quantile` return NaN when an observation is NaN, null or
undefined, including direct TypeScript calls. Use `nanmean`, `nanmedian` or
`nanquantile` to omit missing observations explicitly. `linearRegression` and
`polynomialRegression` require finite numeric observations, as do inference
methods and multiple regression. `dropna`, `fillna` and `nan*` helpers do not
treat infinity as missing.

Do not apply `dropna` separately to paired x/y vectors: that can shift observation
pairs. Combine the columns into a single matrix, remove rows containing missing
cells with `dropna`, then extract the cleaned columns for fitting. The same rule
applies to predictors and responses in multiple regression.

## Polynomial regression numerics

`polynomialRegression(x, y, degree)` (`polyfit` / `polyreg` in the language)
requires a nonnegative safe integer degree and at least `degree + 1`
observations. Degree 0 fits a constant. Rank-deficient or numerically
unidentified models are rejected. The solver applies Householder QR to powers
of centered, scaled x values. `coefficients` remain in ascending powers of the
original x. For predictors with large offsets, evaluating those coefficients
manually can lose precision; `model.predict(x)` evaluates the normalized model.
Coefficients and predictions outside the finite numeric range are rejected.
High-degree fits can still be ill-conditioned despite scaling.

## Multiple regression coefficient inference

`multipleRegression(X, y, includeIntercept=true, level=0.95)` also has the
language alias `multireg`. The confidence level must lie strictly between 0 and 1.
Results include `adjustedR2`, `residualDegreesOfFreedom`, `residualStandardError`,
`parameterStatistics` and `vif`. Parameter records are ordered intercept (when
included), x1, x2, ...; each contains `term`, `estimate`, `standardError`, t
`statistic`, two-sided `pValue` and `confidenceInterval` (`lower`, `upper`, `level`).
The null hypothesis is a zero coefficient.

Standard errors use classical OLS covariance, assuming independent errors with
constant variance; small-sample t inference also assumes normal errors. These
are not heteroskedasticity-robust errors. Residual degrees of freedom are n−p,
where p includes the intercept. When n=p the fitted model remains available,
but standard errors, t/p, intervals and adjusted R² are NaN. Zero standard error
produces NaN t and p. VIF contains one value per predictor, using centered sums
of squares with an intercept and uncentered sums without one; the intercept
itself has no reported VIF.

```istat
model = multireg([-1,-1; -1,1; 1,-1; 1,1], [-3,1,-1,7], true, 0.95);
disp(model.parameterStatistics);
disp(model.adjustedR2);
disp(model.vif);
```

Formula reference: [statsmodels OLS results](https://www.statsmodels.org/stable/generated/statsmodels.regression.linear_model.OLSResults.html).

## Rank tests and post-hoc comparisons

`kruskalWallis(groups)` compares independent samples: rows are groups and may
have unequal lengths. `friedmanTest(blocks)` compares repeated treatments:
rows are independent subjects/blocks and columns are the same treatments.
At least two complete blocks and three treatments are required. Both use
average tied ranks and tie correction, returning `statistic`, `pValue`,
`degreesOfFreedom`, `meanRanks`, `tieCorrection`. Kruskal–Wallis adds
`groupSizes`; Friedman adds `blocks`, `treatments`, `kendallsW`. Nonfinite
observations, empty groups and absence of rank variation are rejected.

`dunnTest(groups, adjustment="holm")` performs tie-corrected Dunn all-pairs
comparisons after Kruskal–Wallis. `friedmanPostHoc(blocks, adjustment="holm")`
uses the Siegel–Castellan normal approximation and rejects within-block ties;
do not jitter measurements to bypass this restriction. Adjustment supports
`"holm"` or `"bonferroni"`. Results contain `method`, `adjustment`, `comparisons`;
each comparison has one-based `group1`/`group2`, absolute z `statistic`, raw
`pValue` and `adjustedPValue`. Post-hoc functions do not gate on the omnibus test.

P-values are asymptotic; small samples need caution (common guidelines are
at least 5 observations per Kruskal–Wallis group, and more than 10 blocks and
6 treatments for the Friedman chi-square approximation). Groups, or blocks
for Friedman, must be independent. A location/median interpretation requires
comparable distribution shapes. The omnibus test alone does not identify
which groups differ.

References: [SciPy Kruskal–Wallis](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.kruskal.html), [SciPy Friedman](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.friedmanchisquare.html), [Siegel–Castellan](https://scikit-posthocs.readthedocs.io/en/latest/generated/scikit_posthocs.posthoc_siegel_friedman.html).

## Box and violin plots

`plotBox(data, labels?, title?)` and `plotViolin(data, labels?, title?, bandwidth?)`
accept a vector or a matrix with one group per row; unequal group sizes work.
Labels must match the group count. Empty groups and nonfinite observations
are rejected. Charts support history, themes, SVG/PNG export; CSV exports
preserve raw observations as `group,value` rows.

`boxSummary(data)` returns `count`, `q1`, `median`, `q3`, `lowerWhisker`,
`upperWhisker`, `outliers`. Quartiles use type-7 interpolation; Tukey whiskers
end at the outermost observations inside 1.5 IQR fences. Violins use Gaussian
KDE and robust Silverman bandwidth by default, with a positive fallback for
constant data. Each violin is normalized to equal maximum width; width does
not encode sample size. KDE tails extend beyond the observed range; interpret
small or constant samples cautiously. The inner line shows IQR and the dot is
the median. Set a positive finite bandwidth to adjust smoothing. The terminal
view lists group summaries.

TypeScript APIs: `boxPlotToSvg(groups, labels?, options?)` and
`violinPlotToSvg(groups, labels?, options?)`, always with group rows.
Options accept standard SVG settings and `bandwidth` for violins.

## Paired observations, effect sizes and group comparisons

These functions are flat exports of iStat. Inputs must be finite. Clean missing
pairs together to preserve their alignment.

| Call | Interpretation |
| --- | --- |
| `pairedTTest(x, y, nullDifference = 0, level = 0.95)` | Two-sided one-sample t-test on aligned differences x − y. Returns the same fields as `tTest`, including the interval for the mean difference. |
| `cohensD(x, y)` | Signed mean difference x − y divided by the pooled sample standard deviation for two independent groups. |
| `hedgesG(x, y)` | Cohen's d multiplied by the exact small-sample correction Γ(ν/2)/(√(ν/2) Γ((ν−1)/2)), with ν = nx + ny − 2. |
| `shapiroWilk(data)` | Shapiro–Wilk W and lower-tail p-value for a nonconstant sample of 3–5000 observations. Returns `statistic`, `pValue` and `n`. Uses the exact distribution at n = 3 and Royston's AS R94 approximations above 3. |
| `leveneTest(groups, center = "median")` | Equality of variances via one-way ANOVA on absolute deviations. The default uses Brown–Forsythe centering. Pass `"mean"` for classical Levene. Returns `statistic`, `pValue`, `dfBetween`, `dfWithin` and `center`. |
| `tukeyHSD(groups, level = 0.95)` | Simultaneous pairwise comparisons under independent normal errors with a common variance. Uses the Tukey–Kramer standard error for unequal group sizes. |

Each group is a row with at least two observations. Tukey results contain
`criticalValue`, `dfWithin` and `comparisons`. Each comparison contains one-based
`group1` and `group2`, the signed `difference` (first minus second), the absolute
studentized range `statistic`, family-wise `adjustedPValue`, and a simultaneous
`confidenceInterval` with `lower`, `upper` and `level`. The range distribution is
evaluated numerically. Runtime grows with the number of pairs.

## Binary logistic regression

`logisticRegression(X, y)` fits a Bernoulli logit model by maximum likelihood
with an intercept and no penalty. Supply an observation-by-feature matrix
without an intercept column and a vector containing both 0 and 1. Use more
observations than fitted parameters. Rank deficiency, separation and failure
to converge can prevent a finite fit.

```ts
import { logisticRegression } from "./src/istat";
const model = logisticRegression([[0],[0],[0],[1],[1],[1]], [0,0,1,0,1,1]);
model.predict([1]); // estimated probability of class 1, about 0.667
```

`intercept` and `coefficients` use log-odds units. `standardErrors` starts with
the intercept and follows the predictor order. `fitted` gives the training
probabilities. `logLikelihood` is the maximized Bernoulli log likelihood.
