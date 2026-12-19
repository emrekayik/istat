import { readFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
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
const homeHtml = await Bun.file(join(root, "web/index.html")).text();
const workspaceExplorer = await Bun.file(join(root, "web/workspace.html")).text();
const playgroundHtml = await new HTMLRewriter()
  .on("html", { element(element) { element.setAttribute("data-site-root", "../"); } })
  .on("body", { element(element) {
    element.setAttribute("data-page", "playground");
    element.setAttribute("class", "workspace-docs-hidden");
  } })
  .on("title", { element(element) { element.setInnerContent("iStat Playground — browser workspace"); } })
  .on('meta[property="og:title"]', { element(element) { element.setAttribute("content", "iStat Playground — browser workspace"); } })
  .on('meta[property="og:url"]', { element(element) {
    element.setAttribute("content", new URL("playground/", element.getAttribute("content")!).href);
  } })
  .on(".hero, .stats-strip, .features-section, .install-section, .site-footer, [data-open-playground]", {
    element(element) { element.remove(); },
  })
  .on(".section-heading", { element(element) { element.remove(); } })
  .on(".studio", { element(element) { element.prepend(workspaceExplorer, { html: true }); } })
  .on(".coding-panel", { element(element) {
    element.prepend('<div id="workspace-tabs" class="workspace-tabs" role="tablist" aria-label="Open scripts"></div>', { html: true });
  } })
  .on(".studio-actions", { element(element) {
    element.prepend('<button id="workspace-explorer-toggle" class="text-button" type="button" aria-controls="workspace-explorer" aria-expanded="true" data-i18n="workspace.files">Files</button><button id="workspace-save" class="text-button" type="button" data-i18n="workspace.save">Save code</button><details id="workspace-tools" class="workspace-tools"><summary data-i18n="workspace.tools">Tools</summary><div class="workspace-tools-menu"><button id="workspace-docs-toggle" class="text-button" type="button" aria-expanded="false" data-i18n="workspace.docs">Reference</button><button id="workspace-fullscreen" class="text-button" type="button" data-i18n="workspace.fullscreen">Full screen</button><button id="reset-button" class="text-button" type="button" data-i18n="studio.reset">Reset</button></div></details>', { html: true });
  } })
  .on("#reset-button", { element(element) { element.remove(); } })
  .on(".docs-toolbar", { element(element) {
    element.append('<button id="workspace-docs-close" class="workspace-icon" type="button" aria-label="Close reference">×</button>', { html: true });
  } })
  .on(".section-heading h2", { element(element) {
    element.tagName = "h1";
    element.setAttribute("data-i18n", "workspace.title");
    element.setInnerContent("Your iStat workspace");
  } })
  .on(".site-nav", { element(element) {
    element.prepend('<a href="../" data-i18n="nav.home">Home</a>', { html: true });
  } })
  .on("a, link, script", { element(element) {
    for (const attribute of ["href", "src"]) {
      const value = element.getAttribute(attribute);
      if (!value) continue;
      if (value === "./playground/") {
        element.setAttribute(attribute, "#playground");
        element.setAttribute("aria-current", "page");
      } else if (value.startsWith("./")) element.setAttribute(attribute, `../${value.slice(2)}`);
      else if (value === "#features" || value === "#install") element.setAttribute(attribute, `../${value}`);
    }
    if (element.getAttribute("class") === "brand") element.setAttribute("href", "../");
  } })
  .transform(new Response(homeHtml)).text();
mkdirSync(join(output, "playground"), { recursive: true });
await Bun.write(join(output, "playground/index.html"), playgroundHtml);
// Keep the cascade order and deliver one stylesheet on both pages.
const styles = ["styles", "studio", "content", "responsive", "playground"]
  .map(name => readFileSync(join(root, "web", name + ".css"), "utf8"))
  .join("\n");
writeFileSync(join(output, "styles.css"), styles);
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
  "theme-tomorrow.js",
  "ext-language_tools.js",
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
