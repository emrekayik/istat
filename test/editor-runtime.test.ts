import { expect, test } from "bun:test";
import { EditorRuntime } from "../src/editor/runtime";

test("Studio terminates blocking code and remains usable", async () => {
  const runtime = new EditorRuntime({ timeoutMs: 500 });
  try {
    expect((await runtime.run("2+2", "slow")).result).toBe("4");
    const blocked = runtime.run("poissonCdf(1000000000, 1)", "slow");
    expect((await runtime.run("3+4", "other")).result).toBe("7");
    await expect(blocked).rejects.toThrow("time limit");
    expect((await runtime.run("5+6", "slow")).result).toBe("11");
  } finally { runtime.dispose(); }
});

test("Studio cancels execution and bounds retained sessions", async () => {
  let now = 0;
  const runtime = new EditorRuntime({ maxSessions: 1, idleMs: 100, now: () => now });
  try {
    await runtime.run("x=9;", "first");
    await runtime.run("y=8;", "second");
    await expect(runtime.run("x", "first")).rejects.toThrow("Undefined");
    await runtime.run("x=9;", "first");
    now = 101;
    await expect(runtime.run("x", "first")).rejects.toThrow("Undefined");
    const controller = new AbortController();
    const blocked = runtime.run("poissonCdf(1000000000, 1)", "first", controller.signal);
    controller.abort();
    await expect(blocked).rejects.toThrow("cancelled");
    expect((await runtime.run("2+2", "first")).result).toBe("4");
  } finally { runtime.dispose(); }
});
