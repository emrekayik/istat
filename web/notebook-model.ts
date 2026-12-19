import type { ChartInfo } from "../src/core/charts";
export interface CellRunResult { outputs: string[]; charts: readonly ChartInfo[]; error?: string }
export interface NotebookCell {
  id: string;
  code: string;
  state: "unrun" | "done" | "error" | "stale";
  result?: CellRunResult & {code:string;execution:number};
}
export class Notebook {
  readonly cells: NotebookCell[]=[];
  private serial=0;
  private execution=0;
  constructor() {this.add('');}
  private check(code:string,exclude?:string) {
    const size=this.cells.reduce((sum,c)=>sum+(c.id===exclude?0:c.code.length),0)+code.length;
    if(code.length>100000||size>1000000)throw new RangeError('Notebook code exceeds the saved size limit');
  }
  add(code='',after?:string):NotebookCell {
    if(this.cells.length>=100)throw new RangeError('Notebook supports up to 100 cells');
    this.check(code);
    const cell:NotebookCell={id:`cell-${++this.serial}`,code,state:'unrun'};
    const index=after ? this.cells.findIndex(c=>c.id===after)+1 : this.cells.length;
    this.cells.splice(index,0,cell);return cell;
  }
  update(id:string,code:string):void {
    const index=this.cells.findIndex(c=>c.id===id),cell=this.cells[index];
    if(!cell)throw new RangeError('Unknown notebook cell');
    this.check(code,id);
    if(cell.code===code)return;
    cell.code=code;this.stale(index);
  }
  private stale(from=0){this.cells.slice(from).forEach(c=>{c.state=c.result?'stale':'unrun';});}
  move(id:string,direction:-1|1):void {
    const index=this.cells.findIndex(c=>c.id===id),target=index+direction;
    if(index<0||target<0||target>=this.cells.length)return;
    [this.cells[index],this.cells[target]]=[this.cells[target]!,this.cells[index]!];this.stale();
  }
  remove(id:string):void {
    const index=this.cells.findIndex(c=>c.id===id);if(index<0)return;
    this.cells.splice(index,1);if(!this.cells.length)this.add('');this.stale();
  }
  record(id:string,result:CellRunResult):void {
    const index = this.cells.findIndex(cell => cell.id === id);
    const cell = this.cells[index];
    if (!cell) throw new RangeError("Unknown notebook cell");
    // Even unchanged code can mutate shared variables before returning or failing.
    this.stale(index + 1);
    cell.result={...result,code:cell.code,execution:++this.execution};cell.state=result.error?'error':'done';
  }
  serialize():string {return JSON.stringify({version:1,cells:this.cells.map(c=>({code:c.code}))});}
  static restore(text:string|null):Notebook {
    try {
      const data=JSON.parse(text??'null');
      if(data?.version!==1||!Array.isArray(data.cells)||!data.cells.length||data.cells.length>100)throw Error();
      const result=new Notebook();result.cells.length=0;
      for(const cell of data.cells){if(typeof cell.code!=='string')throw Error();result.add(cell.code);}
      return result;
    }catch{return new Notebook();}
  }
}
