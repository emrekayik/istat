import { afterEach, expect, test } from "bun:test";
import * as browserIO from "../src/istat/io-browser";
import { ScriptWorkspace } from "../web/workspace-model";

afterEach(() => browserIO.setVirtualFiles({}));

test("uploaded data joins sample files and can be removed independently", () => {
  browserIO.setVirtualFiles({ "examples/sample.csv": "score\n2\n" });
  browserIO.addVirtualFile("uploaded.csv", "score\n10\n20\n");
  expect(browserIO.readData("uploaded.csv")).toEqual([{ score: 10 }, { score: 20 }]);
  expect(browserIO.readData("examples/sample.csv")).toEqual([{ score: 2 }]);
  browserIO.removeVirtualFile("uploaded.csv");
  expect(() => browserIO.readData("uploaded.csv")).toThrow("not available");
});

test("script tabs retain independent buffers and restore unsaved work", () => {
  const workspace = new ScriptWorkspace("mean([1 2 3])");
  const first = workspace.active.id;
  const second = workspace.open("report.istat", "mean([4 5 6])");
  workspace.update("mean([7 8 9])");
  expect(workspace.active.dirty).toBe(true);
  workspace.activate(first);
  expect(workspace.active.code).toBe("mean([1 2 3])");
  workspace.activate(second.id);
  expect(workspace.active.code).toBe("mean([7 8 9])");
  const restored = ScriptWorkspace.restore(workspace.serialize(), "fallback");
  expect(restored.active.code).toBe("mean([7 8 9])");
  restored.markSaved();
  expect(restored.active.dirty).toBe(false);
  expect(ScriptWorkspace.restore("broken json", "fallback").active.code).toBe("fallback");
});
