import { expect, test } from "bun:test";
import { historyDirection } from "../web/repl-input";
test("multiline REPL keeps cursor movement within lines and navigates history at boundaries",()=>{
  const code='first\nsecond';
  expect(historyDirection('ArrowUp',code,8,8)).toBe(0);
  expect(historyDirection('ArrowUp',code,2,2)).toBe(-1);
  expect(historyDirection('ArrowDown',code,2,2)).toBe(0);
  expect(historyDirection('ArrowDown',code,8,8)).toBe(1);
  expect(historyDirection('ArrowUp',code,0,4)).toBe(0);
});
