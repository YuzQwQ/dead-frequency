import { items } from './data.ts';
import { isGlutSac } from './glut-sac.ts';
import { acceptsInventoryItem, canPlaceItem, footprint, targetedStack } from './grid-inventory.ts';
import type { Inventory, Placement } from './grid-inventory.ts';
import type { Stack } from './inventory.ts';
import type { ActiveModSlot } from './weapon-stats.ts';

export const inventoryDragConfig={holdMs:120,threshold:4,snapRadius:.8};
export type GridMove={source:Inventory;target:Inventory;item:Stack;position:Placement;mergeCell:{x:number;y:number}};
type ContainerMove={source:Inventory;parent:Inventory;item:Stack;container:Stack;rotation:Placement['rotation']};
/* 拖到无餍之囊上：不是放进格子容器，而是「投喂」，由 main 做价值判定。 */
export type SacMove={source:Inventory;item:Stack;sac:Stack};
type AttachmentMove={source:Inventory;item:Stack;weaponKey:string;slot?:ActiveModSlot};
export type InventoryMove=GridMove|ContainerMove|AttachmentMove|SacMove;

export function GridInventory(grid:Inventory,visible:Stack[],render:(item:Stack)=>string) {
  return `<div class="inventory-scroll"><div class="inventory-grid" data-grid="${grid.inventoryId}"
    style="--columns:${grid.columns};--rows:${grid.rows}">${visible.map(item=>{
      if (item.x===undefined || item.y===undefined) return '';
      const {width,height}=footprint(item);
      return `<div class="inventory-item" data-rotated="${item.rotation===90}"
        style="grid-column:${item.x+1}/span ${width};grid-row:${item.y+1}/span ${height};--icon-cols:${width};--icon-rows:${height}">${render(item)}</div>`;
    }).join('')}</div></div>`;
}

type Drag={source:Inventory;item:Stack;tile:HTMLElement;anchorX:number;anchorY:number;
  startX:number;startY:number;px:number;py:number;rotation:0|90;pointer:number;active:boolean;unit:number};

function snapPosition(x:number,y:number,rotation:Placement['rotation'],canDrop:(position:Placement)=>boolean) {
  const nearest={x:Math.round(x),y:Math.round(y),rotation};
  if (canDrop(nearest)) return {position:nearest,allowed:true};

  // Try only the four grid origins around the intended position. Keep a precise drop on an obstacle invalid.
  let best:Placement|undefined,limit=inventoryDragConfig.snapRadius**2;
  for (let row=Math.floor(y);row<=Math.ceil(y);row++) for (let col=Math.floor(x);col<=Math.ceil(x);col++) {
    if (col===nearest.x && row===nearest.y) continue;
    const distance=(col-x)**2+(row-y)**2;
    if (distance>limit) continue;
    const position={x:col,y:row,rotation};
    if (!canDrop(position)) continue;
    best=position;
    limit=distance;
  }
  return {position:best??nearest,allowed:best!==undefined};
}

export class InventoryDrag {
  private drag?:Drag;
  private ghost=document.createElement('div');
  private highlight=document.createElement('div');
  private controller=new AbortController();
  private timer=0;
  private scrollFrame=0;
  private suppressClick=false;
  get active() { return this.drag?.active ?? false; }

  constructor(private host:HTMLElement,private lookup:(id:string)=>Inventory|undefined,
    private commit:(move:InventoryMove)=>void,private hideLayers:()=>void,private checkSpecial:(move:InventoryMove)=>boolean,
    private onRejected:(move:InventoryMove)=>void) {
    const {signal}=this.controller;
    this.ghost.className='inventory-ghost';
    this.highlight.className='inventory-highlight';
    host.addEventListener('pointerdown',this.down,{signal});
    window.addEventListener('pointermove',this.move,{signal});
    window.addEventListener('pointerup',this.up,{signal});
    window.addEventListener('pointercancel',()=>this.cancel(),{signal});
    window.addEventListener('blur',()=>this.cancel(),{signal});
    window.addEventListener('pointerout',event=>{if (!event.relatedTarget) this.cancel();},{signal});
    document.addEventListener('visibilitychange',()=>{if (document.hidden) this.cancel();},{signal});
    document.addEventListener('scroll',()=>{if (this.drag?.active) this.draw();},{capture:true,signal});
    document.addEventListener('keydown',event=>{
      const drag=this.drag;
      if (event.code==='Escape' && drag) {
        this.cancel();event.preventDefault();event.stopImmediatePropagation();return;
      }
      if (event.code!=='KeyR' || !drag?.active) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const {width,height}=footprint(drag.item,drag.rotation);
      if (event.repeat || !items[drag.item.id].rotatable || width===height) return;
      const {anchorX,anchorY}=drag;
      if (drag.rotation===0) {
        drag.anchorX=height-anchorY;drag.anchorY=anchorX;drag.rotation=90;
      } else {
        drag.anchorX=anchorY;drag.anchorY=width-anchorX;drag.rotation=0;
      }
      this.draw();
    },{capture:true,signal});
    host.addEventListener('contextmenu',event=>{
      if (this.drag?.active) {event.preventDefault();event.stopImmediatePropagation();}
    },{capture:true,signal});
    for (const type of ['click','dblclick']) host.addEventListener(type,event=>{
      if (!this.suppressClick) return;
      event.preventDefault();event.stopImmediatePropagation();
    },{capture:true,signal});
  }

  private down=(event:PointerEvent)=>{
    if (event.button!==0 || event.altKey || event.ctrlKey || this.drag) return;
    const cell=(event.target as HTMLElement).closest<HTMLElement>('.inventory-item .cell');
    const tile=cell?.parentElement;
    const element=tile?.closest<HTMLElement>('[data-grid]');
    const source=element?.dataset.grid && this.lookup(element.dataset.grid);
    const item=source && source.items.find(row=>row.key===cell?.dataset.key);
    if (!source || !item || !tile || !element || source.locked?.(item) || cell?.classList.contains('search-unknown')) return;
    const box=tile.getBoundingClientRect();
    const unit=source.slotTarget ? parseFloat(getComputedStyle(element).getPropertyValue('--inventory-cell'))
      : element.getBoundingClientRect().width/source.columns;
    const size=footprint(item,source.slotTarget ? 0 : item.rotation);
    const anchorX=(event.clientX-box.left)/box.width*size.width;
    const anchorY=(event.clientY-box.top)/box.height*size.height;
    this.drag={source,item,tile,unit,anchorX,anchorY,
      startX:event.clientX,startY:event.clientY,px:event.clientX,py:event.clientY,rotation:item.rotation ?? 0,
      pointer:event.pointerId,active:false};
    if (source.slotTarget) this.drag.rotation=0;
    this.timer=window.setTimeout(()=>this.start(),inventoryDragConfig.holdMs);
  };

  private start() {
    const drag=this.drag;
    if (!drag || !drag.tile.isConnected) { this.cancel();return; }
    if (drag.active) return;
    drag.active=true;
    this.hideLayers();
    drag.tile.classList.add('inventory-origin');
    const face=drag.tile.firstElementChild!.cloneNode(true) as HTMLElement;
    face.removeAttribute('title');face.removeAttribute('role');face.removeAttribute('tabindex');
    this.ghost.replaceChildren(face);
    document.body.append(this.ghost,this.highlight);
    this.draw();
    this.scrollFrame=requestAnimationFrame(this.autoScroll);
  }

  private autoScroll=()=>{
    const drag=this.drag;
    if (!drag?.active) return;
    let target=document.elementFromPoint(drag.px,drag.py)?.closest<HTMLElement>('.inventory-scroll,[data-inventory-scroll],.equipment-content');
    while (target) {
      const rect=target.getBoundingClientRect();
      const edge=36;
      const velocity=(point:number,min:number,max:number)=>point<min+edge ? -Math.min(16,(min+edge-point)*.35)
        : point>max-edge ? Math.min(16,(point-max+edge)*.35) : 0;
      const before=[target.scrollLeft,target.scrollTop];
      if (target.scrollWidth>target.clientWidth && rect.width>edge*2)
        target.scrollLeft+=velocity(drag.px,rect.left,rect.right);
      if (target.scrollHeight>target.clientHeight && rect.height>edge*2) {
        const clip=target.closest('[data-inventory-scroll]')?.getBoundingClientRect();
        target.scrollTop+=velocity(drag.py,Math.max(rect.top,clip?.top ?? 0),Math.min(rect.bottom,clip?.bottom ?? innerHeight));
      }
      if (before[0]!==target.scrollLeft || before[1]!==target.scrollTop) break;
      target=target.parentElement?.closest<HTMLElement>('[data-inventory-scroll],.equipment-content') ?? undefined;
    }
    this.scrollFrame=requestAnimationFrame(this.autoScroll);
  };

  private move=(event:PointerEvent)=>{
    const drag=this.drag;
    if (!drag || event.pointerId!==drag.pointer) return;
    drag.px=event.clientX;drag.py=event.clientY;
    if (!drag.active && Math.hypot(drag.px-drag.startX,drag.py-drag.startY)>=inventoryDragConfig.threshold) this.start();
    if (drag.active) this.draw();
  };

  private target(drag:Drag) {
    const hovered=document.elementFromPoint(drag.px,drag.py);
    const attachment=items[drag.item.id].kind==='attachment';
    const weaponDrop=attachment && hovered?.closest<HTMLElement>('[data-attachment-weapon]');
    if (weaponDrop) return this.attachmentTarget(weaponDrop,drag,weaponDrop.dataset.attachmentWeapon!,
      weaponDrop.dataset.attachmentSlot as ActiveModSlot|undefined);
    const element=hovered?.closest<HTMLElement>('[data-grid]');
    const target=element?.dataset.grid && this.lookup(element.dataset.grid);
    if (!element || !target) return;
    const card=hovered?.closest('.inventory-item')?.querySelector<HTMLElement>(':scope > .cell[data-key]');
    const container=card && target.items.find(entry=>entry.key===card.dataset.key);
    if (attachment && card && container && !card.classList.contains('search-unknown') && items[container.id].kind==='weapon')
      return this.attachmentTarget(card,drag,container.key);
    if (card && container && isGlutSac(container.id) && container!==drag.item)
      return this.cardTarget(card,{source:drag.source,item:drag.item,sac:container},true);
    if (card && container?.contents && container!==drag.item && !container.contents.includes(drag.source.items)) {
      const move={source:drag.source,parent:target,item:drag.item,container,rotation:drag.rotation};
      const allowed=this.checkSpecial(move);
      if (allowed) return this.cardTarget(card,move,allowed);
      // A failed put-away still leaves the surrounding grid available for ordinary placement.
      return this.gridTarget(drag,element,target,true)??this.cardTarget(card,move,allowed);
    }
    return this.gridTarget(drag,element,target,false);
  }

  private attachmentTarget(element:HTMLElement,drag:Drag,weaponKey:string,slot?:ActiveModSlot) {
    const move={source:drag.source,item:drag.item,weaponKey,slot};
    return this.cardTarget(element,move,this.checkSpecial(move));
  }

  private cardTarget(element:HTMLElement,move:ContainerMove|AttachmentMove|SacMove,allowed:boolean) {
    const {width,height}=element.getBoundingClientRect();
    return {element,move,allowed,left:0,top:0,width,height};
  }

  private gridTarget(drag:Drag,element:HTMLElement,target:Inventory,requireFit:boolean) {
    const box=element.getBoundingClientRect(),unitX=box.width/target.columns,unitY=box.height/target.rows;
    const cx=(drag.px-box.left)/unitX,cy=(drag.py-box.top)/unitY;
    const mergeCell={x:Math.floor(cx),y:Math.floor(cy)};
    const accepts=(target.type!=='overflow'||drag.source===target) && acceptsInventoryItem(target,drag.item);
    const merge=accepts && !drag.source.slotTarget && !target.slotTarget && targetedStack(target,drag.item,mergeCell.x,mergeCell.y);
    const canDrop=(position:Placement)=>drag.source.slotTarget || target.slotTarget
      ? this.checkSpecial({source:drag.source,item:drag.item,target,position,mergeCell})
      : accepts && canPlaceItem(target,drag.item,position.x,position.y,position.rotation,drag.source===target ? drag.item.key : undefined);
    const {width,height}=footprint(drag.item,drag.rotation);
    const origin={x:0,y:0,rotation:drag.rotation};
    const {position,allowed}=target.slotTarget || merge || (target.columns===width && target.rows===height)
      ? {position:origin,allowed:Boolean(merge)||canDrop(origin)}
      : snapPosition(cx-drag.anchorX,cy-drag.anchorY,drag.rotation,canDrop);
    if (requireFit&&!allowed) return;
    const move={source:drag.source,item:drag.item,target,position,mergeCell};
    if (target.slotTarget) return {element,move,allowed,left:0,top:0,width:box.width,height:box.height};
    const x=merge ? merge.x! : position.x,y=merge ? merge.y! : position.y;
    const area=merge ? footprint(merge) : {width,height};
    const inset=this.insetOf(element);
    return {element,move,allowed,left:x*unitX+inset,top:y*unitY+inset,width:area.width*unitX-inset*2,height:area.height*unitY-inset*2};
  }

  /* 高亮框与物品共用同一套边缘内缩，所以它的边界始终贴着物品视觉矩形，
     不会因为内缩而让格子在拖拽中抖动。 */
  private insetOf(element:HTMLElement) {
    const value=parseFloat(getComputedStyle(element).getPropertyValue('--inventory-part-inset'));
    return Number.isFinite(value) ? value : 2;
  }

  private draw() {
    const drag=this.drag;
    if (!drag) return;
    if (!drag.tile.isConnected) {this.cancel();return;}
    const size=footprint(drag.item,drag.rotation);
    const {unit}=drag;
    this.ghost.dataset.rotated=String(drag.rotation===90);
    this.ghost.style.setProperty('--icon-cols',String(size.width));
    this.ghost.style.setProperty('--icon-rows',String(size.height));
    this.ghost.style.setProperty('--inventory-cell',`${unit}px`);
    Object.assign(this.ghost.style,{
      left:`${drag.px-drag.anchorX*unit}px`,top:`${drag.py-drag.anchorY*unit}px`,
      width:`${size.width*unit}px`,height:`${size.height*unit}px`,
    });
    const hit=this.target(drag);
    this.highlight.hidden=!hit;
    if (!hit) return;
    hit.element.append(this.highlight);
    this.highlight.classList.toggle('valid',hit.allowed);
    this.highlight.classList.toggle('attachment-drop','weaponKey' in hit.move);
    const {left,top,width,height}=hit;
    Object.assign(this.highlight.style,{left:`${left}px`,top:`${top}px`,width:`${width}px`,height:`${height}px`});
  }

  private up=(event:PointerEvent)=>{
    const drag=this.drag;
    if (!drag || event.pointerId!==drag.pointer) return;
    drag.px=event.clientX;drag.py=event.clientY;
    const hit=drag.active && drag.tile.isConnected ? this.target(drag) : undefined;
    this.cancel();
    if (!hit) return;
    if (hit.allowed) this.commit(hit.move);
    else this.onRejected(hit.move);
  };

  cancel() {
    window.clearTimeout(this.timer);
    cancelAnimationFrame(this.scrollFrame);
    const drag=this.drag;
    this.drag=undefined;
    if (drag?.active) {
      drag.tile.classList.remove('inventory-origin');
      this.suppressClick=true;
      window.setTimeout(()=>{this.suppressClick=false;},0);
    }
    this.ghost.remove();
    this.highlight.remove();
  }

  dispose() { this.cancel();this.controller.abort(); }
}
