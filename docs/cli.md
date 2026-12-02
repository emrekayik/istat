# CLI guide

iStat is run with Bun from the repository root. The package script forwards arguments to `src/index.ts`:

```sh
bun run istat --help
```

The CLI has four commands: `editor`, `eval`, `run`, and `repl`. Running
`istat` with no arguments opens the REPL.

## `editor`

Start iStat Studio, a local browser-based editor with the language, library, and CLI documentation, runnable iStat examples, and the Ace code editor:

```sh
bun run istat editor
```

The editor is served only on `127.0.0.1` and uses the same interpreter as the CLI. Select an example category, edit the code, then click **Run** or press `Ctrl+Enter` (`⌘+Enter` on macOS). Example scripts include runnable demonstrations of the interpreter's built-in statistics, matrix, probability, regression, data import, timing, math, and plotting functions. Each script run starts with a fresh environment. The interactive console below it keeps variables between commands; enter one expression at a time and use `vars` to inspect or `clear` to reset the console session.

Options:

| Option | Description |
| --- | --- |
| `-p, --port <number>` | Local server port (default `4173`; `0` chooses an available port) |

## `eval`

Evaluate an expression or multiple statements passed as a string:

```sh
bun run istat eval -i 'x = 1:5; mean(x)'
```

Options:

| Option | Description |
| --- | --- |
| `-i, --input <code>` | Code to evaluate |
| `-j, --json` | Print the input, last result, and variables as JSON |
| `-s, --svg <path>` | Save the last result as an SVG when it is SVG markup |

For example, `bun run istat eval -i 'x = [1, 2, 2, 3]; plotHist(x, 4, "Counts")' --svg histogram.svg` evaluates the chart expression and writes its SVG to `histogram.svg`. `plotLine`, `bar`, and `scatter` return SVG markup as well, so the same flag works for every chart type. The saved markup is not echoed to the terminal. If the last result is not SVG markup, iStat prints a warning and writes no file.

With `--json`, the saved path is included as an `svg` field and the save confirmation is written to stderr, so stdout remains valid JSON.

## `run`

Execute a script from a file:

```sh
bun run istat run examples/analysis.istat
```

The path can be passed positionally, with `-f/--file`, or directly after `istat`:

```sh
bun run istat run -f examples/analysis.istat
bun run istat examples/analysis.istat
```

> `bun run -f examples/analysis.istat` does not reach iStat: Bun parses `-f` before the
> package script and exits with `Invalid Argument '-f'`. Use one of the commands above
> (or `bun --silent istat run ...` to hide Bun's script echo).

The command accepts `.istat` and `.m` files. Other extensions produce a warning, but the file is still attempted. Statements without a trailing semicolon are printed. A trailing semicolon suppresses the statement's regular output.

Options:

| Option | Description |
| --- | --- |
| `-f, --file <path>` | Script file to execute |
| `-s, --svg <path>` | Save the last result as an SVG when it is SVG markup |

As with `eval`, saved SVG markup is omitted from the normal output, and `--svg` warns instead of writing a file when the last result is not SVG.

## `repl`

Start a persistent interactive session:

```sh
bun run istat
bun run istat repl
```

Running `istat` without a command starts the REPL, so the prompt is available
immediately. Pass `--help` to print the command list instead.

When launched in a terminal, the REPL opens an OpenTUI screen with a session
header, a session transcript, a variables sidebar, a chart panel, and an
editable input. The header tracks variable, chart, and command counts; the
sidebar summarizes current variables and updates after each command.

Plot functions render directly in the chart panel as Unicode charts while still
returning SVG markup for `saveSvg` and `--svg`. A new chart opens the panel
automatically. The panel can show a histogram, line chart, bar chart, or scatter
plot, and the transcript keeps the textual result. iStat keeps the charts
created during the session so you can revisit them with the chart history keys.

| Key | Action |
| --- | --- |
| Up / Down | Recall previous commands |
| Page Up / Page Down | Scroll the session transcript |
| F2 | Show or hide the chart panel |
| F3 | Show or hide the variables sidebar |
| F4 | Toggle fullscreen chart view |
| F5 | Show the next chart in history |
| F6 | Show the previous chart in history |
| Ctrl+L | Clear the transcript |
| Ctrl+C | Exit the REPL |

When input is piped or the terminal interface is unavailable, the REPL uses the
line-oriented prompt.

Built-in REPL commands:

| Command | Description |
| --- | --- |
| `who`, `whos`, `vars` | List variables in the current session |
| `clear` | Clear user variables |
| `help`, `?` | Print the REPL help |
| `exit`, `quit` | Leave the REPL |

## Output formats

The CLI framework formats its built-in output, such as `--help`, `--version`, and command errors, as readable text in a terminal and as JSON when stdout is piped. Pass the global `--format json|yaml|md|toon` flag to choose explicitly. The `eval --json` flag is separate: it formats the evaluation result itself.

## Error behavior

The CLI reports parse and runtime errors and exits with a non-zero status for failed `eval` and `run` commands. A missing input, file path, or script file is reported as a clear error with a non-zero status.

## Script example

```istat
x = 1:10;
y = 2.5 * x + 4;

avg = mean(y)
model = linreg(x, y);
prediction = model.predict(11)
```

See the [language reference](language.md) for supported syntax and built-in functions.

Studio evaluates code in separate workers with a five-second deadline. Use
**Durdur** to cancel an active script or REPL command. Cancellation and timeouts
reset that worker's session; other sessions remain available. Up to 32 sessions
are retained, and sessions idle for 30 minutes expire. Interpreter execution also
shares a one-million-step budget across loops and function calls, limits recursion
to 128 calls, and limits materialized ranges to one million elements. Large lazy
`for` ranges remain supported when stopped early with `break`.

Studio's **Aç** and **Kaydet** buttons import and download script files. Edits
are saved locally in the browser and restored on reload; selecting an example
explicitly replaces the editor content. Charts appear as image previews beneath
the console, with up to 20 previews retained.

## Web playground: analyze from the preview

In the full-screen playground, open a CSV, Excel or JSON file and click its
name in the explorer. Under the preview, select numeric columns in “Analyze
columns” and run a summary, histogram, box plot, violin plot or scatter plot.
Column counts show finite numeric observations versus total rows. Empty or
text-only columns are disabled. Numeric strings are converted; empty cells
are never interpreted as zero.

The default policy omits missing/nonnumeric observations and reports their
count; choose “Stop on invalid values” to reject them instead. Summaries,
boxes and violins clean each column independently. Histograms require one
column. Scatter plots require exactly two columns, X then Y in listed order,
and omit incomplete pairs together. Analysis uses every row even though the
preview displays only the first eight.

Summaries show used rows, mean, median, standard deviation, minimum and maximum.
Charts enter the existing history and support SVG/PNG/CSV downloads. Analysis
does not modify the open script. Files remain in the browser.

## Web playground appearance and history settings

Open **Appearance & history** above the editor to select light, dark or system
theme, a 10–24 px font size and line wrapping. Theme applies to the analysis
workspace, editor and chart view; the chart toolbar can override chart theme.
System mode follows operating-system appearance changes. Font size applies
to the editor and REPL; wrapping applies to the editor and console output.
Preferences are shared between the home playground and full playground in
the same browser, and restored after reload.

**Save command history** stores the last 200 commands locally, omitting
consecutive duplicates. Up/Down navigate history and preserve unfinished
input. Disabling persistence clears stored commands while keeping in-session
navigation available. **Clear history** clears both memory and stored commands.
Only command text is saved: restoring history never executes code or restores
variables. Retention is limited to 10,000 characters per command and 200,000
characters in total. If browser storage is blocked, settings and history remain
usable for the current session.

The playground's **Files** button opens/closes the explorer. At phone widths it
starts closed and opens as a drawer; close it with ×, the backdrop or Escape.
The **Tools** menu contains Reference, Full screen and Reset. Chart previews
adapt to the panel size; SVG/PNG downloads retain the standard export size.

The web REPL accepts multiline code: Enter inserts a newline; Ctrl/⌘+Enter or Run executes the whole input. Up/Down traverse history only on the first/last line.

The editor and REPL complete builtin functions and session variables. Ctrl+Space opens suggestions; in the REPL Tab inserts the selection, arrows navigate and Escape dismisses. Parameter signatures appear inside calls. Enter still inserts a newline.

The **Variables** view shows session values with type, dimensions and a short preview. Click a row to inspect vectors, matrices or record tables. Inspection is limited to the first 50 rows and 12 columns, with omitted counts shown. Runs and `clear` refresh the panel.

In the REPL, Ctrl+R or **History** opens text search over retained commands, newest first. Use arrows and Enter to load a command for editing. Selection never executes it; Escape dismisses search.

## Notebook view

Use **Notebook** above the editor to switch to cells. Add, reorder or remove
cells; **Add editor code** copies the open script into a new cell. Run a cell
with Run or Ctrl/⌘+Enter, or run all cells in order with **Run all**, stopping
at the first error. Outputs and charts stay under each cell; charts also enter
chart history. Cells, the editor and REPL share the same variable session;
Run all does not reset it. Bracketed numbers show execution order. Editing a
cell marks its result and following cell results as outdated until rerun.

Only cell code is saved in browser storage. Reload never executes cells or
restores results/variables. Limits are 100 cells, 100,000 characters per cell
and 1,000,000 characters in total.

## HTML analysis report

**HTML report ↓** packages executed code, results and charts from the current
page session into one offline file. Script, REPL, notebook cell and data-preview
analyses appear in execution order, pairing each result with the code at the
time of execution. Current editor/notebook drafts are listed separately.
Exporting never runs code.

The execution journal belongs to the current page session and is not persisted;
it retains up to 100 entries and approximately 4 million characters. Large code,
output and charts are bounded, with omissions noted in the report. Charts are
embedded images, while code/results are escaped text; the report does not run
analysis code or load external resources. It downloads locally without uploading.
