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
    value = ""; textContent = ""; innerHTML = ""; disabled = false;
    dataset: Record<string, string> = {};
    listeners = new Map<string, Function[]>();
    classList = { toggle() {}, add() {}, remove() {} };
    addEventListener(name: string, fn: Function) { this.listeners.set(name, [...(this.listeners.get(name) ?? []), fn]); }
    fire(name: string, event: unknown = { preventDefault() {} }) { for (const fn of this.listeners.get(name) ?? []) fn(event); }
    append() {} replaceChildren() {} setAttribute() {} focus() {} scrollIntoView() {}
    querySelectorAll() { return []; }
  }
  const nodes = new Map<string, Node>();
  const htmlNode = new Node(), body = new Node();
  await new HTMLRewriter().on("[id]", { element(element) { nodes.set(element.getAttribute("id")!, new Node()); } })
    .on("html", { element(element) { htmlNode.dataset.siteRoot = element.getAttribute("data-site-root") ?? "./"; } })
    .on("body", { element(element) { body.dataset.page = element.getAttribute("data-page") ?? ""; } })
    .transform(new Response(html)).text();
  let code = "";
  const scripts: string[] = [];
  const failures: string[] = [];
  const localAsset = (url: string) => `dist/site/${new URL(url, pageUrl).pathname.slice("/istat/".length)}`;
  const context = {
    document: {
      baseURI: pageUrl, documentElement: htmlNode, body,
      getElementById: (id: string) => nodes.get(id),
      querySelector: () => new Node(), querySelectorAll: () => [],
      createElement: () => new Node(),
      head: { append: (script: Node & { src: string }) => {
        scripts.push(script.src);
        void Bun.file(localAsset(script.src)).exists().then((exists) => script.fire(exists ? "load" : "error"));
      } },
    },
    window: {
      location: new URL(pageUrl), addEventListener() {}, setTimeout, scrollY: 0,
      ace: { config: { set() {} }, edit: () => ({
        getValue: () => code, setValue: (value: string) => { code = value; },
        session: { on() {} }, commands: { addCommand() {} }, focus() {},
      }) },
    },
    navigator: { language: "en" }, localStorage: { getItem: () => null },
    console: { info() {}, warn: (error: unknown) => failures.push(String(error)), error: (error: unknown) => failures.push(String(error)) },
    URL, Blob, TextEncoder, TextDecoder, atob, performance,
    fetch: async (url: string | URL) => {
      const file = Bun.file(localAsset(String(url)));
      return new Response(await file.exists() ? await file.text() : "Not found", { status: await file.exists() ? 200 : 404 });
    },
  };
  runInNewContext(await Bun.file("dist/site/assets/app.js").text(), context);
  for (let attempts = 0; !code && !failures.length && attempts < 100; attempts++) await Bun.sleep(5);
  expect(failures).toEqual([]);
  expect(scripts).toHaveLength(3);
  for (const path of scripts) expect(await Bun.file(localAsset(path)).exists()).toBe(true);
  expect(nodes.get("docs-content")!.innerHTML.length).toBeGreaterThan(0);
  code = "mean([2 4 6])";
  nodes.get("run-button")!.fire("click");
  await Bun.sleep(10);
  expect(nodes.get("output")!.textContent).toContain("ans =\n4");
  nodes.get("repl-input")!.value = "x=9;";
  nodes.get("repl-form")!.fire("submit");
  nodes.get("repl-input")!.value = "x+1";
  nodes.get("repl-form")!.fire("submit");
  expect(nodes.get("output")!.textContent).toContain("ans =\n10");
}
