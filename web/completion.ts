import { positionFloating } from "./repl-input";
import catalog from "../vscode-extension/builtins.cjs";
export interface Completion { value: string; signature: string; kind: "function" | "variable" }
const builtins: Completion[] = catalog.map(([value,signature])=>({value:value!,signature:signature!,kind:"function"}));
export function completions(prefix: string, variables: readonly string[]): Completion[] {
  const names = new Map(builtins.map(item=>[item.value,item]));
  variables.forEach(value=>names.set(value,{value,signature:value,kind:"variable"}));
  return [...names.values()].filter(v=>v.value.toLowerCase().startsWith(prefix.toLowerCase())).sort((a,b)=>a.value.localeCompare(b.value)).slice(0,20);
}
function lexical(source: string): { masked: string; suppressed: boolean } {
  let quote='', line=false, block=false, masked='';
  for (let i=0;i<source.length;i++) {
    const c=source[i]!, next=source[i+1];
    if (line) { masked+=c==='\n'?'\n':' '; if(c==='\n')line=false; continue; }
    if (block) { masked+=' '; if(c==='*' && next==='/'){masked+=' ';i++;block=false;}continue; }
    if (quote) { masked+=' '; if(c==='\\' && next){masked+=' ';i++;}else if(c===quote)quote=''; continue; }
    if (c==='"'||c==="'"){quote=c;masked+=' ';}
    else if(c==='%'||c==='#'||(c==='/'&&next==='/')){line=true;masked+=' ';}
    else if(c==='/'&&next==='*'){block=true;masked+='  ';i++;}
    else masked+=c;
  }
  return {masked,suppressed:Boolean(quote||line||block)};
}
export function completionContext(source: string, cursor: number): {prefix:string;start:number;end:number}|undefined {
  const {masked,suppressed}=lexical(source.slice(0,cursor));
  if(suppressed)return;
  const prefix=masked.match(/[A-Za-z_]\w*$/)?.[0] ?? '';
  return {prefix,start:cursor-prefix.length,end:cursor};
}
export function signatureAt(source: string, cursor: number): string|undefined {
  const {masked,suppressed}=lexical(source.slice(0,cursor));
  if(suppressed)return;
  const stack: number[]=[];
  [...masked].forEach((c,i)=>{if(c==='(')stack.push(i);else if(c===')')stack.pop();});
  const opening=stack.at(-1);
  if(opening===undefined)return;
  const name=masked.slice(0,opening).match(/([A-Za-z_]\w*)\s*$/)?.[1];
  return builtins.find(item=>item.value===name)?.signature;
}

export function setupReplCompletion(input: HTMLTextAreaElement, variables: ()=>string[]) {
  const list=document.getElementById('repl-suggestions')!;
  const hint=document.getElementById('repl-signature')!;
  let choices: Completion[]=[], active=0;
  const cursor=()=>input.selectionStart ?? input.value.length;
  const close=()=>{choices=[];list.replaceChildren();list.hidden=true;input.setAttribute('aria-expanded','false');input.setAttribute('aria-activedescendant','');hint.textContent='';hint.hidden=true;};
  const choose=(item: Completion)=>{
    const context=completionContext(input.value,cursor());
    if(!context)return;
    input.value=input.value.slice(0,context.start)+item.value+input.value.slice(context.end);
    const end=context.start+item.value.length;
    input.setSelectionRange?.(end,end);
    close();input.focus();
  };
  function paint() {
    list.replaceChildren();list.hidden=!choices.length;
    if(choices.length)positionFloating(input,list);
    input.setAttribute('aria-expanded',String(Boolean(choices.length)));
    input.setAttribute('aria-activedescendant', choices.length ? `repl-option-${active}` : '');
    choices.forEach((item,i)=>{
      const option=document.createElement('button');
      option.type='button';option.id=`repl-option-${i}`;option.tabIndex=-1;
      option.setAttribute('role','option');option.setAttribute('aria-selected',String(i===active));
      option.textContent=item.signature;
      option.addEventListener('mousedown',event=>event.preventDefault());
      option.addEventListener('click',()=>choose(item));
      list.append(option);
    });
  }
  const refresh=(force=false)=>{
    const context=completionContext(input.value,cursor());
    hint.textContent=signatureAt(input.value,cursor()) ?? '';
    hint.hidden=!hint.textContent;
    active=0;
    choices=context && (force||context.prefix.length>0) ? completions(context.prefix,variables()) : [];
    paint();
  };
  window.addEventListener('resize',()=>{if(!list.hidden)positionFloating(input,list);});
  input.addEventListener('input',()=>refresh());
  input.addEventListener('click',()=>refresh());
  input.addEventListener('blur',close);
  return {
    close,
    handleKey(event: KeyboardEvent): boolean {
      if(event.key===' '&&(event.ctrlKey||event.metaKey)){event.preventDefault();refresh(true);return true;}
      if(event.key==='Escape'){close();return true;}
      if(choices.length&&(event.key==='ArrowDown'||event.key==='ArrowUp')) {
        event.preventDefault();active=(active+(event.key==='ArrowDown'?1:-1)+choices.length)%choices.length;paint();return true;
      }
      if(choices.length&&event.key==='Tab'){event.preventDefault();choose(choices[active]!);return true;}
      if(event.key==='Enter')close();
      return false;
    },
  };
}
