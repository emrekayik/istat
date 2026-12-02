import { expect, test } from "bun:test";
import { ExecutionJournal, buildReport } from "../web/report";
test("HTML reports escape code, text and errors and embed charts as inert images",()=>{
  const journal=new ExecutionJournal();
  journal.add({source:'repl',code:'"</pre><script>alert(1)</script>"',outputs:['<img src=x onerror=alert(1)>'],error:'<b>bad</b>',charts:[{kind:'line',points:[[1,2],[2,3]],title:'A < B',svg:'<svg onload="alert(1)"></svg>'}]});
  const html=buildReport({title:'<Analysis>',entries:journal.entries,omitted:journal.omitted,currentScript:'draft=1;'});
  expect(html).not.toContain('<script>');expect(html).not.toContain('<img src=x');
  expect(html).toContain('&lt;script&gt;');expect(html).toContain('data:image/svg+xml');
  expect(html).toContain('Content-Security-Policy');expect(html).toContain('draft=1;');
  expect(html).not.toContain('onload');
});
test("report journal retains executed snapshots and bounds retained records",()=>{
  const journal=new ExecutionJournal(),outputs=['first'];
  journal.add({source:'script',code:'x=1;',outputs,charts:[]});outputs[0]='changed';
  expect(journal.entries[0]!.outputs[0]).toBe('first');
  for(let i=0;i<105;i++)journal.add({source:'repl',code:String(i),outputs:[],charts:[]});
  expect(journal.entries).toHaveLength(100);expect(journal.omitted).toBe(6);
});
