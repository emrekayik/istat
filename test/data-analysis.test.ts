import { expect, test } from "bun:test";
import { analyzeData, inspectColumns } from "../web/data-analysis";

test("preview analysis identifies numeric columns without treating empty cells as zero", () => {
  const rows=[{score:10,label:'A'},{score:null,label:'B'},{score:20,label:'C'},{score:'',label:'D'}];
  expect(inspectColumns(rows).map(c=>[c.key,c.numericCount])).toEqual([['score',2],['label',0]]);
  const result=analyzeData(rows,['score'],'summary','omit');
  expect(result.columns[0]!.summary.mean).toBe(15);
  expect(result.columns[0]!.omitted).toBe(2);
  expect(() => analyzeData(rows,['score'],'summary','reject')).toThrow();
});

test("scatter keeps row pairs aligned while grouped plots clean each column explicitly", () => {
  const rows=[{x:1,y:10},{x:null,y:20},{x:3,y:null},{x:4,y:40}];
  const scatter=analyzeData(rows,['x','y'],'scatter','omit');
  expect(scatter.chart?.kind).toBe('scatter');
  if(scatter.chart?.kind==='scatter') expect(scatter.chart.points).toEqual([[1,10],[4,40]]);
  expect(scatter.columns.map(c=>c.omitted)).toEqual([2,2]);
  const box=analyzeData(rows,['x','y'],'box','omit');
  if(box.chart?.kind==='box') expect(box.chart.groups).toEqual([[1,3,4],[10,20,40]]);
  expect(() => analyzeData(rows,['x'],'scatter','omit')).toThrow();
  expect(() => analyzeData(rows,['x','y'],'histogram','omit')).toThrow();
});

test("analysis supports array rows, numeric text and violin charts and rejects unusable data", () => {
  expect(analyzeData([[1,2],[3,4]],['0','1'],'violin','reject').chart?.kind).toBe('violin');
  expect(analyzeData([{x:'12'},{x:'3'}],['x'],'summary','omit').columns[0]!.summary.mean).toBe(7.5);
  expect(() => analyzeData([{x:Infinity}],['x'],'summary','omit')).toThrow();
  expect(() => analyzeData([{x:1}],['missing'],'summary','omit')).toThrow();
  expect(() => analyzeData([{x:1}],[],'summary','omit')).toThrow();
});
