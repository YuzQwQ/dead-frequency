import { raidMaps } from './raid-maps.ts';
import type { MapId } from './raid-maps.ts';
import type { Point } from './sector.ts';
import { reservedExits } from './sector.ts';
import { coastalTransfers } from './coastal-layout.ts';
import { drawSectorMap } from './sector-map.ts';
import { drawMarketMap } from './supermarket-map.ts';
import { drawCoastalMap } from './coastal-map.ts';
import { briefingMapSize, briefingProjection } from './map-frame.ts';

const extraLegend:Record<MapId,string>={
  sector07:'<span><i class="swatch exit closed"></i>预留出口</span><span><i class="map-star">★</i>高价值区</span>',
  supermarket:'<span><i class="swatch transfer"></i>撤离控制台</span>',
  coastal_highway:'<span><i class="swatch transfer"></i>预留转移点</span>',
};

export function briefingMap(id:MapId,elementId?:string) {
  const {name,nav}=raidMaps[id];
  return `<aside class="brief-map"${elementId?` id="${elementId}"`:''} aria-label="地图总览">
    <header class="map-title"><h2>${name}</h2><span>${nav.maxX-nav.minX} × ${nav.maxZ-nav.minZ} m <b>↑ 北</b></span></header>
    <canvas class="sector-map briefing-map-canvas" data-map="compact" width="${briefingMapSize.width}" height="${briefingMapSize.height}" aria-label="${name}导航图"></canvas>
    <div class="map-key" aria-label="地图图例"><span><i class="swatch brief-entry"></i>候选出生点</span><span><i class="swatch exit"></i>撤离点</span>${extraLegend[id]}</div>
  </aside>`;
}

type Marker='entry'|'exit'|'reserved'|'waypoint';
const markerColor:Record<Marker,string>={entry:'#f0bb70',exit:'#b2e0a6',reserved:'#adb7ae',waypoint:'#93d7e7'};

export function drawBriefingMap(canvas:HTMLCanvasElement,id:MapId) {
  if (id==='supermarket') drawMarketMap(canvas);
  else if (id==='coastal_highway') drawCoastalMap(canvas);
  else drawSectorMap(canvas);

  const ctx=canvas.getContext('2d');
  if (!ctx) return;
  const {width,height}=canvas;
  const map=raidMaps[id],{minX,maxX}=map.nav;
  const {x,z,scale}=briefingProjection(canvas,map.nav);
  ctx.save();
  ctx.font='650 15px system-ui';ctx.textBaseline='middle';ctx.lineJoin='round';
  const marker=(position:Point,label:string,kind:Marker,labelOffsetY=0)=>{
    const px=x(position.x),py=z(position.z),color=markerColor[kind];
    ctx.beginPath();
    if (kind==='entry') {
      ctx.moveTo(px,py-7);ctx.lineTo(px+6,py+5);ctx.lineTo(px-6,py+5);ctx.closePath();
    } else if (kind==='waypoint') {
      ctx.moveTo(px,py-7);ctx.lineTo(px+7,py);ctx.lineTo(px,py+7);ctx.lineTo(px-7,py);ctx.closePath();
    } else ctx.arc(px,py,7,0,Math.PI*2);
    ctx.fillStyle=kind==='entry'?color:'#172421';ctx.fill();
    ctx.strokeStyle=kind==='entry'?'#172421':color;ctx.lineWidth=2;
    ctx.setLineDash(kind==='reserved'?[3,2]:[]);ctx.stroke();ctx.setLineDash([]);
    const left=px>width-80;
    ctx.textAlign=labelOffsetY?'center':left?'right':'left';ctx.strokeStyle='#172421';ctx.lineWidth=4;
    const labelX=px+(labelOffsetY?0:left?-12:12);
    ctx.strokeText(label,labelX,py+labelOffsetY);
    ctx.fillStyle=color;ctx.fillText(label,labelX,py+labelOffsetY);
  };
  for (const start of map.starts) marker(start,start.id,'entry');
  for (const exit of map.exits) marker(exit,exit.id,'exit',map.id==='coastal_highway'&&exit.z<map.nav.minZ+24?17:0);
  if (map.id==='sector07') for (const exit of reservedExits) marker(exit,exit.id,'reserved');
  if (map.id==='supermarket') for (const exit of map.exits) marker(exit.control,exit.id,'waypoint');
  if (map.id==='coastal_highway') for (const route of coastalTransfers) marker(route,raidMaps[route.targetMapId].name,'waypoint');

  const meters=maxX-minX<=120?10:50;
  const left=24,right=left+meters*scale,y=height-20;
  ctx.strokeStyle='#d2dfcf';ctx.lineWidth=1.7;ctx.beginPath();
  ctx.moveTo(left,y-5);ctx.lineTo(left,y);ctx.lineTo(right,y);ctx.lineTo(right,y-5);ctx.stroke();
  ctx.textAlign='left';ctx.fillStyle='#d2dfcf';ctx.fillText(`${meters} m`,right+8,y-2);
  ctx.restore();
}
