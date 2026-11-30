import { cpSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const output = join(root, "dist/cli");

mkdirSync(output, { recursive: true });
cpSync(join(root, "src/grammar.peggy"), join(output, "grammar.peggy"));
cpSync(join(root, "src/editor/public"), join(output, "public"), { recursive: true });
cpSync(join(root, "docs"), join(output, "docs"), { recursive: true });
const workerBuild = await Bun.build({
  entrypoints: [join(root, "src/editor/worker.ts")],
  outdir: output,
  target: "bun",
  naming: "worker.js",
});
if (!workerBuild.success) throw new AggregateError(workerBuild.logs, "Studio worker build failed");
const source = await Bun.file(join(root, "package.json")).json();
await Bun.write(join(output, "package.json"), JSON.stringify({
  name: "istat-cli",
  version: source.version,
  type: "module",
  private: true,
  bin: { istat: "./index.js" },
  engines: { bun: ">=1.4.4" },
  files: ["index.js", "index.js.map", "worker.js", "grammar.peggy", "public", "docs", "INSTALL.txt"],
  dependencies: {
    "@opentui/core": source.dependencies["@opentui/core"],
    "ace-builds": source.dependencies["ace-builds"],
  },
}, null, 2) + "\n");
await Bun.write(join(output, "INSTALL.txt"),
  "Requires Bun. In this directory run: bun install --production\n" +
  "Then run: bun index.js eval -i 'mean([1,2,3])'\n" +
  "Start Studio: bun index.js editor\n");
