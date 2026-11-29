import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import * as peggy from "peggy";
import { editorExamples } from "../src/editor/examples";

const root = join(import.meta.dir, "..");
const output = join(root, "dist/site");
const dataOutput = join(output, "data");
const assetsOutput = join(output, "assets");

const documents = [
  {
    id: "language",
    file: "language.md",
    title: { en: "Language reference", tr: "Dil referansı" },
  },
  {
    id: "library",
    file: "library.md",
    title: { en: "TypeScript library", tr: "TypeScript kütüphanesi" },
  },
  {
    id: "cli",
    file: "cli.md",
    title: { en: "CLI guide", tr: "CLI rehberi" },
  },
] as const;

const sampleFiles = [
  "examples/measurements.csv",
  "examples/measurements.xlsx",
  "examples/records.json",
];

rmSync(output, { recursive: true, force: true });
mkdirSync(dataOutput, { recursive: true });
mkdirSync(assetsOutput, { recursive: true });

const grammar = await Bun.file(join(root, "src/grammar.peggy")).text();
const parserSource = peggy.generate(grammar, {
  output: "source",
  format: "es",
  optimize: "speed",
});

const docs = [];
for (const document of documents) {
  const englishMarkdown = await Bun.file(
    join(root, "docs", document.file)
  ).text();
  const turkishPath = join(root, "docs/tr", document.file);
  const turkishMarkdown = (await Bun.file(turkishPath).exists())
    ? await Bun.file(turkishPath).text()
    : englishMarkdown;

  docs.push({
    id: document.id,
    title: document.title,
    html: {
      en: rewriteLinks(await marked.parse(englishMarkdown)),
      tr: rewriteLinks(await marked.parse(turkishMarkdown)),
    },
  });
}

const files: Record<string, string> = {};
for (const path of sampleFiles) {
  const bytes = new Uint8Array(
    await Bun.file(join(root, path)).arrayBuffer()
  );
  files[path] = Buffer.from(bytes).toString("base64");
}

await Bun.write(join(dataOutput, "docs.json"), JSON.stringify(docs));
await Bun.write(
  join(dataOutput, "examples.json"),
  JSON.stringify(editorExamples)
);
await Bun.write(join(dataOutput, "files.json"), JSON.stringify(files));

const result = await Bun.build({
  entrypoints: [join(root, "web/app.ts")],
  outdir: assetsOutput,
  target: "browser",
  format: "esm",
  minify: true,
  sourcemap: "none",
  plugins: [sitePlugin(parserSource)],
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

cpSync(join(root, "web/index.html"), join(output, "index.html"));
cpSync(join(root, "web/styles.css"), join(output, "styles.css"));
cpSync(join(root, "web/favicon.svg"), join(assetsOutput, "favicon.svg"));

const aceDirectory = dirname(
  fileURLToPath(import.meta.resolve("ace-builds/src-noconflict/ace.js"))
);
const aceOutput = join(assetsOutput, "ace");
mkdirSync(aceOutput, { recursive: true });
for (const file of [
  "ace.js",
  "mode-matlab.js",
  "theme-tomorrow_night.js",
]) {
  cpSync(join(aceDirectory, file), join(aceOutput, file));
}

writeFileSync(join(output, ".nojekyll"), "");

console.log(`Built website in ${output}`);
for (const artifact of result.outputs) {
  console.log(`  ${artifact.path}`);
}

function sitePlugin(parser: string): Bun.BunPlugin {
  return {
    name: "istat-site",
    setup(build) {
      build.onResolve({ filter: /^virtual:istat-parser$/ }, () => ({
        path: "istat-parser",
        namespace: "istat-virtual",
      }));
      build.onLoad(
        { filter: /.*/, namespace: "istat-virtual" },
        () => ({ contents: parser, loader: "js" })
      );
      build.onResolve({ filter: /^\.\/io$/ }, (args) => {
        const importer = args.importer.replaceAll("\\", "/");
        if (importer.endsWith("/src/istat/index.ts")) {
          return { path: join(root, "src/istat/io-browser.ts") };
        }
        return undefined;
      });
    },
  };
}

function rewriteLinks(html: string): string {
  return html
    .replace(
      /href="(?:\.\/)?(language|library|cli)\.md(#[^"]*)?"/g,
      (_match, id: string, hash: string | undefined) =>
        `href="#docs/${id}${hash ?? ""}"`
    )
    .replace(
      /href="(https?:\/\/[^"]+)"/g,
      'href="$1" target="_blank" rel="noopener noreferrer"'
    );
}
