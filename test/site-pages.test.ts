import { expect, test } from "bun:test";
import { runInNewContext } from "node:vm";

test("both site pages keep a working playground and resolve assets under a project URL", async () => {
  const build = Bun.spawn([process.execPath, "scripts/build-site.ts"], { stdout: "pipe", stderr: "pipe" });
  const [exit, stderr] = await Promise.all([build.exited, new Response(build.stderr).text()]);
  expect(stderr).toBe("");
  expect(exit).toBe(0);
  const home = await Bun.file("dist/site/index.html").text();
  expect(home).toContain('href="./playground/"');
  expect(home).toContain('id="editor"');
  expect(home).toContain('id="features"');
  expect(await Bun.file("dist/site/playground/index.html").exists()).toBe(true);
  const standalone = await Bun.file("dist/site/playground/index.html").text();
  expect(standalone).toContain('data-page="playground"');
  expect(standalone).toContain('id="editor"');
  expect(standalone).toContain('id="docs-content"');
  expect(standalone).not.toContain('id="features"');
  expect(standalone).not.toContain('class="hero"');
  expect(standalone).toContain('id="workspace-files"');
  expect(standalone).not.toContain('class="site-footer"');
  const assets: string[] = [];
  await new HTMLRewriter().on("script[src], link[rel=stylesheet], link[rel=icon]", {
    element(element) { assets.push(element.getAttribute("src") ?? element.getAttribute("href")!); },
  }).transform(new Response(standalone)).text();
  for (const path of assets) {
    const resolved = new URL(path, "https://example.com/istat/playground/");
    expect(resolved.pathname.startsWith("/istat/")).toBe(true);
    expect(await Bun.file(`dist/site/${resolved.pathname.slice("/istat/".length)}`).exists()).toBe(true);
  }
  expect(standalone).toContain('href="../#features"');
  expect(standalone).toContain('href="../"');
  for (const [html, pageUrl] of [[home, "https://example.com/istat/"], [standalone, "https://example.com/istat/playground/"]]) {
    await checkBrowserApp(html!, pageUrl!);
  }
}, 20_000);

// Execute the actual browser bundle against a minimal DOM and real built files.
// This exercises dynamic Ace URLs, data loading, script execution and REPL state.
async function checkBrowserApp(html: string, pageUrl: string) {
  class Node {
    clientWidth = 640; clientHeight = 178;
    value = ""; textContent = ""; innerHTML = ""; disabled = false; hidden = false; checked = false;
    className = "";
    dataset: Record<string, string> = {};
    styles = new Map<string, string>();
    style = { setProperty: (name: string, value: string) => this.styles.set(name, value) };
    files: File[] = [];
    children: Node[] = [];
    listeners = new Map<string, Function[]>();
    classes = new Set<string>();
    classList = {
      toggle: (name: string, force?: boolean) => { const value = force ?? !this.classes.has(name); if (value) this.classes.add(name); else this.classes.delete(name); return value; },
      contains: (name: string) => this.classes.has(name),
      add: (name: string) => this.classes.add(name), remove: (name: string) => this.classes.delete(name),
    };
    addEventListener(name: string, fn: Function) { this.listeners.set(name, [...(this.listeners.get(name) ?? []), fn]); }
    async fire(name: string, event: unknown = { preventDefault() {} }) { await Promise.all((this.listeners.get(name) ?? []).map((fn) => fn(event))); }
    append(...children: Node[]) { this.children.push(...children); }
    replaceChildren(...children: Node[]) { this.children = children; }
    setAttribute() {} focus() {} scrollIntoView() {} click() { void this.fire("click"); } remove() {}
    querySelectorAll() { return []; }
  }
  const nodes = new Map<string, Node>();
  const selectors = new Map<string, Node>();
  const htmlNode = new Node(), body = new Node();
  await new HTMLRewriter().on("[id]", { element(element) { nodes.set(element.getAttribute("id")!, new Node()); } })
    .on("html", { element(element) { htmlNode.dataset.siteRoot = element.getAttribute("data-site-root") ?? "./"; } })
    .on("body", { element(element) { body.dataset.page = element.getAttribute("data-page") ?? ""; } })
    .transform(new Response(html)).text();
  let code = "";
  const changes: Function[] = [];
  const downloaded: Blob[] = [];
  const stored = new Map<string, string>([
    ["istat-preferences-v1", JSON.stringify({theme:"dark",fontSize:16,wrap:true,saveHistory:true})],
    ["istat-repl-history-v1", JSON.stringify(["6*7"])],
  ]);
  const editorOptions = new Map<string, unknown>();
  const media = { matches: false, listener: () => {}, addEventListener: (_: string, fn: () => void) => { media.listener = fn; } };
  class BrowserURL extends URL {
    static override createObjectURL(blob: Blob) { downloaded.push(blob); return "blob:test"; }
    static override revokeObjectURL() {}
  }
  const scripts: string[] = [];
  const failures: string[] = [];
  const localAsset = (url: string) => `dist/site/${new URL(url, pageUrl).pathname.slice("/istat/".length)}`;
  const context = {
    document: {
      baseURI: pageUrl, documentElement: htmlNode, body,
      getElementById: (id: string) => nodes.get(id),
      querySelector: (selector: string) => {
        if (!selectors.has(selector)) selectors.set(selector, new Node());
        return selectors.get(selector);
      }, querySelectorAll: () => [],
      createElement: () => new Node(),
      head: { append: (script: Node & { src: string }) => {
        scripts.push(script.src);
        void Bun.file(localAsset(script.src)).exists().then((exists) => script.fire(exists ? "load" : "error"));
      } },
    },
    window: {
      location: new URL(pageUrl), addEventListener() {}, setTimeout, scrollY: 0, matchMedia: (query: string) => query.includes("prefers-color-scheme") ? media : {matches:false,addEventListener(){}},
      ace: { config: { set() {} }, edit: () => ({
        getValue: () => code, setValue: (value: string) => { code = value; changes.forEach((fn) => fn()); },
        insert: (value: string) => { code += value; changes.forEach((fn) => fn()); }, resize() {},
        setOptions: (options: Record<string,unknown>) => Object.entries(options).forEach(([key,value])=>editorOptions.set(key,value)),
        session: { on: (_: string, fn: Function) => changes.push(fn) }, commands: { addCommand() {} }, focus() {},
      }) },
    },
    navigator: { language: "en" }, localStorage: { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) },
    console: { info() {}, warn: (error: unknown) => failures.push(String(error)), error: (error: unknown) => failures.push(String(error)) },
    URL: BrowserURL, Blob, TextEncoder, TextDecoder, atob, performance, setTimeout,
    fetch: async (url: string | URL) => {
      const file = Bun.file(localAsset(String(url)));
      return new Response(await file.exists() ? await file.text() : "Not found", { status: await file.exists() ? 200 : 404 });
    },
  };
  runInNewContext(await Bun.file("dist/site/assets/app.js").text(), context);
  for (let attempts = 0; !code && !failures.length && attempts < 100; attempts++) await Bun.sleep(5);
  expect(failures).toEqual([]);
  expect(scripts).toHaveLength(5);
  for (const path of scripts) expect(await Bun.file(localAsset(path)).exists()).toBe(true);
  expect(nodes.get("docs-content")!.innerHTML.length).toBeGreaterThan(0);

  expect(nodes.has("preference-theme")).toBe(true);
  expect(editorOptions.get("fontSize")).toBe("16px");
  nodes.get("preference-theme")!.value = "light";
  await nodes.get("preference-theme")!.fire("change");
  expect(selectors.get(".studio")!.dataset.theme).toBe("light");
  expect(editorOptions.get("theme")).toBe("ace/theme/tomorrow");
  nodes.get("preference-font-size")!.value = "18";
  await nodes.get("preference-font-size")!.fire("change");
  expect(editorOptions.get("fontSize")).toBe("18px");
  expect(stored.get("istat-preferences-v1")).toContain('"fontSize":18');
  await nodes.get("repl-input")!.fire("keydown", {key:"ArrowUp",preventDefault(){}});
  expect(nodes.get("repl-input")!.value).toBe("6*7");
  await nodes.get("history-clear")!.fire("click");
  expect(stored.get("istat-repl-history-v1")).toBe("[]");
  nodes.get("preference-wrap")!.checked = false;
  await nodes.get("preference-wrap")!.fire("change");
  expect(editorOptions.get("wrap")).toBe(false);
  expect(selectors.get(".studio")!.dataset.wrap).toBe("false");
  nodes.get("preference-theme")!.value = "system";
  await nodes.get("preference-theme")!.fire("change");
  expect(selectors.get(".studio")!.dataset.theme).toBe("light");
  media.matches = true; media.listener();
  expect(selectors.get(".studio")!.dataset.theme).toBe("dark");

  nodes.get("repl-input")!.value = "mea";
  await nodes.get("repl-input")!.fire("input");
  expect(nodes.get("repl-suggestions")!.children.length).toBeGreaterThan(0);
  await nodes.get("repl-input")!.fire("keydown", {key:"Tab",preventDefault(){}});
  expect(nodes.get("repl-input")!.value).toBe("mean");
  nodes.get("repl-input")!.value = "";
  code = "mean([2 4 6])";
  nodes.get("run-button")!.fire("click");
  await Bun.sleep(10);
  expect(nodes.get("output")!.textContent).toContain("ans =\n4");
  nodes.get("repl-input")!.value = "x=9;";
  nodes.get("repl-form")!.fire("submit");
  nodes.get("repl-input")!.value = "x+1";
  nodes.get("repl-form")!.fire("submit");
  expect(nodes.get("output")!.textContent).toContain("ans =\n10");
  await nodes.get("repl-input")!.fire("keydown", {key:"r",ctrlKey:true,preventDefault(){}});
  expect(nodes.get("repl-history-search")!.hidden).toBe(false);
  nodes.get("repl-history-query")!.value = "x+1";
  await nodes.get("repl-history-query")!.fire("input");
  const beforeHistorySelection = nodes.get("output")!.textContent;
  await nodes.get("repl-history-results")!.children[0]!.fire("click");
  expect(nodes.get("repl-input")!.value).toBe("x+1");
  expect(nodes.get("output")!.textContent).toBe(beforeHistorySelection);
  nodes.get("repl-input")!.value = "";

  await nodes.get("variables-view")!.fire("click");
  expect(nodes.get("variables-panel")!.hidden).toBe(false);
  expect(nodes.get("variable-list")!.children.some(row=>row.children[0]?.textContent==='x')).toBe(true);

  expect(JSON.parse(stored.get("istat-repl-history-v1")!)).toContain("x+1");
  nodes.get("preference-history")!.checked = false;
  await nodes.get("preference-history")!.fire("change");
  expect(stored.get("istat-repl-history-v1")).toBe("[]");

  nodes.get("repl-input")!.value = "total = 0;\nfor n = 1:3\n total = total+n;\nend\ntotal";
  await nodes.get("repl-input")!.fire("keydown", {key:"Enter",ctrlKey:true,preventDefault(){}});
  expect(nodes.get("output")!.textContent).toContain("ans =\n6");
  expect(nodes.get("repl-input")!.value).toBe("");
  code = "x+2";
  await nodes.get("run-button")!.fire("click");
  await Bun.sleep(10);
  expect(nodes.get("output")!.textContent).toContain("ans =\n11");
  code = 'observed = [1, 2, 2, 3, 3, 3, 4, 5];';
  await nodes.get("run-button")!.fire("click");
  await Bun.sleep(10);
  const beforeConsole = nodes.get("output")!.textContent.length;
  nodes.get("repl-input")!.value = '\nhistogramSvg = plotHist(observed, 4, "Sample distribution");';
  await nodes.get("repl-form")!.fire("submit");
  expect(nodes.get("output")!.textContent.slice(beforeConsole)).not.toContain("Undefined variable");
  expect(nodes.get("chart-title")!.textContent).toBe("Sample distribution");
  expect(nodes.get("chart-svg")!.innerHTML).toContain('viewBox="0 0 640 178"');
  code = 'disp(anova([1 2 3; 4 5 6; 7 8 9]).statistic); disp(chiSquareTest([10 10]).pValue); disp(mannWhitneyU([1 2 3], [4 5 6]).pValue); disp(bootstrapCI([1 2 4 8], median, 100, 0.95, 42).estimate); plotResiduals([1 2 3 4], [1 3 2 5]); plotQQ([1 2 4]);';
  const beforeInference = nodes.get("output")!.textContent.length;
  await nodes.get("run-button")!.fire("click");
  await Bun.sleep(10);
  const inferenceOutput = nodes.get("output")!.textContent.slice(beforeInference);
  expect(inferenceOutput).not.toContain("Error");
  expect(inferenceOutput).toContain("27");
  expect(inferenceOutput).toContain("0.1");
  expect(nodes.get("chart-title")!.textContent).toBe("Normal Q-Q plot");
  expect(nodes.get("chart-svg")!.innerHTML).toContain("Theoretical normal quantile");
  expect(nodes.get("output")!.hidden).toBe(true);
  await nodes.get("console-view")!.fire("click");
  expect(nodes.get("output")!.hidden).toBe(false);
  expect(nodes.get("chart-panel")!.hidden).toBe(true);
  await nodes.get("chart-toggle")!.fire("click");
  expect(nodes.get("output")!.hidden).toBe(true);
  expect(nodes.get("chart-panel")!.hidden).toBe(false);
  // Isolate the following chart-history checks from this regression chart.
  await nodes.get("chart-clear")!.fire("click");
  code = 'first = plotLine([1 2], [3 4], "Trend"); bar(["A" "B"], [5 6], "Counts");';
  await nodes.get("run-button")!.fire("click");
  await Bun.sleep(10);
  expect(nodes.get("chart-select")?.children.length).toBe(2);
  expect(nodes.get("output")!.textContent).not.toContain("<svg");
  await nodes.get("chart-previous")!.fire("click");
  expect(nodes.get("chart-title")!.textContent).toBe("Trend");
  await nodes.get("chart-download-csv")!.fire("click");
  expect(await downloaded.at(-1)!.text()).toBe("x,y\n1,3\n2,4\n");
  nodes.get("chart-theme")!.value = "light";
  await nodes.get("chart-theme")!.fire("change");
  expect(nodes.get("chart-svg")!.innerHTML).toContain("#ffffff");
  await nodes.get("chart-download")!.fire("click");
  expect(await downloaded.at(-1)!.text()).toContain('role="img"');
  await nodes.get("chart-expand")!.fire("click");
  expect(nodes.get("chart-panel")!.classes.has("is-expanded")).toBe(true);
  await nodes.get("chart-expand")!.fire("click");
  expect(nodes.get("chart-panel")!.classes.has("is-expanded")).toBe(false);
  await nodes.get("chart-zoom-in")!.fire("click");
  expect(nodes.get("chart-svg")!.styles.get("--chart-zoom")).toBe("1.25");
  code = "2+2";
  await nodes.get("run-button")!.fire("click");
  await Bun.sleep(10);
  expect(nodes.get("chart-title")!.textContent).toBe("Trend");
  code = "notebookValue = 12;";
  await nodes.get("notebook-mode")!.fire("click");
  expect(nodes.get("notebook")!.hidden).toBe(false);
  await nodes.get("notebook-import-editor")!.fire("click");
  code = "notebookValue+1\nplotLine([1 2 3]);";
  await nodes.get("notebook-import-editor")!.fire("click");
  await nodes.get("notebook-run-all")!.fire("click");
  const notebookOutput = nodes.get("notebook-cells")!.children.flatMap(cell=>cell.children).filter(node=>node.className === "notebook-output").map(node=>node.textContent).join("\n");
  expect(notebookOutput).toContain("13");
  expect(nodes.get("notebook-cells")!.children.flatMap(cell=>cell.children).some(node=>node.className === "notebook-chart")).toBe(true);
  expect(stored.has("istat-notebook-v1")).toBe(true);
  await nodes.get("export-report")!.fire("click");
  const reportHtml = await downloaded.at(-1)!.text();
  expect(reportHtml).toContain("notebookValue");
  expect(reportHtml).toContain("data:image/svg+xml");
  expect(reportHtml).toContain("Content-Security-Policy");

  await nodes.get("script-mode")!.fire("click");
  expect(nodes.get("notebook")!.hidden).toBe(true);
  if (body.dataset.page === "playground") {
    expect(nodes.has("workspace-explorer-toggle")).toBe(true);
    expect(nodes.has("workspace-tools")).toBe(true);
    await nodes.get("workspace-explorer-toggle")!.fire("click");
    expect(body.classes.has("workspace-explorer-hidden")).toBe(true);
    await nodes.get("workspace-explorer-toggle")!.fire("click");
    expect(body.classes.has("workspace-explorer-hidden")).toBe(false);
    await nodes.get("workspace-explorer-close")!.fire("click");
    expect(body.classes.has("workspace-explorer-hidden")).toBe(true);
    await nodes.get("workspace-explorer-toggle")!.fire("click");

    nodes.get("workspace-data-input")!.files = [new File(["score\n10\n20\n"], "scores.csv")];
    await nodes.get("workspace-data-input")!.fire("change");
    code = 'rows = readData("scores.csv"); mean(column(rows, "score"))';
    await nodes.get("run-button")!.fire("click");
    await Bun.sleep(10);
    expect(nodes.get("output")!.textContent).toContain("ans =\n15");
    expect(nodes.get("workspace-preview")!.children.length).toBeGreaterThan(0);
    expect(nodes.has("workspace-analyze")).toBe(true);
    const scriptBeforeAnalysis = code;
    await nodes.get("workspace-analyze")!.fire("click");
    expect(nodes.get("workspace-analysis-result")!.textContent).toContain("15");
    expect(code).toBe(scriptBeforeAnalysis);
    nodes.get("workspace-analysis-action")!.value = "box";
    await nodes.get("workspace-analyze")!.fire("click");
    expect(nodes.get("chart-svg")!.innerHTML).toContain("Box plot");
    expect(nodes.get("chart-title")!.textContent).toBe("score");

    nodes.get("workspace-data-input")!.files = [new File(["score\n50\n"], "scores.csv")];
    await nodes.get("workspace-data-input")!.fire("change");
    code = 'rows = readData("scores (2).csv"); mean(column(rows, "score"))';
    await nodes.get("run-button")!.fire("click");
    await Bun.sleep(10);
    expect(nodes.get("output")!.textContent).toContain("ans =\n50");
    const row = nodes.get("workspace-files")!.children.find((row) => row.children[0]?.textContent === "scores.csv")!;
    await row.children[1]!.fire("click");
    expect(code).toContain('rows = readData("scores.csv");');
    await selectors.get(".studio")!.fire("drop", { preventDefault() {}, dataTransfer: { files: [
      new File(['[{"value":99}]'], "records.json"),
      new File([await Bun.file("examples/measurements.xlsx").arrayBuffer()], "sheet.xlsx"),
    ] } });
    code = 'rows = readData("sheet.xlsx"); mean(column(rows, "score"))';
    await nodes.get("run-button")!.fire("click");
    await Bun.sleep(10);
    expect(nodes.get("output")!.textContent).toContain("ans =\n18.5");
    code = 'rows = readData("records.json"); rows[1].value';
    await nodes.get("run-button")!.fire("click");
    await Bun.sleep(10);
    expect(nodes.get("output")!.textContent).toContain("ans =\n99");
    nodes.get("workspace-code-input")!.files = [new File(["mean([2 4 6])"], "report.istat")];
    await nodes.get("workspace-code-input")!.fire("change");
    expect(code).toBe("mean([2 4 6])");
    await nodes.get("workspace-save")!.fire("click");
    expect(await downloaded.at(-1)!.text()).toBe("mean([2 4 6])");
    expect(nodes.get("workspace-tabs")!.children.length).toBe(2);
    expect(stored.has("istat-workspace-v1")).toBe(true);
  }
}
