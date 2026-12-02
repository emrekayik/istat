export interface VariableDescription { name: string; type: string; size: string; preview: string }
export interface VariableInspection { headers: string[]; rows: string[][]; omittedRows: number; omittedColumns: number }
function cell(value: unknown): string {
  if(typeof value==='function')return '[function]';
  if(Array.isArray(value))return `[${value.length} items]`;
  if(value && typeof value==='object')return `{${Object.keys(value).slice(0,4).join(', ')}}`;
  const text=String(value);
  return text.length>160 ? text.slice(0,157)+'…' : text;
}
export function describeVariable(name: string, value: unknown): VariableDescription {
  let type: string = value===null ? 'null' : typeof value, size='1';
  let preview=cell(value);
  if(Array.isArray(value)) {
    if(value.length && value.every(Array.isArray)) {
      const widths=value.map(row=>row.length);
      type='matrix';size=`${value.length} × ${widths.every(n=>n===widths[0])?widths[0]:'…'}`;
    } else if(value.length && value.every(v=>v && typeof v==='object')) {
      type='table';size=String(value.length);
    } else {type='vector';size=String(value.length);}
    preview=value.slice(0,4).map(cell).join(', ')+(value.length>4?' …':'');
  } else if(typeof value==='string') {size=String(value.length);if(value.trimStart().startsWith('<svg'))preview='[SVG]';}
  else if(value && typeof value==='object') {type='record';size=String(Object.keys(value).length);}
  return {name,type,size,preview};
}
export function inspectVariable(value: unknown): VariableInspection {
  const limit=50, columns=12;
  let headers: string[], rows: unknown[][], totalRows: number, totalColumns: number;
  if(Array.isArray(value) && value.length && value.every(Array.isArray)) {
    totalRows=value.length;totalColumns=value.reduce((max,row)=>Math.max(max,row.length),0);
    headers=Array.from({length:Math.min(columns,totalColumns)},(_,i)=>String(i+1));
    rows=value.slice(0,limit).map(row=>headers.map((_,i)=>row[i]));
  } else if(Array.isArray(value) && value.length && value.every(v=>v && typeof v==='object')) {
    const names=new Set<string>();
    for(const row of value)for(const key of Object.keys(row))names.add(key);
    const keys=[...names];
    totalRows=value.length;totalColumns=keys.length;headers=keys.slice(0,columns);
    rows=value.slice(0,limit).map(row=>headers.map(key=>Object.hasOwn(row,key)?row[key]:undefined));
  } else if(Array.isArray(value)) {
    headers=['#','value'];totalRows=value.length;totalColumns=2;
    rows=value.slice(0,limit).map((v,i)=>[i+1,v]);
  } else if(value && typeof value==='object') {
    const keys=Object.keys(value);headers=['field','value'];totalRows=keys.length;totalColumns=2;
    rows=keys.slice(0,limit).map(key=>[key,(value as Record<string,unknown>)[key]]);
  } else {headers=['value'];rows=[[value]];totalRows=1;totalColumns=1;}
  return {headers,rows:rows.map(row=>row.map(cell)),omittedRows:Math.max(0,totalRows-limit),omittedColumns:Math.max(0,totalColumns-columns)};
}

export function setupVariables(getVariables: ()=>Map<string,unknown>, t:(key:string)=>string) {
  const list=document.getElementById('variable-list')!;
  const detail=document.getElementById('variable-detail')!;
  let selected: string|undefined;
  function inspect(name: string) {
    selected=name;detail.replaceChildren();
    const variables=getVariables();
    if(!variables.has(name)){selected=undefined;return;}
    const title=document.createElement('h4');title.textContent=name;detail.append(title);
    const view=inspectVariable(variables.get(name));
    const table=document.createElement('table'), head=document.createElement('tr');
    for(const text of view.headers){const th=document.createElement('th');th.textContent=text;head.append(th);}
    table.append(head);
    for(const row of view.rows){const tr=document.createElement('tr');for(const text of row){const td=document.createElement('td');td.textContent=text;tr.append(td);}table.append(tr);}
    detail.append(table);
    if(view.omittedRows||view.omittedColumns){const note=document.createElement('p');note.textContent=`${t('variables.truncated')}: ${view.omittedRows} / ${view.omittedColumns}`;detail.append(note);}
  }
  return {
    refresh() {
      list.replaceChildren();
      const variables=getVariables();
      if(!variables.size){const p=document.createElement('p');p.textContent=t('output.noVariables');list.append(p);}
      for(const [name,value] of variables) {
        const description=describeVariable(name,value), row=document.createElement('button');
        row.type='button';row.className='variable-row';
        for(const text of [name,t(`variables.type.${description.type}`),description.size,description.preview]){const span=document.createElement('span');span.textContent=text;row.append(span);}
        row.addEventListener('click',()=>inspect(name));list.append(row);
      }
      if(selected)inspect(selected);
    },
  };
}
