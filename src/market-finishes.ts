import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { corridors, departments, marketDistance, marketExits, marketWalls, rooms, warehouse } from './supermarket.ts';
import { loadSurfaceTexture, surfaceRepeat } from './surface-textures.ts';

const isFinishedWall=(x:number,z:number)=>
  [-11.5,-8.5,19.88].map(marketDistance).includes(z) || [-20.5,-17.5,16.5,19.5].map(marketDistance).includes(x);
export const finishedWalls=marketWalls.filter(wall=>isFinishedWall(wall.x,wall.z));

type ProceduralFinish='paint'|'tile'|'ceiling';
type Finish=ProceduralFinish|'floor-entry-mat'|'ceiling-steel-deck'|'wall-washable-panel';
type Panel={x:number;y:number;z:number;w:number;h:number;d:number;tint:number};
const textureSize=256, cells=4;

function finishTexture(finish:ProceduralFinish) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=textureSize;
  const ctx=canvas.getContext('2d')!;
  const image=ctx.createImageData(textureSize,textureSize);
  const cellSize=textureSize/cells;
  let seed=7639;
  const noise=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296-.5;
  };
  const offsets=Array.from({length:cells*cells},()=>Math.round(noise()*12));
  for (let y=0;y<textureSize;y++) for (let x=0;x<textureSize;x++) {
    const grain=noise();
    const cell=offsets[Math.floor(y/cellSize)*cells+Math.floor(x/cellSize)];
    const edge=Math.min(x%cellSize,y%cellSize);
    const grainTint=(r:number,g:number,b:number,amount:number)=>[r+amount,g+amount,b+amount];
    let rgb:number[];
    if (finish==='paint') {
      rgb=grainTint(204,201,188,grain*13+2*Math.sin(x*Math.PI/64)*Math.sin(y*Math.PI/32));
    } else if (finish==='tile') {
      rgb=edge<1 ? [142,139,128] : grainTint(181,176,161,cell+grain*16+(edge===1?8:0));
    } else {
      rgb=edge<1 ? [126,128,120] : grainTint(209,209,197,cell+grain*11-(grain<-.485 ? 27 : 0));
    }
    image.data.set([...rgb,255],(y*textureSize+x)*4);
  }
  ctx.putImageData(image,0,0);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=4;
  return map;
}

function surfaceBatch(finish:Finish,panels:Panel[],repeat:number, map:T.Texture) {
  const tint=new T.Color();
  const parts=panels.map(panel=>{
    const {x,y,z,w,h,d}=panel;
    const geometry=new T.BoxGeometry(w,h,d).translate(x,y,z);
    const {position,normal,uv}=geometry.attributes;
    const vertexColors=new Float32Array(position.count*3);
    tint.setHex(panel.tint);
    for (let i=0;i<position.count;i++) {
      const u=Math.abs(normal.getX(i))>.5 ? position.getZ(i) : position.getX(i);
      const v=Math.abs(normal.getY(i))>.5 ? position.getZ(i) : position.getY(i);
      uv.setXY(i,u/repeat,v/repeat);
      vertexColors.set([tint.r,tint.g,tint.b],i*3);
    }
    geometry.setAttribute('color',new T.BufferAttribute(vertexColors,3));
    return geometry;
  });
  const geometry=mergeGeometries(parts);
  parts.forEach(part=>part.dispose());
  const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.92});
  const mesh=new T.Mesh(geometry,material);
  mesh.name=`market-${finish}`;
  mesh.receiveShadow=true;
  return {mesh,dispose:()=>{geometry.dispose();material.dispose();map.dispose();}};
}

export function createMarketFinishes() {
  const hall={x1:marketDistance(-17.5),x2:marketDistance(16.5),z1:marketDistance(-8.5),z2:marketDistance(20)};
  const zones=[hall,...corridors];
  const rect=(a:typeof hall,y:number,tint:number):Panel=>({
    x:(a.x1+a.x2)/2,y,z:(a.z1+a.z2)/2,w:a.x2-a.x1,h:.012,d:a.z2-a.z1,tint,
  });
  const hallTints=[0xe0dfcf,0xe6e4ee,0xe0e5d4,0xe8dfd0,0xdce5e2,0xe3ddcb,0xeeeae2];
  const floor=[
    ...zones.map((a,i)=>rect(a,.012,i===0 ? 0xf2eee5 : 0xd2d7d1)),
    ...departments.map((a,i)=>rect(a,.032,hallTints[i])),
  ];
  for (let lane=0;lane<6;lane++) {
    const x=marketDistance(-14.7+lane*5.6)+1.15;
    floor.push(rect({x1:x-.043,x2:x+.043,z1:marketDistance(11.4),z2:marketDistance(15.6)},.052,0xe7ca91));
  }
  const walls=finishedWalls.flatMap(wall=>{
    const lower=Math.max(0,Math.min(wall.h,1.02-wall.y));
    const corridorTint=wall.x<0 ? 0x849a86 : 0x839797;
    const upper={...wall,y:wall.y+lower+(wall.h-lower)/2,h:wall.h-lower,tint:0xffffff};
    return lower ? [{...wall,y:wall.y+lower/2,h:lower,tint:corridorTint},upper] : [upper];
  });
  const frontGate=marketExits.find(exit=>exit.id==='B')!.gate;
  const mat={x:frontGate.x,y:.047,z:frontGate.z-1.66,w:frontGate.w-.38,h:.012,d:2.4,tint:0xffffff};
  const kitchen=rooms.find(room=>room.name==='食品加工厨房')!;
  const wallHalf=marketDistance(.24)/2;
  const kitchenPanel=(start:number,end:number,z:number):Panel=>({
    x:marketDistance((start+end)/2),y:1.62,z,w:marketDistance(end-start),h:2.56,d:.008,tint:0xe5e6db,
  });
  const prepWalls=[
    kitchenPanel(4.5,25.5,kitchen.z1+wallHalf+.008),
    kitchenPanel(20.5,28.6,kitchen.z2-wallHalf-.008),
  ];
  const textured=(id:Finish,panels:Panel[])=>surfaceBatch(id,panels,surfaceRepeat(id),loadSurfaceTexture(id));
  const surfaces=[
    surfaceBatch('paint',walls,1.2,finishTexture('paint')),
    surfaceBatch('tile',floor,2.4,finishTexture('tile')),
    textured('floor-entry-mat',[mat]),
    textured('wall-washable-panel',prepWalls),
    surfaceBatch('ceiling',zones.map(a=>rect(a,4.973,0xf7f6ef)),2.4,finishTexture('ceiling')),
    textured('ceiling-steel-deck',[rect(warehouse,4.984,0xcbcfcc)]),
  ];
  return {meshes:surfaces.map(surface=>surface.mesh),dispose:()=>surfaces.forEach(surface=>surface.dispose())};
}
