import type { Stack } from './inventory.ts';

type Position={x:number;y:number};
type WarehouseWindow={entry:Stack;position?:Position};
type WindowDrag={element:HTMLElement;window:WarehouseWindow;pointer:number;offset:Position};

export class StashWindows {
  private readonly windows=new Map<string,WarehouseWindow>();
  private drag?:WindowDrag;

  constructor(private readonly host:HTMLElement,signal:AbortSignal) {
    host.addEventListener('pointerdown',this.pointerDown,{signal});
    host.addEventListener('pointermove',this.pointerMove,{signal});
    for (const event of ['pointerup','pointercancel','lostpointercapture'] as const) {
      host.addEventListener(event,event=>{
        if (this.drag?.pointer===event.pointerId) this.drag=undefined;
      },{signal});
    }
    host.addEventListener('focusin',event=>{
      const element=(event.target as Element).closest<HTMLElement>('[data-stash-window]');
      if (element) this.raise(element.dataset.stashWindow!);
    },{signal});
    window.addEventListener('resize',()=>this.layout(),{signal});
    window.addEventListener('blur',()=>{this.drag=undefined;},{signal});
  }

  get entries() {return Array.from(this.windows.values(),window=>window.entry);}
  get grids() {return this.entries.flatMap(entry=>entry.contents??[]);}

  open(entry:Stack) {
    const existing=this.windows.get(entry.key);
    this.windows.delete(entry.key);
    this.windows.set(entry.key,existing??{entry});
  }

  close(key:string) {this.windows.delete(key);}

  retain(entries:Iterable<Stack>) {
    if (!this.windows.size) return;
    const current=new Map(Array.from(entries,entry=>[entry.key,entry]));
    for (const [key,window] of this.windows) {
      const entry=current.get(key);
      if (entry) window.entry=entry;
      else this.close(key);
    }
  }

  private raise(key:string) {
    const window=this.windows.get(key);
    if (!window || this.entries.at(-1)===window.entry) return;
    this.open(window.entry);
    this.layout();
  }

  layout() {
    if (this.drag && !this.drag.element.isConnected) this.drag=undefined;
    if (!this.windows.size) return;
    const keys=[...this.windows.keys()];
    const stashLeft=this.host.querySelector('.stash-column')?.getBoundingClientRect().left??innerWidth/2;
    for (const element of this.host.querySelectorAll<HTMLElement>('[data-stash-window]')) {
      const key=element.dataset.stashWindow!;
      const state=this.windows.get(key);
      if (!state) continue;
      const index=keys.indexOf(key);
      element.style.zIndex=String(index+1);
      element.classList.toggle('is-foremost',index===keys.length-1);
      const offset=(index%7)*26;
      this.place(element,state,state.position??{x:stashLeft-element.offsetWidth-16+offset,y:Math.max(88,innerHeight*.16)+offset});
    }
  }

  private place(element:HTMLElement,state:WarehouseWindow,{x,y}:Position) {
    const margin=8;
    x=Math.max(margin,Math.min(x,innerWidth-element.offsetWidth-margin));
    y=Math.max(margin,Math.min(y,innerHeight-element.offsetHeight-margin));
    state.position={x,y};
    element.style.left=x+'px';
    element.style.top=y+'px';
  }

  private pointerDown=(event:PointerEvent)=>{
    const target=event.target as Element;
    const element=target.closest<HTMLElement>('[data-stash-window]');
    if (!element) return;
    const key=element.dataset.stashWindow!,state=this.windows.get(key);
    if (!state) return;
    this.raise(key);
    const handle=target.closest<HTMLElement>('[data-stash-window-handle]');
    if (event.button!==0 || this.drag || !handle || target.closest('button')) return;
    const box=element.getBoundingClientRect();
    this.drag={element,window:state,pointer:event.pointerId,offset:{x:event.clientX-box.left,y:event.clientY-box.top}};
    handle.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  private pointerMove=(event:PointerEvent)=>{
    const drag=this.drag;
    if (drag?.pointer!==event.pointerId) return;
    this.place(drag.element,drag.window,{x:event.clientX-drag.offset.x,y:event.clientY-drag.offset.y});
  };
}
