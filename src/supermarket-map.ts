import { corridors, departments, marketBounds, marketDistance, marketExits, marketFixtures, marketStarts, marketWalls,
  rooms, warehouse, warehouseDoor, warehouseZones } from './supermarket.ts';
import type { Point } from './sector.ts';
import type { ExitState } from './market-extraction.ts';
import { briefingProjection } from './map-frame.ts';

export function drawMarketMap(canvas:HTMLCanvasElement,player?:Point,heading=0,status:readonly ExitState[]=[]) {
  const {minX,maxX,minZ,maxZ}=marketBounds, width=maxX-minX,depth=maxZ-minZ;
  const ctx=canvas.getContext('2d')!,w=canvas.width,h=canvas.height;
  const preview=canvas.dataset.map==='compact'?briefingProjection(canvas,marketBounds):undefined;
  const s=preview?.scale??Math.min((w-56)/width,(h-80)/depth);
  const x=preview?.x??((v:number)=>w/2+(v-(minX+maxX)/2)*s);
  const z=preview?.z??((v:number)=>h/2+(v-(minZ+maxZ)/2)*s);
  const label=(name:string,px:number,pz:number,color='#f0e9cf',size=13)=>{
    ctx.fillStyle=color;ctx.font=`600 ${size}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(name,x(px),z(pz));
  };
  ctx.fillStyle='#192521';ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#35443b';ctx.fillRect(x(minX),z(minZ),width*s,depth*s);
  for (const a of [warehouse,...warehouseZones,...rooms,...corridors,...departments]) {
    ctx.fillStyle='#'+a.color.toString(16);
    ctx.globalAlpha=.46;
    ctx.fillRect(x(a.x1),z(a.z1),(a.x2-a.x1)*s,(a.z2-a.z1)*s);
    ctx.globalAlpha=1;
  }
  for (const wall of marketWalls.filter(wall=>wall.y===0)) {
    ctx.fillStyle='#b2bcad';
    ctx.fillRect(x(wall.x-wall.w/2),z(wall.z-wall.d/2),Math.max(1.5,wall.w*s),Math.max(1.5,wall.d*s));
  }
  for (const f of marketFixtures) {
    ctx.fillStyle=f.style==='glass'?'#91b8bf':'#a3a58b';
    ctx.fillRect(x(f.x-f.w/2),z(f.z-f.d/2),f.w*s,f.d*s);
  }
  ctx.strokeStyle='#e2bf80';ctx.lineWidth=2;
  for (const side of [-1,1]) {
    const end=x(side*warehouseDoor.width/2);
    ctx.beginPath();ctx.moveTo(end,z(warehouseDoor.z-.52));ctx.lineTo(end,z(warehouseDoor.z+.52));ctx.stroke();
  }
  ctx.save();ctx.setLineDash([5,5]);ctx.globalAlpha=.6;ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(x(0),z(marketDistance(-30)));ctx.lineTo(x(0),z(marketDistance(-10)));ctx.stroke();ctx.restore();
  for (const r of [...rooms,...departments]) {
    if (!preview||(r.x2-r.x1)*s>=r.name.length*12) label(r.name,(r.x1+r.x2)/2,r.z1+marketDistance(.9));
  }
  label(warehouse.name,0,marketDistance(-37),'#f0e9cf',16);
  for (const zone of warehouseZones) label(zone.name,(zone.x1+zone.x2)/2,zone.z1+marketDistance(.9),'#f0e9cf',12);
  label('仓储主通道',0,marketDistance(-31),'#ddd9af',12);
  if (preview) return;
  label('南北连接通道',0,marketDistance(-16),'#ddd9af',11);
  label('北侧补货连廊',marketDistance(-8),marketDistance(-10.15),'#ddd9af',12);
  label(`丰裕超市 · ${width} × ${depth} m`,minX+marketDistance(11),minZ-marketDistance(2.55),'#e8e1c5',14);
  label('北 ↑',maxX-marketDistance(2),minZ-marketDistance(2.55),'#e8e1c5');
  for (const start of marketStarts) label('▲ '+start.id,start.x+.7,start.z,'#ffd49b',12);
  for (const [i,site] of marketExits.entries()) {
    const tint=status[i]==='OPEN'?'#a4dfa1':status[i]==='READY'||status[i]==='OPENING'?'#ffd089':'#d5c6a6';
    label(site.id+' · '+site.name,site.x,site.z+marketDistance(site.id==='A'?-2.1:2.1),tint);
    label('◇ '+site.id,site.control.x+(site.id==='A'?1:-1),site.control.z,tint,11);
  }
  if (player) {
    ctx.save();
    ctx.translate(x(player.x),z(player.z));ctx.rotate(heading);
    ctx.fillStyle='#fff2bb';ctx.beginPath();ctx.moveTo(0,-9);ctx.lineTo(5,5);ctx.lineTo(-5,5);ctx.fill();
    ctx.restore();
  }
}
