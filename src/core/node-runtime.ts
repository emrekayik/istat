import { writeFileSync } from "node:fs";
import { configureRuntime } from "./runtime";

configureRuntime({
  writeFile: (path, content) => writeFileSync(path, content, "utf-8"),
});
