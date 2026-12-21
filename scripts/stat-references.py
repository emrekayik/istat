"""Generate independent statistical references. See docs/stat-references.md."""
import json
import os
from pathlib import Path
import random
import subprocess

import numpy as np
import scipy
from scipy import optimize, special, stats

cases = []
expressions = []


def add(name, args, expr, value, field=""):
    cases.append([name, args, field, float(value)])
    expressions.append(f"as.numeric({expr})")


def vec(xs):
    return "c(" + ",".join(map(str, xs)) + ")"


def matrix(rows):
    return f"matrix({vec(sum(rows, []))},nrow={len(rows)},byrow=TRUE)"


def hypothesis(name, args, expr, result):
    add(name, args, expr + "$statistic", result.statistic, "statistic")
    add(name, args, expr + "$p.value", result.pvalue, "pValue")


for x in [-37, -20, -12, -9, -8, -6, -4, -2, -1, -.1, 0, .1, 1, 2, 4, 6, 8]:
    for mu, sd in [(0, 1), (3, 2)]:
        add("normalCdf", [x, mu, sd], f"pnorm({x},{mu},{sd})", stats.norm.cdf(x, mu, sd))
        add("normalPdf", [x, mu, sd], f"dnorm({x},{mu},{sd})", stats.norm.pdf(x, mu, sd))
    for df in [1, 2.5, 10, 30, 100, 1000]:
        add("studentTCdf", [x, df], f"pt({x},{df})", stats.t.cdf(x, df))

for p in [1e-15, 1e-12, 1e-9, 1e-6, .001, .025, .1, .25, .5, .9, .975, .999999, 1-1e-12]:
    add("normalQuantile", [p], f"qnorm({p})", stats.norm.ppf(p))
    for df in [1, 2.5, 10, 30, 100, 1000]:
        add("studentTQuantile", [p, df], f"qt({p},{df})", stats.t.ppf(p, df))

for n in [5, 30, 200, 1000]:
    for p in [.01, .3, .5, .99]:
        for k in sorted({0, 1, int(n*p), n//2, n-1, n}):
            add("binomialPmf", [k,n,p], f"dbinom({k},{n},{p})", stats.binom.pmf(k,n,p))
            add("binomialCdf", [k,n,p], f"pbinom({k},{n},{p})", stats.binom.cdf(k,n,p))
for rate in [.01, 1, 5, 30, 100, 1000]:
    for k in sorted({0, 1, int(rate/2), int(rate), int(rate*1.5), 100}):
        add("poissonPmf", [k,rate], f"dpois({k},{rate})", stats.poisson.pmf(k,rate))
        add("poissonCdf", [k,rate], f"ppois({k},{rate})", stats.poisson.cdf(k,rate))

rng = random.Random(4711)
for n in [5, 8, 13, 24, 51]:
    x = [rng.randrange(-12, 15) for _ in range(n)]
    y = [rng.randrange(-4, 21) for _ in range(n)]
    z = [rng.randrange(-5, 7) for _ in range(n+2)]
    a, b, c = map(vec, [x,y,z])
    for name, expr, value in [
        ("mean", f"mean({a})", np.mean(x)), ("median", f"median({a})", np.median(x)),
        ("variance", f"var({a})", np.var(x, ddof=1)), ("stdev", f"sd({a})", np.std(x, ddof=1)),
        ("skewness", f"mean(({a}-mean({a}))^3)/mean(({a}-mean({a}))^2)^1.5", stats.skew(x)),
        ("kurtosis", f"mean(({a}-mean({a}))^4)/mean(({a}-mean({a}))^2)^2-3", stats.kurtosis(x)),
    ]:
        add(name, [x], expr, value)
    for p in [0,.01,.25,.5,.75,.95,1]:
        add("quantile", [x,p], f"quantile({a},{p},type=7)", np.quantile(x,p))
    add("covariance", [x,y], f"cov({a},{b})", np.cov(x,y)[0,1])
    add("pearson", [x,y], f"cor({a},{b})", stats.pearsonr(x,y).statistic)
    add("spearman", [x,y], f'cor({a},{b},method="spearman")', stats.spearmanr(x,y).statistic)
    fit = stats.linregress(x,y)
    for field, expr, value in [("slope","coef(m)[2]",fit.slope),("intercept","coef(m)[1]",fit.intercept),
                               ("r2","summary(m)$r.squared",fit.rvalue**2)]:
        add("linearRegression", [x,y], f"local({{m=lm({b}~{a});{expr}}})", value, field)
    for name,args,expr,result in [
        ("tTest",[x,2],f"t.test({a},mu=2)",stats.ttest_1samp(x,2)),
        ("welchTTest",[x,z],f"t.test({a},{c})",stats.ttest_ind(x,z,equal_var=False))
    ]:
        hypothesis(name,args,expr,result)
        add(name,args,expr+"$parameter",result.df,"degreesOfFreedom")
        for i, bound in enumerate(result.confidence_interval()):
            add(name,args,expr+f"$conf.int[{i+1}]",bound,["confidenceInterval.lower","confidenceInterval.upper"][i])
    groups = [x,y,z]
    hypothesis("anovaOneWay",[groups],f"oneway.test(c({a},{b},{c})~factor(rep(1:3,c({n},{n},{n+2}))),var.equal=TRUE)",stats.f_oneway(*groups))
    hypothesis("kruskalWallis",[groups],f"kruskal.test(list({a},{b},{c}))",stats.kruskal(*groups))
    blocks = [list(row) for row in zip(x,y,z)]
    hypothesis("friedmanTest",[blocks],f"friedman.test({matrix(blocks)})",stats.friedmanchisquare(x,y,z[:n]))
    hypothesis("mannWhitneyU",[x,y,"asymptotic"],f"wilcox.test({a},{b},exact=FALSE,correct=TRUE)",stats.mannwhitneyu(x,y,method="asymptotic"))
    counts = [v+15 for v in x]
    hypothesis("chiSquareTest",[counts],f"chisq.test({vec(counts)})",stats.chisquare(counts))
    table = [counts,[v+10 for v in y]]
    hypothesis("chiSquareIndependence",[table],f"chisq.test({matrix(table)},correct=FALSE)",stats.chi2_contingency(table,correction=False))

    for name, design, formula, args, fields in [
        ("multipleRegression", np.column_stack((x, z[:n])), f"{a}+{vec(z[:n])}",
         [[list(pair) for pair in zip(x,z)], y], ["intercept","coefficients.0","coefficients.1"]),
        ("polynomialRegression", np.column_stack((x, np.square(x))), f"{a}+I({a}^2)",
         [x,y,2], ["coefficients.0","coefficients.1","coefficients.2"])
    ]:
        coefficients = np.linalg.lstsq(np.column_stack((np.ones(n),design)),y,rcond=None)[0]
        for j, field in enumerate(fields):
            add(name,args,f"coef(lm({b}~{formula}))[{j+1}]",coefficients[j],field)

for x,y in [([1,4,5],[2,3,6,7]), ([2,3,6,8],[1,4,5,7,9])]:
    hypothesis("mannWhitneyU",[x,y,"exact"],f"wilcox.test({vec(x)},{vec(y)},exact=TRUE)",
               stats.mannwhitneyu(x,y,method="exact"))

for x in [-3,-2,-.1,0,1,3,4]:
    add("uniformCdf",[x,-2,3],f"punif({x},-2,3)",stats.uniform.cdf(x,-2,5))
    add("uniformPdf",[x,-2,3],f"dunif({x},-2,3)",stats.uniform.pdf(x,-2,5))

# Translate and scale the references to avoid cancellation in the reference libraries.
for scale in [1e-200, 1e-150, 1e150, 1e200]:
    x, y = [1, 2, 4, 8], [4, 3, 1, 5]
    args = [[v*scale for v in row] for row in [x,y]]
    add("pearson",args,f"cor({vec(x)},{vec(y)})",stats.pearsonr(x,y).statistic)
    model = f"lm({vec(y)}~{vec(x)})"
    add("linearRegression",args,f"coef({model})[2]",stats.linregress(x,y).slope,"slope")
    add("linearRegression",args,f"summary({model})$r.squared",stats.linregress(x,y).rvalue**2,"r2")

# Translation leaves covariance, correlation, slope and R-squared unchanged.
x,y = [0,2,4,6], [0,6,2,4]
a,b = vec(x),vec(y)
shifted = [[1e16+v for v in row] for row in [x,y]]
add("covariance",shifted,f"cov({a},{b})",np.cov(x,y)[0,1])
add("pearson",shifted,f"cor({a},{b})",stats.pearsonr(x,y).statistic)
add("linearRegression",shifted,f"coef(lm({b}~{a}))[2]",stats.linregress(x,y).slope,"slope")
add("linearRegression",shifted,f"summary(lm({b}~{a}))$r.squared",stats.linregress(x,y).rvalue**2,"r2")
add("covarianceMatrix",[list(map(list,zip(*shifted)))],f"cov({a},{b})",np.cov(x,y)[0,1],"0.1")
for i, value in enumerate(stats.zscore(x)):
    add("zscore",[shifted[0]],f"(({a}-mean({a}))/sqrt(mean(({a}-mean({a}))^2)))[{i+1}]",value,str(i))
for name, power, offset, value in [("skewness",3,0,stats.skew(x)),("kurtosis",4,3,stats.kurtosis(x))]:
    add(name,[shifted[0]],f"mean((({a}-mean({a}))/sqrt(mean(({a}-mean({a}))^2)))^{power})-{offset}",value)

fit = stats.linregress(x,y)
residuals = np.array(y) - (fit.intercept + np.array(x)*fit.slope)
dx = x - np.mean(x)
leverage = 1/len(x) + dx**2 / np.sum(dx**2)
mse = sum(residuals**2)/(len(x)-2)
for field, func, values in [
    ("residuals","residuals",residuals), ("leverage","hatvalues",leverage),
    ("standardizedResiduals","rstandard",residuals/np.sqrt(mse*(1-leverage))),
    ("cooksDistance","cooks.distance",residuals**2*leverage/(2*mse*(1-leverage)**2))
]:
    for i, v in enumerate(values):
        add("regressionDiagnostics",shifted,f"{func}(lm({b}~{a}))[{i+1}]",v,f"{field}.{i}")

# Paired differences, pooled standardized differences and exact Hedges correction.
for n in [5, 11, 20, 50]:
    x = [rng.randrange(-8, 12) for _ in range(n)]
    y = [rng.randrange(-5, 17) for _ in range(n)]
    a, b = vec(x), vec(y)
    paired = stats.ttest_rel(x, y)
    expr = f"t.test({a},{b},paired=TRUE)"
    hypothesis("pairedTTest", [x,y], expr, paired)
    for i, bound in enumerate(paired.confidence_interval()):
        add("pairedTTest", [x,y], expr+f"$conf.int[{i+1}]", bound, ["confidenceInterval.lower","confidenceInterval.upper"][i])
    y = y + [4]
    b = vec(y)
    df = len(x)+len(y)-2
    diff = stats.ttest_ind(x,y).statistic * np.sqrt(1/len(x)+1/len(y))
    d = f"(mean({a})-mean({b}))/sqrt((({n}-1)*var({a})+{n}*var({b}))/{df})"
    add("cohensD", [x,y], d, diff)
    add("hedgesG", [x,y], f"({d})*exp(lgamma({df}/2)-lgamma(({df}-1)/2))/sqrt({df}/2)",
        diff * np.exp(special.gammaln(df/2)-special.gammaln((df-1)/2))/np.sqrt(df/2))

for n in [3,4,5,6,10,11,12,30,100,500]:
    sample = [round(rng.gauss(0,1),5) for _ in range(n)]
    hypothesis("shapiroWilk", [sample], f"shapiro.test({vec(sample)})", stats.shapiro(sample))

for groups in [
    [[1,2,4,7,9],[2,3,4,5,8],[4,5,6,8,12]],
    [[1,2,4,8],[1,3,5,6,8],[5,6,7,8,10,11],[4,6,7,8]],
]:
    group = f"factor(rep(1:{len(groups)},{vec(list(map(len,groups)))}))"
    data = vec(sum(groups,[]))
    for center in ["median", "mean"]:
        lev = f"local({{x={data};g={group};z=abs(x-ave(x,g,FUN={center}));oneway.test(z~g,var.equal=TRUE)}})"
        hypothesis("leveneTest",[groups,center],lev,stats.levene(*groups,center=center))
    hsd = stats.tukey_hsd(*groups)
    ci = hsd.confidence_interval()
    k = 0
    for i in range(len(groups)):
        for j in range(i+1,len(groups)):
            # R orders its contrasts as j-i. iStat and SciPy use i-j.
            r = f'local({{x={data};g={group};TukeyHSD(aov(x~g))$g["{j+1}-{i+1}",]}})'
            for field, value, ref in [
                ("difference",hsd.statistic[i,j],f'-{r}["diff"]'),
                ("adjustedPValue",hsd.pvalue[i,j],f'{r}["p adj"]'),
                ("confidenceInterval.lower",ci.low[i,j],f'-{r}["upr"]'),
                ("confidenceInterval.upper",ci.high[i,j],f'-{r}["lwr"]')
            ]:
                add("tukeyHSD",[groups],ref,value,f"comparisons.{k}.{field}")
            k += 1

# Solve the unpenalized Bernoulli score equations independently of R glm.
for columns in [1,2,3]:
    X = np.array([[rng.randrange(-3,4) for _ in range(columns)] for _ in range(48)])
    A = np.column_stack((np.ones(len(X)),X))
    y = [int(rng.random() < special.expit(.2 + .35*sum(row))) for row in X]
    fit = optimize.root(lambda beta: A.T @ (special.expit(A@beta)-y), np.zeros(columns+1), tol=1e-12)
    assert np.linalg.norm(fit.fun) < 1e-10
    prob = special.expit(A@fit.x)
    se = np.sqrt(np.diag(np.linalg.inv(A.T @ ((prob*(1-prob))[:,None]*A))))
    args = [X.tolist(),y]
    m = f"glm({vec(y)}~{matrix(args[0])},family=binomial(),control=glm.control(epsilon=1e-14))"
    for i, beta in enumerate(fit.x):
        add("logisticRegression",args,f"coef({m})[{i+1}]",beta,"intercept" if i==0 else f"coefficients.{i-1}")
        add("logisticRegression",args,f"sqrt(diag(vcov({m})))[{i+1}]",se[i],f"standardErrors.{i}")
    add("logisticRegression",args,f"logLik({m})",sum(stats.bernoulli.logpmf(y,prob)),"logLikelihood")
    add("logisticRegression",args,f"fitted({m})[1]",prob[0],"fitted.0")

expr = "c(\n" + ",\n".join(expressions) + "\n)"
webr_dir = os.getenv("WEBR_DIR")
if webr_dir:
    # Evaluate the same numeric vector in R compiled to WebAssembly.
    command = ["node", "--input-type=module", "-e", r"""
        import { WebR } from "webr";
        import { readFileSync } from "node:fs";
        const r = new WebR();
        await r.init();
        try {
            console.log(await r.evalRString("as.character(getRversion())"));
            const values = await r.evalR(readFileSync(0, "utf8"));
            console.log((await values.toArray()).join("\n"));
        } finally {
            r.close();
        }
    """]
else:
    command = ["Rscript", "--vanilla", "-"]
    expr = 'cat(as.character(getRversion()),"\\n")\ncat(sprintf("%.17g",' + expr + '),sep="\\n")'
output = subprocess.run(command, cwd=webr_dir, input=expr, text=True, check=True, stdout=subprocess.PIPE)
version, *values = output.stdout.splitlines()
for row, value in zip(cases, values, strict=True):
    row.append(float(value))
metadata = dict(R=version.strip(), scipy=scipy.__version__, numpy=np.__version__)
path = Path(__file__).resolve().parents[1] / "test/fixtures/stat-references.json"
with path.open("w") as f:
    f.write('{"versions":' + json.dumps(metadata) + ',"cases":[\n')
    f.write(",\n".join(json.dumps(row, separators=(",",":"), allow_nan=False) for row in cases))
    f.write("\n]}\n")
print(metadata, len(cases))
