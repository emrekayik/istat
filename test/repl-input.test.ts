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

test("REPL popups stay within narrow viewports and flip below inputs near the top", async()=>{
  const {floatingPlacement}=await import('../web/repl-input');
  const above=floatingPlacement({left:40,top:300,bottom:350,width:600},500,800);
  expect(above.left).toBe(8);expect(above.width).toBe(484);expect(above.bottom).toBe(508);
  const below=floatingPlacement({left:10,top:30,bottom:80,width:200},320,600);
  expect(below.top).toBe(88);expect(below.maxHeight).toBeLessThanOrEqual(260);
});
