import { expect, test } from "bun:test";
import { describeVariable, inspectVariable } from "../web/variables";
test("variables report types and dimensions without expanding entire datasets",()=>{
  expect(describeVariable('x',[1,2,3])).toMatchObject({name:'x',type:'vector',size:'3'});
  expect(describeVariable('m',[[1,2],[3,4]])).toMatchObject({type:'matrix',size:'2 × 2'});
  expect(describeVariable('s','<script>alert(1)</script>').preview).toContain('<script>');
  expect(describeVariable('model',{predict:()=>1}).type).toBe('record');
  const table=inspectVariable(Array.from({length:100},()=>Array.from({length:20},(_,i)=>i)));
  expect(table.rows).toHaveLength(50);
  expect(table.headers).toHaveLength(12);
  expect(table.omittedRows).toBe(50);
  expect(table.omittedColumns).toBe(8);
});
test("record tables and nested values remain bounded and do not execute functions",()=>{
  let called=false;
  const view=inspectVariable([{a:1,b:()=>{called=true;}},{a:2,b:[1,2,3]}]);
  expect(view.headers).toEqual(['a','b']);
  expect(view.rows[0]![1]).toBe('[function]');
  expect(called).toBe(false);
});
