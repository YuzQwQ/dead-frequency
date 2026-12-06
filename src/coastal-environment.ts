import * as T from 'three';
import type { AssetFactory } from './assets.ts';
import type { EnvironmentConfig } from './environment-config.ts';
import { environments } from './environment-config.ts';
import type { Point } from './sector.ts';
import type { CoastalWeatherId } from './coastal-weather.ts';

const palettes={
  clear:{zenith:0x537f9f,cloud:0xa0b9ca,horizon:0xbac8c8,near:150,far:890,
    sky:0xdbe8e7,ground:0xa4ab96,ambient:1.88,key:0xffedc9,keyIntensity:1.75,water:0x5c7c8a},
  overcast:{zenith:0x4c626d,cloud:0x899aa5,horizon:0xa0b2b0,near:75,far:660,
    sky:0xd0dfe1,ground:0x969d87,ambient:1.83,key:0xe0e7e1,keyIntensity:1.13,water:0x516e78},
  rain:{zenith:0x293f54,cloud:0x677b87,horizon:0x748895,near:48,far:405,
    sky:0xa7bfd3,ground:0x727e78,ambient:1.6,key:0xc4d3db,keyIntensity:.68,water:0x395460},
  fog:{zenith:0x778b90,cloud:0xa3b3b1,horizon:0xa6b7b2,near:22,far:181,
    sky:0xc9d6d2,ground:0x9ba593,ambient:1.84,key:0xc6d2cb,keyIntensity:.68,water:0x647b7d},
} as const;

export function coastalEnvironment(weather:CoastalWeatherId):EnvironmentConfig {
  const base=environments.sector07!;
  const {zenith,cloud,horizon,near,far,water:_,...light}=palettes[weather];
  return {...base,sky:{...base.sky,textureName:'coastal-'+weather,resolution:2048,zenith,cloud,horizon,
    rotation:weather==='clear'?.85:.25},
    fog:{near,far},cameraFar:1500,light};
}

export function stationWeatherEnvironment(weather:CoastalWeatherId):EnvironmentConfig {
  const base=environments.sector07!;
  if (weather==='overcast') return base;
  const look=coastalEnvironment(weather);
  return {...base,light:look.light,sky:{...base.sky,zenith:look.sky.zenith,horizon:look.sky.horizon},
    fog:weather==='clear'?{near:160,far:2100}:look.fog};
}

function waterTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=128;canvas.height=64;
  const ctx=canvas.getContext('2d')!;
  const image=ctx.createImageData(canvas.width,canvas.height);
  const {width,height}=canvas;
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    const a=x*Math.PI*2/width,b=y*Math.PI*2/height;
    const wave=Math.sin(b*4+.74*Math.sin(a*2+b*2));
    const ripple=Math.sin(b*7-1.2*Math.sin(a*3-b));
    const i=(y*width+x)*4,value=228+wave*12+ripple*8;
    image.data.set([value-4,value,value+3,255],i);
  }
  ctx.putImageData(image,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  return texture;
}

function bankMesh(shoreline:readonly Point[],color:number) {
  const points=[{x:shoreline[0].x,z:-100},...shoreline,{x:shoreline.at(-1)!.x,z:-100}];
  const geometry=new T.ShapeGeometry(new T.Shape(points.map(p=>new T.Vector2(p.x,-p.z))));
  geometry.rotateX(-Math.PI/2);
  const position=geometry.attributes.position;
  const tint=new T.Color();
  const colors:number[]=[];
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i),z=position.getZ(i);
    tint.setHex(color).multiplyScalar(.97+.047*Math.sin(x*.037+z*.087));
    colors.push(tint.r,tint.g,tint.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
  const mesh=new T.Mesh(geometry,material);
  mesh.name='coastal-land';
  mesh.receiveShadow=true;
  return mesh;
}

function mountainHeight(x:number,z:number) {
  const north=Math.max(0,-z-181);
  const swell=T.MathUtils.smoothstep(north,10,168)*(1-T.MathUtils.smoothstep(north,296,600));
  const ridge=58+24*Math.sin(x*.016-north*.012)**2+19*Math.sin(x*.028+north*.026)**2;
  const peak=21*Math.exp(-(((x-102)/139)**2+((z+422)/117)**2));
  return swell*(ridge+peak)-.025;
}

function northTerrain() {
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const columns=43,rows=30,tint=new T.Color(),base=new T.Color(0x707765),slope=new T.Color(0x7e8c7b);
  for (let row=0;row<rows;row++) for (let col=0;col<columns;col++) {
    const x=(col-21)*37;
    const z=-100-row*24;
    const bend=row<3?0:4.8*Math.sin(row*.78+col*.74);
    const y=mountainHeight(x,z+bend);
    positions.push(x,y,z+bend);
    tint.copy(base).lerp(slope,T.MathUtils.smoothstep(y,0,110));
    tint.multiplyScalar(.97+.044*Math.sin(x*.074+z*.043));
    colors.push(tint.r,tint.g,tint.b);
    if (row>0&&col>0) {
      const a=(row-1)*columns+col-1,b=a+columns;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1}));
  mesh.name='coastal-northern-ridge';
  return mesh;
}

export function buildCoastalLandscape(assets:AssetFactory,shoreline:readonly Point[],weather:CoastalWeatherId,distant:boolean) {
  const root=new T.Group();
  root.name='coastal-landscape';
  const ground=bankMesh(shoreline,0x737865);
  root.add(ground);
  const map=waterTexture();
  const seaDepth=distant?1320:48,seaWidth=distant?2450:630;
  map.repeat.set(seaWidth/33,seaDepth/19);
  const oceanMaterial=new T.MeshStandardMaterial({color:palettes[weather].water,map,roughness:.88,metalness:.06});
  const ocean=new T.Mesh(assets.geometry.plane,oceanMaterial);
  ocean.name='coastal-water';
  ocean.rotation.x=-Math.PI/2;
  ocean.position.set(0,-.37,80+seaDepth*.5);
  ocean.scale.set(seaWidth,seaDepth,1);
  root.add(ocean);
  const north=distant?northTerrain():undefined;
  const farBatches=north?addFarLandmarks(root,assets):[];
  if (north) root.add(north);
  return {
    root,
    animate(time:number) {map.offset.set(time*.014,time*.022);},
    setWeather(type:CoastalWeatherId) { oceanMaterial.color.setHex(palettes[type].water); },
    setNight(dark:number) { north?.material.color.setScalar(1-dark*.64); },
    dispose() {
      root.removeFromParent();ground.geometry.dispose();ground.material.dispose();map.dispose();oceanMaterial.dispose();
      for (const batch of farBatches) batch.dispose();
      north?.geometry.dispose();north?.material.dispose();
    },
  };
}

function addFarLandmarks(root:T.Group,assets:AssetFactory) {
  type Shape='box'|'barrel'|'cone'|'shard';
  const transforms=new Map<T.Group,Map<Shape,{matrix:T.Matrix4;color:number}[]>>();
  const pose=new T.Object3D();
  const prop=(name:string,x:number,y:number,z:number)=>{
    const group=new T.Group();
    group.name=name;group.position.set(x,y,z);root.add(group);
    const shapes=new Map<Shape,{matrix:T.Matrix4;color:number}[]>();
    transforms.set(group,shapes);
    return (shape:Shape,color:number,px:number,py:number,pz:number,w:number,h:number,d:number,rx=0,ry=0,rz=0)=>{
      let list=shapes.get(shape);
      if (!list) {list=[];shapes.set(shape,list);}
      pose.position.set(px,py,pz);pose.scale.set(w,h,d);pose.rotation.set(rx,ry,rz);pose.updateMatrix();
      list.push({matrix:pose.matrix.clone(),color});
    };
  };
  const edges=prop('coastal-peripheral-ground',0,0,0);
  edges('box',0x707765,-478,-.23,-.1,356,.4,201);
  edges('box',0x707765,498,-.23,-.1,396,.4,201);
  for (let i=0;i<67;i++) {
    const x=(i%34-16)*23+(i%5)*3,z=-116-(i%7)*22-(i>33?73:0),h=5+i%7;
    if (z>-174 && (Math.abs(x+145)<80 || Math.abs(x-96)<17)) continue;
    const floor=mountainHeight(x,z);
    edges('cone',i%2===0?0x465e50:0x536a58,x,floor+h*.52,z,h*.53,h,h*.49);
    edges('cone',0x617662,x,floor+h*.82,z,h*.39,h*.62,h*.36);
  }

  const market=prop('coastal-far-supermarket',-157,0,-158);
  market('box',0x8a9080,0,5,0,59,10,26);
  market('box',0x687b72,0,10.3,0,62,.7,28);
  market('box',0x4d6e71,0,6,13.25,31,3.2,.5);
  market('box',0x4c6d69,21,16,9,17,4,.63);
  market('box',0xb6aa7c,21,16,9.35,14,.76,.08);
  for (const x of [14,28]) market('box',0x5d6961,x,9,9,.45,18,.45);

  const tower=prop('coastal-far-relay-tower',102,mountainHeight(102,-422)-2,-422);
  for (const x of [-4.5,4.5]) for (const z of [-4.5,4.5])
    tower('box',0x8a7867,x,26,z,1.2,54,1.2,0,0,-x*.015);
  for (let i=1;i<=5;i++) {
    const y=i*8.5;
    for (const z of [-4.5,4.5]) {
      tower('box',0x938170,0,y,z,9.4,.72,.88);
      tower('box',0x887768,0,y-4,z,.62,12,.82,0,0,(i%2===0?-1:1)*.71);
    }
  }
  tower('barrel',0xa08b71,0,58,0,.9,16,.9);
  tower('box',0xb3a489,0,65,0,9,.52,.42);

  const port=prop('coastal-far-port',417,0,37);
  port('box',0x67716a,30,3,0,106,6,46);
  port('box',0x737972,47,5,-25,83,10,27);
  for (let i=0;i<3;i++) {
    const x=i*38,z=i%2*18;
    for (const side of [-1,1]) port('box',0x786c5e,x+side*6,16,z,1.45,32,1.6);
    port('box',0x827260,x,31,z,16,1.65,1.65);
    port('box',0x867c64,x+12,36,z,31,1.05,.95,0,0,.23);
    port('box',0x857f70,x+25,29,z,.21,11,.21);
  }
  const batches:T.InstancedMesh[]=[],color=new T.Color();
  for (const [group,shapes] of transforms) for (const [shape,parts] of shapes) {
    const batch=new T.InstancedMesh(assets.geometry[shape],assets.material(0xffffff),parts.length);
    parts.forEach((part,i)=>{
      batch.setMatrixAt(i,part.matrix);batch.setColorAt(i,color.setHex(part.color));
    });
    group.add(batch);batches.push(batch);
  }
  return batches;
}
