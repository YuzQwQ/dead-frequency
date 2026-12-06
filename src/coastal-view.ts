import * as T from 'three';
import type { AssetFactory } from './assets.ts';
import { buildCoastalLandscape } from './coastal-environment.ts';
import type { CoastalWeatherId } from './coastal-weather.ts';
import { coastalBuildings, coastalContainers, coastalExits, coastalOutdoors, coastalQuays, coastalRoads,
  coastalScenery, coastalShoreline, coastalShoreZ, coastalSolids, coastalTransfers } from './coastal-layout.ts';
import type { Point, Solid } from './sector.ts';
import { floorHeight } from './sector-layout.ts';
import type { StudioPlacement } from './studio-placement.ts';

type Shape=keyof AssetFactory['geometry'];
type Add=(shape:Shape,color:number,x:number,y:number,z:number,w:number,h:number,d:number,rx?:number,ry?:number,rz?:number)=>void;
type Sign=(name:string,x:number,y:number,z:number,w:number,angle:number,kind?:'exit'|'transfer')=>void;

function batcher(assets:AssetFactory,root:T.Group) {
  const groups=new Map<string,{shape:Shape;shadow:boolean;rows:{matrix:T.Matrix4;color:number}[]}>();
  const pose=new T.Object3D(),tint=new T.Color();
  const stamp=(shadow:boolean):Add=>(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0)=>{
    const key=[Math.floor((x+300)/105),z<0?'north':'south',shape,shadow].join(':');
    let batch=groups.get(key);
    if (!batch) {batch={shape,shadow,rows:[]};groups.set(key,batch);}
    pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz);pose.scale.set(w,h,d);pose.updateMatrix();
    batch.rows.push({matrix:pose.matrix.clone(),color});
  };
  const glassMaterial=new T.MeshStandardMaterial({color:0x839f9d,roughness:.64,opacity:.38,
    transparent:true,depthWrite:false});
  const windows:Solid[]=[];
  return {solid:stamp(true),flat:stamp(false),windows,finish() {
    const batches:T.InstancedMesh[]=[];
    for (const [key,{shape,shadow,rows}] of groups) {
      const mesh=new T.InstancedMesh(assets.geometry[shape],assets.material(0xffffff),rows.length);
      mesh.name='coastal-batch:'+key;
      for (const [i,{matrix,color}] of rows.entries()) {
        mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(color));
      }
      mesh.castShadow=shadow;mesh.receiveShadow=true;
      mesh.computeBoundingSphere();root.add(mesh);batches.push(mesh);
    }
    if (windows.length) {
      const mesh=new T.InstancedMesh(assets.geometry.box,glassMaterial,windows.length);
      mesh.name='coastal-architectural-glass';
      const matrix=new T.Matrix4();
      windows.forEach(({x,y,z,w,h,d},i)=>mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y+h/2,z)));
      mesh.computeBoundingSphere();root.add(mesh);batches.push(mesh);
    }
    return ()=>{
      for (const mesh of batches) mesh.dispose();
      glassMaterial.dispose();
    };
  }};
}

function roadSurface(points:readonly Point[],width:number,height:number,material:T.Material) {
  const vertices:number[]=[],indices:number[]=[];
  const vector=(a:Point,b:Point)=>new T.Vector2(b.x-a.x,b.z-a.z).normalize();
  for (const [i,p] of points.entries()) {
    const incoming=vector(points[i-1]??p,points[i-1]?p:points[i+1]);
    const outgoing=vector(points[i+1]?p:points[i-1],points[i+1]??p);
    const n1=new T.Vector2(incoming.y,-incoming.x),n2=new T.Vector2(outgoing.y,-outgoing.x);
    const miter=n1.clone().add(n2).normalize();
    const half=width/2/Math.max(.65,miter.dot(n1));
    const x=miter.x*half,z=miter.y*half;
    vertices.push(p.x-x,height,p.z-z,p.x+x,height,p.z+z);
    if (i>0) {
      const a=(i-1)*2,b=i*2;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  mesh.receiveShadow=true;
  return mesh;
}

function addRoads(add:Add,assets:AssetFactory,root:T.Group,distant:boolean) {
  const meshes:T.Mesh[]=[];
  const tones={main:0x484d4c,spur:0x565b55,walk:0x87877b,coast:0x88887b};
  const ribbon=(points:readonly Point[],w:number,y:number,color:number)=>{
    const mesh=roadSurface(points,w,y,assets.material(color));root.add(mesh);meshes.push(mesh);
  };
  for (const {points,width,kind} of coastalRoads) {
    if (kind==='main') ribbon(points,width+3.6,.016,0x858579);
    ribbon(points,width,kind==='main'?.021:kind==='spur'?.012:.009,tones[kind]);
    if (kind!=='main') continue;
    for (let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i];
      const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),angle=Math.atan2(-dz,dx);
      const ux=dx/length,uz=dz/length;
      for (let t=3.3;t<length-2.4;t+=7) {
        const x=a.x+ux*t,z=a.z+uz*t;
        add('box',0xc7b886,x,.025,z,3.25,.006,.16,0,angle);
      }
      for (const side of [-1,1]) {
        const offset=side*(width/2-.27);
        add('box',0x969383,(a.x+b.x)/2-uz*offset,.025,(a.z+b.z)/2+ux*offset,
          length-.35,.006,.105,0,angle);
      }
    }
  }
  if (distant) {
    ribbon([{x:-435,z:12},{x:-344,z:2},{x:-300,z:2}],11,.021,tones.main);
    ribbon([{x:300,z:3},{x:367,z:3},{x:400,z:13},{x:441,z:29}],11,.021,tones.main);
    ribbon([{x:-119,z:-100},{x:-119,z:-126},{x:-135,z:-141},{x:-159,z:-141}],5.5,.021,tones.spur);
    ribbon([{x:89,z:-100},{x:89,z:-125},{x:108,z:-170}],5.5,.021,tones.spur);
  }
  return ()=>meshes.forEach(mesh=>mesh.geometry.dispose());
}

function drawArchitecture(solid:Solid,add:Add,windows:Solid[],placements:StudioPlacement[]) {
  if (solid.decorated) return;
  const {x,y,z,w,h,d,surface}=solid;
  if (solid.studio) {placements.push({...solid.studio,x,y,z});return;}
  if (surface==='glass') {
    windows.push(solid);
    const alongX=w>d,length=alongX?w:d,frame=0x666e67;
    for (const yOffset of [0,h])
      add('box',frame,x,y+yOffset,z,alongX?length+.08:.36,.085,alongX?.36:length+.08);
    for (const offset of [-length/2,0,length/2])
      add('box',frame,x+(alongX?offset:0),y+h/2,z+(alongX?0:offset),alongX?.08:.34,h,alongX?.34:.08);
    return;
  }
  const color=solid.tone??(surface==='wood'?0x776b58:surface==='steel'?0x677473:0x888e81);
  if (solid.rail || solid.fence) {
    const axis=w>d,length=Math.max(w,d),count=Math.ceil(length/2.4);
    for (const height of [h*.32,h*.96]) add('box',color,x,y+height,z,w,.09,d);
    for (let i=0;i<=count;i++) {
      const t=(i/count-.5)*length;
      add('box',0x596460,x+(axis?t:0),y+h*.5,z+(axis?0:t),.13,h,.13);
    }
    return;
  }
  if (solid.furniture) {
    add('box',color,x,y+h-.08,z,w,.16,d);
    for (const sx of [-1,1]) for (const sz of [-1,1])
      add('box',0x565e54,x+sx*w*.41,y+(h-.14)*.5,z+sz*d*.41,.09,h-.14,.09);
    return;
  }
  add('box',color,x,y+h/2,z,w,h,d);
  if (y===0 && h>2 && surface==='concrete' && Math.min(w,d)<.55)
    add('box',0x626b61,x,.26,z,w+.045,.52,d+.045);
}

function addFacadeDetails(add:Add,flat:Add) {
  const trims={service:0x6b7873,residential:0x777f71,commercial:0x876c54,public:0x6e8583,logistics:0x65756f};
  for (const b of coastalBuildings) {
    const color=trims[b.district];
    const levels=b.floors?.length??1;
    for (const side of ['n','s','e','w'] as const) {
      const alongX=side==='n'||side==='s';
      const normal=side==='s'||side==='e'?1:-1;
      const length=alongX?b.w:b.d;
      const center=alongX?b.x:b.z;
      const fixed=alongX?b.z:b.x;
      const edge=fixed+normal*((alongX?b.d:b.w)/2+.19);
      const place=(color:number,t:number,y:number,w:number,h:number,depth:number,forward=0)=>{
        const horizontal=edge+normal*forward;
        flat('box',color,alongX?t:horizontal,y,alongX?horizontal:t,alongX?w:depth,h,alongX?depth:w);
      };
      for (let floor=1;floor<levels;floor++)
        place(color,center,floor*floorHeight,length,.18,.12);
      for (const [t,w] of b.doors[side]??[]) {
        place(color,t,2.79,w+.20,.18,.12,.04);
        for (const end of [-1,1]) place(color,t+end*(w/2+.035),1.4,.11,2.8,.13,.035);
      }
      if (b.sealed && side==='s') {
        const shutterWidth=Math.min(6,length*.51);
        place(0x556059,center,1.31,shutterWidth,2.62,.09,.015);
        for (let y=.32;y<2.58;y+=.24) place(0x788178,center,y,shutterWidth,.033,.037,.067);
        place(0x474f47,center,2.59,shutterWidth+.22,.23,.12,.065);
      }
      if (b.theme==='home' || b.theme==='apartments') {
        for (const corner of [-1,1])
          place(color,center+corner*(length/2-.5),b.h*.52,.17,b.h*.91,.16);
      }
    }
    if (b.theme==='home') {
      for (const side of [-1,1]) add('box',color,b.x,b.h+.30,b.z+side*b.d*.25,
        b.w+.64,.16,b.d*.52,-side*.017);
    }
  }
}

function addShoreDefense(add:Add) {
  for (const [start,end] of [[-300,84],[96,300]]) {
    for (let a=start;a<end;a+=6) {
      const b=Math.min(end,a+6),z1=coastalShoreZ(a),z2=coastalShoreZ(b);
      const x=(a+b)/2,z=(z1+z2)/2-.32,length=Math.hypot(b-a,z2-z1);
      const angle=Math.atan2(z1-z2,b-a);
      add('box',0x87897b,x,.05,z,length+.09,.81,.65,0,angle);
      add('box',0xa4a190,x,.46,z,length+.09,.13,.72,0,angle);
      for (const height of [.91,1.58]) add('box',0x596b66,x,height,z,length+.09,.095,.12,0,angle);
      add('box',0x667a73,a,.99,z1-.32,.16,1.22,.19);
    }
  }
  for (const x of [84,96]) {
    for (const height of [.58,1.18]) add('box',0x7e897b,x,height,94,.12,.14,11.9);
    for (const z of [90,94,99]) add('box',0x67786c,x,.61,z,.17,1.22,.17);
  }
}

function labels(assets:AssetFactory,root:T.Group) {
  const materials:T.MeshBasicMaterial[]=[];
  const sign:Sign=(name,x,y,z,w,angle,kind)=>{
    const canvas=document.createElement('canvas');
    canvas.width=512;canvas.height=96;
    const ctx=canvas.getContext('2d')!;
    const text=kind==='transfer'?'#c5e5ef':kind==='exit'?'#d1e5ad':'#efe3cb';
    ctx.fillStyle=kind==='transfer'?'#344f58':kind==='exit'?'#3d5244':'#373d36';
    ctx.fillRect(0,0,512,96);
    ctx.fillStyle=kind==='transfer'?'#70adc1':kind==='exit'?'#98ad7b':'#938763';
    ctx.fillRect(7,7,498,4);ctx.fillRect(7,85,498,4);
    ctx.fillStyle=text;ctx.font='600 39px sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,256,49,479);
    const texture=new T.CanvasTexture(canvas);
    texture.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide});
    const mesh=new T.Mesh(assets.geometry.plane,material);
    mesh.name=name;mesh.position.set(x,y,z);mesh.rotation.y=angle;mesh.scale.set(w,w*.188,1);
    root.add(mesh);materials.push(material);
  };
  return {sign,dispose:()=>materials.forEach(material=>{material.map?.dispose();material.dispose();})};
}

function addBuildingSigns(sign:Sign) {
  for (const b of coastalBuildings) {
    const side=b.doors.s?.[0] ? 's' : b.doors.n?.[0] ? 'n' : b.doors.e?.[0] ? 'e' : b.doors.w?.[0] ? 'w' : 's';
    const door=b.doors[side]?.[0]?.[0];
    const short=b.short??b.name;
    const w=Math.min(7,Math.max(3.9,short.length*1.05));
    const title=b.sealed?short+' · 封闭':short;
    if (side==='s'||side==='n') {
      const face=side==='s'?1:-1;
      sign(title,door??b.x,b.sealed?2.5:3.05,b.z+face*(b.d/2+.22),w,side==='s'?0:Math.PI);
    } else {
      const face=side==='e'?1:-1;
      sign(title,b.x+face*(b.w/2+.22),3.05,door??b.z,w,face*Math.PI/2);
    }
  }
}

function addLocations(add:Add,flat:Add,sign:Sign) {
  for (const site of coastalExits) {
    const face=site.id==='EX01'?Math.PI/2:site.id==='EX02'?-Math.PI/2:site.id==='EX03'?Math.PI:0;
    const tx=Math.cos(face),tz=-Math.sin(face);
    const nx=Math.sin(face),nz=Math.cos(face);
    flat('barrel',0x677956,site.x,.023,site.z,site.radius*1.9,.025,site.radius*1.9);
    const x=site.x-nx*.85,z=site.z-nz*.85;
    for (const side of [-1,1])
      add('box',0x646e5c,x+side*tx*2,1.25,z+side*tz*2,.12,2.5,.13);
    sign(site.id+' · '+site.name,x,2.45,z,4.7,face,'exit');
  }
  for (const site of coastalTransfers) {
    flat('box',0x596f77,site.x,.025,site.z,4.8,.021,4.8,0,Math.PI/4);
    for (const side of [-1,1])
      add('box',0x435c61,site.x+side*2.4,1.4,site.z-.6,.12,2.8,.13);
    sign(site.id+' · '+site.name,site.x,2.55,site.z-.54,5.7,0,'transfer');
  }
}

function decorateScenery(add:Add,flat:Add,sign:Sign) {
  const zinc=0x657677,trim=0x516175,cream=0xb7b9ac;
  for (const {id,name,x,z,w,d,h} of coastalScenery) {
    if (id==='gas_canopy'||id==='wash_bay') {
      const palette=id==='gas_canopy'?0x697e80:0x778e89;
      flat('box',0x72756b,x,.004,z,w+3,.029,d+2.4);
      for (const side of [-1,1]) flat('box',0xa79869,x+side*w*.29,.021,z,.10,.011,d*.92);
      add('box',palette,x,h-.2,z,w,.48,d);
      add('box',trim,x,h-.28,z+d/2,w,.44,.07);
      add('box',cream,x,h-.34,z+d/2+.041,w*.94,.084,.014);
      for (const sx of [-1,1]) for (const sz of [-1,1]) {
        add('box',zinc,x+sx*(w/2-.52),(h-.35)/2,z+sz*(d/2-.55),.31,h-.35,.31);
        add('box',0x857764,x+sx*(w/2-.52),.32,z+sz*(d/2-.55),.35,.64,.35);
      }
      sign(name??(id==='gas_canopy'?'临海加油站':'自助洗车区'),x,h-.25,z+d/2+.14,Math.min(w*.57,6),0);
    } else if (id==='gas_pump') {
      add('box',0x57605e,x,.13,z,w*1.34,.26,d*1.62);
      add('box',0x7d5750,x,h*.5,z,w,h,d);
      add('box',cream,x,h*.77,z+d*.51,w*.81,h*.29,.045);
      add('box',0x3a5254,x,h*.79,z+d*.54,w*.56,h*.16,.051);
      add('box',0x393f3a,x+w*.44,h*.55,z+d*.4,.065,h*.46,.09);
    } else if (id==='repair_lift') {
      for (const side of [-1,1]) {
        add('box',0x66767e,x+side*w*.44,h*.5,z,.25,h,.29);
        add('box',0xa3774e,x+side*w*.27,.12,z,.34,.13,d);
      }
    } else if (id==='pier_boat') {
      add('wedge',0x647f86,x,.13,z,w,.48,d,0,-Math.PI/6);
      add('box',0x897661,x,.38,z,w*.67,.10,d*.54);
      add('box',cream,x,.57,z-d*.15,w*.53,.25,d*.28);
    } else if (id==='mooring') {
      add('barrel',0x716c59,x,h/2,z,w,h,d);
      add('barrel',0x343c39,x,h*.88,z,w*1.23,h*.19,d*1.23);
    } else if (id==='shop_sign' && name) {
      add('box',0x616b61,x,h*.5,z,.15,h,.15);
      sign(name,x,h,z+.14,w,0);
    }
  }
}

export function buildCoastal(assets:AssetFactory,weather:CoastalWeatherId='overcast',distant=true) {
  const root=new T.Group();
  root.name='coastal-highway';
  const landscape=buildCoastalLandscape(assets,coastalShoreline,weather,distant);
  root.add(landscape.root);
  const {solid:add,flat,windows,finish}=batcher(assets,root);
  const {sign,dispose:disposeSigns}=labels(assets,root);
  const solids=coastalSolids(),placements:StudioPlacement[]=[];
  const disposeRoads=addRoads(flat,assets,root,distant);
  for (const quay of coastalQuays) {
    const pier=quay.kind==='pier';
    flat('box',quay.color,quay.x,pier?-.094:.004,quay.z,quay.w,pier?.20:.015,quay.d);
    if (quay.kind==='parking') {
      const edge=quay.z+quay.d/2-1.6;
      for (let x=quay.x-quay.w/2+2.4;x<quay.x+quay.w/2-2;x+=3.2)
        flat('box',0x9b9b83,x,.015,edge-1.9,.085,.009,3.8);
      flat('box',0x9b9b83,quay.x,.015,edge,quay.w-4,.009,.085);
    }
    if (pier) {
      for (let z=quay.z-quay.d/2+.4;z<quay.z+quay.d/2;z+=.62)
        flat('box',0x545748,quay.x,.011,z,quay.w,.01,.039);
      for (const side of [-1,1]) for (const z of [quay.z-quay.d*.33,quay.z,quay.z+quay.d*.38])
        add('box',0x666254,quay.x+side*quay.w*.42,-.25,z,.28,.64,.28);
    }
  }
  for (const solid of solids) drawArchitecture(solid,add,windows,placements);
  for (const part of coastalOutdoors.parts) add(...part);
  decorateScenery(add,flat,sign);
  if (distant) sign('丰裕超市',-136,16,-148.57,13,0);
  addFacadeDetails(add,flat);
  addShoreDefense(add);
  addBuildingSigns(sign);
  addLocations(add,flat,sign);

  const containerModels=new Map<string,ReturnType<AssetFactory['placedContainer']>>();
  const containers=new T.Group();
  containers.name='reference-containers';
  root.add(containers);
  const containerBatch=distant?undefined:batcher(assets,containers);
  const stampContainer=containerBatch?.solid??add;
  const shapeFor=new Map(Object.entries(assets.geometry).map(([shape,geometry])=>[geometry,shape as Shape]));
  const outlines=coastalContainers.map(site=>{
    let prototype=containerModels.get(site.kind);
    if (!prototype) {
      prototype=assets.placedContainer(site.kind,false);containerModels.set(site.kind,prototype);
    }
    const y=site.y??0;
    for (const child of prototype.children) if (child instanceof T.Mesh) {
      const shape=shapeFor.get(child.geometry);
      if (!shape) continue;
      stampContainer(shape,child.material.color.getHex(),site.x+child.position.x,y+child.position.y,site.z+child.position.z,
        child.scale.x,child.scale.y,child.scale.z,child.rotation.x,child.rotation.y,child.rotation.z);
    }
    const outline=assets.containerOutline(site.kind);
    outline.position.x=site.x;outline.position.y+=y;outline.position.z=site.z;
    containers.add(outline);
    return outline;
  });
  for (const prototype of containerModels.values()) assets.disposeCache(prototype);
  const disposeBatches=finish();
  const disposeContainers=containerBatch?.finish();
  const studioBatches=assets.studio.addBatches(root,placements);
  return {root,solids,outlines,animate:landscape.animate,setWeather:landscape.setWeather,setNight:landscape.setNight,dispose() {
    root.removeFromParent();
    for (const outline of outlines) outline.material.dispose();
    studioBatches.forEach(mesh=>mesh.dispose());
    disposeSigns();disposeRoads();disposeBatches();disposeContainers?.();landscape.dispose();
    root.clear();
  }};
}
