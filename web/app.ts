import { ExecutionJournal, buildReport } from "./report";
import type { ChartInfo } from "../src/core/charts";
import { setupNotebook } from "./notebook";
import { setupHistorySearch } from "./history-search";
import { setupVariables } from "./variables";
import { completions, setupReplCompletion } from "./completion";
import { historyDirection } from "./repl-input";
import { readPreferences, savePreferences, ReplHistory } from "./preferences";
import type { EditorExample } from "../src/editor/examples";
import { configureRuntime } from "../src/core/runtime";
import {
  getVirtualFileNames,
  setDownloadHandler,
  setVirtualFiles,
} from "../src/istat/io-browser";
import { createEnvironment, evaluate, formatValue } from "./interpreter";
import { translate, type Language } from "./i18n";
import { setupWorkspace } from "./workspace";
import { setupChartPanel } from "./chart-panel";

interface DocEntry {
  id: string;
  title: Record<Language, string>;
  html: Record<Language, string>;
}

interface EditorAdapter {
  getValue(): string;
  setValue(value: string): void;
  onChange(listener: () => void): void;
  focus(): void;
  insertText(text: string): void;
  resize(): void;
  setAppearance(settings: { theme: "light" | "dark"; fontSize: number; wrap: boolean }): void;
}

type Environment = ReturnType<typeof createEnvironment>;
type StatusKind = "ready" | "running" | "success" | "error";

const LANGUAGE_KEY = "istat-language";
const SITE_ROOT = new URL(document.documentElement.dataset.siteRoot ?? "./", document.baseURI);
const ACE_BASE = new URL("./assets/ace/", SITE_ROOT).href;

const exampleSelect = mustGet<HTMLSelectElement>("example-select");
const docsSelect = mustGet<HTMLSelectElement>("docs-select");
const docsContent = mustGet<HTMLElement>("docs-content");
const docsToc = mustGet<HTMLElement>("docs-toc");
const output = mustGet<HTMLElement>("output");
const statusElement = mustGet<HTMLElement>("editor-status");
const runButton = mustGet<HTMLButtonElement>("run-button");
const resetButton = mustGet<HTMLButtonElement>("reset-button");
const clearOutputButton = mustGet<HTMLButtonElement>("clear-output");
const replForm = mustGet<HTMLFormElement>("repl-form");
const replInput = mustGet<HTMLTextAreaElement>("repl-input");


let language: Language = readInitialLanguage();
let docs: DocEntry[] = [];
let examples: EditorExample[] = [];
let editor: EditorAdapter;
let selectedExample: EditorExample | undefined;
let currentDocId = "language";
let chartViewer: ReturnType<typeof setupChartPanel>;
let variableViewer: ReturnType<typeof setupVariables>;
let notebookViewer: ReturnType<typeof setupNotebook>;
let statusKey = "status.ready";
let statusKind: StatusKind = "ready";
let replEnvironment = createEnvironment();
const journal = new ExecutionJournal();
let preferences = readPreferences();
const replHistory = new ReplHistory(undefined, preferences.saveHistory);
const loadedScripts = new Map<string, Promise<void>>();
let refreshHistorySearch = () => {};
let refreshWorkspace: (() => void) | undefined;

configureRuntime({
  writeFile: (path, content) =>
    downloadFile(path, content, "image/svg+xml"),
});
setDownloadHandler((path, data, mimeType) =>
  downloadFile(path, data, mimeType)
);

function mustGet<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}

function readInitialLanguage(): Language {
  const stored = localStorage.getItem(LANGUAGE_KEY);
  if (stored === "en" || stored === "tr") return stored;
  return navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en";
}

function t(key: string): string {
  return translate(language, key);
}

function setStatus(key: string, kind: StatusKind = "ready"): void {
  statusKey = key;
  statusKind = kind;
  statusElement.textContent = t(key);
  statusElement.dataset.kind = kind;
}

function appendOutput(text: string): void {
  output.textContent += `${output.textContent ? "\n\n" : ""}${text}`;
  output.scrollTop = output.scrollHeight;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isSvg(value: unknown): value is string {
  return typeof value === "string" && value.trimStart().startsWith("<svg");
}

function applyTranslations(): void {
  document.documentElement.lang = language;
  document.title = t(document.body.dataset.page === "playground" ? "workspace.metaTitle" : "meta.title");
  const description = document.querySelector<HTMLMetaElement>(
    'meta[name="description"]'
  );
  if (description) description.content = t("meta.description");

  for (const element of document.querySelectorAll<HTMLElement>("[data-i18n]")) {
    element.textContent = t(element.dataset.i18n!);
  }
  for (const element of document.querySelectorAll<HTMLElement>("[data-i18n-html]")) {
    element.innerHTML = t(element.dataset.i18nHtml!);
  }
  for (const element of document.querySelectorAll<HTMLInputElement>(
    "[data-i18n-placeholder]"
  )) {
    element.placeholder = t(element.dataset.i18nPlaceholder!);
  }

  for (const element of document.querySelectorAll<HTMLElement>("[data-i18n-aria-label]")) {
    element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel!));
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-lang]"
  )) {
    const active = button.dataset.lang === language;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

function setLanguage(next: Language): void {
  if (next === language) return;
  language = next;
  localStorage.setItem(LANGUAGE_KEY, next);
  applyTranslations();
  rebuildExampleSelect();
  rebuildDocsSelect();
  if (docs.length) renderDoc();
  setStatus(statusKey, statusKind);
  chartViewer?.refresh();
  variableViewer?.refresh();
  notebookViewer?.refresh();
  refreshWorkspace?.();
  if (!output.textContent) output.textContent = t("output.replIntro");
}

function rebuildExampleSelect(): void {
  const previous = exampleSelect.value;
  exampleSelect.replaceChildren();
  const groups = new Map<string, HTMLOptGroupElement>();

  for (const example of examples) {
    const category =
      language === "tr"
        ? example.categoryTr ?? example.category
        : example.category;
    let group = groups.get(category);
    if (!group) {
      group = document.createElement("optgroup");
      group.label = category;
      groups.set(category, group);
      exampleSelect.append(group);
    }
    const option = document.createElement("option");
    option.value = example.id;
    option.textContent =
      language === "tr"
        ? example.titleTr ?? example.title
        : example.title;
    group.append(option);
  }

  if (previous) exampleSelect.value = previous;
  if (!exampleSelect.value && examples[0]) exampleSelect.value = examples[0].id;
}

function rebuildDocsSelect(): void {
  const previous = currentDocId;
  docsSelect.replaceChildren();
  for (const doc of docs) {
    const option = document.createElement("option");
    option.value = doc.id;
    option.textContent = doc.title[language];
    docsSelect.append(option);
  }
  if (docs.some((doc) => doc.id === previous)) docsSelect.value = previous;
}

function selectDoc(id: string): void {
  if (!docs.length) {
    currentDocId = id;
    return;
  }
  const doc = docs.find((entry) => entry.id === id) ?? docs[0]!;
  currentDocId = doc.id;
  docsSelect.value = doc.id;
  renderDoc();
}

function renderDoc(): void {
  const doc = docs.find((entry) => entry.id === currentDocId) ?? docs[0];
  if (!doc) {
    docsContent.textContent = t("docs.error");
    return;
  }
  currentDocId = doc.id;
  const scrollTop = docsContent.scrollTop;
  docsContent.innerHTML = doc.html[language];
  docsToc.replaceChildren();

  const seen = new Map<string, number>();
  for (const heading of docsContent.querySelectorAll<HTMLElement>(
    "h1, h2, h3"
  )) {
    const base = slugify(heading.textContent ?? "section");
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const slug = `doc-${base}${count ? `-${count}` : ""}`;
    heading.id = slug;

    const link = document.createElement("a");
    link.href = `#${slug}`;
    link.textContent = heading.textContent ?? "";
    link.className = `toc-link toc-${heading.tagName.toLowerCase()}`;
    docsToc.append(link);
  }

  for (const pre of docsContent.querySelectorAll<HTMLPreElement>("pre")) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "copy-code";
    button.textContent = t("docs.copy");
    button.addEventListener("click", () => {
      const code = pre.querySelector("code")?.textContent ?? pre.textContent ?? "";
      void copyText(code).then(() => {
        button.textContent = t("docs.copied");
        window.setTimeout(() => {
          button.textContent = t("docs.copy");
        }, 1400);
      });
    });
    pre.append(button);
  }

  docsContent.scrollTop = scrollTop;
  docsSelect.value = currentDocId;
}

function slugify(value: string): string {
  return value
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "section";
}

function loadExample(id: string): void {
  const example = examples.find((entry) => entry.id === id);
  if (!example) return;
  selectedExample = example;
  editor.setValue(example.code);
  setStatus("status.ready");
  editor.focus();
}

function runScript(): void {
  chartViewer.showConsole();
  if (runButton.disabled) return;
  const code = editor.getValue();
  if (!code.trim()) {
    appendOutput(t("output.noCode"));
    return;
  }

  runButton.disabled = true;
  setStatus("status.running", "running");

  window.setTimeout(() => {
    try {
      // The editor and console are two entry points into the same workspace.
      const environment = replEnvironment;
      const previousCharts = new Set(environment.getCharts());
      const result = evaluate(code, environment);
      const sections: string[] = [];

      for (const entry of result.outputs) {
        if (!isSvg(entry.value)) sections.push(entry.formatted);
      }

      const variables = [...environment.getVariables()].filter(
        ([name, value]) => name !== "ans" && !isSvg(value)
      );
      if (variables.length) {
        sections.push(
          `${t("output.variables")}:\n${variables
            .map(([name, value]) => `${name} =\n${formatValue(value)}`)
            .join("\n\n")}`
        );
      }

      if (!sections.length && result.lastValue !== undefined && !isSvg(result.lastValue)) {
        sections.push(`${t("output.answer")} =\n${formatValue(result.lastValue)}`);
      }

      appendOutput(
        `▶ ${t("output.script")}\n${
          sections.join("\n\n") || t("output.noOutput")
        }`
      );
      chartViewer.add(environment.getCharts().filter((chart) => !previousCharts.has(chart)));
      journal.add({source:'script',label:t('output.script'),code,outputs:sections,charts:environment.getCharts().filter(chart=>!previousCharts.has(chart))});
      setStatus("status.done", "success");
    } catch (error) {
      journal.add({source:"script",code,outputs:[],charts:[],error:errorMessage(error)});
      appendOutput(`${t("output.errorPrefix")}: ${errorMessage(error)}`);
      setStatus("status.error", "error");
    } finally {
      variableViewer.refresh();
      runButton.disabled = false;
    }
  }, 0);
}

function runRepl(code: string): void {
  chartViewer.showConsole();
  try {
    let lines: string[];
    let charts: ChartInfo[] = [];

    if (code === "clear") {
      replEnvironment.clearVariables();
      lines = [t("output.varsCleared")];
    } else if (["vars", "who", "whos"].includes(code)) {
      const variables = [...replEnvironment.getVariables()].filter(
        ([name, value]) => name !== "ans" && !isSvg(value)
      );
      lines = variables.length
        ? [
            variables
              .map(([name, value]) => `${name} =\n${formatValue(value)}`)
              .join("\n\n"),
          ]
        : [t("output.noVariables")];
    } else if (code === "help" || code === "?") {
      lines = [t("output.help")];
    } else {
      const previousCharts = new Set(replEnvironment.getCharts());
      const result = evaluate(code, replEnvironment);
      lines = result.outputs
        .filter((entry) => !isSvg(entry.value))
        .map((entry) => entry.formatted);
      if (!lines.length && result.lastValue !== undefined && !isSvg(result.lastValue)) {
        lines = [`${t("output.answer")} =\n${formatValue(result.lastValue)}`];
      }
      if (!lines.length) lines = [t("output.noOutput")];
      charts = replEnvironment.getCharts().filter(chart=>!previousCharts.has(chart));
      chartViewer.add(charts);
    }

    appendOutput(lines.join("\n"));
    journal.add({source:"repl",label:"REPL",code,outputs:lines,charts});
  } catch (error) {
    journal.add({source:"repl",code,outputs:[],charts:[],error:errorMessage(error)});
    appendOutput(`${t("output.errorPrefix")}: ${errorMessage(error)}`);
    setStatus("status.error", "error");
  } finally { variableViewer.refresh(); }
}

function loadScript(src: string): Promise<void> {
  src = new URL(src, SITE_ROOT).href;
  const existing = loadedScripts.get(src);
  if (existing) return existing;

  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error(`Could not load ${src}`)),
      { once: true }
    );
    document.head.append(script);
  });
  loadedScripts.set(src, promise);
  return promise;
}

async function createEditor(): Promise<EditorAdapter> {
  try {
    await loadScript("./assets/ace/ace.js");
    await loadScript("./assets/ace/mode-matlab.js");
    await loadScript("./assets/ace/theme-tomorrow_night.js");
    await loadScript("./assets/ace/theme-tomorrow.js");
    await loadScript("./assets/ace/ext-language_tools.js");

    const ace = (window as unknown as {
      ace?: {
        config: { set(key: string, value: string): void };
        edit(id: string, options: Record<string, unknown>): any;
      };
    }).ace;
    if (!ace) throw new Error("Ace did not load");

    ace.config.set("basePath", ACE_BASE);
    const instance = ace.edit("editor", {
      mode: "ace/mode/matlab",
      theme: "ace/theme/tomorrow_night",
      fontSize: "13px",
      showPrintMargin: false,
      useWorker: false,
      tabSize: 2,
      wrap: true,
      enableBasicAutocompletion: true,
      enableLiveAutocompletion: true,
    });

    instance.completers = [{ getCompletions(_editor: unknown, _session: unknown, _position: unknown, prefix: string, callback: Function) {
      callback(null,completions(prefix,[...replEnvironment.getVariables().keys()]).map(item=>({caption:item.value,value:item.value,meta:item.signature,score:item.kind==='variable'?1100:1000})));
    } }];
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => instance.resize(true)).observe(mustGet("editor"));
    }
    instance.commands.addCommand({
      name: "runIstatCode",
      bindKey: { mac: "Command-Enter", win: "Ctrl-Enter" },
      exec: runScript,
    });
    instance.session.on("change", () => setStatus("status.edited"));

    return {
      getValue: () => instance.getValue() as string,
      setValue: (value) => instance.setValue(value, -1),
      onChange: (listener) => instance.session.on("change", listener),
      focus: () => instance.focus(),
      insertText: (text) => instance.insert(text),
      resize: () => instance.resize(true),
      setAppearance: settings => instance.setOptions({
        theme: settings.theme === "light" ? "ace/theme/tomorrow" : "ace/theme/tomorrow_night",
        fontSize: `${settings.fontSize}px`, wrap: settings.wrap,
      }),
    };
  } catch (error) {
    console.warn(error);
    appendOutput(t("app.aceError"));
    setStatus("app.aceError", "error");
    const container = mustGet<HTMLElement>("editor");
    const textarea = document.createElement("textarea");
    textarea.className = "editor-fallback";
    textarea.spellcheck = false;
    textarea.setAttribute("aria-label", "iStat code editor");
    container.replaceChildren(textarea);
    return {
      getValue: () => textarea.value,
      setValue: (value) => {
        textarea.value = value;
      },
      onChange: (listener) => textarea.addEventListener("input", listener),
      focus: () => textarea.focus(),
      insertText: (text) => {
        textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, "end");
        textarea.dispatchEvent(new Event("input"));
      },
      resize: () => {},
      setAppearance: settings => {
        textarea.style.fontSize = `${settings.fontSize}px`;
        textarea.wrap = settings.wrap ? "soft" : "off";
      },
    };
  }
}

function setupLanguageSwitch(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-lang]"
  )) {
    button.addEventListener("click", () => {
      const next = button.dataset.lang;
      if (next === "en" || next === "tr") setLanguage(next);
    });
  }
}

function setupHeader(): void {
  const header = document.querySelector<HTMLElement>(".site-header");
  if (!header) return;
  const update = () => header.classList.toggle("scrolled", window.scrollY > 8);
  update();
  window.addEventListener("scroll", update, { passive: true });
}

function setupCopyButtons(): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    "[data-copy]"
  )) {
    button.addEventListener("click", () => {
      const value = button.dataset.copy ?? "";
      void copyText(value).then(() => {
        button.classList.add("copied");
        button.textContent = t("install.copied");
        window.setTimeout(() => {
          button.classList.remove("copied");
          button.textContent = t("install.copy");
        }, 1400);
      });
    });
  }
}

async function copyText(value: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(value);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.append(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }
}

function setupRepl(): void {
  const completion = setupReplCompletion(replInput,()=>[...replEnvironment.getVariables().keys()]);
  const resizeInput = () => {
    replInput.style.height = "auto";
    replInput.style.height = `${Math.max(50,Math.min(160,replInput.scrollHeight))}px`;
  };
  const historySearch = setupHistorySearch(replInput,replHistory,t,()=>{completion.close();resizeInput();});
  refreshHistorySearch = historySearch.refresh;
  const submit = () => {
    const code = replInput.value.trim();
    if (!code) return;
    replInput.value = "";
    completion.close();
    resizeInput();
    replHistory.add(code);
    appendOutput(`iStat ❯ ${code}`);
    runRepl(code);
    replInput.focus();
  };
  replForm.addEventListener("submit", event => { event.preventDefault(); submit(); });
  replInput.addEventListener("input", resizeInput);
  replInput.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (historySearch.handleKey(event)) { completion.close(); return; }
    if (completion.handleKey(event)) return;
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) { event.preventDefault(); submit(); return; }
    const direction = historyDirection(event.key,replInput.value,replInput.selectionStart ?? replInput.value.length,replInput.selectionEnd ?? replInput.value.length);
    if (direction) {
      event.preventDefault();
      replInput.value = direction < 0 ? replHistory.previous(replInput.value) : replHistory.next(replInput.value);
      replInput.setSelectionRange?.(replInput.value.length,replInput.value.length);
      resizeInput();
    }
  });
}

function setupPreferences(): void {
  const area = document.querySelector<HTMLElement>(".studio")!;
  const theme = mustGet<HTMLSelectElement>("preference-theme");
  const size = mustGet<HTMLInputElement>("preference-font-size");
  const wrap = mustGet<HTMLInputElement>("preference-wrap");
  const history = mustGet<HTMLInputElement>("preference-history");
  const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : undefined;
  theme.value = preferences.theme;
  size.value = String(preferences.fontSize);
  wrap.checked = preferences.wrap;
  history.checked = preferences.saveHistory;
  function apply(): void {
    const resolved = preferences.theme === "system" ? (media?.matches === false ? "light" : "dark") : preferences.theme;
    area.dataset.theme = resolved;
    area.dataset.wrap = String(preferences.wrap);
    area.style.setProperty("--console-font-size", `${preferences.fontSize}px`);
    editor.setAppearance({ ...preferences, theme: resolved });
    chartViewer.setTheme(resolved);
    notebookViewer?.refresh();
    editor.resize();
  }
  const change = () => {
    const fontSize = Math.max(10, Math.min(24, Math.round(Number(size.value) || 13)));
    const selected = theme.value;
    preferences = { theme: selected === "light" || selected === "dark" ? selected : "system", fontSize, wrap: wrap.checked, saveHistory: history.checked };
    size.value = String(fontSize);
    savePreferences(preferences);
    replHistory.setPersistence(preferences.saveHistory);
    apply();
  };
  for (const input of [theme, size, wrap, history]) input.addEventListener("change", change);
  media?.addEventListener("change", () => { if (preferences.theme === "system") apply(); });
  mustGet("history-clear").addEventListener("click", () => {
    replHistory.clear();
    refreshHistorySearch();
    mustGet("preferences-message").textContent = t("preferences.historyCleared");
  });
  apply();
}

function setupDocs(): void {
  docsSelect.addEventListener("change", () => selectDoc(docsSelect.value));

  docsContent.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest("a");
    if (!link) return;

    const href = link.getAttribute("href") ?? "";
    const docMatch = href.match(
      /^(?:#docs\/|(?:\.\/)?)(language|library|cli)(?:\.md)?(?:#.+)?$/
    );
    if (docMatch?.[1]) {
      event.preventDefault();
      selectDoc(docMatch[1]);
      history.replaceState(null, "", `#docs/${docMatch[1]}`);
      return;
    }

    if (link.origin !== window.location.origin) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  });

  docsToc.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest("a");
    if (!link) return;
    const id = link.getAttribute("href")?.slice(1);
    if (!id) return;
    const heading = document.getElementById(id);
    if (!heading) return;
    event.preventDefault();
    heading.scrollIntoView({ behavior: "smooth", block: "start" });
    history.replaceState(null, "", `#${id}`);
  });
}

function setupEditorActions(): void {
  runButton.addEventListener("click", runScript);

  resetButton.addEventListener("click", () => {
    if (!selectedExample) return;
    editor.setValue(selectedExample.code);
    setStatus("status.ready");
  });

  clearOutputButton.addEventListener("click", () => {
    output.textContent = t("output.cleared");
    chartViewer.clear();
  });

  exampleSelect.addEventListener("change", () => {
    if (exampleSelect.value) loadExample(exampleSelect.value);
  });
}

function setupHashNavigation(): void {
  const handle = () => {
    const match = window.location.hash.match(/^#docs\/([a-z]+)$/);
    if (!match?.[1]) return;
    selectDoc(match[1]);
    document.getElementById("playground")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };
  window.addEventListener("hashchange", handle);
  handle();
}

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(new URL(path, SITE_ROOT));
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }
  return (await response.json()) as T;
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function loadSiteData(): Promise<void> {
  const [docsResult, examplesResult, filesResult] = await Promise.allSettled([
    fetchJson<DocEntry[]>("./data/docs.json"),
    fetchJson<EditorExample[]>("./data/examples.json"),
    fetchJson<Record<string, string>>("./data/files.json"),
  ]);

  if (docsResult.status === "fulfilled") {
    docs = docsResult.value;
  } else {
    docsContent.textContent = t("app.docsError");
    appendOutput(`${t("app.docsError")}: ${errorMessage(docsResult.reason)}`);
  }

  if (examplesResult.status === "fulfilled") {
    examples = examplesResult.value;
  } else {
    appendOutput(`${t("app.examplesError")}: ${errorMessage(examplesResult.reason)}`);
  }

  if (filesResult.status === "fulfilled") {
    const files: Record<string, Uint8Array> = {};
    for (const [path, base64] of Object.entries(filesResult.value)) {
      files[path] = decodeBase64(base64);
    }
    setVirtualFiles(files);
  } else {
    appendOutput(`${t("app.filesError")}: ${errorMessage(filesResult.reason)}`);
  }
}

function downloadFile(
  path: string,
  data: string | Uint8Array,
  mimeType: string
): void {
  const blob = new Blob([data as BlobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = path.split("/").pop() || "download";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function init(): Promise<void> {
  applyTranslations();
  setStatus("status.ready");
  output.textContent = t("output.replIntro");
  setupLanguageSwitch();
  setupHeader();
  setupCopyButtons();
  setupEditorActions();
  setupRepl();
  chartViewer = setupChartPanel(t, downloadFile);
  variableViewer = setupVariables(()=>replEnvironment.getVariables(), t);
  variableViewer.refresh();
  setupDocs();
  setupHashNavigation();

  const editorPromise = createEditor();
  const dataPromise = loadSiteData();
  editor = await editorPromise;
  setupPreferences();
  editor.onChange(() => setStatus("status.edited"));
  await dataPromise;

  rebuildExampleSelect();
  rebuildDocsSelect();
  if (examples[0]) loadExample(examples[0].id);
  selectDoc(currentDocId);
  chartViewer?.refresh();
  variableViewer?.refresh();
  notebookViewer?.refresh();

  notebookViewer = setupNotebook({
    t, editorCode:()=>editor.getValue(), resizeEditor:()=>editor.resize(),
    onBusy:busy=>{runButton.disabled=busy;replInput.disabled=busy;mustGet<HTMLButtonElement>('repl-submit').disabled=busy;},
    run:(code,cell)=>{
      const previousCharts=new Set(replEnvironment.getCharts());
      try {
        const result=evaluate(code,replEnvironment);
        const outputs=result.outputs.filter(entry=>!isSvg(entry.value)).map(entry=>entry.formatted);
        if(!outputs.length && result.lastValue!==undefined && !isSvg(result.lastValue) && !code.trimEnd().endsWith(';'))outputs.push(formatValue(result.lastValue));
        const charts=replEnvironment.getCharts().filter(chart=>!previousCharts.has(chart));
        chartViewer.add(charts,false);
        journal.add({source:'cell',label:`${t('notebook.cell')} ${notebookViewer.book.cells.indexOf(cell)+1}`,code,outputs,charts});
        return {outputs,charts};
      }catch(error){const message=errorMessage(error);journal.add({source:'cell',code,outputs:[],charts:[],error:message});return {outputs:[`${t('output.errorPrefix')}: ${message}`],charts:[],error:message};}
      finally{variableViewer.refresh();}
    },
  });
  mustGet('export-report').addEventListener('click',()=>{
    const html=buildReport({title:t('report.title'),language,entries:journal.entries,omitted:journal.omitted,currentScript:editor.getValue(),notebookDraft:notebookViewer.book.cells});
    downloadFile(`istat-analysis-${new Date().toISOString().slice(0,10)}.html`,html,'text/html;charset=utf-8');
  });
  if (document.body.dataset.page === "playground") {
    refreshWorkspace = setupWorkspace(editor, t, downloadFile, result => {
      if (result.chart) chartViewer.add([result.chart]);
      journal.add({source:'data',label:result.columns.map(column=>column.key).join(' / '),code:'',
        outputs:result.columns.map(column=>`${column.key}: ${column.summary.count}/${result.totalRows} (${column.omitted} omitted)\n${formatValue(column.summary)}`),charts:result.chart?[result.chart]:[]});
    });
  }

  const fileNames = getVirtualFileNames();
  if (fileNames.length === 0) {
    console.info("iStat playground: no virtual files loaded.");
  }
}

void init().catch((error) => {
  console.error(error);
  appendOutput(`${t("app.initError")}: ${errorMessage(error)}`);
  setStatus("app.initError", "error");
});
