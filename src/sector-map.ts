
import { bounds, buildings, centralPlaza, exits, highValueBuildings, pads, reservedExits, roads, starts, towers, zones } from './sector.ts';
import { stationCover, stationMeshFences, stationTerrain } from './sector-authored.ts';
import { connectorPaving } from './sector-connectors.ts';
import { industrialAreas, industrialGround } from './sector-industrial.ts';
import { campusGround, campusPlaza } from './sector-campus.ts';
import type { GroundArea } from './sector-ground.ts';
import type { Point } from './sector.ts';
import { briefingProjection } from './map-frame.ts';

export function drawSectorMap(canvas:HTMLCanvasElement,player?:Point,heading=0) {
  const ctx=canvas.getContext('2d')!;
  const {width:w,height:h}=canvas,pad=31;
  const compact=canvas.dataset.map==='compact';
  const preview=compact?briefingProjection(canvas,{minX:-bounds,maxX:bounds,minZ:-bounds,maxZ:bounds}):undefined;
  const scale=preview?.scale??(Math.min(w,h)-2*pad)/(bounds*2);
  const x=preview?.x??((world:number)=>w/2+world*scale);
  const z=preview?.z??((world:number)=>h/2+world*scale);
  const fill=(r:Point & {w:number;d:number},color:string)=>{
    ctx.fillStyle=color;
    ctx.fillRect(x(r.x-r.w/2),z(r.z-r.d/2),r.w*scale,r.d*scale);
  };
  const fillGround=(area:GroundArea,color:string)=>{
    const left=Math.round(x(area.x1)),top=Math.round(z(area.z1));
    ctx.fillStyle=color;
    ctx.fillRect(left,top,Math.round(x(area.x2))-left,Math.round(z(area.z2))-top);
  };
  const label=(text:string,px:number,py:number,color:string,align:CanvasTextAlign='center',size=14)=>{
    ctx.font='600 '+size+'px system-ui';
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;
    ctx.fillText(text,px,py);
  };
  ctx.fillStyle='#192521';ctx.fillRect(0,0,w,h);
  ctx.lineWidth=1;
  for (const zone of zones) {
    const color='#'+zone.color.toString(16).padStart(6,'0');
    fill(zone,color+'42');
    ctx.strokeStyle=color;
    ctx.setLineDash([5,4]);
    ctx.strokeRect(x(zone.x-zone.w/2),z(zone.z-zone.d/2),zone.w*scale,zone.d*scale);
    ctx.setLineDash([]);
  }
  ctx.strokeStyle='#3b4a42';
  for (let offset=-bounds;offset<=bounds;offset+=25) {
    ctx.beginPath();ctx.moveTo(x(offset),z(-bounds));ctx.lineTo(x(offset),z(bounds));ctx.stroke();
    ctx.beginPath();ctx.moveTo(x(-bounds),z(offset));ctx.lineTo(x(bounds),z(offset));ctx.stroke();
  }
  for (const pad of pads) fill(pad,pad.kind==='walk'?'#596958':'#566156');
  for (const patch of connectorPaving) fill(patch,patch.surface==='walk'?'#65786a':patch.surface==='grass'?'#465842':patch.surface==='dirt'?'#53584c':'#59655a');
  for (const road of roads) fill(road,road.kind==='main'?'#657063':road.kind==='spur'?'#505e54':'#414f46');
  const industrialColors={grass:'#39463a',asphalt:'#515c53',concrete:'#6f7161',gravel:'#716851'};
  for (const patch of industrialGround) fillGround(patch,industrialColors[patch.surface]);
  const campusColors={grass:'#3e4e41',asphalt:'#566259',concrete:'#767a6b',pavers:'#828274'};
  for (const patch of campusGround) fillGround(patch,campusColors[patch.surface]);
  fill(centralPlaza,'#7a8271');
  ctx.strokeStyle='#899082';
  ctx.strokeRect(x(-bounds),z(-bounds),bounds*2*scale,bounds*2*scale);
  for (const cover of stationCover) fill(cover,'#818574');
  for (const fence of stationTerrain.filter(solid=>solid.fence))
    fill({...fence,w:Math.max(fence.w,.7),d:Math.max(fence.d,.7)},'#8d987e');
  for (const fence of stationMeshFences)
    fill({...fence,w:Math.max(fence.w,.65),d:Math.max(fence.d,.65)},'#a1aaa0');
  for (const b of buildings) {
    fill(b,b.floors?'#6a796a':'#526458');
    ctx.strokeStyle=b.floors?'#bfba94':'#889685';
    ctx.strokeRect(x(b.x-b.w/2),z(b.z-b.d/2),b.w*scale,b.d*scale);
    if (b.w>=20 || !compact) {
      const font=Math.min(compact?20:15,Math.max(10,(b.w*scale-4)/b.short.length));
      label(b.short,x(b.x),z(b.z),b.floors?'#f3e8ca':'#dce3cd','center',font);
    }
    if (highValueBuildings.some(id=>id===b.id)) label('★',x(b.x+b.w/2)-7,z(b.z-b.d/2)+8,'#ffd290','center',13);
  }
  for (const zone of zones) {
    const px=x(zone.x-zone.w/2)+5,py=z(zone.z+zone.d/2)-10,size=compact?15:14;
    ctx.font='600 '+size+'px system-ui';
    ctx.fillStyle='#202e26';
    ctx.fillRect(px-2,py-size/2,ctx.measureText(zone.name).width+4,size);
    label(zone.name,px,py,'#c6ccc0','left',size);
  }
  if (!compact) for (const area of industrialAreas)
    label(area.label,x(area.labelX),z(area.labelZ),'#eee6cd','center',10);
  if (!compact) label(campusPlaza.label,x(campusPlaza.x),z(campusPlaza.z),'#eee6cd','center',10);
  label('中央广场',x(0),z(-21),'#e9ebd3','center',13);
  for (const tower of towers) {
    const tx=x(tower.x),tz=z(tower.z),radius=tower.scale>1?8:5;
    ctx.strokeStyle='#e5bf79';ctx.beginPath();ctx.moveTo(tx,tz-radius);ctx.lineTo(tx-radius,tz+radius);
    ctx.lineTo(tx+radius,tz+radius);ctx.closePath();ctx.stroke();
  }
  if (compact) return;
  label('主发射塔',x(towers[0].x),z(towers[0].z)+19,'#e5bf79');
  for (const exit of [...exits,...reservedExits]) {
    const available='radius'in exit,px=x(exit.x),py=z(exit.z);
    const color=available?'#b9e3ad':'#a5b1a2';
    ctx.strokeStyle=color;ctx.lineWidth=1.6;
    ctx.setLineDash(available?[]:[3,3]);
    ctx.beginPath();ctx.arc(px,py,9,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    label(exit.id,px,py+1,color);
    label(exit.name,px+(exit.x>0?-13:13),py,color,exit.x>0?'right':'left',13);
  }
  for (const start of starts) {
    const px=x(start.x),py=z(start.z);
    ctx.fillStyle='#e2ba76';ctx.fillRect(px-3,py-3,6,6);
    label(start.id,px+(start.id==='S03'?-9:9),py-10,'#f2c981',start.id==='S03'?'right':'left',13);
  }
  label('北 ↑',x(bounds)-2,16,'#dce5d0','right',18);
  ctx.fillStyle='#aeb7a5';ctx.fillRect(x(-bounds),h-19,50*scale,2);
  label('50 m',x(-bounds)+50*scale+5,h-17,'#aeb7a5','left',12);
  if (player) {
    ctx.save();ctx.translate(x(player.x),z(player.z));ctx.rotate(heading);
    ctx.fillStyle='#f9c475';ctx.strokeStyle='#1a211c';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(6,6);ctx.lineTo(-6,6);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.restore();
  }
}
