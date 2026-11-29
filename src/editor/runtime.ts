import { existsSync } from "node:fs";
import { join } from "node:path";

export interface StudioResult {
  outputs: string[];
  result: string;
  variables: { name: string; formatted: string }[];
  charts: string[];
}

interface Session {
  worker: Worker;
  touched: number;
  busy: boolean;
  cancel?: (error: Error) => void;
}

/** A worker retains each REPL's functions and variables without serializing them. */
export class EditorRuntime {
  private sessions = new Map<string, Session>();
  private timeoutMs: number;
  private maxSessions: number;
  private idleMs: number;
  private now: () => number;
  private sweep: ReturnType<typeof setInterval>;

  constructor(options: { timeoutMs?: number; maxSessions?: number; idleMs?: number; now?: () => number } = {}) {
    this.timeoutMs = options.timeoutMs ?? 5_000;
    this.maxSessions = options.maxSessions ?? 32;
    this.idleMs = options.idleMs ?? 30 * 60_000;
    this.now = options.now ?? Date.now;
    this.sweep = setInterval(() => this.prune(), 60_000);
    this.sweep.unref();
  }

  private remove(key: string, session: Session): void {
    session.worker.terminate();
    if (this.sessions.get(key) === session) this.sessions.delete(key);
  }

  private prune(): void {
    for (const [key, session] of this.sessions) {
      if (!session.busy && this.now() - session.touched >= this.idleMs) this.remove(key, session);
    }
  }

  async run(code: string, sessionId?: string, signal?: AbortSignal): Promise<StudioResult> {
    if (signal?.aborted) throw new Error("Execution cancelled; session reset");
    this.prune();
    const key = sessionId ?? crypto.randomUUID();
    let session = this.sessions.get(key);
    if (session?.busy) throw new Error("Session is busy; wait for the current execution");
    if (!session) {
      if (this.sessions.size >= this.maxSessions) {
        const oldest = [...this.sessions].filter(([, value]) => !value.busy)
          .sort((a, b) => a[1].touched - b[1].touched)[0];
        if (!oldest) throw new Error("All execution sessions are busy");
        this.remove(...oldest);
      }
      const built = join(import.meta.dir, "worker.js");
      const worker = new Worker(existsSync(built) ? built : new URL("./worker.ts", import.meta.url).href, { type: "module" });
      (worker as Worker & { unref?: () => void }).unref?.();
      session = { worker, touched: this.now(), busy: false };
      this.sessions.set(key, session);
    }
    const current = session;
    current.busy = true;
    return new Promise<StudioResult>((resolve, reject) => {
      const finish = (error?: Error, result?: StudioResult, terminate = false) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        current.worker.onmessage = null;
        current.worker.onerror = null;
        current.cancel = undefined;
        current.busy = false;
        current.touched = this.now();
        if (terminate || !sessionId) this.remove(key, current);
        if (error) reject(error); else resolve(result!);
      };
      const abort = () => finish(new Error("Execution cancelled; session reset"), undefined, true);
      const timer = setTimeout(() => finish(new Error("Execution time limit exceeded; session reset"), undefined, true), this.timeoutMs);
      current.cancel = (error) => finish(error, undefined, true);
      current.worker.onmessage = (event) => {
        const message = event.data;
        if (message.error) {
          const failure = new Error(message.error);
          if (message.location) Object.assign(failure, { sourceLocation: message.location });
          finish(failure);
        } else finish(undefined, message);
      };
      current.worker.onerror = (event) => finish(new Error(event.message), undefined, true);
      signal?.addEventListener("abort", abort, { once: true });
      current.worker.postMessage({ code, repl: Boolean(sessionId) });
    });
  }

  dispose(): void {
    clearInterval(this.sweep);
    for (const [key, session] of this.sessions) {
      if (session.cancel) session.cancel(new Error("Studio runtime closed"));
      else this.remove(key, session);
    }
  }
}
