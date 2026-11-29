import { parse as grammarParse } from "virtual:istat-parser";
import type { Program } from "../src/core/ast";
import {
  Environment,
  evaluate as evaluateAst,
  formatValue,
  type ExecutionResult,
} from "../src/core/evaluator";

export { Environment, formatValue };
export type { ExecutionResult };

/**
 * Parses iStat source code into an AST using the grammar bundled at build time.
 */
export function parse(input: string): Program {
  try {
    return grammarParse(input) as Program;
  } catch (error) {
    if (
      error instanceof Error &&
      "location" in error &&
      error.location &&
      typeof error.location === "object"
    ) {
      const location = error.location as {
        start?: { line?: number; column?: number };
      };
      const { line, column } = location.start ?? {};
      if (line !== undefined && column !== undefined) {
        const sourceLine = input.split(/\r?\n/)[line - 1] ?? "";
        const caret = `${" ".repeat(Math.max(column - 1, 0))}^`;
        error.message = `${error.message} (line ${line}, column ${column})\n${sourceLine}\n${caret}`;
      }
    }
    throw error;
  }
}

/** Evaluates iStat code using the given or a new persistent Environment. */
export function evaluate(input: string, env?: Environment): ExecutionResult {
  return evaluateAst(parse(input), env);
}

/** Creates a fresh iStat runtime Environment. */
export function createEnvironment(): Environment {
  return new Environment();
}
