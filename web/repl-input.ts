/** Preserve textarea cursor movement; only traverse history on the first/last line. */
export function historyDirection(key: string, value: string, start: number, end: number): -1 | 0 | 1 {
  if (start !== end) return 0;
  if (key === "ArrowUp" && !value.slice(0,start).includes("\n")) return -1;
  if (key === "ArrowDown" && !value.slice(end).includes("\n")) return 1;
  return 0;
}

/** Position above scrollable console panels rather than inside their clipped area. */
export function floatingPlacement(rect:{left:number;top:number;bottom:number;width:number},width:number,height:number) {
  const popupWidth=Math.min(Math.max(200,rect.width),width-16);
  const left=Math.max(8,Math.min(rect.left,width-popupWidth-8));
  const above=rect.top>=180;
  return {left,width:popupWidth,maxHeight:Math.max(80,Math.min(260,above?rect.top-16:height-rect.bottom-16)),
    top:above?undefined:rect.bottom+8,bottom:above?height-rect.top+8:undefined};
}
export function positionFloating(input:HTMLElement,panel:HTMLElement):void {
  if(typeof input.getBoundingClientRect!=='function')return;
  const place=floatingPlacement(input.getBoundingClientRect(),window.innerWidth,window.innerHeight);
  panel.style.position='fixed';panel.style.left=`${place.left}px`;panel.style.width=`${place.width}px`;
  panel.style.maxHeight=`${place.maxHeight}px`;panel.style.top=place.top===undefined?'auto':`${place.top}px`;
  panel.style.bottom=place.bottom===undefined?'auto':`${place.bottom}px`;panel.style.overflow='auto';
}
