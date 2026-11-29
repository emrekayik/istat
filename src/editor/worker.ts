import { createEnvironment, evaluate, formatValue } from "../core/parser";

let env = createEnvironment();
const scope = globalThis as unknown as Worker;
scope.onmessage = (event: MessageEvent<{ code: string; repl: boolean }>) => {
  try {
    const { code, repl } = event.data;
    const input = code.trim();
    let outputs: string[];
    let result = "";
    const previousCharts = new Set(env.getCharts().map((chart) => chart.svg));
    if (repl && input === "clear") {
      env = createEnvironment();
      outputs = ["All session variables cleared."];
    } else if (repl && ["vars", "who", "whos"].includes(input)) {
      const variables = [...env.getVariables()].filter(([name]) => name !== "ans");
      outputs = [variables.length ? variables.map(([name, value]) => `${name} =\n${formatValue(value)}`).join("\n\n") : "No variables defined."];
    } else if (repl && ["help", "?"].includes(input)) {
      outputs = ["Enter iStat expressions; use vars, clear, or help."];
    } else {
      const evaluation = evaluate(code, env);
      outputs = evaluation.outputs.map((output) => output.formatted);
      result = formatValue(evaluation.lastValue);
    }
    scope.postMessage({
      outputs, result,
      variables: [...env.getVariables()].filter(([name]) => name !== "ans")
        .map(([name, value]) => ({ name, formatted: formatValue(value) })),
      charts: env.getCharts().filter((chart) => !previousCharts.has(chart.svg)).map((chart) => chart.svg),
    });
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));
    scope.postMessage({ error: failure.message,
      location: "sourceLocation" in failure ? failure.sourceLocation : "location" in failure ? failure.location : undefined });
  }
};
