# Statistical reference tests

Run `bun test test/stat-references.test.ts` to compare the TypeScript library with
the saved R and SciPy/NumPy results. Normal test runs need only Bun and the project
dependencies. Each JSON row contains the function name, arguments, result field
(empty for a scalar), Python result and R result. The generator never calls iStat.

The generator uses seed 4711, R type 7 quantiles, sample variance and covariance,
population z-scores and standardized moments, and excess kurtosis. Tests use
two-sided alternatives, Welch degrees of freedom, equal-variance one-way ANOVA,
continuity correction for asymptotic Mann–Whitney and no Yates correction for
contingency tables. R warns about small expected counts in two chi-square cases.
These check numerical agreement only.

Both references must pass a relative tolerance of 1e-10. A floor of 1e-12
applies to non-probability outputs only. Tiny tail probabilities must survive.
For stress cases, reference calculations use equivalent unshifted or unscaled
inputs where the requested statistic is invariant to the transformation. This
avoids using a rounded reference mean for inputs near 1e16.

## Regeneration

With Rscript on PATH, run the following from the repository root.

```sh
uv run --with scipy==1.18.1 --with numpy==2.5.5 python scripts/stat-references.py
```

The checked-in results used R 4.6.0 via webR. To reproduce that environment
without installing R globally, use a temporary npm directory.

```sh
refs=$(mktemp -d)
npm install --prefix "$refs" --ignore-scripts webr@0.6.1 ws
WEBR_DIR="$refs" uv run --with scipy==1.18.1 --with numpy==2.5.5 python scripts/stat-references.py
bun test test/stat-references.test.ts
```

Review changes in `test/fixtures/stat-references.json` after regenerating.
Platform and library version differences may change the last digits.
