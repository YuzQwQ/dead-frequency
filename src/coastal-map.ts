import {
  coastalBounds, coastalBuildings, coastalDistricts, coastalExits, coastalQuays, coastalRoads,
  coastalShoreline, coastalStarts, coastalTransfers,
} from './coastal-layout.ts';
import type { Point } from './sector.ts';
import { briefingProjection } from './map-frame.ts';

const chrome='#172421';
const coast='#31535c';
const regularExit='#afd7ae';
const closedExit='#b6bdb6';
const transfer='#93d7e7';
const tint=(color:number)=>'#'+color.toString(16).padStart(6,'0');

export function drawCoastalMap(canvas:HTMLCanvasElement,player?:Point,heading=0,available?:ReadonlySet<string>) {
  const ctx=canvas.getContext('2d');
  if (!ctx) return;
  const {minX,maxX,minZ,maxZ}=coastalBounds;
  const {width,height}=canvas;
  const extentX=maxX-minX,extentZ=maxZ-minZ;
  const preview=canvas.dataset.map==='compact'?briefingProjection(canvas,coastalBounds):undefined;
  const scale=preview?.scale??Math.min((width-64)/extentX,(height-96)/extentZ);
  const x=preview?.x??((value:number)=>width/2+(value-(minX+maxX)/2)*scale);
  const z=preview?.z??((value:number)=>height/2+(value-(minZ+maxZ)/2)*scale);
  const left=x(minX),right=x(maxX),top=z(minZ),bottom=z(maxZ);
  const trace=(points:readonly Point[])=>{
    ctx.beginPath();
    for (const [index,p] of points.entries()) {
      if (index) ctx.lineTo(x(p.x),z(p.z));
      else ctx.moveTo(x(p.x),z(p.z));
    }
  };
  const text=(value:string,px:number,py:number,color:string,size=17,align:CanvasTextAlign='center',maxWidth?:number)=>{
    ctx.font=`650 ${size}px system-ui`;
    ctx.textAlign=align;
    ctx.textBaseline='middle';
    ctx.fillStyle=color;
    if (maxWidth===undefined) ctx.fillText(value,px,py);
    else ctx.fillText(value,px,py,maxWidth);
  };
  const rect=({x:px,z:pz,w,d}:Point&{w:number;d:number})=>
    ctx.fillRect(x(px-w/2),z(pz-d/2),w*scale,d*scale);

  ctx.fillStyle=preview?'#192521':chrome;
  ctx.fillRect(0,0,width,height);
  ctx.fillStyle=coast;
  ctx.fillRect(left,top,right-left,(preview?bottom:height)-top);
  const land=[
    {x:minX,z:minZ},{x:maxX,z:minZ},
    ...[...coastalShoreline].reverse(),
  ];
  trace(land);
  ctx.closePath();
  ctx.fillStyle='#36483d';
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (const area of coastalDistricts) {
    ctx.fillStyle=tint(area.color)+'65';
    rect(area);
    ctx.strokeStyle=tint(area.color);
    ctx.lineWidth=1;
    ctx.setLineDash([5,5]);
    ctx.strokeRect(x(area.x-area.w/2),z(area.z-area.d/2),area.w*scale,area.d*scale);
  }
  ctx.setLineDash([]);
  ctx.restore();
  ctx.strokeStyle='#8da497';
  ctx.lineWidth=2;
  trace(coastalShoreline);
  ctx.stroke();

  for (const quay of coastalQuays) {
    ctx.fillStyle=tint(quay.color);
    rect(quay);
  }
  const roadColors={main:'#8e9784',spur:'#748573',walk:'#6e8473',coast:'#759089'};
  ctx.lineCap='round';
  ctx.lineJoin='round';
  for (const kind of ['walk','coast','spur','main'] as const) for (const road of coastalRoads) {
    if (road.kind!==kind) continue;
    trace(road.points);
    ctx.strokeStyle=roadColors[kind];
    ctx.lineWidth=road.width*scale;
    ctx.stroke();
    if (road.kind==='main') {
      ctx.strokeStyle='#ded5a9';
      ctx.lineWidth=1.7;
      ctx.setLineDash([8,7]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  for (const building of coastalBuildings) {
    ctx.fillStyle=building.sealed?'#5e6e63':tint(building.tint);
    rect(building);
    ctx.strokeStyle=building.sealed?'#9baba085':'#c7d5ba';
    ctx.lineWidth=1;
    ctx.strokeRect(x(building.x-building.w/2),z(building.z-building.d/2),building.w*scale,building.d*scale);
    if (!building.sealed && building.w>=20 && building.d>=13) {
      text(building.short,x(building.x),z(building.z),'#10201c',14,'center',building.w*scale-5);
    }
  }
  ctx.strokeStyle='#a0b6a7';
  ctx.lineWidth=1.2;
  ctx.strokeRect(left,top,right-left,bottom-top);

  for (const area of coastalDistricts) {
    const labelZ=area.z<0?top-16:bottom+16;
    text(area.name,x(area.x),labelZ,'#e0e8d9',17);
  }
  if (preview) return;
  text('北 ↑',right,15,'#f1e8cd',18,'right');
  text('近海',left+32,bottom+34,'#b8d3d7',16,'left');
  text(`${extentX} × ${extentZ} m`,right,bottom+34,'#d6e1cd',16,'right');
  ctx.strokeStyle='#cfdfcc';
  ctx.beginPath();ctx.moveTo(left+116,bottom+34);ctx.lineTo(left+116+50*scale,bottom+34);ctx.stroke();
  text('50 m',left+122+50*scale,bottom+34,'#d6e1cd',14,'left');

  const knockout='#162724';
  for (const p of coastalStarts) {
    const px=x(p.x),py=z(p.z);
    ctx.fillStyle='#ebbc73';
    ctx.beginPath();
    ctx.moveTo(px,py-5);
    ctx.lineTo(px+5,py+4);
    ctx.lineTo(px-5,py+4);
    ctx.closePath();
    ctx.fill();
    text(p.id,px+(p.x>maxX-25?-8:8),py,'#f6d398',14,p.x>maxX-25?'right':'left');
  }
  for (const p of coastalExits) {
    const px=x(p.x),py=z(p.z),enabled=!available||available.has(p.id);
    ctx.fillStyle=knockout;
    ctx.strokeStyle=enabled?regularExit:closedExit;
    ctx.lineWidth=2;
    ctx.setLineDash(enabled?[]:[3,3]);
    ctx.beginPath();ctx.arc(px,py,8,0,2*Math.PI);ctx.fill();ctx.stroke();
    ctx.setLineDash([]);
    const west=p.x<=minX+29,east=p.x>=maxX-29;
    text(p.id,west?left-12:east?right+12:px,py+(west||east?0:19),
      enabled?regularExit:closedExit,14,west?'right':east?'left':'center');
  }
  for (const p of coastalTransfers) {
    const px=x(p.x),py=z(p.z);
    ctx.fillStyle=knockout;
    ctx.strokeStyle=transfer;
    ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(px,py-8);ctx.lineTo(px+8,py);ctx.lineTo(px,py+8);ctx.lineTo(px-8,py);ctx.closePath();
    ctx.fill();ctx.stroke();
    text(p.targetMapId==='supermarket'?'丰裕超市':'07 号转播站',px,11,transfer,16);
  }
  if (player) {
    ctx.save();ctx.translate(x(player.x),z(player.z));ctx.rotate(heading);
    ctx.fillStyle='#fff0bc';ctx.strokeStyle=knockout;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(6,6);ctx.lineTo(-6,6);ctx.closePath();ctx.stroke();ctx.fill();
    ctx.restore();
  }
}
