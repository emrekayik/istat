export interface EditorExample {
  id: string;
  title: string;
  category: string;
  titleTr?: string;
  categoryTr?: string;
  code: string;
}

export const editorExamples: EditorExample[] = [
  {
    id: "statistics",
    title: "Descriptive statistics",
    titleTr: "Tanımlayıcı istatistikler",
    category: "Statistics",
    categoryTr: "İstatistik",
    code: `data = [2, 4, 4, 4, 5, 5, 7, 9];

average = mean(data);
middle = median(data);
sampleVariance = variance(data);
varianceAlias = var(data);
sampleDeviation = stdev(data);
deviationAlias = std(data);
middleQuantile = quantile(data, 0.5);
report = summary(data);
frequent = mode(data);
asymmetry = skewness(data);
tailWeight = kurtosis(data);
standardized = zscore(data);
covariances = covarianceMatrix([1 2; 2 4; 3 5]);
bins = histogram(data, 4);
sameBins = hist(data, 4);`,
  },
  {
    id: "matrices",
    title: "Matrices and linear algebra",
    titleTr: "Matrisler ve lineer cebir",
    category: "Matrices",
    categoryTr: "Matrisler",
    code: `A = [4 1; 2 3];
B = [1 2; 3 4];

transposed = transpose(A);
product = matmul(A, B);
vectorDot = dot([1, 2], [3, 4]);
identity = eye(2);
diagonalMatrix = diag([5, 6]);
mainDiagonal = diag(A);
matrixTrace = trace(A);
determinant = det(A);
inverse = inv(A);
solution = solve(A, [9, 8]);
square = A ^ 2;`,
  },
  {
    id: "probability",
    title: "Probability distributions",
    titleTr: "Olasılık dağılımları",
    category: "Probability",
    categoryTr: "Olasılık",
    code: `normalDensity = normalPdf(0);
normalProbability = normalCdf(1.96);
binomialMass = binomialPmf(2, 5, 0.5);
binomialProbability = binomialCdf(2, 5, 0.5);
poissonMass = poissonPmf(2, 3);
poissonProbability = poissonCdf(2, 3);
uniformDensity = uniformPdf(0.25, 0, 2);
uniformProbability = uniformCdf(0.25, 0, 2);`,
  },
  {
    id: "models",
    title: "Correlation and regression",
    titleTr: "Korelasyon ve regresyon",
    category: "Models",
    categoryTr: "Modeller",
    code: `x = [1, 2, 3, 4, 5];
y = [5, 7, 9, 11, 13];

covarianceValue = covariance(x, y);
covAlias = cov(x, y);
correlation = pearson(x, y);
correlationAlias = corr(x, y);
rankCorrelation = spearman(x, y);
line = linreg(x, y);
lineAlias = linearRegression(x, y);
prediction = line.predict(6);
polynomial = polyfit(x, y, 1);
polynomialAlias = polyreg(x, y, 1);`,
  },
  {
    id: "import",
    title: "CSV, XLSX and JSON import",
    titleTr: "CSV, XLSX ve JSON içe aktarma",
    category: "Data",
    categoryTr: "Veri",
    code: `csvRows = readData("examples/measurements.csv");
scores = column(csvRows, "score");
csvWithoutHeaders = readCsv("examples/measurements.csv", false);

jsonRows = readJson("examples/records.json");
jsonScores = column(jsonRows, "score");

workbookRows = readXlsx("examples/measurements.xlsx", "Scores");
workbookScores = column(workbookRows, "score");
workbookWithoutHeaders = readXlsx("examples/measurements.xlsx", 0, false);

averageScore = mean(scores);
jsonAverage = mean(jsonScores);
workbookAverage = mean(workbookScores);`,
  },
  {
    id: "utilities",
    title: "Arrays, sorting and math",
    titleTr: "Diziler, sıralama ve matematik",
    category: "Utilities",
    categoryTr: "Yardımcılar",
    code: `values = [1.2, 2.5, 3.8, 4.1];

total = sum(values);
minimum = min(values);
maximum = max(values);
count = length(values);
dimensions = size(values);
zeroVector = zeros(4);
zeroMatrix = zeros(2, 3);
oneVector = ones(4);
oneMatrix = ones(2, 3);
evenlySpaced = linspace(0, 1, 5);
modulo = mod(-7, 3);
remainder = rem(-7, 3);
ascending = sort(values);
selected = quickselect(values, 2);

roots = sqrt(values);
magnitudes = abs([-2, 0, 2]);
sines = sin(values);
cosines = cos(values);
tangents = tan(values);
naturalLogs = log(values);
decimalLogs = log10(values);
binaryLogs = log2(values);
exponentials = exp(values);
rounded = round(values);
floored = floor(values);
ceiled = ceil(values);`,
  },
  {
    id: "control-flow",
    title: "Functions, loops and conditions",
    titleTr: "Fonksiyonlar, döngüler ve koşullar",
    category: "Language",
    categoryTr: "Dil",
    code: `data = 1:10;
runningTotal = 0;
for value = data
  if value == 4
    continue;
  end
  if value == 8
    break;
  end
  runningTotal = runningTotal + value;
end

result = centeredMean([2, 4, 6, 8]);

function output = centeredMean(values)
  output = mean(values) - median(values);
end`,
  },
  {
    id: "timing",
    title: "Timing and benchmarking",
    titleTr: "Zamanlama ve kıyaslama",
    category: "Performance",
    categoryTr: "Performans",
    code: `started = tic();
elapsedSeconds = toc(started);
highResolutionTime = now();
measurements = benchmark(workload, 100, 5);

function output = workload()
  output = mean(1:1000);
end`,
  },
  {
    id: "charts",
    title: "Charts and output",
    titleTr: "Grafikler ve çıktı",
    category: "Charts",
    categoryTr: "Grafikler",
    code: `observed = [1, 2, 2, 3, 3, 3, 4, 5];
histogramSvg = plotHist(observed, 4, "Sample distribution");
scatterSvg = scatter([1, 2, 3], [2, 4, 5], "Sample observations");
disp("Histogram SVG characters:", length(histogramSvg));
% Uncomment to save a chart in the current working directory:
% savedFile = saveSvg("histogram.svg", histogramSvg);`,
  },
  {
    id: "advanced-inference",
    title: "ANOVA, chi-square and resampling",
    titleTr: "ANOVA, ki-kare ve yeniden örnekleme",
    category: "Statistics",
    categoryTr: "İstatistik",
    code: `groups = [1 2 3; 4 5 6; 7 8 9];
anovaResult = anova(groups);
goodnessOfFit = chiSquareTest([12 18 30], [20 20 20]);
independence = chiSquareIndependence([10 20 30; 20 20 20]);
rankTest = mannWhitneyU([1 2 3], [4 5 6]);
interval = bootstrapCI([1 2 4 8], median, 500, 0.95, 42);
disp(anovaResult);
disp(goodnessOfFit);
disp(independence);
disp(rankTest);
disp(interval);`,
  },
  {
    id: "regression-diagnostics",
    title: "Regression diagnostics",
    titleTr: "Regresyon tanılama",
    category: "Charts",
    categoryTr: "Grafikler",
    code: `x = [1 2 3 4 5];
y = [2 4 3 6 8];
diagnostics = regressionDiagnostics(x, y);
disp(diagnostics);
plotResiduals(x, y);
plotQQ(diagnostics.residuals);`,
  },
  {
    id: "multiple-regression-inference",
    title: "Multiple regression inference",
    titleTr: "Çoklu regresyonda çıkarım",
    category: "Statistics",
    categoryTr: "İstatistik",
    code: `x = [-1,-1; -1,1; 1,-1; 1,1];
y = [-3, 1, -1, 7];
model = multireg(x, y, true, 0.95);
disp(model.parameterStatistics);
disp(model.adjustedR2);
disp(model.vif);`,
  },
  {
    id: "rank-comparisons", title: "Rank tests and post-hoc comparisons",
    titleTr: "Sıra testleri ve post-hoc karşılaştırmalar", category: "Statistics", categoryTr: "İstatistik",
    code: `groups = [1 2 3; 4 5 6; 7 8 9];
disp(kruskalWallis(groups));
disp(dunnTest(groups, "holm"));
% Each row is one subject/block, columns are repeated treatments.
blocks = [1 2 3; 2 4 5; 3 5 6; 4 6 7; 5 7 8; 6 8 9];
disp(friedmanTest(blocks));
disp(friedmanPostHoc(blocks, "holm"));`,
  },
  {
    id: "distribution-charts", title: "Box and violin plots", titleTr: "Kutu ve keman grafikleri",
    category: "Charts", categoryTr: "Grafikler",
    code: `groups = [1 2 3 4 15; 2 3 5 6 7; 5 5 5 5 5];
labels = ["A" "B" "Constant"];
plotBox(groups, labels, "Group distributions");
plotViolin(groups, labels, "Smoothed distributions");
disp(boxSummary([1 2 3 4 15]));`,
  },
];
