import { defineConfig } from "@bunli/core";

export default defineConfig({
  name: "istat",
  version: "0.1.0",
  commands: {
    directory: "./src",
  },
  build: {
    outdir: "./dist/cli",
    // Native modules, workers and Ace assets must retain their package layout.
    external: ["@opentui/core", "ace-builds"],
  },
});
