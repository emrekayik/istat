import { expect, test } from "bun:test";
import { Notebook } from "../web/notebook-model";
test("notebook preserves cell order and drafts but never restores execution results",()=>{
  const book=new Notebook();
  book.update(book.cells[0]!.id,'x=3;');
  const second=book.add('x+1');
  book.record(second.id,{outputs:['4'],charts:[]});
  expect(second.result?.execution).toBe(1);
  const restored=Notebook.restore(book.serialize());
  expect(restored.cells.map(c=>c.code)).toEqual(['x=3;','x+1']);
  expect(restored.cells[1]!.result).toBeUndefined();
  book.move(second.id,-1);expect(book.cells[0]!.code).toBe('x+1');
  book.remove(second.id);expect(book.cells).toHaveLength(1);
});
test("editing dependencies marks old results stale and bounds saved notebooks",()=>{
  const book=new Notebook(),first=book.cells[0]!;
  const second=book.add('2');
  book.record(first.id,{outputs:['1'],charts:[]});
  book.record(second.id,{outputs:['2'],charts:[]});
  book.update(first.id,'3');
  expect(first.state).toBe('stale');expect(second.state).toBe('stale');
  expect(first.result?.code).toBe('');
  expect(()=>book.update(first.id,'a'.repeat(100001))).toThrow();
  expect(Notebook.restore('invalid').cells).toHaveLength(1);
});
