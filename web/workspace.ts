import { analyzeData, inspectColumns, type AnalysisAction, type MissingPolicy, type PreviewAnalysis } from "./data-analysis";
import { addVirtualFile, getVirtualFileNames, readData, removeVirtualFile } from "../src/istat/io-browser";
import { ScriptWorkspace } from "./workspace-model";

export interface WorkspaceEditor {
  getValue(): string;
  setValue(code: string): void;
  onChange(listener: () => void): void;
  insertText(text: string): void;
  focus(): void;
  resize(): void;
}

const DRAFT_KEY = "istat-workspace-v1";
const MAX_FILE_SIZE = 25 * 1024 * 1024;

export function setupWorkspace(editor: WorkspaceEditor, t: (key: string) => string, download: (name: string, code: string, mime: string) => void, onAnalysis: (result: PreviewAnalysis) => void = () => {}): () => void {
  let draft: string | null = null;
  try { draft = localStorage.getItem(DRAFT_KEY); } catch {}
  const workspace = ScriptWorkspace.restore(draft, editor.getValue());
  const uploaded = new Set<string>();
  let changingTabs = false;
  let newCount = 1;
  const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const message = get("workspace-message");
  const tabs = get("workspace-tabs");
  const scriptList = get("workspace-scripts");
  const fileList = get("workspace-files");
  const preview = get("workspace-preview");
  const dataInput = get<HTMLInputElement>("workspace-data-input");
  const codeInput = get<HTMLInputElement>("workspace-code-input");
  const tools = get<HTMLDetailsElement>("workspace-tools");
  for (const id of ["workspace-docs-toggle", "workspace-fullscreen", "reset-button"]) {
    get(id).addEventListener("click", () => { tools.open = false; });
  }
  const explorerToggle = get<HTMLButtonElement>("workspace-explorer-toggle");
  const narrow = typeof window.matchMedia === "function" ? window.matchMedia("(max-width: 760px)") : undefined;
  function showExplorer(show: boolean): void {
    document.body.classList.toggle("workspace-explorer-hidden", !show);
    document.body.classList.toggle("workspace-explorer-open", show);
    explorerToggle.setAttribute("aria-expanded", String(show));
    editor.resize();
  }
  explorerToggle.addEventListener("click", () => showExplorer(document.body.classList.contains("workspace-explorer-hidden")));
  get("workspace-explorer-close").addEventListener("click", () => { showExplorer(false); explorerToggle.focus(); });
  get("workspace-explorer-scrim").addEventListener("click", () => showExplorer(false));
  narrow?.addEventListener("change", () => showExplorer(!narrow.matches));
  window.addEventListener("keydown", event => {
    if (event.key === "Escape") tools.open = false;
    if (event.key === "Escape" && narrow?.matches) { showExplorer(false); explorerToggle.focus(); }
  });
  showExplorer(!narrow?.matches);
  const analysis = get("workspace-analysis");
  const analysisColumns = get("workspace-analysis-columns");
  const analysisAction = get<HTMLSelectElement>("workspace-analysis-action");
  const analysisMissing = get<HTMLSelectElement>("workspace-analysis-missing");
  const analysisResult = get("workspace-analysis-result");
  let previewPath: string | undefined;
  let columnInputs: HTMLInputElement[] = [];
  analysisAction.value = "summary";
  analysisMissing.value = "omit";

  function clearPreview(): void {
    previewPath = undefined;
    preview.replaceChildren();
    analysis.hidden = true;
    analysisResult.textContent = "";
    columnInputs = [];
  }
  get("workspace-analyze").addEventListener("click", () => {
    if (!previewPath) return;
    try {
      const data = readData(previewPath);
      const rows = Array.isArray(data) ? data : [data];
      const selected = columnInputs.filter(input => input.checked).map(input => input.value);
      if (!selected.length) throw new Error(t("analysis.selectColumns"));
      if (analysisAction.value === "histogram" && selected.length !== 1) throw new Error(t("analysis.oneColumn"));
      if (analysisAction.value === "scatter" && selected.length !== 2) throw new Error(t("analysis.twoColumns"));
      if (analysisMissing.value === "reject" && selected.some(key => inspectColumns(rows).find(c => c.key === key)?.numericCount !== rows.length)) {
        throw new Error(t("analysis.invalidValues"));
      }
      const result = analyzeData(rows, selected, analysisAction.value as AnalysisAction, analysisMissing.value as MissingPolicy);
      analysisResult.textContent = result.columns.map(column => {
        const s = column.summary;
        const number = (value: number) => Number(value.toPrecision(6)).toString();
        return `${column.key}\n${t("analysis.used")}: ${s.count} / ${result.totalRows}\n${t("analysis.omitted")}: ${column.omitted}\n${t("analysis.mean")}: ${number(s.mean)}\n${t("analysis.median")}: ${number(s.median)}\n${t("analysis.stdev")}: ${number(s.stdev)}\nMin: ${number(s.min)} · Max: ${number(s.max)}`;
      }).join("\n\n");
      onAnalysis(result);
    } catch (error) {
      analysisResult.textContent = `${t("analysis.error")}: ${error instanceof Error ? error.message : String(error)}`;
    }
  });

  function persist(): void {
    try { localStorage.setItem(DRAFT_KEY, workspace.serialize()); }
    catch { message.textContent = t("workspace.draftError"); }
  }

  function activate(id: string): void {
    workspace.activate(id);
    changingTabs = true;
    editor.setValue(workspace.active.code);
    changingTabs = false;
    renderScripts();
    persist();
    editor.focus();
  }

  function button(label: string, action: () => void): HTMLButtonElement {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.addEventListener("click", action);
    return element;
  }

  function renderScripts(): void {
    tabs.replaceChildren();
    scriptList.replaceChildren();
    for (const script of workspace.scripts) {
      const label = `${script.name}${script.dirty ? " •" : ""}`;
      const tab = button(label, () => activate(script.id));
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(script.id === workspace.active.id));
      tab.className = "workspace-tab";
      tabs.append(tab);
      const file = button(label, () => activate(script.id));
      file.className = "workspace-file-name";
      file.setAttribute("aria-current", script.id === workspace.active.id ? "true" : "false");
      scriptList.append(file);
    }
  }

  function previewFile(path: string): void {
    clearPreview();
    const title = document.createElement("strong");
    title.textContent = path;
    preview.append(title);
    try {
      const result = readData(path);
      const rows = Array.isArray(result) ? result : [result];
      const count = document.createElement("p");
      count.textContent = `${rows.length} ${t("workspace.rows")} · ${t("workspace.preview")}`;
      preview.append(count);
      const table = document.createElement("table");
      const keys = rows[0] && typeof rows[0] === "object" ? Object.keys(rows[0]).slice(0, 20) : ["value"];
      const heading = document.createElement("tr");
      for (const key of keys) { const cell = document.createElement("th"); cell.textContent = key; heading.append(cell); }
      table.append(heading);
      for (const row of rows.slice(0, 8)) {
        const tr = document.createElement("tr");
        for (const key of keys) {
          const cell = document.createElement("td");
          const value = row && typeof row === "object" ? row[key] : row;
          cell.textContent = value == null ? "—" : typeof value === "object" ? JSON.stringify(value).slice(0, 120) : String(value).slice(0, 120);
          tr.append(cell);
        }
        table.append(tr);
      }
      preview.append(table);
      previewPath = path;
      analysisColumns.replaceChildren();
      const columns = inspectColumns(rows);
      let selected = false;
      columnInputs = columns.map(column => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.value = column.key;
        input.disabled = column.numericCount === 0;
        input.checked = !selected && !input.disabled;
        selected ||= input.checked;
        const text = document.createElement("span");
        text.textContent = `${column.key} (${column.numericCount}/${rows.length})`;
        label.append(input, text);
        analysisColumns.append(label);
        return input;
      });
      analysis.hidden = false;
      get<HTMLButtonElement>("workspace-analyze").disabled = !selected;
    } catch (error) { const text = document.createElement("p"); text.textContent = String(error); preview.append(text); }
  }

  function renderFiles(): void {
    fileList.replaceChildren();
    for (const path of getVirtualFileNames()) {
      const row = document.createElement("div");
      row.className = "workspace-file-row";
      const file = button(path, () => previewFile(path));
      file.className = "workspace-file-name";
      file.title = path;
      const use = button("↳", () => {
        editor.insertText(`\nrows = readData(${JSON.stringify(path)});\n`);
        editor.focus();
      });
      use.title = t("workspace.insertData");
      use.setAttribute("aria-label", `${t("workspace.insertData")}: ${path}`);
      use.className = "workspace-icon";
      row.append(file, use);
      if (uploaded.has(path)) {
        const remove = button("×", () => { removeVirtualFile(path); uploaded.delete(path); clearPreview(); renderFiles(); });
        remove.className = "workspace-icon";
        remove.setAttribute("aria-label", `${t("workspace.remove")}: ${path}`);
        row.append(remove);
      }
      fileList.append(row);
    }
  }

  async function importFiles(files: FileList | File[]): Promise<void> {
    for (const file of Array.from(files)) {
      try {
        if (file.size > MAX_FILE_SIZE) throw new Error(`${file.name}: ${t("workspace.tooLarge")}`);
        const extension = file.name.split(".").pop()?.toLowerCase();
        if (["istat", "m", "txt"].includes(extension ?? "")) {
          workspace.open(file.name, await file.text());
          activate(workspace.active.id);
        } else if (["csv", "xlsx", "xls", "json"].includes(extension ?? "")) {
          // Keep paths usable in iStat string literals and avoid silent replacement.
          const safeName = file.name.replace(/["\\\r\n\0]/g, "_");
          let path = safeName;
          let copy = 2;
          const existing = new Set(getVirtualFileNames());
          while (existing.has(path)) path = safeName.replace(/(\.[^.]+)$/, ` (${copy++})$1`);
          addVirtualFile(path, new Uint8Array(await file.arrayBuffer()));
          uploaded.add(path);
          renderFiles();
          previewFile(path);
        } else throw new Error(`${file.name}: ${t("workspace.unsupported")}`);
        message.textContent = `${t("workspace.imported")}: ${file.name}`;
      } catch (error) { message.textContent = error instanceof Error ? error.message : String(error); }
    }
  }

  get("workspace-import-data").addEventListener("click", () => dataInput.click());
  get("workspace-import-code").addEventListener("click", () => codeInput.click());
  for (const input of [dataInput, codeInput]) input.addEventListener("change", async () => {
    if (input.files) await importFiles(input.files);
    input.value = "";
  });
  get("workspace-new").addEventListener("click", () => {
    workspace.open(`untitled-${newCount++}.istat`, "");
    activate(workspace.active.id);
  });
  const save = () => {
    workspace.update(editor.getValue());
    const name = workspace.active.name;
    download(/\.(istat|m|txt)$/i.test(name) ? name : `${name}.istat`, editor.getValue(), "text/plain;charset=utf-8");
    workspace.markSaved(); persist(); renderScripts();
  };
  get("workspace-save").addEventListener("click", save);
  get("workspace-docs-toggle").addEventListener("click", () => {
    const hidden = document.body.classList.toggle("workspace-docs-hidden");
    get("workspace-docs-toggle").setAttribute("aria-expanded", String(!hidden));
    editor.resize();
  });
  const showDocs = (show: boolean) => {
    document.body.classList.toggle("workspace-docs-hidden", !show);
    get("workspace-docs-toggle").setAttribute("aria-expanded", String(show));
    editor.resize();
  };
  get("workspace-docs-close").addEventListener("click", () => showDocs(false));
  for (const link of document.querySelectorAll('a[href="#docs"]')) link.addEventListener("click", () => showDocs(true));
  window.addEventListener("hashchange", () => { if (window.location.hash.startsWith("#docs")) showDocs(true); });
  if (window.location.hash.startsWith("#docs")) showDocs(true);
  get("workspace-fullscreen").addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    } catch { message.textContent = t("workspace.fullscreenError"); }
    editor.resize();
  });
  window.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); save(); }
  });
  window.addEventListener("resize", () => editor.resize());
  window.addEventListener("fullscreenchange", () => editor.resize());
  const area = document.querySelector<HTMLElement>(".studio")!;
  area.addEventListener("dragover", (event) => { event.preventDefault(); area.classList.add("workspace-dragging"); });
  area.addEventListener("dragleave", (event) => {
    if (!area.contains(event.relatedTarget as Node | null)) area.classList.remove("workspace-dragging");
  });
  area.addEventListener("drop", async (event) => {
    event.preventDefault(); area.classList.remove("workspace-dragging");
    if (event.dataTransfer?.files) await importFiles(event.dataTransfer.files);
  });
  editor.onChange(() => {
    if (changingTabs) return;
    workspace.update(editor.getValue());
    persist(); renderScripts();
  });
  activate(workspace.active.id);
  renderFiles();
  return () => { renderScripts(); renderFiles(); };
}
