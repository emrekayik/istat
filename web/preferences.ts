export interface Preferences {
  theme: "system" | "light" | "dark";
  fontSize: number;
  wrap: boolean;
  saveHistory: boolean;
}
export interface PreferenceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): unknown;
}
const SETTINGS_KEY = "istat-preferences-v1";
const HISTORY_KEY = "istat-repl-history-v1";
const defaults: Preferences = { theme: "system", fontSize: 13, wrap: true, saveHistory: true };
function browserStorage(): PreferenceStorage | undefined {
  try { return typeof localStorage === "undefined" ? undefined : localStorage; } catch { return undefined; }
}
function read(key: string, storage: PreferenceStorage | undefined): unknown {
  try { return JSON.parse(storage?.getItem(key) ?? "null"); } catch { return null; }
}
function write(key: string, value: unknown, storage: PreferenceStorage | undefined): void {
  try { storage?.setItem(key, JSON.stringify(value)); } catch { /* Preferences remain usable in memory. */ }
}
export function readPreferences(storage = browserStorage()): Preferences {
  const data = read(SETTINGS_KEY, storage);
  if (!data || typeof data !== "object") return { ...defaults };
  const value = data as Partial<Preferences>;
  return {
    theme: value.theme === "light" || value.theme === "dark" ? value.theme : "system",
    fontSize: Number.isInteger(value.fontSize) && value.fontSize! >= 10 && value.fontSize! <= 24 ? value.fontSize! : defaults.fontSize,
    wrap: typeof value.wrap === "boolean" ? value.wrap : defaults.wrap,
    saveHistory: typeof value.saveHistory === "boolean" ? value.saveHistory : defaults.saveHistory,
  };
}
export function savePreferences(value: Preferences, storage = browserStorage()): void {
  write(SETTINGS_KEY, value, storage);
}

/** Bounded local command history. Stored commands are text only and are never executed on restore. */
export class ReplHistory {
  private commands: string[] = [];
  private index = 0;
  private draft = "";
  constructor(private readonly storage = browserStorage(), private persistent = true) {
    const stored = persistent ? read(HISTORY_KEY, storage) : [];
    this.commands = this.bounded(Array.isArray(stored) ? stored.filter((v): v is string => typeof v === "string") : []);
    this.index = this.commands.length;
    if (!persistent) write(HISTORY_KEY, [], storage);
  }
  get entries(): readonly string[] { return this.commands; }
  search(query: string): string[] {
    const needle=query.toLocaleLowerCase();
    return this.commands.toReversed().filter(command=>command.toLocaleLowerCase().includes(needle));
  }
  resetNavigation(): void { this.index=this.commands.length;this.draft=""; }
  private bounded(values: string[]): string[] {
    const result: string[] = [];
    let size = 0;
    for (const value of values.toReversed()) {
      if (!value.trim() || value.length > 10000) continue;
      if (result.length >= 200 || size + value.length > 200000) break;
      result.push(value); size += value.length;
    }
    return result.reverse();
  }
  private persist(): void { if (this.persistent) write(HISTORY_KEY, this.commands, this.storage); }
  add(value: string): void {
    const command = value.trim();
    if (command && this.commands.at(-1) !== command) this.commands = this.bounded([...this.commands, command]);
    this.index = this.commands.length; this.draft = "";
    this.persist();
  }
  previous(current: string): string {
    if (this.index === this.commands.length) this.draft = current;
    if (this.index > 0) this.index--;
    return this.commands[this.index] ?? current;
  }
  next(current = this.draft): string {
    if (this.index === this.commands.length) return current;
    if (this.index < this.commands.length) this.index++;
    return this.commands[this.index] ?? this.draft;
  }
  clear(): void {
    this.commands = []; this.index = 0; this.draft = "";
    write(HISTORY_KEY, [], this.storage);
  }
  setPersistence(value: boolean): void {
    this.persistent = value;
    if (value) this.persist(); else write(HISTORY_KEY, [], this.storage);
  }
}
