import { completions } from "./completion";

export interface EditorAdapter {
  getValue(): string;
  setValue(value: string): void;
  onChange(listener: () => void): void;
  focus(): void;
  insertText(text: string): void;
  resize(): void;
  setAppearance(settings: { theme: "light" | "dark"; fontSize: number; wrap: boolean }): void;
}

const loadedScripts = new Map<string, Promise<void>>();

function loadScript(siteRoot: URL, src: string): Promise<void> {
  src = new URL(src, siteRoot).href;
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

export async function createEditor(options: {
  siteRoot: URL;
  container: HTMLElement;
  variables: () => string[];
  runScript: () => void;
  onEdit: () => void;
  onFallback: () => void;
}): Promise<EditorAdapter> {
  try {
    await loadScript(options.siteRoot, "./assets/ace/ace.js");
    await loadScript(options.siteRoot, "./assets/ace/mode-matlab.js");
    await loadScript(options.siteRoot, "./assets/ace/theme-tomorrow_night.js");
    await loadScript(options.siteRoot, "./assets/ace/theme-tomorrow.js");
    await loadScript(options.siteRoot, "./assets/ace/ext-language_tools.js");

    const ace = (window as unknown as {
      ace?: {
        config: { set(key: string, value: string): void };
        edit(id: string, options: Record<string, unknown>): any;
      };
    }).ace;
    if (!ace) throw new Error("Ace did not load");

    ace.config.set("basePath", new URL("./assets/ace/", options.siteRoot).href);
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
      callback(null,completions(prefix,options.variables()).map(item=>({caption:item.value,value:item.value,meta:item.signature,score:item.kind==='variable'?1100:1000})));
    } }];
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => instance.resize(true)).observe(options.container);
    }
    instance.commands.addCommand({
      name: "runIstatCode",
      bindKey: { mac: "Command-Enter", win: "Ctrl-Enter" },
      exec: options.runScript,
    });
    instance.session.on("change", options.onEdit);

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
    options.onFallback();
    const container = options.container;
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
