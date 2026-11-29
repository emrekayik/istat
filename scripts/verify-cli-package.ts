import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Run after build. Copy declared dependencies, so this check needs no registry
// access and cannot accidentally resolve packages from the source checkout.
const root = join(import.meta.dir, "..");
const isolated = mkdtempSync(join(tmpdir(), "istat-package-"));
try {
  cpSync(join(root, "dist/cli"), isolated, { recursive: true });
  cpSync(join(root, "node_modules"), join(isolated, "node_modules"), {
    recursive: true,
    dereference: true,
  });
  const child = Bun.spawn([process.execPath, "--no-install", "index.js", "eval", "-i", "mean([1, 2, 3])", "--json"], {
    cwd: isolated, stdout: "pipe", stderr: "pipe",
  });
  const [stdout, stderr, exit] = await Promise.all([
    new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited,
  ]);
  if (exit !== 0 || JSON.parse(stdout).result !== 2) {
    throw new Error(`Isolated CLI failed: ${stderr || stdout}`);
  }
  const worker = new Worker(join(isolated, "worker.js"));
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Packaged Studio worker timed out")), 5_000);
      worker.onmessage = (event) => {
        clearTimeout(timer);
        if (event.data.result === "2") resolve();
        else reject(new Error(JSON.stringify(event.data)));
      };
      worker.onerror = (event) => { clearTimeout(timer); reject(new Error(event.message)); };
      worker.postMessage({ code: "mean([1,2,3])", repl: false });
    });
  } finally { worker.terminate(); }
  console.log("Isolated CLI package passed.");
} finally {
  rmSync(isolated, { recursive: true, force: true });
}
