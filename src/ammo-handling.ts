import { items } from './data.ts';
import type { WeaponId } from './data.ts';
import { ammunition, caliberMatches } from './ballistics-data.ts';
import type { AmmoId } from './ballistics-data.ts';
import { loadedAmmo, setAmmo } from './ballistics.ts';
import type { AmmoRun } from './ballistics.ts';
import { ammoRunStack, insert, takeAmmo } from './inventory.ts';
import type { Stack } from './inventory.ts';
import { gridOf, registerInventory } from './grid-inventory.ts';
import { effectiveWeapon } from './weapon-stats.ts';

function takeFromGrids(grids:readonly Stack[][],id:AmmoId,amount:number) {
  const runs:AmmoRun[]=[];
  let remaining=amount;
  for (const grid of grids) {
    for (const run of takeAmmo(grid,id,remaining)) {
      runs.push(run);
      remaining-=run.count;
    }
    if (!remaining) break;
  }
  return {runs,remaining};
}

export function fillFromReserve(gun:Stack,base:AmmoId,grids:readonly Stack[][],needed:number,priority?:AmmoId) {
  if (needed<=0) return;
  const available=ammoChoices(grids,base);
  const preferred=priority??base;
  const ordered=available.sort((a,b)=>Number(b.id===preferred)-Number(a.id===preferred));
  const added:AmmoRun[]=[];
  for (const {id} of ordered) {
    const {runs,remaining}=takeFromGrids(grids,id,needed);
    added.unshift(...runs.reverse());
    needed=remaining;
    if (!needed) break;
  }
  if (!added.length) return;
  const previous=loadedAmmo(gun,base);
  // Single-round actions can continue with another grade after the preferred stack runs out.
  let insertAt=previous.length;
  if (priority&&added.every(run=>run.id!==priority)) {
    while (insertAt>0&&previous[insertAt-1].id===priority) insertAt--;
  }
  setAmmo(gun,[...previous.slice(0,insertAt),...added,...previous.slice(insertAt)]);
}

export function ammoChoices(grids:readonly Stack[][],base:AmmoId,runs:readonly AmmoRun[]=[]) {
  const counts=new Map<AmmoId,{id:AmmoId;reserve:number;loaded:number}>();
  const get=(id:AmmoId)=>{
    let row=counts.get(id);
    if (!row) counts.set(id,row={id,reserve:0,loaded:0});
    return row;
  };
  for (const grid of grids) for (const item of grid)
    if (caliberMatches(base,item.id)&&!gridOf(grid)?.locked?.(item)) get(item.id).reserve+=item.qty;
  for (const run of runs) get(run.id).loaded+=run.count;
  return [...counts.values()].sort((a,b)=>ammunition[b.id].tier-ammunition[a.id].tier||b.reserve-a.reserve);
}

type AmmoAction={type:'unload'}|{type:'fill';ammo:AmmoId};
export function changeGunAmmo(gun:Stack,action:AmmoAction,sources:readonly Stack[][],returns:readonly Stack[][]) {
  if (items[gun.id].kind!=='weapon') return {ok:false,reason:'请选择枪械'} as const;
  const {ammo:base,capacity}=effectiveWeapon(gun.id as WeaponId,gun.attachments);
  const snapshot={...gun},runs=loadedAmmo(snapshot,base),count=snapshot.rounds??0;
  const selected=action.type==='fill'?action.ammo:undefined;
  const pure=selected!==undefined&&runs.every(run=>run.id===selected);
  const need=pure?capacity-count:capacity;
  if (selected) {
    if (!caliberMatches(base,selected)) return {ok:false,reason:'只能装填同口径弹药'} as const;
    if (count>=capacity) return {ok:false,reason:'已装满，请先退弹'} as const;
    const choice=ammoChoices(sources,base,runs).find(row=>row.id===selected);
    const available=(choice?.reserve??0)+(pure?0:choice?.loaded??0);
    if (available<need) return {ok:false,reason:`需 ${need} 发才能装满，目前只有 ${available} 发`} as const;
  } else if (!count) return {ok:false,reason:'枪内没有弹药'} as const;

  const copies=new Map([...new Set([...sources,...returns])].map(original=>{
    const copy=original.map(item=>({...item})),grid=gridOf(original);
    if (grid) {
      const next=registerInventory(copy,grid.type,grid.inventoryId,grid.accepts);
      next.columns=grid.columns;next.rows=grid.rows;
      if (grid.locked) {
        const locked=new Set(original.filter(grid.locked).map(item=>item.key));
        next.locked=item=>locked.has(item.key);
      }
    }
    return [original,copy];
  }));
  if (!pure) {
    for (const run of runs) {
      let left=run.count;
      for (const grid of returns) {
        if (!left) break;
        left-=insert(copies.get(grid)!,ammoRunStack({...run,count:left}));
      }
      if (left) return {ok:false,reason:'库存空间不足，无法退弹'} as const;
    }
  }
  const taken=selected?takeFromGrids([...copies.values()],selected,need):{runs:[],remaining:0};
  if (taken.remaining) return {ok:false,reason:'备弹不足，装弹已取消'} as const;
  for (const [original,copy] of copies) {
    const current=new Map(original.map(item=>[item.key,item]));
    original.splice(0,original.length,...copy.map(item=>{
      const old=current.get(item.key);
      if (!old) return item;
      old.qty=item.qty;
      return old;
    }));
  }
  setAmmo(gun,pure?[...runs,...taken.runs.reverse()]:taken.runs.reverse());
  if (selected) gun.preferredAmmo=selected;
  return {ok:true,count:selected?need:count} as const;
}
