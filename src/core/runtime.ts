export interface RuntimeHooks {
  /** Writes a text file to the host environment. */
  writeFile?: (path: string, content: string) => void;
}

let hooks: RuntimeHooks = {};

/** Configures host-specific capabilities used by the interpreter. */
export function configureRuntime(next: RuntimeHooks): void {
  hooks = { ...hooks, ...next };
}

/** Writes text using the configured runtime, or reports that it is unavailable. */
export function writeTextFile(path: string, content: string): void {
  if (!hooks.writeFile) {
    throw new Error(
      "Writing files is not available in this environment. " +
        "Use the iStat CLI or configure a runtime file writer."
    );
  }
  hooks.writeFile(path, content);
}
