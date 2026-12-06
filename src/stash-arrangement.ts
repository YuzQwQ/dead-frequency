import { items } from './data.ts';
import { canPlaceItem, footprint } from './grid-inventory.ts';
import type { Inventory, Rotation } from './grid-inventory.ts';
import type { Stack } from './inventory.ts';

export type StashPosition={key:string;x:number;y:number;rotation?:Rotation};
type Score={bottomRows:number;largestEmpty:number};
export type StashArrangement={snapshot:string;before:StashPosition[];after:StashPosition[];moved:number};

export const stashSnapshot=(grid:Inventory)=>JSON.stringify([grid.inventoryId,grid.columns,grid.rows,grid.items]);

function orderedItems(entries:Stack[]) {
  const compare=(a:string,b:string)=>a<b?-1:a>b?1:0;
  return [...entries].sort((a,b)=>{
    const left=items[a.id],right=items[b.id];
    return right.width*right.height-left.width*left.height ||
      Math.max(right.width,right.height)-Math.max(left.width,left.height) || compare(left.cat,right.cat) || compare(a.key,b.key);
  });
}

function bestPosition(grid:Inventory,item:Stack):StashPosition|undefined {
  const rotation=item.rotation??0;
  const {width,height}=footprint(item,rotation);
  const rotations:Rotation[]=items[item.id].rotatable&&width!==height?[rotation,rotation===0?90:0]:[rotation];
  let best:StashPosition|undefined,bestBottom=Infinity;
  for (const facing of rotations) {
    const size=footprint(item,facing);
    for (let y=0;y+size.height<=grid.rows&&y+size.height<=bestBottom;y++) {
      for (let x=0;x+size.width<=grid.columns;x++) {
        if (!canPlaceItem(grid,item,x,y,facing)) continue;
        const bottom=y+size.height;
        if (!best||bottom<bestBottom||bottom===bestBottom&&x<best.x) {
          best={key:item.key,x,y,rotation:facing===rotation?item.rotation:facing};
          bestBottom=bottom;
        }
        break;
      }
    }
  }
  return best;
}

function score(grid:Inventory):Score {
  const occupied=Array.from({length:grid.rows},()=>Array<boolean>(grid.columns).fill(false));
  let bottom=0;
  for (const item of grid.items) {
    const {width,height}=footprint(item),x=item.x!,y=item.y!;
    bottom=Math.max(bottom,y+height);
    for (let row=y;row<y+height;row++) occupied[row].fill(true,x,x+width);
  }
  let largestEmpty=0;
  for (let top=0;top<grid.rows;top++) {
    const open=Array<boolean>(grid.columns).fill(true);
    for (let row=top;row<grid.rows;row++) {
      let width=0;
      for (let x=0;x<grid.columns;x++) {
        open[x]=open[x]&&!occupied[row][x];
        width=open[x]?width+1:0;
        largestEmpty=Math.max(largestEmpty,width*(row-top+1));
      }
    }
  }
  return {bottomRows:grid.rows-bottom,largestEmpty};
}

function validateLayout(grid:Inventory,positions:readonly StashPosition[]) {
  if (grid.type!=='stash'||positions.length!==grid.items.length) return;
  const byKey=new Map(positions.map(position=>[position.key,position]));
  if (byKey.size!==grid.items.length) return;
  const layout:Inventory={...grid,items:[]};
  for (const item of grid.items) {
    const position=byKey.get(item.key);
    if (!position||!canPlaceItem(layout,item,position.x,position.y,position.rotation??0)) return;
    const {x,y,rotation}=position;
    layout.items.push({...item,x,y,rotation});
    byKey.delete(item.key);
  }
  return layout;
}

export function compactStash(grid:Inventory):StashArrangement|undefined {
  const before=grid.items.map(item=>({key:item.key,x:item.x!,y:item.y!,rotation:item.rotation}));
  if (!validateLayout(grid,before)) return;
  const arranged:Inventory={...grid,items:[]};
  const after:StashPosition[]=[];
  for (const item of orderedItems(grid.items)) {
    const position=bestPosition(arranged,item);
    if (!position) return;
    const {x,y,rotation}=position;
    arranged.items.push({...item,x,y,rotation});
    after.push(position);
  }
  const old=score(grid),next=score(arranged);
  if (next.bottomRows<old.bottomRows||next.bottomRows===old.bottomRows&&next.largestEmpty<=old.largestEmpty) return;
  const oldPositions=new Map(before.map(position=>[position.key,position]));
  const moved=after.filter(position=>{
    const origin=oldPositions.get(position.key)!;
    return origin.x!==position.x||origin.y!==position.y||(origin.rotation??0)!==(position.rotation??0);
  }).length;
  return {snapshot:stashSnapshot(grid),before,after,moved};
}

export function applyStashLayout(grid:Inventory,expected:string,positions:readonly StashPosition[]) {
  if (stashSnapshot(grid)!==expected) return false;
  const validated=validateLayout(grid,positions);
  if (!validated) return false;
  grid.items.forEach((item,index)=>{
    const {x,y,rotation}=validated.items[index];
    item.x=x;item.y=y;
    if (rotation===undefined) delete item.rotation;
    else item.rotation=rotation;
  });
  return true;
}
