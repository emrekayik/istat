# VSIX packaging tools

CI and release builds install the same `@vscode/vsce` version and transitive
dependencies using this directory's `package-lock.json`. Avoid `npx @vscode/vsce`:
it resolves new dependencies on every build, which previously failed when an
Azure authentication dependency's npm tarball returned HTTP 404.

From the repository root, with Node.js 22 or newer:

```sh
npm ci --prefix tools/vsce --no-audit --no-fund
bun run build:extension
mkdir -p dist/packages
cd vscode-extension
node ../tools/vsce/node_modules/@vscode/vsce/vsce package --no-dependencies --out ../dist/packages/
```

`--no-dependencies` is intentional: the extension has no npm runtime dependencies.
The packaging tool's dependencies stay outside the extension directory and VSIX.
When updating the tool, commit both `package.json` and `package-lock.json`, then
verify a clean `npm ci` and VSIX build before merging. A lockfile stabilizes
resolution; registry availability is still required for a clean install.
