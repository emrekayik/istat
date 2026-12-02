import type { ChartInfo } from "../src/core/charts";
import { renderChart } from "./chart-history";
export interface ReportEntry {
  source: "script" | "repl" | "cell" | "data";
  label: string;
  code: string;
  outputs: string[];
  error?: string;
  charts: {svg:string;title:string}[];
  time: string;
  truncated: boolean;
}
export class ExecutionJournal {
  private records: ReportEntry[]=[];
  omitted=0;
  get entries(): readonly ReportEntry[] {return this.records;}
  add(input:{source:ReportEntry['source'];label?:string;code:string;outputs:readonly string[];charts:readonly ChartInfo[];error?:string}):void {
    let budget=100000,truncated=input.code.length>100000 || input.outputs.length>1000;
    const outputs=input.outputs.slice(0,1000).map(text=>{const value=text.slice(0,Math.max(0,budget));budget-=value.length;if(value.length<text.length)truncated=true;return value;});
    const charts:ReportEntry['charts']=[];
    let chartBudget=1000000;
    for(const chart of input.charts){
      if(charts.length>=10){truncated=true;break;}
      const svg=renderChart(chart,{theme:'light'});
      if(svg.length>500000 || svg.length>chartBudget){truncated=true;continue;}
      chartBudget-=svg.length;
      charts.push({svg,title:chart.title??chart.kind});
    }
    this.records.push({source:input.source,label:input.label??input.source,code:input.code.slice(0,100000),outputs,
      error:input.error?.slice(0,10000),charts,time:new Date().toISOString(),truncated});
    const size=(entry:ReportEntry)=>entry.code.length+entry.outputs.reduce((n,v)=>n+v.length,0)+entry.charts.reduce((n,c)=>n+c.svg.length,0);
    let total=this.records.reduce((sum,entry)=>sum+size(entry),0);
    while(this.records.length>100||total>4000000){total-=size(this.records.shift()!);this.omitted++;}
  }
}
function escape(value:string):string {return value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]!);}
export function buildReport(options:{title:string;language?:"en"|"tr";entries:readonly ReportEntry[];omitted:number;currentScript?:string;notebookDraft?:readonly {code:string}[]}):string {
  const tr=options.language==='tr';
  const labels=tr ? {retained:'kayıtlı çalıştırma',omitted:'eski çalıştırma oturum günlüğünden çıkarıldı.',log:'Çalıştırma günlüğü',truncated:'Boyut sınırı nedeniyle bazı kod, çıktı veya grafikler rapora eklenmedi.',empty:'Bu sayfa oturumunda henüz kod çalıştırılmadı.',drafts:'Geçerli taslaklar (dışa aktarılırken çalıştırılmaz)',script:'Açık kod taslağı',cell:'Notebook hücre taslağı',footer:'iStat ile yerel olarak oluşturuldu. Raporu açmak analiz kodunu çalıştırmaz.'} : {retained:'retained executions',omitted:'older execution(s) omitted from the bounded session log.',log:'Execution log',truncated:'Some code, output or charts were omitted to keep the report bounded.',empty:'No code has been executed in this page session.',drafts:'Current drafts (not executed by export)',script:'Current script draft',cell:'Notebook cell draft',footer:'Generated locally by iStat. Restoring this report does not execute analysis code.'};
  const draft=(title:string,code:string)=>`<details><summary>${escape(title)}</summary><pre><code>${escape(code)}</code></pre></details>`;
  return `<!doctype html><html lang="${tr?'tr':'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${escape(options.title)}</title><style>
body{max-width:960px;margin:40px auto;padding:0 24px;font:15px/1.7 system-ui,sans-serif;color:#172238;background:#f6f7fb}h1{font-size:30px;letter-spacing:-.03em}h2{font-size:20px}article,details{margin:20px 0;padding:20px;border:1px solid #d7deeb;border-radius:10px;background:white}pre{padding:14px;background:#f0f2f9;border-radius:6px;white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.65 ui-monospace,monospace}.meta{color:#52627d;font-size:12px}.error{color:#a61d3f}img{display:block;width:100%;max-height:480px;object-fit:contain}figcaption{font-size:12px;color:#52627d}summary{cursor:pointer}footer{margin:36px 0;color:#52627d;font-size:12px}@media print{body{margin:0;background:white}article{break-inside:avoid}details{display:none}img{max-height:360px}}
</style></head><body><h1>${escape(options.title)}</h1><p class="meta">iStat · ${escape(new Date().toISOString())} · ${options.entries.length} ${labels.retained}</p>
${options.omitted ? `<p>${options.omitted} ${labels.omitted}</p>`:''}
<h2>${labels.log}</h2>${options.entries.map((entry,index)=>`<article><h2>${index+1}. ${escape(entry.label)}</h2><p class="meta">${escape(entry.source)} · ${escape(entry.time)}</p>${entry.code?`<pre><code>${escape(entry.code)}</code></pre>`:''}${entry.outputs.map(output=>`<pre>${escape(output)}</pre>`).join('')}${entry.error?`<p class="error">${escape(entry.error)}</p>`:''}${entry.charts.map(chart=>`<figure><img alt="${escape(chart.title)}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(chart.svg)}"><figcaption>${escape(chart.title)}</figcaption></figure>`).join('')}${entry.truncated?`<p class="meta">${labels.truncated}</p>`:''}</article>`).join('')}
${options.entries.length?'':`<p>${labels.empty}</p>`}
<h2>${labels.drafts}</h2>${options.currentScript ? draft(labels.script,options.currentScript):''}${options.notebookDraft?.map((cell,i)=>draft(`${labels.cell} ${i+1}`,cell.code)).join('')??''}
<footer>${labels.footer}</footer></body></html>`;
}
