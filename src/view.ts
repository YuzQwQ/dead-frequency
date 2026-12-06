import * as T from 'three';
import { AssetFactory, FIRE_COLOR } from './assets.ts';
import type { WeaponHandPose, WeaponModel } from './assets.ts';
import { ModelParts } from './model-parts.ts';
import { tunedAr56Support } from './models/ar56-model.ts';
import { loadAr56HandTunings } from './ar56-hand-tuning.ts';
import type { Ar56HandTuning } from './ar56-hand-tuning.ts';
import { bounds, buildingAt, buildings, exits, floorHeight } from './sector.ts';
import { stationCollision, stationContainers, stationOutdoors, stationScenery, stationStreetLights, stationTerrain } from './sector-authored.ts';
import type { Settings } from './save.ts';
import type { Building, Surface, Point } from './sector.ts';
import type { Normal } from './collision.ts';
import { weapons } from './data.ts';
import type { WeaponId } from './data.ts';
import type { Stack } from './inventory.ts';
import { gunAppearanceKey } from './weapon-stats.ts';
import { isSkin } from './skins.ts';
import { KnifeViewModel } from './knife-viewmodel.ts';
import type { MeleeMotion } from './melee.ts';
import type { ThrowableId } from './throwables/definitions.ts';
import { buildMarket } from './supermarket-view.ts';
import { buildCoastal } from './coastal-view.ts';
import { coastalEnvironment, stationWeatherEnvironment } from './coastal-environment.ts';
import { coastalBuildingAt, coastalBuildings, coastalProps } from './coastal-layout.ts';
import { outdoorLampLight } from './outdoor-models.ts';
import type { CoastalWeatherId, WeatherSegment } from './coastal-weather.ts';
import { ShootingRange } from './shooting-range.ts';
import { defaultAdsMotion } from './ads-motion.ts';
import type { AdsMotion } from './ads-motion.ts';
import type { MapId } from './raid-maps.ts';
import { environments } from './environment-config.ts';
import type { EnvironmentConfig } from './environment-config.ts';
import { OutdoorEnvironment } from './environment.ts';
import { daylightAt } from './daylight.ts';
import type { Daylight } from './daylight.ts';
import { RainView } from './rain-view.ts';
import { ScopeView } from './scope-view.ts';
import { readAppearance } from './appearance.ts';
import type { Appearance } from './appearance.ts';
import { playerArmPalette } from './human-outfits.ts';

const daytime=daylightAt(12*3600);
const indoorLight={sky:0xc2d8cc,ground:0x71614d,ambient:2.10,key:0xf0d6b0,keyIntensity:1.33};
const nightSkyLight=new T.Color(0x809bc6),nightGroundLight=new T.Color(0x65718b);
const moonLight=new T.Color(0xa0b7dc),twilightLight=new T.Color(0xf4b782);
const coastalStreetLights=coastalProps.filter(prop=>prop.kind==='lamp')
  .map(({x,z,quarter,scale})=>outdoorLampLight(x,0,z,quarter*Math.PI/2,scale,scale));
const briefingCameras={
  sector07:{position:[154,13.4,-113],target:[72,7,-101],fov:62,sway:[3.2,0],swayRate:.12,zoom:0},
  // Entrance side of the checkout lanes, looking into the sales floor.
  supermarket:{position:[6.3,3.8,26.5],target:[.8,.75,18.9],fov:52,sway:[.12,-.09],swayRate:.17,zoom:.30},
  // The small pier and seawall, seen from just offshore.
  coastal_highway:{position:[109,7.8,113],target:[88,.8,91],fov:58,sway:[.19,-.18],swayRate:.17,zoom:.32},
} satisfies Record<MapId,{position:T.Vector3Tuple;target:T.Vector3Tuple;fov:number;sway:[number,number];swayRate:number;zoom:number}>;
const marketPreviewTints:Record<CoastalWeatherId,number>={clear:0x81938a,overcast:0x637a77,rain:0x536975,fog:0x879a98};

type Effect = {
  mesh:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>; life:number; maxLife:number;
  type:'impact'|'tracer'; velocity:T.Vector3;
  from:T.Vector3; dir:T.Vector3; total:number; trail:number; flight:number;
};
type BulletHole = {mesh:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>; life:number; maxLife:number};
/* 弹着火花按材质分色，枪口焰与曳光统一走 assets.ts 的 FIRE_COLOR（橙黄）。 */
export const fxColors = {concrete:0xc8b89c,wood:0xc99d67,steel:0xffbe76,glass:0x9ad3dd,sand:0xcbb281,enemy:0xd38069,echo:0xba91ff,tracer:FIRE_COLOR};
const holeColors:Record<Surface,number> = {
  concrete:0xe8e4d8,steel:0xf2e7cc,wood:0xdcbd95,glass:0xcdeef2,sand:0xad986d,
};
const EFFECT_COUNT=96, HOLE_COUNT=64, HOLE_FADE=2.5;

/* 视觉专用确定性随机：战斗散布、掉落和 AI 共用同一条 Math.random 序列（e2e 靠固定种子
   复现整局流程），弹孔/曳光的变化绝不能消耗它，否则后续所有随机都会移位。 */
let fxSeed=0x51ed270b;
const fxRandom=()=>((fxSeed=(fxSeed*1664525+1013904223)>>>0)/4294967296);

/* 一张共享的弹孔贴图：中心黑洞 + 不规则崩裂亮边 + 外圈尘点，透明背景。
   运行时用 canvas 画，不依赖外部资源，离线单文件也能用。 */
function makeHoleTexture():T.CanvasTexture {
  const size=128,center=size/2;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d')!;
  /* 先铺一圈暗色冲击晕：深灰地面和亮墙面上都能读出弹孔的轮廓 */
  const halo=ctx.createRadialGradient(center,center,center*.26,center,center,center*.94);
  halo.addColorStop(0,'rgba(8,10,9,.9)');
  halo.addColorStop(.45,'rgba(14,16,13,.55)');
  halo.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=halo;ctx.fillRect(0,0,size,size);
  /* 不规则崩裂亮边：弹头挤碎表层留下的浅色碎屑 */
  ctx.fillStyle='rgba(245,242,224,.9)';
  for (let i=0;i<22;i++) {
    const a=i/22*Math.PI*2+fxRandom()*.14;
    const inner=center*.30,outer=center*(.46+fxRandom()*.30),half=.06+fxRandom()*.09;
    ctx.beginPath();
    ctx.moveTo(center+Math.cos(a-half)*inner,center+Math.sin(a-half)*inner);
    ctx.lineTo(center+Math.cos(a)*outer,center+Math.sin(a)*outer);
    ctx.lineTo(center+Math.cos(a+half)*inner,center+Math.sin(a+half)*inner);
    ctx.closePath();ctx.fill();
  }
  /* 中心黑洞 + 一圈被压碎的浅色内缘 */
  const gradient=ctx.createRadialGradient(center,center,1,center,center,center*.92);
  gradient.addColorStop(0,'rgba(4,5,5,1)');
  gradient.addColorStop(.26,'rgba(7,9,8,1)');
  gradient.addColorStop(.34,'rgba(48,50,44,.95)');
  gradient.addColorStop(.46,'rgba(226,222,202,.72)');
  gradient.addColorStop(.66,'rgba(90,90,78,.12)');
  gradient.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,size,size);
  ctx.fillStyle='rgba(232,228,208,.55)';
  for (let i=0;i<26;i++) {
    const a=fxRandom()*Math.PI*2,r=center*(.48+fxRandom()*.40);
    ctx.fillRect(center+Math.cos(a)*r,center+Math.sin(a)*r,1.5,1.5);
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

export class View {
  readonly renderer: T.WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  readonly assets = new AssetFactory();
  readonly camera = new T.PerspectiveCamera(71,1,.045,340);
  readonly world = new T.Scene();
  readonly dynamic = new T.Group();
  private readonly sectorRoot=new T.Group();
  private readonly sectorOutlines: T.LineSegments[] = [];
  private readonly outdoor=new Map<MapId,OutdoorEnvironment>();
  private activeOutdoor?:OutdoorEnvironment;
  private coastalSky?:OutdoorEnvironment;
  market?:ReturnType<typeof buildMarket>;
  coastal?:ReturnType<typeof buildCoastal>;
  range?:ShootingRange;
  readonly rangeAdsMotion:AdsMotion={...defaultAdsMotion};
  get solids() { return this.range?.solids ?? this.coastal?.solids ?? this.market?.solids ?? stationCollision; }
  get cacheOutlines() { return this.coastal?.outlines ?? this.market?.outlines ?? this.sectorOutlines; }
  private gunScene = new T.Scene();
  private gunCamera = new T.PerspectiveCamera(55,1,.035,5);
  private readonly scopeView=new ScopeView();
  private mount = new T.Group();
  private readonly throwableHand=new T.Group();
  private heldThrowable?:{id:ThrowableId;model:T.Group};
  private readonly localSmoke=new T.Fog(0xc4c9c5,.45,5.2);
  private readonly smokeColor=new T.Color(0xc4c9c5);
  private readonly flashColor=new T.Color(0xfffff4);
  private readonly flashScene=new T.Scene();
  private readonly flashCamera=new T.OrthographicCamera(-1,1,1,-1,.01,2);
  private readonly flashQuad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({
    color:0xfffff4,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  }));
  private gunModels = new Map<WeaponId,WeaponModel>();
  readonly ar56HandTunings=loadAr56HandTunings();
  private readonly handParts=new ModelParts(this.assets.geometry,color=>this.assets.material(color));
  private tunedHand?:{pose:WeaponHandPose;settings:Ar56HandTuning;parent:T.Object3D;node:T.Object3D};
  private armPalette=playerArmPalette(readAppearance(undefined));
  private mountedGun?:WeaponModel;
  private mountedKey='';
  private readonly pendingPlayerTracers:{weapon:WeaponId;end:T.Vector3}[]=[];
  readonly knifeRig = new KnifeViewModel(this.assets.knife());
  private effects:Effect[] = [];
  private holes:BulletHole[] = [];
  private holeCursor=0;
  private effectCursor=0;
  private tracerAxis=new T.Vector3(0,1,0);
  private holeAxis=new T.Vector3(0,0,1);
  private holeNormal=new T.Vector3();
  private holeTexture:T.CanvasTexture;
  private pixelRatio=1;
  private aspect=1;
  private skyLight: T.HemisphereLight;
  private sun = new T.DirectionalLight(0xf0d6b0,1.33);
  private gunFill=new T.HemisphereLight(0xd5dfce,0x746e5e,2.15);
  private gunKey=new T.DirectionalLight(0xffdda9,1.65);
  private dayLight=daytime;
  private environmentLight:EnvironmentConfig['light']=indoorLight;
  private readonly streetLights=new T.Group();
  private readonly streetLensMaterial=new T.MeshBasicMaterial({color:0xffd291});
  private streetLenses?:T.InstancedMesh;
  private readonly rain=new RainView();
  private rainTime=0;
  private rainIntensity=0;
  private sceneWeather?:CoastalWeatherId;
  private briefingMap?:MapId;
  private previewStartedAt?:number;
  private readonly indoorBackdrop=new T.Color();
  private points: T.Points;
  private motion = new T.Vector3();
  private temp = new T.Vector3();

  constructor(host:HTMLElement) {
    this.renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    this.renderer.info.autoReset=false;
    this.renderer.setClearColor(0x52645e);
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=T.PCFShadowMap;
    this.renderer.outputColorSpace=T.SRGBColorSpace;
    this.renderer.autoClear=false;
    this.canvas=this.renderer.domElement;
    this.canvas.setAttribute('aria-label','07 号转播站 3D 封锁区');
    host.replaceChildren(this.canvas);

    this.world.background=new T.Color(0x53645e);
    this.camera.rotation.order='YXZ';
    this.sectorRoot.add(this.assets.sector(stationTerrain,false,false,
      {containers:stationContainers,outdoorParts:stationOutdoors.parts,props:stationScenery}));
    this.world.add(this.sectorRoot,this.dynamic);
    /* 静态容器的描边：它们烤在地图网格里，没有独立模型，所以按点位单独补一圈线 */
    for (const site of stationContainers) {
      const line=this.assets.containerOutline(site.kind);
      line.position.set(site.x,site.y??0,site.z);
      line.rotation.y=site.yaw;
      line.scale.set(...site.scale);
      this.sectorRoot.add(line);
      this.sectorOutlines.push(line);
    }
    this.skyLight=new T.HemisphereLight(0xc2d8cc,0x71614d,1.48);
    this.world.add(this.skyLight);
    this.sun.castShadow=true;
    Object.assign(this.sun.shadow.camera,{left:-43,right:43,top:44,bottom:-44,near:20,far:210});
    this.sun.shadow.mapSize.set(1536,1536);
    this.sun.shadow.normalBias=.045;
    this.sun.shadow.bias=-.0002;
    this.streetLights.name='street-lights';
    this.world.add(this.sun,this.sun.target,this.streetLights,this.rain.mesh);
    this.addBuildingLights(this.sectorRoot,buildings);
    for (const {x,z} of exits) {
      const light=new T.PointLight(0x94d697,31,14,1.55);
      light.position.set(x,2.2,z);
      this.sectorRoot.add(light);
    }

    const mist=new Float32Array(210*3);
    for (let i=0;i<mist.length;i+=3) {
      mist[i]=(Math.random()*2-1)*bounds; mist[i+1]=.45+Math.random()*5; mist[i+2]=(Math.random()*2-1)*bounds;
    }
    const mistGeometry=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(mist,3));
    this.points=new T.Points(mistGeometry,new T.PointsMaterial({
      color:0xbbc7aa,size:.03,transparent:true,opacity:.34,depthWrite:false,
    }));
    this.sectorRoot.add(this.points);

    this.gunKey.position.set(-2,3,2);
    this.gunScene.add(this.mount,this.knifeRig.root,this.gunFill,this.gunKey);
    for (const id of Object.keys(weapons) as WeaponId[]) {
      const gun=this.assets.gun(id);
      gun.root.visible=false;
      this.mount.add(gun.root); this.gunModels.set(id,gun);
    }
    const hand=this.gunModels.get('k9')?.root.getObjectByName('firing-hand')?.clone();
    if (hand) this.throwableHand.add(hand);
    this.throwableHand.visible=false;
    this.gunScene.add(this.throwableHand);
    this.setArmAppearance();
    this.flashQuad.position.z=-1;
    this.flashScene.add(this.flashQuad);
    for (let i=0;i<EFFECT_COUNT;i++) {
      const mesh=new T.Mesh(this.assets.geometry.box,new T.MeshBasicMaterial({color:0xffffff}));
      mesh.visible=false;
      this.dynamic.add(mesh);
      this.effects.push({mesh,life:0,maxLife:1,type:'impact',velocity:new T.Vector3(),
        from:new T.Vector3(),dir:new T.Vector3(),total:0,trail:0,flight:1});
    }
    this.holeTexture=makeHoleTexture();
    for (let i=0;i<HOLE_COUNT;i++) {
      const mesh=new T.Mesh(this.assets.geometry.plane,new T.MeshBasicMaterial({
        map:this.holeTexture,transparent:true,depthWrite:false,side:T.DoubleSide,
        polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
      }));
      mesh.visible=false;
      this.dynamic.add(mesh);
      this.holes.push({mesh,life:0,maxLife:1});
    }
    this.setMap('sector07');
    this.resize();
  }

  resize() {
    this.aspect=innerWidth/Math.max(1,innerHeight);
    this.camera.aspect=this.gunCamera.aspect=this.aspect;
    this.scopeView.resize(this.aspect);
    this.camera.updateProjectionMatrix(); this.gunCamera.updateProjectionMatrix();
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(innerWidth,innerHeight,false);
  }

  settings(settings:Settings) {
    this.pixelRatio=settings.resolution===2 ? .74 : Math.min(devicePixelRatio,1.5);
    this.resize();
  }

  setMap(id:MapId|'range',weather:CoastalWeatherId='overcast',briefing=false) {
    this.market?.dispose();
    this.market=undefined;
    this.clearCoastal();
    this.range?.dispose();
    this.range=undefined;
    this.sectorRoot.visible=id==='sector07';
    this.setStreetLights(id==='sector07'?stationStreetLights:id==='coastal_highway'?coastalStreetLights:[]);
    this.sceneWeather=undefined;
    this.rainTime=0;
    this.sun.visible=id!=='supermarket' && id!=='range';
    const environment=id==='range' ? undefined : id==='coastal_highway' ? coastalEnvironment('overcast') : environments[id];
    let outdoor=id==='range' ? undefined : this.outdoor.get(id);
    if (id==='coastal_highway'&&environment) {
      outdoor=this.coastalSky=new OutdoorEnvironment(environment,false);
    } else if (id!=='range'&&environment&&!outdoor) {
      outdoor=new OutdoorEnvironment(environment);
      this.outdoor.set(id,outdoor);
    }
    if (this.activeOutdoor!==outdoor) {
      this.activeOutdoor?.detach(this.world);
      this.activeOutdoor=outdoor;
      outdoor?.attach(this.world);
    }
    if (!outdoor) this.world.background=this.indoorBackdrop.setHex(0x53645e);
    this.camera.far=environment?.cameraFar??340;
    this.camera.updateProjectionMatrix();
    this.environmentLight=environment?.light??indoorLight;
    const names={sector07:'07 号转播站',supermarket:'丰裕超市',coastal_highway:'临海公路街区',range:'室内靶场'};
    this.canvas.setAttribute('aria-label',names[id]+' 3D 封锁区');
    if (id==='supermarket') {
      this.market=buildMarket(this.assets);
      this.world.add(this.market.root);
    }
    if (id==='coastal_highway') {
      this.coastal=buildCoastal(this.assets,weather);
      this.addBuildingLights(this.coastal.root,coastalBuildings.filter(building=>!building.sealed));
      this.world.add(this.coastal.root);
    }
    if (id==='range') {
      this.range=new ShootingRange();
      this.world.add(this.range.root);
    }
    this.setDaylight(daytime);
    this.setWeather(weather);
    this.briefingMap=briefing&&id!=='range'?id:undefined;
    this.previewStartedAt=undefined;
  }

  setWeather(type:CoastalWeatherId,intensity=1) {
    this.rainIntensity=type==='rain'&&!this.range ? intensity : 0;
    if (this.sceneWeather===type) return;
    this.sceneWeather=type;
    if (!this.activeOutdoor) return;
    const config=this.coastal?coastalEnvironment(type):stationWeatherEnvironment(type);
    this.environmentLight=config.light;
    const blend={clear:.44,overcast:0,rain:.72,fog:.69}[type];
    this.activeOutdoor.weather(config,blend);
    this.coastal?.setWeather(type);
    this.setDaylight(this.dayLight);
  }

  setDaylight(light:Daylight,indoorPreview=false) {
    this.dayLight=this.activeOutdoor||indoorPreview?light:daytime;
    const {dark,warm,directional}=this.dayLight;
    const base=this.environmentLight;
    this.skyLight.color.setHex(base.sky).lerp(nightSkyLight,dark*.85);
    this.skyLight.groundColor.setHex(base.ground).lerp(nightGroundLight,dark*.76);
    this.skyLight.intensity=base.ambient*(indoorPreview?T.MathUtils.lerp(.55,1,this.dayLight.ambient):this.dayLight.ambient);
    this.sun.color.setHex(base.key).lerp(twilightLight,warm*.62).lerp(moonLight,dark);
    this.sun.intensity=base.keyIntensity*directional;
    this.gunFill.intensity=2.15*(1-dark*.55);
    this.gunKey.intensity=1.65*(1-dark*.65);
    this.activeOutdoor?.daylight(light);
    this.coastal?.setNight(dark);
  }

  private clearCoastal() {
    this.coastal?.dispose();
    this.coastal=undefined;
    if (this.coastalSky) {
      if (this.activeOutdoor===this.coastalSky) {
        this.coastalSky.detach(this.world);
        this.activeOutdoor=undefined;
      }
      this.coastalSky.dispose();
      this.coastalSky=undefined;
    }
  }

  dispose() {
    this.clearCoastal();
    this.range?.dispose();
    this.activeOutdoor?.detach(this.world);
    this.outdoor.forEach(environment=>environment.dispose());
    this.outdoor.clear();
    this.knifeRig.dispose();
    this.scopeView.dispose();
    this.flashQuad.geometry.dispose();this.flashQuad.material.dispose();
    this.points.geometry.dispose();
    (this.points.material as T.PointsMaterial).dispose();
    this.effects.forEach(effect => (effect.mesh.material as T.Material).dispose());
    this.holes.forEach(hole => hole.mesh.material.dispose());
    this.holeTexture.dispose();
    this.rain.dispose();
    this.streetLenses?.dispose();
    this.streetLensMaterial.dispose();
    this.market?.dispose();
    this.sectorOutlines.forEach(line => (line.material as T.Material).dispose());
    this.world.traverse(object => { if (object instanceof T.DirectionalLight) object.shadow.dispose(); });
    this.clearTunedHand();
    this.assets.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }

  /* 仅用于 ?qa 调试：当前存活的曳光 / 火花 / 弹孔数量，便于验证淡出与复用。 */
  get fxStats() {
    let tracers=0,impacts=0,holes=0,holeFade=1;
    for (const e of this.effects) if (e.life>0) { if (e.type==='tracer') tracers++; else impacts++; }
    for (const h of this.holes) if (h.life>0) {
      holes++;
      holeFade=Math.min(holeFade,h.mesh.material.opacity);
    }
    return {tracers,impacts,holes,holeFade};
  }

  resetEffects() {
    this.pendingPlayerTracers.length=0;
    for (const e of this.effects) { e.life=0;e.mesh.visible=false; }
    for (const h of this.holes) { h.life=0;h.mesh.visible=false; }
  }

  /* 容器描边：远处完全透明，走到 7.5 米内开始亮起，3 米内最亮。
     未搜过的用琥珀色带一点呼吸，搜过的转暗绿，减少已清区域的干扰。 */
  updateCaches(caches:{key:string; x:number; z:number; y?:number; searched:boolean; cracked?:boolean; outline?:T.LineSegments; model?:T.Object3D}[], px:number, pz:number, feet:number, time:number, targetKey?:string) {
    for (const cache of caches) {
      const line=cache.outline;
      if (!line) continue;
      if (cache.model && !cache.model.visible) { line.visible=false; continue; }
      const height=Math.abs((cache.y??0)-feet);
      const distance=height>2.1 ? Infinity : Math.hypot(cache.x-px,cache.z-pz,height);
      const fade=T.MathUtils.clamp((7.5-distance)/3.6,0,1);
      const material=line.material as T.LineBasicMaterial;
      if (fade<=0) { material.opacity=0; line.visible=false; continue; }
      const focus=cache.key===targetKey ? 1.18 : 1;
      /* 破解完的箱子换成冷绿常亮：它已经不是「锁着的」，玩家得看得出来 */
      const open=cache.searched || cache.cracked;
      const pulse=open ? 1 : .84+.16*Math.sin(time*2.6);
      material.opacity=Math.min(1,fade*(cache.searched?.30:cache.cracked?.62:.92)*pulse*focus);
      material.color.setHex(cache.searched ? 0x8fae9c : cache.cracked ? 0x86dcb4 : 0xffe2b4);
      line.visible=true;
    }
  }

  private effect(type:Effect['type'],color:number,life:number) {
    const e=this.effects[this.effectCursor++%this.effects.length];
    e.life=e.maxLife=life;
    e.type=type;
    e.mesh.visible=true;
    const material=e.mesh.material;
    material.color.setHex(color);
    material.opacity=1;
    material.transparent=true;
    material.depthWrite=false;
    /* 统一普通混合：细长曳光的多个面、霰弹的多条弹道若用加色互相叠加，
       橙黄会被冲成白黄；普通混合才能保住颜色，暗背景下橙黄本身已足够醒目。 */
    material.blending=T.NormalBlending;
    return e;
  }

  impact(x:number,y:number,z:number,surface:Surface|'enemy'|'echo') {
    for (let i=0;i<3;i++) {
      const e=this.effect('impact',fxColors[surface],.18+i*.065);
      e.mesh.position.set(x,y,z); e.mesh.rotation.set(i,.7,i*.4);
      const size=.028+Math.random()*.038;
      e.mesh.scale.setScalar(size);
      e.velocity.set((Math.random()-.5)*3, .8+Math.random()*2, (Math.random()-.5)*3);
    }
  }

  /* 曳光弹：一条短亮拖尾沿射线从枪口飞到落点，飞完即淡出。
     命中判定仍是 hitscan，这里只把「子弹飞过去」画出来，不改任何数值。 */
  tracer(x:number,y:number,z:number,tx:number,ty:number,tz:number) {
    const total=Math.hypot(tx-x,ty-y,tz-z);
    if (total<.035) return;
    /* 飞行段按距离取 0.11~0.22 秒，之后留 0.10 秒余晖渐隐，
       近距离开火也能看清一道划过的光迹，而不是一帧就消失。 */
    const flight=T.MathUtils.clamp(total/135,.11,.22);
    const life=flight+.10;
    const e=this.effect('tracer',fxColors.tracer,life);
    e.from.set(x,y,z);
    e.dir.set((tx-x)/total,(ty-y)/total,(tz-z)/total);
    e.total=total;
    e.flight=flight;
    e.trail=Math.min(2.8,total*.32);
    e.mesh.quaternion.setFromUnitVectors(this.tracerAxis,e.dir);
    e.mesh.position.set(x,y,z);
    e.mesh.scale.set(.042,.001,.042);
  }

  playerTracer(weapon:WeaponId,x:number,y:number,z:number) {
    this.pendingPlayerTracers.push({weapon,end:new T.Vector3(x,y,z)});
  }

  private emitPlayerTracers(weapon:WeaponId|undefined,model:WeaponModel|undefined) {
    if (!this.pendingPlayerTracers.length) return;
    if (model) {
      // The weapon and world cameras use different FOVs. Match the muzzle's screen position at a world-space depth.
      this.gunCamera.updateMatrixWorld();
      const muzzle=model.flash.getWorldPosition(this.temp);
      const muzzleDepth=-this.motion.copy(muzzle).applyMatrix4(this.gunCamera.matrixWorldInverse).z;
      const screen=muzzle.project(this.gunCamera);
      const projection=this.camera.projectionMatrix.elements;
      for (const {weapon:fired,end} of this.pendingPlayerTracers) {
        if (fired!==weapon) continue;
        const hitDepth=-this.motion.copy(end).applyMatrix4(this.camera.matrixWorldInverse).z;
        const depth=Math.min(muzzleDepth,hitDepth*.65);
        if (depth<=this.camera.near) continue;
        const start=this.motion.set(screen.x*depth/projection[0],screen.y*depth/projection[5],-depth)
          .applyMatrix4(this.camera.matrixWorld);
        this.tracer(start.x,start.y,start.z,end.x,end.y,end.z);
      }
    }
    this.pendingPlayerTracers.length=0;
  }

  /* 弹孔贴花：只贴在场景 / 地面的命中面上，沿法线抬起一点避免 z-fighting，
     按材质染色，存活 11~16 秒后淡出。命中角色不贴花。 */
  bulletHole(x:number,y:number,z:number,n:Normal,surface:Surface) {
    const hole=this.holes[this.holeCursor++%this.holes.length];
    const mesh=hole.mesh;
    mesh.position.set(x+n[0]*.014,y+n[1]*.014,z+n[2]*.014);
    mesh.quaternion.setFromUnitVectors(this.holeAxis,this.holeNormal.set(n[0],n[1],n[2]));
    mesh.rotateZ(fxRandom()*Math.PI*2);
    const size=.15+fxRandom()*.085;
    mesh.scale.set(size,size,1);
    mesh.material.color.setHex(holeColors[surface]);
    mesh.material.opacity=1;
    mesh.visible=true;
    mesh.updateMatrixWorld(true);
    hole.maxLife=11+fxRandom()*5;
    hole.life=hole.maxLife;
  }

  animate(dt:number,time:number) {
    this.rainTime=time;
    this.coastal?.animate(time);
    this.range?.update(dt);
    this.points.position.set(Math.sin(time*.11)*.8,Math.sin(time*.2)*.18,Math.cos(time*.13)*.7);
    for (const e of this.effects) {
      if (e.life<=0) continue;
      e.life-=dt;
      e.mesh.visible=e.life>0;
      if (!e.mesh.visible) continue;
      e.mesh.material.opacity=Math.min(1,e.life/(e.maxLife*.55));
      if (e.type==='tracer') {
        const progress=Math.min(1,(e.maxLife-e.life)/e.flight);
        const head=progress*e.total;
        const length=Math.max(.001,Math.min(e.trail,head+e.trail*.35));
        const center=Math.max(length/2,head-length/2);
        e.mesh.position.copy(e.from).addScaledVector(e.dir,center);
        e.mesh.scale.set(.042,length,.042);
      } else {
        e.mesh.position.addScaledVector(e.velocity,dt);
        e.velocity.y-=7*dt;
      }
    }
    for (const hole of this.holes) {
      if (hole.life<=0) continue;
      hole.life-=dt;
      hole.mesh.visible=hole.life>0;
      if (hole.life>0) hole.mesh.material.opacity=Math.min(1,hole.life/HOLE_FADE);
    }
  }

  aim(x:number,y:number,z:number,yaw:number,pitch:number,fov:number) {
    this.camera.position.set(x,y,z);
    this.camera.rotation.set(pitch,yaw,0,'YXZ');
    if (Math.abs(this.camera.fov-fov)>.015) {
      this.camera.fov=fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }

  setArmAppearance(appearance?:Appearance) {
    this.armPalette=playerArmPalette(readAppearance(appearance));
    this.assets.applyArmPalette(this.knifeRig.root,this.armPalette);
    this.assets.applyArmPalette(this.throwableHand,this.armPalette);
    for (const model of this.gunModels.values()) this.assets.applyArmPalette(model.root,this.armPalette);
    if (this.mountedGun) this.assets.applyArmPalette(this.mountedGun.root,this.armPalette);
  }

  get ar56HandPose() {return (this.mountedGun ?? this.gunModels.get('ar56'))?.handPose;}

  private clearTunedHand() {
    if (!this.tunedHand) return;
    const {pose,node,parent}=this.tunedHand;
    node.removeFromParent();
    parent.add(pose.node);
    this.assets.applyArmPalette(pose.node,this.armPalette);
    this.handParts.dispose();
    this.tunedHand=undefined;
  }

  private applyHandTuning(pose?:WeaponHandPose) {
    const settings=pose && this.ar56HandTunings[pose.variant];
    if (this.tunedHand?.pose===pose && this.tunedHand?.settings===settings) return;
    this.clearTunedHand();
    const parent=pose?.node.parent;
    if (!pose || !parent || !settings) return;
    const recipe=tunedAr56Support(pose.variant,settings,pose.placement);
    if (!recipe) return;
    const {root}=this.handParts.build(recipe,true);
    const node=root.children[0];
    this.assets.applyArmPalette(node,this.armPalette);
    parent.add(node);
    pose.node.removeFromParent();
    this.tunedHand={pose,settings,parent,node};
  }

  weapon(id:WeaponId | undefined,ads:number,sprint:number,kick:number,reload:number,pump:number,flash:boolean,phase:number,sway:Point,near:number,equip=1,entry?:Stack) {
    this.knifeRig.root.visible=false;
    this.setViewModelFov(55);
    const modded=id && entry?.attachments && Object.keys(entry.attachments).length;
    /* 有涂装但没有配件的枪也要单独建一份视图模型，不能落到预建的原厂模型上。 */
    const painted=isSkin(entry?.finish);
    const key=entry && (modded || painted) ? gunAppearanceKey(entry.id,entry.attachments,entry.finish) : '';
    if (key!==this.mountedKey) {
      this.mountedGun?.root.removeFromParent();
      this.mountedGun=key && id ? this.assets.gun(id,true,entry) : undefined;
      if (this.mountedGun) {
        this.assets.applyArmPalette(this.mountedGun.root,this.armPalette);
        this.mount.add(this.mountedGun.root);
      }
      this.mountedKey=key;
    }
    const active=id ? this.mountedGun ?? this.gunModels.get(id) : undefined;
    this.applyHandTuning(active?.handPose);
    this.scopeView.update(active?.scope,T.MathUtils.smoothstep(ads,.79,.965)
      *T.MathUtils.smoothstep(equip,.91,1));
    for (const model of this.gunModels.values()) model.root.visible=model===active;
    if (active) {
      active.root.visible=true;
      active.flash.visible=flash;
      if (flash) active.flash.rotation.z=phase*10;
      active.posePump?.(pump);
    }
    const sightHeight=active?.sightHeight ?? .173;
    const lowering=1-T.MathUtils.smoothstep(equip,0,.87);
    const twist=1-T.MathUtils.smoothstep(equip,.12,1);
    const hipMotion=1-ads;
    const reloadMotion=reload*T.MathUtils.lerp(1,.07,ads);
    const motion=this.range ? this.rangeAdsMotion : defaultAdsMotion;
    const swayScale=T.MathUtils.lerp(motion.walkSway,1,hipMotion*hipMotion);
    const sprintSway=sprint*hipMotion, nearSway=near*hipMotion;
    // Positive view-model Z moves the weapon back toward the camera in both stances.
    const opticPullback=active?.lowOptic ? .34*T.MathUtils.smoothstep(ads,0,1)*(1-.25*near) : 0;
    const slideKick=kick*.18*T.MathUtils.lerp(1,motion.kickSlide,ads);
    const pitchKick=kick*T.MathUtils.lerp(1,motion.kickPitch,ads);
    this.mount.position.set(
      .31*hipMotion+sway.x*.038*swayScale+sprintSway*.11+lowering*.13,
      -.31+ads*(.31-sightHeight)+sway.z*.033*swayScale-reloadMotion*.23-sprintSway*.14-nearSway*.12-lowering*.53,
      -.77+(active?.viewDepth ?? 0)+ads*.18+opticPullback+slideKick+reloadMotion*.08+near*.17+lowering*.13,
    );
    this.mount.rotation.set(pitchKick*.21-reloadMotion*.43-sprintSway*.39-nearSway*.24-lowering*.32,
      sprintSway*.46+nearSway*.29+twist*.86,sway.x*.055*swayScale-reloadMotion*.41-sprintSway*.16-twist*.68);
    this.emitPlayerTracers(id,active);
  }

  knife(phase:number,pace:number,attack:Readonly<MeleeMotion>|null,equip=1) {
    this.scopeView.update();
    this.pendingPlayerTracers.length=0;
    for (const model of this.gunModels.values()) model.root.visible=false;
    if (this.mountedGun) this.mountedGun.root.visible=false;
    this.knifeRig.root.visible=true;
    this.setViewModelFov(this.knifeRig.config.fov);
    this.knifeRig.update(performance.now()/1000,phase,pace,attack,equip);
  }

  private setViewModelFov(fov:number) {
    if (this.gunCamera.fov===fov) return;
    this.gunCamera.fov=fov;
    this.gunCamera.updateProjectionMatrix();
  }

  throwableHeld(id:ThrowableId|undefined,phase:number,pace:number,progress:number,released:boolean,low:boolean) {
    this.throwableHand.visible=Boolean(id);
    this.mount.visible=!id;
    if (!id) return;
    this.scopeView.update();
    this.knifeRig.root.visible=false;
    this.setViewModelFov(55);
    if (this.heldThrowable?.id!==id) {
      this.heldThrowable?.model.removeFromParent();
      const model=this.assets.prop(id);
      model.position.set(.012,-.263,-.19);
      model.rotation.set(.23,0,.18);
      this.throwableHand.add(model);
      this.heldThrowable={id,model};
    }
    this.heldThrowable.model.visible=!released;
    const swing=Math.sin(progress*Math.PI),reach=Math.sin(Math.PI*progress)**2;
    const windup=Math.sin(Math.min(1,progress*1.7)*Math.PI);
    this.throwableHand.position.set(.235+windup*.14+Math.sin(phase)*pace*.018,
      -.02+swing*(low?-.22:.29)+Math.cos(phase*2)*pace*.018,
      -.55+windup*.19-reach*.14);
    this.throwableHand.rotation.set(swing*(low?-.63:-1.16),reach*.24,windup*-.4);
  }

  preview(id:MapId,time:number,light:Daylight,weather:WeatherSegment,still:boolean) {
    if (this.briefingMap!==id) this.setMap(id,weather.type,true);
    this.previewStartedAt??=time;
    const elapsed=still?0:time-this.previewStartedAt;
    const shot=briefingCameras[id];
    const [x,y,z]=shot.position;
    const swayTime=id==='sector07'&&!still?time:elapsed;
    const sway=Math.sin(swayTime*shot.swayRate);
    this.camera.position.set(x+shot.sway[0]*sway,y,z+shot.sway[1]*sway);
    this.camera.lookAt(this.motion.set(...shot.target));
    const fov=shot.fov+shot.zoom*Math.sin(elapsed*.21);
    if (this.camera.fov!==fov) {this.camera.fov=fov;this.camera.updateProjectionMatrix();}
    this.setWeather(weather.type,weather.intensity);
    this.setDaylight(light,id==='supermarket');
    if (id==='supermarket') {
      this.world.background=this.indoorBackdrop.setHex(marketPreviewTints[weather.type]).lerp(nightGroundLight,light.dark*.74);
      this.skyLight.color.lerp(this.indoorBackdrop,.24);
    }
    this.rainTime=elapsed;
    this.coastal?.animate(elapsed);
    this.draw(false,0,0,true);
  }

  draw(showGun:boolean,smoke=0,flash=0,briefing=false) {
    const {x,z}=this.camera.position;
    // Keep shadow resolution local even on the enlarged sector.
    const sx=Math.round(x/6)*6,sz=Math.round(z/6)*6;
    this.sun.target.position.set(sx,0,sz);
    const light=this.dayLight;
    this.sun.position.set(sx+light.lightX,light.lightY,sz+light.lightZ);
    this.activeOutdoor?.followCamera(this.camera.position);
    const outdoorRain=this.rainIntensity>0&&!this.market&&
      (briefing||showGun&&!(this.coastal ? coastalBuildingAt(x,z) : buildingAt(x,z)));
    this.rain.update(this.camera.position,this.rainTime,outdoorRain?this.rainIntensity:0);
    this.renderer.info.reset();
    this.renderer.clear();
    const weatherFog=this.world.fog;
    if (smoke>0) {
      const base=weatherFog instanceof T.Fog ? weatherFog : undefined;
      const background=this.world.background;
      this.localSmoke.color.copy(base?.color??(background instanceof T.Color ? background : this.smokeColor)).lerp(this.smokeColor,smoke);
      this.localSmoke.near=T.MathUtils.lerp(base?.near??52,.45,smoke);
      this.localSmoke.far=T.MathUtils.lerp(base?.far??95,5.2,smoke);
      this.world.fog=this.localSmoke;
    }
    try {this.renderer.render(this.world,this.camera);}
    finally {this.world.fog=weatherFog;}
    if (smoke>0) {
      this.flashQuad.material.color.copy(this.smokeColor);
      this.flashQuad.material.opacity=smoke*.24;
      this.renderer.render(this.flashScene,this.flashCamera);
    }
    if (showGun) {
      if (this.scopeView.strength<.5) {
        this.renderer.clearDepth();
        this.renderer.render(this.gunScene,this.gunCamera);
      }
      this.scopeView.draw(this.renderer,this.flashCamera);
    }
    if (flash>0) {
      this.flashQuad.material.color.copy(this.flashColor);
      this.flashQuad.material.opacity=flash;
      this.renderer.render(this.flashScene,this.flashCamera);
    }
  }

  private addBuildingLights(parent:T.Object3D,layout:readonly Building[]) {
    const fixtures=new T.Group();
    fixtures.name='building-lights';
    for (const building of layout) {
      const floors=building.floors?.length??1;
      const radius=Math.min(14,Math.min(building.w,building.d)*.48);
      for (let floor=0;floor<floors;floor++) {
        const light=new T.PointLight(building.light,56,radius,1.55);
        light.name=`ceiling-light:${building.id}:${floor+1}`;
        light.position.set(building.x,floor*floorHeight+Math.min(2.65,building.h-.5),building.z);
        fixtures.add(light);
      }
    }
    parent.add(fixtures);
  }

  private setStreetLights(sites:readonly typeof coastalStreetLights[number][]) {
    this.streetLights.clear();
    this.streetLenses?.dispose();
    this.streetLenses=undefined;
    if (!sites.length) return;
    const lenses=this.streetLenses=new T.InstancedMesh(this.assets.geometry.box,this.streetLensMaterial,sites.length);
    lenses.name='street-light-lenses';
    const transform=new T.Matrix4().makeScale(.29,.08,.28);
    sites.forEach(({x,y,z},i)=>{
      const light=new T.PointLight(0xffd3a1,102,20,1.5);
      light.position.set(x,y,z);
      this.streetLights.add(light);
      lenses.setMatrixAt(i,transform.setPosition(x,y+.08,z));
    });
    this.streetLights.add(lenses);
  }
}
