# iStat

iStat is a Bun-based command-line statistics environment with its own statistical programming language and a modular TypeScript statistics library.

## Requirements

- [Bun](https://bun.sh/) (the project uses Bun scripts and `bun:test`)

## Install

Install the released CLI globally with [Bun](https://bun.sh/) 1.4.4 or newer:

```sh
bun add --global https://github.com/emrekayik/istat/releases/download/v0.2.0/istat-cli-0.2.0.tgz
istat --version
istat
```

Alternatively, download `istat-cli-v0.2.0.tar.gz` from
[GitHub Releases](https://github.com/emrekayik/istat/releases/tag/v0.2.0), extract
it and run `bun install --production`, then `bun index.js` in that directory.
Use `istat editor` (or `bun index.js editor`) to start the local Studio.

For development, clone the repository and install its dependencies:

```sh
bun install
```

For a CLI archive downloaded from a release, extract it, run
`bun install --production` inside the extracted directory, then use
`bun index.js` (or `bun index.js editor`). The archive includes its runtime
dependency manifest; installation selects the native TUI package for your platform.

## Use the CLI

Evaluate an expression or a sequence of statements:

```sh
bun run istat eval -i 'x = 1:5; mean(x)'
```

Start an interactive session by running iStat with no arguments (or use the explicit `repl` command):

```sh
bun run istat
bun run istat repl
```

In a terminal, the REPL opens a TUI with a session transcript, variables sidebar, and Unicode chart panel. Charts are kept in session history: press `F4` for fullscreen, `F5`/`F6` for next/previous, and `F2`/`F3` to toggle the chart panel and sidebar.

Open the browser-based iStat Studio with the language/library docs, Ace editor, and runnable examples:

```sh
bun run istat editor
```

Studio listens only on `127.0.0.1`; use `--port 0` to choose an available port.

Run a script file:

```sh
bun run istat run examples/analysis.istat
```

The path can also be passed with `-f/--file`, or directly after `istat`:

```sh
bun run istat run -f examples/analysis.istat
bun run istat examples/analysis.istat
```

> `bun run -f examples/analysis.istat` does not reach iStat: Bun parses `-f` before the
> package script and exits with `Invalid Argument '-f'`. Use one of the commands above
> (or `bun --silent istat run ...` to hide Bun's script echo).

Import a CSV, XLSX, or JSON file in a script with `readData(path)`. For example, `rows = readData("examples/measurements.csv"); scores = column(rows, "score"); mean(scores)` reads a CSV using its first row as headers. Export with `writeData(path, data)`, which chooses CSV, XLSX/XLS, or JSON from the extension. Missing values can be detected with `isnan`/`isna`, removed with `dropna`, replaced with `fillna`, and ignored by the `nanmean`, `nanmedian`, `nansum`, `nanvariance`, and `nanstdev` family.

Plot histograms, line charts, bar charts, and scatter plots with `plotHist`, `plotLine`, `bar`, and `scatter`. Each returns SVG markup for export.

The `eval` command also supports `--json` for machine-readable output. `eval` and `run` support `--svg <path>` to save an SVG chart returned by the last statement. See the [CLI guide](docs/cli.md) and [language reference](docs/language.md) for command options and syntax.

## Use the TypeScript library

Import functions from the library entry point:

```ts
import { mean, linearRegression } from "./src/istat";

console.log(mean([1, 2, 3, 4, 5])); // 3

const model = linearRegression([1, 2, 3], [3, 5, 7]);
console.log(model.predict(4)); // 9
```

See the [library reference](docs/library.md) for the exported modules and API overview.

## Website

The public website lives at [emrekayik.github.io/istat](https://emrekayik.github.io/istat/).
It includes a bilingual (English/Turkish) landing page, the language, library, and
CLI documentation, and a browser playground that runs the interpreter locally in
the tab. The playground bundles `examples/measurements.csv`,
`examples/records.json`, and `examples/measurements.xlsx`; `readData` can read
those files, and file writes trigger a download.

Build and preview the site locally:

```sh
bun run build:site
bun run preview:site
```

The site is written to `dist/site/` and deployed to GitHub Pages by
`.github/workflows/pages.yml` on every push to `main` (or manually from the
Actions tab). Asset paths are relative, so the build also works from a project
subpath such as `/istat/`.

The homepage keeps its embedded playground for trying examples. A dedicated
workspace is also available at `playground/` (for example,
`https://emrekayik.com/istat/playground/`), linked from the navigation and the
homepage example area. Both pages share the interpreter, examples, and docs.

The dedicated playground fills the browser tab with an editor workspace. Its
Explorer accepts CSV, XLSX/XLS, JSON and `.istat`/`.m`/`.txt` files via file pickers
or drag and drop (up to 25 MB per file). Data files can be previewed and inserted
into code as `readData("filename.csv")`; code files open in independent tabs.
Use **Save code** or **Ctrl/Cmd+S** to download the active script. Code drafts
restore on reload; imported data stays in the current tab and must be added again
after reloading. **Reference** toggles the docs pane and **Full screen** uses the
browser's full-screen mode when available.

On the website, the editor and REPL share one live environment: variables and
functions defined by **Run** are available in the console, and console variables
can be used by the editor. Use `clear` to clear variables. Reloading the page
starts a new runtime; restored code drafts must be run again to define variables.

Before the first deployment, open the repository's **Settings → Pages** and set
**Build and deployment → Source** to **GitHub Actions**. The workflow's default
token can deploy an existing Pages site; it cannot enable Pages for the first
time. No personal access token is needed after this one-time setup.

## Development

```sh
bun run test          # Run tests
bun run typecheck     # Type-check the project
bun run build         # Build the CLI
bun run build:library # Build the distributable statistics library
bun run build:site    # Build the static website
```

GitHub Actions runs checks and creates CLI, library (`.tgz`), and VS Code (`.vsix`)
artifacts for pushes and pull requests. Push a tag matching the library version
(for example, `v0.2.0`) to create a GitHub Release with those packages attached.

## Project layout

- `src/commands/` — CLI commands (`eval`, `repl`, `run`)
- `src/core/` — parser, AST, and interpreter
- `src/grammar.peggy` — language grammar
- `src/istat/` — statistics library and SVG rendering
- `web/` — static website source (landing page, playground, styles, i18n)
- `docs/` — English documentation; `docs/tr/` contains the Turkish translations
- `scripts/build-site.ts` — static site build
- `examples/` — runnable `.istat` scripts
- `test/` — CLI-language and library tests

The browser chart viewer keeps up to 50 charts across script runs. Use the
history picker or arrows to compare plots, **Expand** for a larger view, and the
zoom controls to inspect detail. Switch between dark/light themes or toggle the
grid. Hover points and bars for values. Export the selected chart as SVG, a 2×
resolution PNG, or its original data as CSV. **Clear charts** removes the history.
