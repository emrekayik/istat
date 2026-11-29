import * as peggy from "peggy";
import { createHash } from "node:crypto";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const grammar = await Bun.file(join(root, "src/grammar.peggy")).text();
const parser = peggy.generate(grammar, { output: "source", format: "commonjs" });
await Bun.write(join(root, "vscode-extension/parser.cjs"),
  `// grammar-sha256: ${createHash("sha256").update(grammar).digest("hex")}\n${parser}\n`);
