import layoutData from '../assets/maps/hideout-graybox.json' with {type:'json'};
import { readLayout } from './map-layout.ts';
import { MapViewport } from './tools/map-viewport.ts';
import { facilityIds } from './hideout-facilities.ts';
import type { FacilityId } from './hideout-facilities.ts';

const layout=readLayout(layoutData);
const rooms=facilityIds.map(id=>({id,floor:layout.placements.find(part=>part.id===`floor-${id}`)!}));

export class HideoutInterior {
  private readonly dialog=document.createElement('dialog');
  private viewport?:MapViewport;

  constructor(select:(id:FacilityId)=>void) {
    const dialog=this.dialog;
    dialog.className='hideout-interior';
    dialog.setAttribute('aria-label','藏身处室内');
    dialog.innerHTML=`<header><h2>藏身处室内</h2><button type="button" data-hideout-return>返回总览</button></header>
      <div class="interior-viewport"></div><footer><span>WASD 行走 · E 查看当前房间 · Esc 释放鼠标</span>
      <span data-interior-status role="status"></span><button type="button" data-interior-walk>步行探索</button></footer>`;
    document.body.append(dialog);
    try {
      dialog.showModal();
      const status=dialog.querySelector<HTMLElement>('[data-interior-status]')!;
      const viewport=new MapViewport(dialog.querySelector<HTMLElement>('.interior-viewport')!,()=>{},()=>{},()=>{},text=>{status.textContent=text;});
      this.viewport=viewport;
      viewport.setReference('blank');
      viewport.sync(layout.placements);
      viewport.setWalkEntry({x:-10.5,z:.15,heading:-Math.PI/2,bounds:{minX:-12.67,maxX:11.05,minZ:-8.39,maxZ:9.9,cell:1}});
      dialog.querySelector('[data-hideout-return]')!.addEventListener('click',()=>dialog.close());
      dialog.querySelector('[data-interior-walk]')!.addEventListener('click',()=>viewport.startWalking());
      dialog.addEventListener('keydown',event=>{
        if (event.code!=='KeyE'||event.repeat) return;
        const player=viewport.walkingPosition;
        if (!player) return;
        const room=rooms.find(({floor})=>Math.abs(player.x-floor.position[0])<floor.scale[0]/2&&
          Math.abs(player.z-floor.position[2])<floor.scale[2]/2);
        if (!room) {status.textContent='进入设施房间后按 E';return;}
        dialog.close();select(room.id);
      });
      dialog.addEventListener('close',()=>this.dispose(),{once:true});
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  get open() {return this.dialog.open;}
  get position() {
    const point=this.viewport?.walkingPosition;
    return point&&{x:point.x,z:point.z};
  }

  dispose() {
    this.viewport?.dispose();
    this.viewport=undefined;
    if (this.dialog.open) this.dialog.close();
    this.dialog.remove();
  }
}
