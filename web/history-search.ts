import { positionFloating } from "./repl-input";
import type { ReplHistory } from "./preferences";
export function setupHistorySearch(input: HTMLTextAreaElement, history: ReplHistory, t:(key:string)=>string, onChoose:()=>void) {
  const panel=document.getElementById('repl-history-search')!;
  const query=document.getElementById('repl-history-query') as HTMLInputElement;
  const list=document.getElementById('repl-history-results')!;
  let matches: string[]=[], active=0;
  const close=()=>{panel.hidden=true;input.focus();};
  const choose=(command:string)=>{
    input.value=command;history.resetNavigation();close();
    input.setSelectionRange?.(command.length,command.length);onChoose();
  };
  function paint(){
    list.replaceChildren();
    matches.forEach((command,i)=>{
      const option=document.createElement('button');option.type='button';option.tabIndex=-1;
      option.setAttribute('aria-selected',String(active===i));option.setAttribute('role','option');
      option.textContent=command;option.addEventListener('click',()=>choose(command));list.append(option);
    });
    if(!matches.length){const empty=document.createElement('p');empty.textContent=t('repl.noHistory');list.append(empty);}
  }
  const refresh=()=>{active=0;matches=history.search(query.value);paint();};
  const open=()=>{panel.hidden=false;positionFloating(input,panel);query.value='';refresh();query.focus();};
  document.getElementById('repl-history-open')!.addEventListener('click',open);
  document.getElementById('repl-history-close')!.addEventListener('click',close);
  window.addEventListener('resize',()=>{if(!panel.hidden)positionFloating(input,panel);});
  query.addEventListener('input',refresh);
  query.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();close();}
    else if(event.key==='Enter'){event.preventDefault();if(matches[active])choose(matches[active]!);}
    else if(matches.length && (event.key==='ArrowDown'||event.key==='ArrowUp')){
      event.preventDefault();active=(active+(event.key==='ArrowDown'?1:-1)+matches.length)%matches.length;paint();
    }
  });
  panel.hidden=true;
  return {refresh,handleKey(event:KeyboardEvent):boolean {
    if(event.key.toLowerCase()==='r' && event.ctrlKey){event.preventDefault();open();return true;}
    return false;
  }};
}
