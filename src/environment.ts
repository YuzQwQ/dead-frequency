import * as T from 'three';
import type { EnvironmentConfig } from './environment-config.ts';
import type { Daylight } from './daylight.ts';

const TAU=2*Math.PI;
const smooth=(a:number,b:number,value:number)=>T.MathUtils.smoothstep(value,a,b);

function overcastSky(sky:EnvironmentConfig['sky']) {
  const raster=document.createElement('canvas'), width=512,height=256;
  raster.width=width;raster.height=height;
  const ctx=raster.getContext('2d')!;
  const image=ctx.createImageData(width,height);
  const zenith=new T.Color(sky.zenith), horizon=new T.Color(sky.horizon), cloud=new T.Color(sky.cloud);
  const color=new T.Color();
  for (let y=0;y<height;y++) {
    const altitude=1-2*y/(height-1);
    const above=smooth(0,.92,altitude);
    const cover=smooth(.015,.28,altitude)*(1-smooth(.73,1,altitude));
    for (let x=0;x<width;x++) {
      const a=x*TAU/(width-1);
      const front=Math.sin(a*3+altitude*19+.8*Math.sin(a*2-altitude*7));
      const broad=Math.sin(a*5-altitude*12+.55*Math.cos(a*3+altitude*9));
      const layers=Math.sin(altitude*27+1.1*Math.sin(a*2-.8)+front*.7);
      const texture=Math.sin(a*13+altitude*37+.65*Math.sin(a*7-altitude*18));
      const density=smooth(-.55,.85,front*.40+broad*.28+layers*.41+texture*.09);
      color.copy(horizon).lerp(zenith,.92*above)
        .lerp(cloud,cover*(.18+.47*density))
        .multiplyScalar(1-.20*smooth(-.08,1,-altitude)-.18*cover*density);
      color.convertLinearToSRGB();
      const i=(y*width+x)*4;
      image.data[i]=color.r*255;image.data[i+1]=color.g*255;image.data[i+2]=color.b*255;image.data[i+3]=255;
    }
  }
  ctx.putImageData(image,0,0);
  const canvas=document.createElement('canvas');
  canvas.width=sky.resolution;canvas.height=sky.resolution/2;
  const output=canvas.getContext('2d')!;
  output.imageSmoothingQuality='high';
  output.drawImage(raster,0,0,canvas.width,canvas.height);
  const texture=new T.CanvasTexture(canvas);
  texture.name=sky.textureName;
  texture.colorSpace=T.SRGBColorSpace;
  texture.mapping=T.EquirectangularReflectionMapping;
  return texture;
}

function terrainHeight(x:number,z:number,inner:number) {
  const distance=Math.max(Math.abs(x),Math.abs(z));
  const waves=Math.sin(x*.018+z*.024)*4.5+Math.cos(z*.052-x*.012)*1.8+Math.sin(x*.058+z*.081)*.65;
  return smooth(inner,inner+85,distance)*(waves+3);
}

function coloredMesh(positions:number[],colors:number[],indices:number[],material:T.Material) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new T.Mesh(geometry,material);
}

function outerGround(config:EnvironmentConfig) {
  const {inner,edge,grass,soil}=config.terrain;
  const axis=[...Array.from({length:9},(_,i)=>-edge+(edge-inner)*i/8),
    ...Array.from({length:27},(_,i)=>-inner+(i+1)*2*inner/28),
    ...Array.from({length:9},(_,i)=>inner+(edge-inner)*i/8)];
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const ground=new T.Color(grass),earth=new T.Color(soil),seam=new T.Color(0x626954),haze=new T.Color(config.sky.horizon);
  const color=new T.Color();
  for (const z of axis) for (const x of axis) {
    const distance=Math.max(Math.abs(x),Math.abs(z));
    const variation=Math.sin(x*.06+z*.09)*.32+Math.cos(z*.042-x*.054)*.33+.37;
    positions.push(x,terrainHeight(x,z,inner),z);
    color.copy(seam).lerp(ground,smooth(inner,inner+21,distance)).lerp(earth,smooth(.58,.94,variation)*.67);
    colors.push(color.r,color.g,color.b);
  }
  const stride=axis.length;
  for (let z=0;z<stride-1;z++) for (let x=0;x<stride-1;x++) {
    if (x>=8&&x<stride-9&&z>=8&&z<stride-9) continue;
    const i=z*stride+x;
    indices.push(i,i+stride,i+1,i+1,i+stride,i+stride+1);
  }
  const start=positions.length/3;
  // Continue ground under the ridges, using the same square boundary and profile as the near terrain.
  const border=[...axis.map(x=>[x,-edge]),...axis.slice(1).map(z=>[edge,z]),
    ...axis.slice(0,-1).reverse().map(x=>[x,edge]),...axis.slice(1,-1).reverse().map(z=>[-edge,z])];
  const ringSize=border.length;
  for (const [layer,scale] of [1,1.7,2.8,config.cameraFar/edge].entries()) {
    for (const [x,z] of border) {
      if (layer===0) {
        const index=(axis.indexOf(z)*stride+axis.indexOf(x))*3;
        positions.push(...positions.slice(index,index+3));
        colors.push(...colors.slice(index,index+3));
      } else {
        positions.push(x*scale,-7-layer*5,z*scale);
        color.copy(ground).lerp(haze,[0,.26,.65,.97][layer]);
        colors.push(color.r,color.g,color.b);
      }
    }
    if (layer===0) continue;
    for (let i=0;i<ringSize;i++) {
      const a=start+(layer-1)*ringSize+i,b=start+(layer-1)*ringSize+(i+1)%ringSize;
      indices.push(a,b,a+ringSize,b,b+ringSize,a+ringSize);
    }
  }
  const mesh=coloredMesh(positions,colors,indices,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}));
  mesh.name='outer-terrain';
  return mesh;
}

function ridgelines(config:EnvironmentConfig) {
  const positions:number[]=[],colors:number[]=[],indices:number[]=[];
  const count=104,rings=5;
  const haze=new T.Color(config.sky.horizon),color=new T.Color();
  for (const [layer,{radius,height,color:tint,phase}] of config.mountains.entries()) {
    const start=positions.length/3;
    for (let row=0;row<rings;row++) for (let i=0;i<count;i++) {
      const a=i*TAU/count;
      const shape=.69+.16*Math.sin(a*3+phase)+.12*Math.cos(a*7-phase)+.07*Math.sin(a*13+.5)+.036*Math.cos(a*19+phase);
      const range=radius*(1+.085*Math.sin(a*4+phase)+.039*Math.cos(a*9))+(row-2)*radius*.23;
      const ridge=height*shape*[0,.43,1,.55,0][row];
      const relief=(Math.sin(a*16+row*.7+phase)+Math.sin(a*31-row))*height*.027;
      positions.push(Math.sin(a)*range,-25+ridge+(row===0||row===4?0:relief),Math.cos(a)*range);
      color.setHex(tint).lerp(haze,.055+row*.028).multiplyScalar(.93+.11*Math.sin(a*8+phase+row*.7)+layer*.015);
      colors.push(color.r,color.g,color.b);
    }
    for (let row=0;row<rings-1;row++) for (let i=0;i<count;i++) {
      const a=start+row*count+i,b=start+row*count+(i+1)%count;
      indices.push(a,a+count,b,b,a+count,b+count);
    }
  }
  const mesh=coloredMesh(positions,colors,indices,new T.MeshBasicMaterial({vertexColors:true,fog:false,side:T.DoubleSide}));
  mesh.name='mountain-ridgelines';
  return mesh;
}

function forest(config:EnvironmentConfig) {
  let seed=config.forest.seed;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const trees:{x:number;z:number;y:number;h:number;w:number;yaw:number;tint:number;distant:boolean}[]=[];
  for (let grove=0;grove<116;grove++) {
    const a=random()*TAU;
    const {near,far}=config.forest;
    const distance=near+17+random()*(far-near-24);
    const center=distance/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)));
    for (let n=0;n<13;n++) {
      const angle=random()*TAU,offset=Math.sqrt(random())*(16+random()*15);
      const x=Math.cos(a)*center+Math.cos(angle)*offset,z=Math.sin(a)*center+Math.sin(angle)*offset;
      const edge=Math.max(Math.abs(x),Math.abs(z));
      if (edge<near||edge>far||trees.some(tree=>(tree.x-x)**2+(tree.z-z)**2<7)) continue;
      trees.push({x,z,y:terrainHeight(x,z,config.terrain.inner),h:5+random()*9,w:1.5+random()*2.1,
        yaw:random()*TAU,tint:random(),distant:edge>305});
    }
  }
  const group=new T.Group();
  group.name='perimeter-forest';
  const close=trees.filter(tree=>!tree.distant),far=trees.filter(tree=>tree.distant);
  const foliage=new T.MeshStandardMaterial({flatShading:true,roughness:1});
  const bark=new T.MeshStandardMaterial({color:0x534e42,flatShading:true,roughness:1});
  const trunk=new T.InstancedMesh(new T.CylinderGeometry(.31,.48,1,5),bark,close.length);
  const crowns=new T.InstancedMesh(new T.ConeGeometry(1,1,6),foliage,close.length*3);
  const distant=new T.InstancedMesh(new T.ConeGeometry(1,1,5),foliage,far.length);
  const pose=new T.Object3D(),dark=new T.Color(config.forest.dark),light=new T.Color(config.forest.light),color=new T.Color();
  function place(mesh:T.InstancedMesh,index:number,tree:typeof trees[number],radius:number,height:number,offset:number) {
    pose.position.set(tree.x,tree.y+offset,tree.z);
    pose.rotation.y=tree.yaw;
    pose.scale.set(radius,height,radius*.87);
    pose.updateMatrix();
    mesh.setMatrixAt(index,pose.matrix);
  }
  for (const [i,tree] of close.entries()) {
    place(trunk,i,tree,tree.h*.075,tree.h*.66,tree.h*.33);
    for (let j=0;j<3;j++) {
      place(crowns,i*3+j,tree,tree.w*(1-j*.21),tree.h*(.53-j*.025),tree.h*(.49+j*.13));
      crowns.setColorAt(i*3+j,color.copy(dark).lerp(light,tree.tint*.88+j*.045));
    }
  }
  for (const [i,tree] of far.entries()) {
    place(distant,i,tree,tree.w*.92,tree.h*.86,tree.h*.47);
    distant.setColorAt(i,color.copy(dark).lerp(light,tree.tint));
  }
  group.add(trunk,crowns,distant);
  return group;
}

export class OutdoorEnvironment {
  private readonly root=new T.Group();
  private sky:T.Texture;
  private readonly dome:T.Mesh<T.SphereGeometry,T.ShaderMaterial>;
  private readonly mountainMaterial?:T.MeshBasicMaterial;
  private weatherHorizon:number;
  private scene?:T.Scene;
  private source?:HTMLImageElement;

  constructor(private readonly config:EnvironmentConfig, landscape=true) {
    this.root.name='outdoor-environment';
    this.sky=overcastSky(config.sky);
    this.weatherHorizon=config.sky.horizon;
    this.dome=new T.Mesh(new T.SphereGeometry(20,32,16),new T.ShaderMaterial({
      uniforms:{
        sky:{value:this.sky}, rotation:{value:config.sky.rotation/TAU},skyIntensity:{value:config.sky.intensity},
        dark:{value:0},warm:{value:0},sunDirection:{value:new T.Vector3()},moonDirection:{value:new T.Vector3()},
        nightHorizon:{value:new T.Color(0x151f31)},nightZenith:{value:new T.Color(0x070d18)},
        weatherTint:{value:new T.Color(0xffffff)}, weatherBlend:{value:0},
        twilightHorizon:{value:new T.Color(0xcf9e76)},
      },
      vertexShader:`varying vec3 skyRay;
        void main() {
          skyRay = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader:`uniform sampler2D sky;
        uniform float rotation, skyIntensity, dark, warm, weatherBlend;
        uniform vec3 nightHorizon, nightZenith, twilightHorizon, sunDirection, moonDirection, weatherTint;
        varying vec3 skyRay;
        void main() {
          vec3 ray = normalize(skyRay);
          vec2 uv = vec2(fract(atan(ray.z, ray.x) / 6.2831853 + 0.5 + rotation), asin(clamp(ray.y, -1.0, 1.0)) / 3.14159265 + 0.5);
          vec3 original = texture2D(sky, uv).rgb * skyIntensity;
          original = mix(original, weatherTint * (0.42 + dot(original, vec3(0.2126, 0.7152, 0.0722))), weatherBlend);
          float horizon = 1.0 - smoothstep(0.0, 0.55, abs(ray.y));
          float glow = 0.28 + 0.72 * pow(max(dot(ray, sunDirection), 0.0), 3.0);
          vec3 day = mix(original, twilightHorizon, warm * glow * horizon * 0.59);
          vec3 night = mix(nightHorizon, nightZenith, smoothstep(0.0, 0.65, ray.y)) + original * 0.021;
          float moonGlow = pow(max(dot(ray, moonDirection), 0.0), 16.0) * smoothstep(0.0, 0.24, moonDirection.y);
          night += nightHorizon * moonGlow * 0.38;
          gl_FragColor = vec4(mix(day, night, dark), 1.0);
          #include <colorspace_fragment>
        }`,
      side:T.BackSide,depthWrite:false,depthTest:false,fog:false,
    }));
    this.dome.name='daylight-sky';
    this.dome.renderOrder=-1000;
    this.dome.frustumCulled=false;
    this.root.add(this.dome);
    if (config.sky.source) {
      const source=this.source=new Image();
      source.onload=()=>{
        if (source.naturalWidth!==source.naturalHeight*2) return;
        const texture=new T.Texture(source,T.EquirectangularReflectionMapping);
        texture.name=config.sky.textureName;
        texture.colorSpace=T.SRGBColorSpace;
        texture.needsUpdate=true;
        this.dome.material.uniforms.sky.value=texture;
        this.sky.dispose();
        this.sky=texture;
      };
      source.src=config.sky.source;
    }
    if (landscape) {
      const mountains=ridgelines(config);
      this.mountainMaterial=mountains.material as T.MeshBasicMaterial;
      this.root.add(outerGround(config),forest(config),mountains);
    }
  }

  daylight(light:Daylight) {
    const uniforms=this.dome.material.uniforms;
    uniforms.dark.value=light.dark;
    uniforms.warm.value=light.warm;
    uniforms.sunDirection.value.set(light.sunX,light.sunY,.58).normalize();
    uniforms.moonDirection.value.set(-light.sunX,-light.sunY,.58).normalize();
    this.mountainMaterial?.color.setScalar(1-light.dark*.975);
    const fog=this.scene?.fog;
    if (fog instanceof T.Fog) fog.color.setHex(this.weatherHorizon)
      .lerp(uniforms.twilightHorizon.value,light.warm*.42)
      .lerp(uniforms.nightHorizon.value,light.dark);
  }

  weather(config:EnvironmentConfig,blend:number) {
    this.weatherHorizon=config.sky.horizon;
    const uniforms=this.dome.material.uniforms;
    uniforms.weatherTint.value.setHex(config.sky.zenith);
    uniforms.weatherBlend.value=blend;
    const fog=this.scene?.fog;
    if (fog instanceof T.Fog) {fog.near=config.fog.near;fog.far=config.fog.far;}
  }

  followCamera(position:T.Vector3) { this.dome.position.copy(position); }

  attach(scene:T.Scene) {
    const {sky,fog}=this.config;
    scene.add(this.root);
    this.scene=scene;
    scene.background=null;
    scene.fog=new T.Fog(sky.horizon,fog.near,fog.far);
  }

  detach(scene:T.Scene) {
    this.scene=undefined;
    this.root.removeFromParent();
    scene.background=new T.Color(0x53645e);
    scene.fog=null;
  }

  dispose() {
    this.root.removeFromParent();
    if (this.source) this.source.onload=null;
    const materials=new Set<T.Material>();
    this.root.traverse(object=>{
      if (!(object instanceof T.Mesh)) return;
      object.geometry.dispose();
      materials.add(object.material as T.Material);
      if (object instanceof T.InstancedMesh) object.dispose();
    });
    materials.forEach(material=>material.dispose());
    this.sky.dispose();
  }
}
