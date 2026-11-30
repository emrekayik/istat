export interface ScriptBuffer {
  id: string;
  name: string;
  code: string;
  savedCode: string;
  readonly dirty: boolean;
}

/** Script buffers are independent of Ace, so switching tabs never loses edits. */
export class ScriptWorkspace {
  readonly scripts: ScriptBuffer[] = [];
  private activeId = "";
  private sequence = 0;

  constructor(code: string) { this.open("analysis.istat", code); }

  get active(): ScriptBuffer { return this.scripts.find((script) => script.id === this.activeId)!; }

  open(name: string, code: string): ScriptBuffer {
    const script = {
      id: `script-${++this.sequence}`, name, code, savedCode: code,
      get dirty() { return this.code !== this.savedCode; },
    };
    this.scripts.push(script);
    this.activeId = script.id;
    return script;
  }

  activate(id: string): void {
    if (this.scripts.some((script) => script.id === id)) this.activeId = id;
  }

  update(code: string): void { this.active.code = code; }
  markSaved(): void { this.active.savedCode = this.active.code; }

  serialize(): string {
    return JSON.stringify({ active: this.scripts.indexOf(this.active), scripts: this.scripts.map(({ name, code, savedCode }) => ({ name, code, savedCode })) });
  }

  static restore(text: string | null, fallback: string): ScriptWorkspace {
    try {
      const data = JSON.parse(text ?? "null");
      if (!data || !Array.isArray(data.scripts) || !data.scripts.length || data.scripts.length > 100) throw new Error("Invalid draft");
      if (!data.scripts.every((script: any) => script && typeof script.name === "string" && typeof script.code === "string" && typeof script.savedCode === "string")) throw new Error("Invalid buffers");
      const workspace = new ScriptWorkspace("");
      workspace.scripts.length = 0;
      for (const script of data.scripts) workspace.open(script.name, script.code).savedCode = script.savedCode;
      const index = Number.isInteger(data.active) ? data.active : 0;
      workspace.activate(workspace.scripts[index]?.id ?? workspace.scripts[0]!.id);
      return workspace;
    } catch { return new ScriptWorkspace(fallback); }
  }
}
