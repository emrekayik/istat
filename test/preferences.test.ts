import { expect, test } from "bun:test";
import { readPreferences, savePreferences, ReplHistory } from "../web/preferences";
function storage() { const data=new Map<string,string>();return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}}; }

test("preferences validate persisted values and tolerate malformed or blocked storage",()=>{
  const store=storage();
  expect(readPreferences(store).fontSize).toBe(13);
  savePreferences({theme:'light',fontSize:18,wrap:false,saveHistory:true},store);
  expect(readPreferences(store)).toEqual({theme:'light',fontSize:18,wrap:false,saveHistory:true});
  store.setItem('istat-preferences-v1','{"theme":"injected","fontSize":999,"wrap":"false"}');
  expect(readPreferences(store)).toEqual({theme:'system',fontSize:13,wrap:true,saveHistory:true});
  expect(()=>readPreferences({getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}})).not.toThrow();
});

test("REPL history persists, deduplicates and restores an unfinished command",()=>{
  const store=storage();
  const history=new ReplHistory(store,true);
  history.add('1+1');history.add('1+1');history.add('2+2');
  const restored=new ReplHistory(store,true);
  expect(restored.next('new draft')).toBe('new draft');
  expect(restored.previous('unfinished')).toBe('2+2');
  expect(restored.previous('2+2')).toBe('1+1');
  expect(restored.next()).toBe('2+2');
  expect(restored.next()).toBe('unfinished');
  restored.clear();
  expect(new ReplHistory(store,true).previous('draft')).toBe('draft');
});

test("history limits retained data and can disable persistence",()=>{
  const store=storage(), history=new ReplHistory(store,true);
  for(let i=0;i<250;i++)history.add(String(i));
  expect(history.entries).toHaveLength(200);
  history.setPersistence(false);
  history.add('private');
  expect(new ReplHistory(store,true).entries).toEqual([]);
  history.setPersistence(true);
  expect(new ReplHistory(store,true).entries.at(-1)).toBe('private');
});

test("history search matches command text case-insensitively, newest first",()=>{
  const history=new ReplHistory(storage(),false);
  history.add('mean([1 2])');history.add('median([2 3])');history.add('MEAN([4 5])');
  expect(history.search('mean')).toEqual(['MEAN([4 5])','mean([1 2])']);
  expect(history.search('[')).toHaveLength(3);
  history.clear();expect(history.search('')).toEqual([]);
});
