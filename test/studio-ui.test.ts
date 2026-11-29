import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

class ElementStub {
  value = "";
  textContent = "";
  dataset = {};
  disabled = false;
  files: unknown[] = [];
  children: ElementStub[] = [];
  listeners = new Map<string, Function[]>();
  addEventListener(name: string, fn: Function) { this.listeners.set(name, [...(this.listeners.get(name) ?? []), fn]); }
  async fire(name: string, event: any = {}) { await Promise.all((this.listeners.get(name) ?? []).map((fn) => fn(event))); }
  dispatchEvent(event: Event) { void this.fire(event.type); }
  append(...children: ElementStub[]) { this.children.push(...children); }
  replaceChildren() { this.children = []; }
  querySelectorAll() { return []; }
  setAttribute(name: string, value: string) { (this as any)[name] = value; }
  click() { void this.fire("click"); }
  focus() {}
  remove() {}
}

async function studio(draft?: string) {
  const elements = new Map<string, ElementStub>();
  const get = (id: string) => {
    if (!elements.has(id)) elements.set(id, new ElementStub());
    return elements.get(id)!;
  };
  const stored = new Map(draft ? [["istat-studio-draft", draft]] : []);
  const changes: Function[] = [];
  let code = "";
  const editor = {
    getValue: () => code,
    setValue: (value: string) => { code = value; changes.forEach((fn) => fn()); },
    session: { on: (_: string, fn: Function) => changes.push(fn) },
    commands: { addCommand() {} },
  };
  const blobs: Blob[] = [];
  const storage = { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) };
  runInNewContext(readFileSync("src/editor/public/app.js", "utf8"), {
    ace: { edit: () => editor, config: { set() {} } },
    document: { querySelector: get, createElement: () => new ElementStub() },
    localStorage: storage, sessionStorage: storage, crypto, Event, Blob, AbortController,
    URL: { createObjectURL: (blob: Blob) => { blobs.push(blob); return "blob:test"; }, revokeObjectURL() {} },
    window: { location: { origin: "http://localhost" } },
    fetch: async (url: string) => ({ ok: true, json: async () =>
      url === "/api/examples" ? [{ id: "one", title: "Example", category: "Test", code: "1+1" }] :
      url === "/api/docs" ? [{ id: "language", title: "Language" }] :
      url.startsWith("/api/docs/") ? { html: "" } :
      { outputs: ["<svg>chart</svg>"], variables: [], charts: ["<svg>chart</svg>"] },
    }),
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return { get, editor, stored, blobs };
}

test("Studio restores the draft instead of overwriting it with an example", async () => {
  const ui = await studio("x = 42;");
  expect(ui.editor.getValue()).toBe("x = 42;");
  ui.editor.setValue("x = 43;");
  expect(ui.stored.get("istat-studio-draft")).toBe("x = 43;");
});

test("Studio opens and saves code files and previews charts as images", async () => {
  const ui = await studio();
  ui.get("#open-file").files = [{ name: "analysis.istat", text: async () => "mean([1 2 3])" }];
  await ui.get("#open-file").fire("change");
  expect(ui.editor.getValue()).toBe("mean([1 2 3])");
  await ui.get("#save-button").fire("click");
  expect(await ui.blobs[0]!.text()).toBe("mean([1 2 3])");
  await ui.get("#run-button").fire("click");
  expect(ui.get("#chart-gallery").children.length).toBe(1);
  expect(ui.get("#output").textContent).not.toContain("<svg>");
});
