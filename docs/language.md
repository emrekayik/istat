# iStat language reference

iStat is a statistical programming language for evaluating numeric expressions and analyzing data.

## Values and variables

The language supports numbers, quoted strings, booleans, identifiers, vectors, and matrices:

```istat
rate = 2.5;
enabled = true;
label = "sample";
values = [1, 2, 3];
matrix = [1 2; 3 4];
```

Both single- and double-quoted strings are accepted. Matrix rows are separated by semicolons or newlines; values within a row can be separated by commas or spaces.

## Expressions

Supported operators include:

- Arithmetic: `+`, `-`, `*`, `/`, `.*`, `./`, `^`, `.^`
- Comparisons: `<`, `<=`, `>`, `>=`, `==`, `!=`, `~=`
- Logical: `&`, `&&`, `|`, `||`
- Unary: `+`, `-`, `!`, `~`

Use parentheses to group expressions. Built-in math functions accept scalar values; the unary math functions also operate element-wise on arrays.

Powers associate to the right: `2^3^2` is `2^(3^2)` (`512`). Exponentiation
precedes a unary sign: `-2^2` is `-(2^2)` (`-4`); use `(-2)^2` for `4`.
Negative exponents such as `2^-2` are accepted.

## Ranges and indexing

Ranges are inclusive when the step reaches the endpoint:

```istat
whole = 1:5;       % [1, 2, 3, 4, 5]
odds = 1:2:9;      % [1, 3, 5, 7, 9]
countdown = 5:-1:1;
```

Indexing uses 1-based positions:

```istat
first = whole(1);
alsoFirst = whole[1];
cell = matrix(2, 1);
```

Both parentheses and square brackets are accepted for indexing.

## Statements and comments

Statements can be separated by a newline or semicolon. A semicolon after an assignment or expression suppresses that statement's displayed output:

```istat
answer = 6 * 7;
answer
```

The second statement is displayed; the assignment is not. Supported comment forms are `%`, `//`, `#`, and `/* ... */`.

## Control flow

Conditional branches use `if`, optional `elseif`/`else`, and an `end` terminator (`endif` is also accepted):

```istat
x = 5;
if x > 0
  result = "positive";
else
  result = "not positive";
end
```

`for` and `while` loops are supported, along with `break` and `continue`. In nested loops, either statement affects only the innermost loop. A `for` loop iterates over ranges lazily, so a large range does not need to be allocated as an array; use `break` to stop early:

```istat
total = 0;
for i = 1:5
  total = total + i;
end
```

`break` and `continue` outside a loop produce a clear runtime error. Loops share the surrounding script or function scope; function calls get isolated local variables, including their loop variables.

## User-defined functions

Define a function at the top level with one output name, a function name, and zero or more parameters:

```istat
centered = center(values);

function result = center(data)
  result = data - mean(data);
end
```

Function declarations may appear before or after their calls and can call themselves recursively. Each call gets its own local variables; pass values as parameters rather than relying on variables from the script. The function must assign its declared output, and calls must provide exactly the declared number of arguments. Use `end` or `endfunction` to close the definition. Multiple return values and nested function declarations are not supported.

## Built-in functions

The interpreter provides:

| Category | Functions |
| --- | --- |
| Descriptive statistics | `mean`, `median`, `variance` / `var`, `stdev` / `std`, `quantile`, `summary`, `histogram` / `hist`, `mode`, `skewness`, `kurtosis`, `zscore`, `covarianceMatrix` |
| Missing data | `isnan`, `isna`, `dropna`, `fillna`, `nancount`, `nanmean`, `nanmedian`, `nansum`, `nanmin`, `nanmax`, `nanvariance` / `nanvar`, `nanstdev` / `nanstd`, `nanquantile` |
| Correlation | `covariance` / `cov`, `pearson` / `corr`, `spearman` |
| Regression | `linreg` / `linearRegression`, `polyfit` / `polyreg` |
| Matrix and linear algebra | `transpose`, `matmul`, `dot`, `eye`, `diag`, `trace`, `det`, `inv`, `solve` |
| Probability distributions | `normalPdf`, `normalCdf`, `binomialPmf`, `binomialCdf`, `poissonPmf`, `poissonCdf`, `uniformPdf`, `uniformCdf` |
| Sorting | `sort`, `quickselect` |
| Arrays and arithmetic | `sum`, `min`, `max`, `length`, `size`, `zeros`, `ones`, `linspace`, `mod`, `rem` |
| Math | `sqrt`, `abs`, `sin`, `cos`, `tan`, `log`, `log10`, `log2`, `exp`, `round`, `floor`, `ceil` |
| Time and benchmarking | `now`, `tic`, `toc`, `benchmark` |
| Charts and output | `plotHist`, `plotLine`, `bar` / `plotBar`, `scatter`, `saveSvg`, `disp` |

For matrix operands, `*` performs matrix multiplication (including dot product for two vectors), while `.*` is element-wise. `^` is matrix power for a square matrix and integer exponent. Matrix/vector dimensions must be compatible. Use `matmul`, `dot`, and `transpose` when you want the operation to be explicit.

The normal distribution functions accept optional `mean` and standard deviation (`sd`) parameters. Binomial functions use `(k, trials, probability)`, Poisson functions use `(k, rate)`, and uniform functions accept optional lower and upper bounds.

## Importing data files

`readData(path)` detects the format from the extension and reads CSV, XLSX/XLS, or JSON. Relative paths are resolved from the directory where iStat is run. CSV and spreadsheet files use the first row as column headers by default and return an array of records:

```istat
rows = readData("measurements.csv");
scores = column(rows, "score");
mean(scores)
```

Use `readCsv(path, header)` or `readXlsx(path, sheet, header)` to specify whether the first row contains headers. For XLSX files, `readXlsx` and `readData` accept a worksheet name or zero-based position as the `sheet` argument; it defaults to the first worksheet. `readJson(path)` returns the parsed JSON value. `column(rows, key)` extracts a named field from records or a column from array rows (numeric keys are 1-based). File and parse errors are reported to the caller.

## Exporting data files

`writeData(path, data, header)` chooses the output format from the extension: `.csv`, `.xlsx`/`.xls`, or `.json`. CSV and spreadsheet writers accept an array of records, an array of rows, or a single record; record keys become the header row. Pass `false` as the third argument to omit headers.

```istat
rows = readData("measurements.csv");
writeData("clean.csv", rows);
writeJson("summary.json", summary(column(rows, "score")));
```

Use `writeCsv(path, data, header)`, `writeXlsx(path, data, sheet, header)`, or `writeJson(path, data)` when you want to force a format. Each function returns a `Saved <FORMAT> to <path>` confirmation string.

## Missing data

Standard numeric built-ins convert imported `null` and `undefined` cells to
`nan`, never to zero. Use `nan*` functions to exclude missing observations, or
`fillna` to choose an explicit replacement before computing statistics.

`isnan(value)` reports NaN values, while `isna(value)` also treats `null` and `undefined` as missing. Both work element-wise on vectors and matrices. `dropna(data)` removes missing entries (or rows containing missing entries in a matrix), and `fillna(data, value)` replaces them.

The `nan*` functions ignore missing values: `nancount`, `nanmean`, `nanmedian`, `nansum`, `nanmin`, `nanmax`, `nanvariance` / `nanvar`, `nanstdev` / `nanstd`, and `nanquantile`. `nanmean`, `nanmedian`, `nanvariance`, `nanstdev`, and `nanquantile` return `nan` when no valid values remain; `nansum` returns `0`; `nanmin` and `nanmax` throw an error.

```istat
values = [2, nan, 4, 6];
clean = dropna(values);
filled = fillna(values, 0);
nanmean(values)
```

## Charts

`plotHist(data, bins, title)` draws a histogram. `plotLine(y)` uses one-based indices for x, while `plotLine(x, y, title)` uses explicit coordinates. `bar(values, title)` labels bars `1..n`, and `bar(labels, values, title)` uses the supplied labels. `scatter(x, y, title)` draws points. Every chart function returns SVG markup, so it works with `saveSvg` and `--svg`, and the TUI registers the chart for its history and fullscreen view.

```istat
plotLine([1, 2, 3, 4], [3, 1, 4, 2], "Trend");
bar(["A", "B", "C"], [4, 7, 2], "Counts")
```

## Timing and benchmarking

`now()` returns a monotonic timestamp in milliseconds. Pass its value (or the value returned by `tic()`) to `toc(start)` to get elapsed seconds. `benchmark(functionName, iterations, warmup)` runs a synchronous function, excludes warm-up calls from its statistics, and defaults to 100 measured iterations and one warm-up. It returns `iterations`, `totalMs`, `meanMs`, `medianMs`, `minMs`, `maxMs`, and `opsPerSecond`:

```istat
result = benchmark(workload, 100, 5);
result.meanMs

function output = workload()
  output = mean(1:1000);
end
```

The callback must be a function value, such as a user-defined function name. Benchmark callbacks are synchronous; thrown errors propagate to the caller.

The constants `pi`, `e`, `inf`/`Inf`, and `nan`/`NaN` are available. For function parameters, options, and return types, see the [TypeScript library reference](library.md).

## Interpreter API

The parser and evaluator are available from `src/core/parser.ts`:

```ts
import { createEnvironment, evaluate, parse } from "./src/core/parser";

const ast = parse("x = 1:5; mean(x)");
const env = createEnvironment();
const result = evaluate("x = 1:5; mean(x)", env);

console.log(ast.type);          // "Program"
console.log(result.lastValue);  // 3
console.log(env.get("x"));      // [1, 2, 3, 4, 5]
```

Pass the same `Environment` to successive `evaluate` calls to retain variables between them.

## Reproducible random samples

`setSeed(seed)` resets the current environment's random stream. Seeds are unsigned
32-bit integers. `setSeed(42); rnorm(5)` reproduces the same sample every time;
separate REPL sessions keep independent streams. Use `runif`, `runifArray`,
`rnormSingle` and `rnorm` for uniform and normal samples. In TypeScript,
`createRandom(seed)` returns an independent stream with the same methods;
`setSeed` also controls the library's default stream. Samples are limited to one
million elements. This generator is intended for simulation, not cryptography.

## Filtering and grouping tables

`filterRows(rows, predicate)` selects records for which a user-defined function
returns true. `groupBy(rows, "field")` returns groups keyed by field value;
`groupBy(rows, functionName)` computes the key with a function. Neither changes
the input. Group keys are strings, numbers, booleans or null, converted to strings.

```istat
rows = readData("examples/records.json");
selected = filterRows(rows, passing);
function keep = passing(row)
  keep = row.score >= 18;
end
```

TypeScript exports `filterRows` and `groupBy` with generic record types.

## Multiple linear regression

`multireg(X, y)` / `multipleRegression(X, y)` fits one response using multiple
predictor columns. `X` has one observation per row and one feature per column.
The result contains `intercept`, slope `coefficients`, `r2` and `predict(row)`.
An optional third argument `false` fits through the origin (with uncentered R²).
The solver uses scaled Householder QR and rejects rank-deficient predictors.

```istat
model = multireg([0 0; 1 0; 0 1; 1 1], [1 3 4 6]);
model.predict([3 4]) % 19
```

## Hypothesis tests and confidence intervals

`tTest(data, nullMean, level)` performs a two-sided one-sample Student t test;
`nullMean` defaults to zero. `welchTTest(x, y, level)` tests equality of two
independent means without assuming equal variances. Both return `statistic`,
`degreesOfFreedom`, `pValue`, `estimate`, `nullValue` and `confidenceInterval`.
The interval concerns the population mean (one sample) or difference in means
(Welch). `meanConfidenceInterval(data, level)` returns `{lower, upper, level}`.
The confidence level defaults to `0.95` and must lie strictly between zero and one.

```istat
sample = [1 2 3 4 5];
testResult = tTest(sample, 0);
interval = meanConfidenceInterval(sample, 0.95);
```

Samples require at least two finite observations; clean missing values explicitly.
Tests reject zero standard error. These methods assume independent observations;
small-sample t inference assumes approximately normal populations. Use
`studentTCdf(t, df)` and `studentTQuantile(p, df)` for Student t probabilities.

Formulas and critical-value reference:
[NIST confidence limits for the mean](https://www.itl.nist.gov/div898/handbook/eda/section3/eda352.htm),
[NIST Student t table](https://www.itl.nist.gov/div898/handbook/eda/section3/eda3672.htm).
