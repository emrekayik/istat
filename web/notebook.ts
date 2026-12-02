import { Notebook, type NotebookCell, type CellRunResult } from "./notebook-model";
import { renderChart } from "./chart-history";
const KEY='istat-notebook-v1';
export function setupNotebook(options:{t:(key:string)=>string;run:(code:string,cell:NotebookCell)=>CellRunResult;editorCode:()=>string;onBusy:(busy:boolean)=>void;resizeEditor:()=>void}) {
  const get=(id:string)=>document.getElementById(id)!;
  const area=get('notebook'),list=get('notebook-cells'),message=get('notebook-message');
  const scriptMode=get('script-mode'),notebookMode=get('notebook-mode'),editorArea=get('script-editor');
  const runAll=get('notebook-run-all') as HTMLButtonElement;
  let saved:string|null=null;try{saved=localStorage.getItem(KEY);}catch{}
  const book=Notebook.restore(saved);
  let busy=false;
  const inputs=new Map<string,HTMLTextAreaElement>();
  const states=new Map<string,HTMLElement>();
  const persist=()=>{try{localStorage.setItem(KEY,book.serialize());}catch{message.textContent=options.t('notebook.saveError');}};
  const button=(label:string,action:()=>unknown)=>{
    const node=document.createElement('button');node.type='button';node.textContent=label;node.className='text-button';
    node.addEventListener('click',()=>action());return node;
  };
  function show(value:boolean) {
    area.hidden=!value;editorArea.hidden=value;
    scriptMode.setAttribute('aria-pressed',String(!value));notebookMode.setAttribute('aria-pressed',String(value));options.resizeEditor();
  }
  scriptMode.addEventListener('click',()=>show(false));notebookMode.addEventListener('click',()=>show(true));
  const status=(cell:NotebookCell)=>`${cell.result ? `[${cell.result.execution}] ` : ''}${options.t(`notebook.${cell.state}`)}`;
  function render() {
    list.replaceChildren();inputs.clear();states.clear();
    book.cells.forEach((cell,index)=>{
      const section=document.createElement('section');section.className='notebook-cell';section.dataset.cellId=cell.id;
      const toolbar=document.createElement('div');toolbar.className='notebook-cell-toolbar';
      const state=document.createElement('span');state.textContent=`${index+1} · ${status(cell)}`;states.set(cell.id,state);
      const run=button(options.t('studio.run'),()=>runCells([cell]));
      const up=button('↑',()=>{if(!busy){book.move(cell.id,-1);persist();render();}});up.setAttribute('aria-label',options.t('notebook.up'));up.disabled=index===0;
      const down=button('↓',()=>{if(!busy){book.move(cell.id,1);persist();render();}});down.setAttribute('aria-label',options.t('notebook.down'));down.disabled=index===book.cells.length-1;
      const remove=button(options.t('notebook.remove'),()=>{if(!busy){book.remove(cell.id);persist();render();}});
      toolbar.append(state,run,up,down,remove);section.append(toolbar);
      const input=document.createElement('textarea');input.className='notebook-code';input.value=cell.code;input.rows=Math.max(3,Math.min(14,cell.code.split('\n').length+1));input.maxLength=100000;input.spellcheck=false;input.readOnly=busy;
      input.setAttribute('aria-label',`${options.t('notebook.cell')} ${index+1}`);inputs.set(cell.id,input);
      input.addEventListener('input',()=>{
        try {book.update(cell.id,input.value);persist();book.cells.forEach(c=>{const label=states.get(c.id);if(label)label.textContent=`${book.cells.indexOf(c)+1} · ${status(c)}`;});}
        catch(error){input.value=cell.code;message.textContent=String(error);}
      });
      input.addEventListener('keydown',event=>{
        if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){event.preventDefault();void runCells([cell]);}
      });
      section.append(input);
      const output=document.createElement('pre');output.className='notebook-output';output.textContent=cell.result?.outputs.join('\n\n')??'';output.dataset.state=cell.state;section.append(output);
      for(const chart of cell.result?.charts ?? []) {
        const image=document.createElement('img');image.className='notebook-chart';image.alt=chart.title??chart.kind;
        image.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderChart(chart,{theme:document.querySelector<HTMLElement>('.studio')?.dataset.theme==='light'?'light':'dark'}))}`;
        section.append(image);
      }
      list.append(section);
    });
  }
  async function runCells(cells:NotebookCell[]) {
    if(busy)return;
    busy=true;options.onBusy(true);runAll.disabled=true;
    for(const input of inputs.values())input.readOnly=true;
    try {
      for(const cell of cells){
        states.get(cell.id)!.textContent=options.t('status.running');
        await new Promise(resolve=>setTimeout(resolve,0));
        const result=options.run(cell.code,cell);book.record(cell.id,result);
        if(result.error){message.textContent=options.t('notebook.stopped');break;}
        message.textContent=options.t('status.done');
      }
    }finally{busy=false;options.onBusy(false);runAll.disabled=false;render();}
  }
  runAll.addEventListener('click',()=>runCells([...book.cells]));
  get('notebook-add').addEventListener('click',()=>{if(!busy){try{book.add();persist();render();}catch(error){message.textContent=String(error);}}});
  get('notebook-import-editor').addEventListener('click',()=>{if(!busy){try{book.add(options.editorCode());persist();render();show(true);}catch(error){message.textContent=String(error);}}});
  show(false);render();
  return {refresh:render,book};
}
