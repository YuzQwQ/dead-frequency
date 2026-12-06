import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bounds, buildings, containerSites, containerSpecs, exits, floorHeight, isSectorEditableSolid, outdoors, pads, reservedExits, roads, starts, towers } from './sector.ts';
import type { StationContainer, StationProp } from './sector-authored.ts';
import { assembleOutdoors, campusGridGeometry, hollowTubeGeometry, sandbagGeometry } from './outdoor-models.ts';
import type { OutdoorPart } from './outdoor-models.ts';
import { connectorPaving, connectorSigns } from './sector-connectors.ts';
import { industrialDistrict, industrialMarkings, industrialSurfaceAt } from './sector-industrial.ts';
import { campusSurfaceAt } from './sector-campus.ts';
import { SectorFinishes } from './sector-finishes.ts';
import type { ContainerKind } from './sector.ts';
import type { Building, Exit, Solid } from './sector.ts';
import type { SectorEditable } from './sector-editables.ts';
import type { EnemyKind, ItemId, LootKind, WeaponId } from './data.ts';
import { ModelParts } from './model-parts.ts';
import type { XYZ } from './model-parts.ts';
import { ar56ModularRecipe, weaponRecipes } from './models/weapons.ts';
import { ar56ForegripHand } from './models/ar56-model.ts';
import type { Ar56HandVariant } from './ar56-hand-tuning.ts';
import { knifeRecipe } from './models/knife.ts';
import { buildLootContainer, isNewLootContainer, toolboxLidGeometry, workJacketGeometry } from './models/loot-containers.ts';
import type { NewLootContainer } from './models/loot-containers.ts';
import { ReflexSightModel, reflexSightHeight } from './models/reflex-sight.ts';
import { HolographicSightModel, holographicSightHeight } from './models/holographic-sight.ts';
import { FieldOpticModels, fieldOptics } from './models/field-optics.ts';
import type { ScopeStyle } from './models/field-optics.ts';
import { buildModularHandguard } from './models/modular-handguards.ts';
import { universalStocks } from './models/universal-stocks.ts';
import { foregrips } from './models/foregrips.ts';
import { rearGrips } from './models/rear-grips.ts';
import { muzzleDevices } from './models/muzzle-devices.ts';
import { mountS12kDrum, shotgunPartRecipes } from './models/shotgun-parts.ts';
import { EchoModels, EchoRig } from './models/echo.ts';
import { DrifterModels, DrifterRig } from './models/drifter.ts';
import { CharmModels, isCharmModel } from './models/charm-props.ts';
import { bellShell, beveledBlock, bottleShell, candyJar, canisterShell, canteenShell, capsuleShell, ceramicMask, enamelCup, foldedPacket, fracturedGlass, gimbalRing,
  hexSocket, hourglassBulb, ingotBlank, lampHood, negativeStrip, obsidianDisc, obsidianGlint, openSleeve, perforatedFlange,
  screwRidge, sewingStand, specimenHeart, spurGear, tornLeaf, waxGrip, waxStampFace } from './models/prop-geometry.ts';
import type { AnomalyKind } from './data.ts';
import { buildProp, isBatchedProp } from './props.ts';
import type { PropFinish, PropShape } from './props.ts';
import { StudioAssets } from './studio-assets.ts';
import { isStudioItem, studioSize } from './studio-placement.ts';
import { isGlbItem } from './item-glb-ids.ts';
import type { StudioAssetId, StudioPlacement } from './studio-placement.ts';
import { isWearable, WearableModels } from './wearables.ts';
import { HumanModels, humanVariant } from './human-model.ts';
import type { Appearance } from './appearance.ts';
import type { EyeTreatment } from './cartoon-face.ts';
import type { HumanRevision, HumanStyle } from './human-model.ts';
import type { PlayerArmPalette, ShoulderProfile } from './human-outfits.ts';
import { humanMotion } from './human-motion.ts';
import { characterKit, firstFirearm } from './inventory.ts';
import type { Kit, Stack } from './inventory.ts';
import { acceptsMod, attachmentDefinitions } from './weapon-stats.ts';
import type { AttachmentId } from './weapon-stats.ts';
import { skinArtSources, skins, skinZoneStyle, supportsSkin, zeroFrequencyPalette } from './skins.ts';
import { partZone } from './skin-zones.ts';
import type { Zone } from './skin-zones.ts';
import { isSkin } from './skins.ts';
import type { SkinArtwork, SkinId } from './skins.ts';
import { addZeroFrequencyDetails } from './zero-frequency.ts';
import { addVioletProjection, violetPanel } from './violet-protocol.ts';
import { applyAttachmentFinish } from './attachment-finishes.ts';
import { applyCandyFinish } from './candy-riot.ts';

type Shape = OutdoorPart[0] | PropShape | 'jacket' | 'toolboxLid';
type Stamp = {shape:Shape; color:number; matrix:T.Matrix4};
type Build = (shape:Shape,color:number,x:number,y:number,z:number,w:number,h:number,d:number,
  rx?:number,ry?:number,rz?:number,finish?:PropFinish) => void;
export type ActorModel = {root:T.Group; torso:T.Group; head:T.Group; limbs:T.Group[]; flash:T.Mesh; hit:T.Mesh;
  holdRifle?:(ready:boolean)=>void; updateGear?:()=>void; updateArmorPose?:()=>void; disposeSleeves?:()=>void};
export type WeaponHandPose={variant:Ar56HandVariant;node:T.Object3D;placement?:T.Matrix4};
export type WeaponModel = {root:T.Group; flash:T.Mesh; sightHeight:number; viewDepth:number; lowOptic?:boolean; scope?:ScopeStyle;
  posePump?:(amount:number)=>void; handPose?:WeaponHandPose};

/** 外部 GLB 枪体的对齐参数（在枪空间里的缩放与位移）。 */
export type GunGlbFit = {scale:number; position:XYZ};
export type GunGlbMounts = {
  optic?:readonly [height:number,depth:number,riser:number];
  muzzle?:{exit:XYZ;barrel:string;parts:readonly string[]};
  foregrip?:XYZ;
  hands?:Partial<Record<'firing-hand'|'support-hand',XYZ>>;
};
export type GunGlb = {scene:T.Object3D; fit:GunGlbFit; mounts?:GunGlbMounts};

/** GLB 原型由浏览器入口预加载后注册；Node 测试和加载失败时这里为空，走程序化模型。 */
const gunGlbs = new Map<WeaponId,GunGlb>();
export function registerGunGlb(id:WeaponId,model:GunGlb) {gunGlbs.set(id,model);}

// Game-model mounting points, in the same local space as each weapon recipe.
const opticMounts:Partial<Record<WeaponId,readonly [height:number,depth:number,riser:number]>>={
  g36c:[.203,-.76,.012],scar:[.156,-.67,0],mk47:[.121,-.68,0],
  aug:[.117,-.45,0],hk416:[.121,-.595,0],s12k:[.126,-.575,0],
  mosin:[.117,-.584,.016],sv98:[.136,-.558,0],svd:[.144,-.587,0],
  fal:[.130,-.57,.025],scarh:[.138,-.67,0],ak308:[.147,-.65,0],
  mp5:[.135,-.53,.026],uzi:[.138,-.59,.027],
};
const sideOpticMounts:Partial<Record<ItemId,readonly [height:number,depth:number,riser:number]>>={
  optic_mosin_3x:[.103,-.518,0],optic_svd_35x:[.111,-.575,0],
};
const mp5StockParts=['stock-collar','stock-shell','stock-inset','stock-pad'];
const akmHandguardParts=['handguard-core','lower-handguard','handguard-grain','upper-handguard','lower-handguard-edge'];
const rearGripDetails=['grip-heel','grip-panel','grip-palm-panel','grip-rib-1','grip-rib-2','grip-rib-3'];
const scarFactoryMuzzle={barrel:'barrel',parts:['muzzle-device','muzzle-collar','muzzle-slot-1','muzzle-slot-2','muzzle-slot-3','muzzle-crown']};
const factoryMuzzle:Partial<Record<WeaponId,{barrel:string;parts:readonly string[]}>>={
  ar56:{barrel:'forward-barrel',parts:['muzzle-device','muzzle-core','muzzle-collar','muzzle-slots']},
  akm:{barrel:'barrel',parts:['muzzle','muzzle-shadow']},
  g36c:{barrel:'barrel-collar',parts:['flash-hider-base','flash-hider-tip','flash-hider-slot--1','flash-hider-slot-1']},
  aug:{barrel:'barrel',parts:['muzzle-collar','muzzle-device']},
  hk416:{barrel:'barrel',parts:['muzzle-collar','muzzle-device','muzzle-side-slot']},
  p12:{barrel:'forward-tube',parts:['muzzle-band','muzzle-shadow']},
  s12k:{barrel:'barrel',parts:['muzzle','muzzle-band','muzzle-face']},
  scar:scarFactoryMuzzle,scarh:scarFactoryMuzzle,
  fal:{barrel:'barrel',parts:['muzzle-device','muzzle-crown']},
  ak308:{barrel:'barrel',parts:['muzzle-device']},
  mk47:{barrel:'barrel',parts:['muzzle-device','muzzle-collar','muzzle-slot-1','muzzle-slot-2','muzzle-slot-3','muzzle-crown']},
  uzi:{barrel:'barrel',parts:['muzzle-crown']},
};

/* 第一人称视图模型的整体缩放。所有枪共用同一个挂点距离，
   但手枪的握把离相机太近，按步枪的尺寸摆会占掉半个屏幕，
   这里给 k9 单独收一档。只影响手上那把；掉落物、图标、检视仍用原尺寸。 */
const firstPersonScale:Partial<Record<WeaponId,number>>={k9:.70};

/* 带贴图的收集品：原型由 item-glb.ts 预加载后注册，这里只负责克隆。
   没注册（未加载完 / 加载失败）时给一个同尺寸的占位方块，
   让图标、检视、掉落物三处都不会拿到空节点。 */
const itemGlbs = new Map<string,T.Object3D>();
export function registerItemGlb(id:string,scene:T.Object3D) {itemGlbs.set(id,scene);}
export function itemGlbReady(id:string) {return itemGlbs.has(id);}

/* 开火视觉统一色：枪口焰与曳光弹道共用常见的橙黄，改这里即可同时生效。
   两者都用普通透明混合而不是加色：细长曳光的多个面、霰弹的多条弹道若叠加
   加色会被冲成白黄，普通混合才能保证画面上就是橙黄火光。 */
export const FIRE_COLOR = 0xffa831;



const containers:Record<Exclude<LootKind,'echo_core'|NewLootContainer>, [number,number]> = {
  file:[0x687b75,0xa1a796], supply:[0x405846,0xa8a467],
  medical:[0xb4bcab,0x9a4741], sealed:[0x3d5352,0xa8d0af], corpse:[0x6b6450,0xbe9a61],
  anomaly:[0x5b7976,0x8acec2], drop:[0x646f55,0xa79c70],
  trash:[0x4d564c,0x9aa08a], duffel:[0x6d5b42,0xbfa87c], weapon:[0x3f4a41,0xb6a06a],
  gear:[0x46523f,0x93a06e], vault:[0x39424a,0xc0b48a], vaultPrivate:[0x3f2b2d,0x9c7b46],
};

export class AssetFactory {
  readonly studio=new StudioAssets();
  private sectorStudioBatches:T.InstancedMesh[]=[];
  private readonly sectorFinishes=new SectorFinishes();
  private reflexSight?:ReflexSightModel;
  private holographicSight?:HolographicSightModel;
  private fieldOpticModels?:FieldOpticModels;
  private echoes?:EchoModels;
  private drifters?:DrifterModels;
  private materials = new Map<number,T.MeshStandardMaterial>();
  private propGlass = new Map<number,T.MeshStandardMaterial>();
  private skinTextures = new Map<SkinArtwork,T.Texture>();
  private skinLoads = new Map<SkinArtwork,Promise<boolean>>();
  private skinMaterials = new Map<string,T.MeshStandardMaterial>();
  private extra: (T.Material | T.Texture | T.BufferGeometry)[] = [];
  private propPrototypes=new Map<string,T.Group>();
  /* 同一类容器外形一致，描边几何复用；材质每箱一份，因为透明度各不相同 */
  private outlines = new Map<string,T.EdgesGeometry>();
  readonly geometry:Record<Shape,T.BufferGeometry> = {
    box:new T.BoxGeometry(), barrel:new T.CylinderGeometry(.5,.5,1,8),
    wedge:new T.CylinderGeometry(.5,.5,1,3), shard:new T.OctahedronGeometry(.5),
    plane:new T.PlaneGeometry(), cone:new T.CylinderGeometry(.16,.5,1,8),bevel:beveledBlock(),
    sleeve:openSleeve(),hex:new T.CylinderGeometry(.5,.5,1,6),nut:hexSocket(),gear:spurGear(),
    thread:screwRidge(),perforated:perforatedFlange(),canteen:canteenShell(),negative:negativeStrip(),
    enamelCup:enamelCup(),lampHood:lampHood(),candyJar:candyJar(),sewingStand:sewingStand(),packet:foldedPacket(),
    ingot:ingotBlank(),ceramicMask:ceramicMask(),specimenHeart:specimenHeart(),
    bellShell:bellShell(),waxStamp:waxStampFace(),waxGrip:waxGrip(),obsidianDisc:obsidianDisc(),
    obsidianGlint:obsidianGlint(),tornLeaf:tornLeaf(),
    fracturedGlass:fracturedGlass(),gimbalRing:gimbalRing(),hourglassBulb:hourglassBulb(),
    capsuleShell:capsuleShell(),bottleShell:bottleShell(),canisterShell:canisterShell(),
    jacket:workJacketGeometry(),
    toolboxLid:toolboxLidGeometry(),sandbag:sandbagGeometry(),hollowTube:hollowTubeGeometry(),
    campusGrid:campusGridGeometry(),
  };
  /* 受击高亮板仍是白色；枪口焰单独用橙黄材质，两者不能共用一份材质。 */
  readonly impact = new T.MeshBasicMaterial({color:0xffffff});
  readonly muzzleFlash = new T.MeshBasicMaterial({
    color:FIRE_COLOR, transparent:true, opacity:.92, depthWrite:false,
  });
  private modelParts=new ModelParts(this.geometry,color=>this.material(color));
  private wearables=new WearableModels(color=>this.material(color));
  private charms=new CharmModels();
  private humans=new HumanModels(color=>this.material(color),this.wearables);

  dispose() {
    this.sectorStudioBatches.forEach(batch=>batch.dispose());
    this.sectorFinishes.dispose();
    this.studio.dispose();
    this.reflexSight?.dispose();
    this.holographicSight?.dispose();
    this.fieldOpticModels?.dispose();
    this.echoes?.dispose();
    this.drifters?.dispose();
    this.humans.dispose();
    this.wearables.dispose();
    this.charms.dispose();
    this.modelParts.dispose();
    Object.values(this.geometry).forEach(g => g.dispose());
    this.materials.forEach(m => m.dispose());
    this.propGlass.forEach(m => m.dispose());
    this.propGlass.clear();
    this.skinMaterials.forEach(m => m.dispose());
    this.skinTextures.forEach(t => t.dispose());
    this.extra.forEach(resource => resource.dispose());
    this.propPrototypes.clear();
    this.outlines.forEach(g => g.dispose());
    this.impact.dispose();
    this.muzzleFlash.dispose();
    /* 贴图物品的原型常驻内存：几何、材质和那张 baseColor 贴图都要显式释放 */
    for (const scene of itemGlbs.values()) {
      scene.traverse(object=>{
        const mesh=object as T.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        for (const material of (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as T.MeshStandardMaterial[]) {
          material.map?.dispose();
          material.dispose();
        }
      });
    }
    itemGlbs.clear();
  }

  material(color:number) {
    let material = this.materials.get(color);
    if (!material) {
      material = new T.MeshStandardMaterial({color, flatShading:true, roughness:.91});
      this.materials.set(color,material);
    }
    return material;
  }

  /* 涂装贴图按皮肤共用一份：UV 是米制物体空间，所以同一张迷彩可以铺满所有枪。
     贴图 URL 尚未注册时返回空，材质退回原厂色，不至于把枪画成黑的。 */
  skinTexture(skin:SkinId) {
    return this.camo(skin);
  }

  /* 贴图是异步解码的；没解码完就渲染会得到一张全黑的图，调用方应先问一句。 */
  skinReady(skin:SkinId) {
    return !skins[skin].artwork||Boolean(this.camo(skin)?.image);
  }

  whenSkinReady(skin:SkinId) {
    if (this.skinReady(skin)) return Promise.resolve(true);
    const artwork=skins[skin].artwork;
    return (artwork && this.skinLoads.get(artwork)) ?? Promise.resolve(false);
  }

  private camo(skin:SkinId) {
    const spec=skins[skin],artwork=spec.artwork;
    const source=artwork && skinArtSources[artwork];
    if (!artwork || !source) return undefined;
    const cached=this.skinTextures.get(artwork);
    if (cached) return cached;
    let loaded:(success:boolean)=>void=()=>{};
    this.skinLoads.set(artwork,new Promise(resolve=>{loaded=resolve;}));
    const texture=new T.TextureLoader().load(source,()=>loaded(true),undefined,()=>loaded(false));
    texture.name=`skin:${artwork}`;
    texture.colorSpace=T.SRGBColorSpace;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.repeat.set(spec.repeat,spec.repeat);
    texture.anisotropy=4;
    this.skinTextures.set(artwork,texture);
    return texture;
  }

  /* 皮肤材质独立成一份缓存：地图网格按色值共享材质，涂装绝不能挂到那份上去。
     分区决定处理方式：paint 贴迷彩、solid 压成纯色、factory 保持原厂；
     keep 里的材料槽即使在该区也走原厂。 */
  skinMaterial(base:number,skin:SkinId,weapon:WeaponId,zone:Zone,slot:string,part:string,geometry?:T.BufferGeometry) {
    const spec=skins[skin];
    const style=skinZoneStyle(skin,weapon,zone,slot,part);
    const mode=style?.mode ?? 'paint';
    if (mode==='factory' || style?.keep?.includes(slot)) return this.material(base);
    const violet=skin==='violet-protocol';
    const panel=violet ? violetPanel(part) : undefined;
    const map=mode==='paint' && (!violet || panel) ? this.camo(skin) : undefined;
    if (mode==='paint' && !map && !violet) return this.material(base);
    const key=`${skin}:${weapon}:${zone}:${mode}:${slot}:${base}:${geometry?'glb':'recipe'}:${panel??''}`;
    let material=this.skinMaterials.get(key);
    if (!material) {
      const color=panel && map ? new T.Color(0xffffff) : new T.Color(base)
        .lerp(new T.Color(style?.tintColor ?? spec.tintColor),style?.tint ?? spec.tint);
      const relief=panel==='magazine' && slot==='mag-rib' ? 1.28 : 1;
      color.multiplyScalar((style?.shade ?? spec.shade)*relief);
      material=new T.MeshStandardMaterial({
        color,...(map ? {map} : {}),flatShading:true,roughness:spec.roughness,
      });
      if (skin==='zero-frequency' && geometry) addZeroFrequencyDetails(material,slot,geometry);
      if (panel && map) addVioletProjection(material,panel);
      this.skinMaterials.set(key,material);
    }
    return material;
  }

  private glassMaterial(color:number) {
    let material=this.propGlass.get(color);
    if (!material) {
      material=new T.MeshStandardMaterial({color,flatShading:true,roughness:.27,transparent:true,opacity:.24,depthWrite:false});
      this.propGlass.set(color,material);
    }
    return material;
  }

  mesh(shape:Shape,color:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0,finish?:PropFinish) {
    const material=finish==='glass' ? this.glassMaterial(color) : this.material(color);
    const mesh=new T.Mesh(this.geometry[shape],material);
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.rotation.set(rx,ry,rz);
    mesh.castShadow=mesh.receiveShadow=!material.transparent;
    return mesh;
  }

  private assembly(root:T.Object3D):Build {
    return (...args) => root.add(this.mesh(...args));
  }

  private sign(text:string, base:string, ink:string, w:number,h:number) {
    const canvas=document.createElement('canvas');
    canvas.width=512; canvas.height=96;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle=base; ctx.fillRect(0,0,512,96);
    ctx.strokeStyle=ink; ctx.lineWidth=3; ctx.strokeRect(7,7,498,82);
    ctx.textBaseline='middle'; ctx.fillStyle=ink; ctx.textAlign='center';
    ctx.font='bold 47px "Microsoft YaHei", monospace';
    ctx.fillText(text,256,48,461);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshBasicMaterial({map});
    this.extra.push(map,material);
    const sign=new T.Mesh(this.geometry.plane,material);
    sign.scale.set(w,h,1);
    return sign;
  }

  sector(solids:Solid[],separateOutdoorProps=false,editableStructures=false,
    authored?:{containers:readonly StationContainer[];outdoorParts:readonly OutdoorPart[];props:readonly StationProp[]}) {
    const root=new T.Group();
    const placements:StudioPlacement[]=[];
    const stamps:Stamp[]=[];
    let activeStamps=stamps;
    const dummy=new T.Object3D();
    const placementTransform=new T.Object3D();
    let transform:T.Matrix4|undefined;
    const place=(x:number,y:number,z:number,yaw:number,scale:[number,number,number])=>{
      placementTransform.position.set(x,y,z);
      placementTransform.rotation.y=yaw;
      placementTransform.scale.set(...scale);
      placementTransform.updateMatrix();
      transform=placementTransform.matrix;
    };
    const add:Build=(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) => {
      dummy.position.set(x,y,z); dummy.scale.set(w,h,d); dummy.rotation.set(rx,ry,rz);
      dummy.updateMatrix();
      const matrix=dummy.matrix.clone();
      if (transform) matrix.premultiply(transform);
      activeStamps.push({shape,color,matrix});
    };
    root.add(editableStructures ? this.sectorFinishes.build([],true,[]) : this.sectorFinishes.build(solids));

    // Container bodies are decorated separately. They still share the solid map geometry.
    for (const solid of authored?solids:solids.slice(0,-containerSites.length)) {
      if (editableStructures && isSectorEditableSolid(solid)) continue;
      this.sectorSolid(add,solid,placements);
    }
    const containerStamps:Stamp[]=[];
    if (separateOutdoorProps) activeStamps=containerStamps;
    if (authored) {
      for (const c of authored.containers) {
        place(c.x,c.y??0,c.z,c.yaw,c.scale);
        this.caseParts(add,c.kind,0,0);
      }
      transform=undefined;
    } else {
      for (const c of containerSites)
        this.caseParts((shape,color,x,y,z,...size)=>add(shape,color,x,y+(c.y??0),z,...size),c.kind,c.x,c.z);
    }
    activeStamps=stamps;
    if (!editableStructures) for (const building of buildings) this.building(root,add,building);
    for (const exit of exits) this.exit(root,add,exit);
    for (const {x,z,id,name} of reservedExits) {
      const notice=this.sign(id+' / '+name+' · 封闭','#3b3930','#d4ba8c',4.0,.60);
      notice.position.set(x+(id==='C'?-8.7:0),2.15,z+(id==='D'?7.7:0));
      notice.rotation.y=id==='C'?Math.PI/2:Math.PI;
      root.add(notice);
    }

    for (const pad of pads) {
      const {x,z,w,d,kind}=pad;
      if (x>industrialDistrict.x1&&x<industrialDistrict.x2&&z>industrialDistrict.z1&&z<industrialDistrict.z2) continue;
      if (kind==='parking') for (let i=0;i<w-5;i+=4.8)
        add('box',0xa9a178,x-w/2+3+i,.021,z+d*.22,.085,.009,5.2);
      if (kind==='loading') for (const side of [-1,1])
        add('box',0x9d875e,x+side*(w/2-1),.021,z,.10,.008,d-3);
    }
    if (separateOutdoorProps) {
      const outdoorGroup=new T.Group();
      outdoorGroup.name='sector-editable-outdoors';
      this.addOutdoorPreview(outdoorGroup);
      root.add(outdoorGroup);
    } else for (const part of authored?.outdoorParts??outdoors.parts) add(...part);
    for (const {module,item,position:[x,y,z]} of authored?.props??[]) {
      const yaw=item.yaw*Math.PI/180;
      if (module.source==='studio') placements.push({id:module.asset,x,y,z,yaw,scale:item.scale});
      else if (module.source==='sector') {
        const model=this.sectorEditable(module.asset);
        model.position.set(x,y,z);
        model.rotation.y=yaw;
        model.scale.set(...item.scale);
        root.add(model);
      } else {
        place(x,y,z,yaw,item.scale);
        const {parts}=assembleOutdoors([{kind:module.asset,x:0,z:0,quarter:0,scale:1,color:item.tint}]);
        for (const part of parts) add(...part);
        transform=undefined;
      }
    }
    this.connectorPaving(add);
    industrialMarkings.forEach(([x,z,w,d,angle=0,color=0xb7a16e],index)=>
      add('box',color,x,.016+index*.00004,z,w,.005,d,0,angle));
    for (const {x,y,z,text} of connectorSigns) {
      const station=text==='07 号转播站';
      const label=this.sign(text,'#303c33',station?'#f0deaa':'#d8cfaa',station?6.45:2.48,station?.73:.51);
      label.position.set(x,y,z+(station?.058:0));
      root.add(label);
    }
    // Roads, maintenance lanes and markings share world coordinates with the tactical map.
    for (const road of roads) {
      const {x,z,w,d,kind}=road, horizontal=w>d;
      if (kind!=='main') continue;
      const length=Math.max(w,d);
      for (let offset=-length/2+3;offset<length/2-2;offset+=7) {
        const px=x+(horizontal?offset:0), pz=z+(horizontal?0:offset);
        if (roads.some(other=>other!==road && Math.abs(px-other.x)<other.w/2+.4 && Math.abs(pz-other.z)<other.d/2+.4)) continue;
        add('box',0x918b6c,px,.023,pz,horizontal?2.4:.12,.008,horizontal?.12:2.4);
      }
    }
    for (const [x,z] of [[-9,-142],[9,-68],[-9,65],[9,130],[-67,9],[-130,-9],[67,9],[130,-9]]) {
      add('box',0x3c4b44,x,3.1,z,.15,6.2,.15);
      add('box',0x4d554b,x,6.1,z-.56,.14,.13,1.13);
      add('box',0xd1bb8a,x,6.01,z-1.08,.37,.18,.56);
      add('box',0x778475,x,.16,z,.50,.32,.50);
    }
    for (const [index,tower] of towers.entries()) this.tower(root,add,tower.x,tower.z,tower.scale,index===0);
    for (const {x,z,id,name} of starts) {
      const marker=this.sign(id+' / '+name,'#363731','#e4cb90',3.7,.49);
      marker.position.set(x-3,2.25,z-3.5);root.add(marker);
      add('box',0x566156,x-3,1,z-3.5,.15,2,.15);
    }

    let scatter=84;
    const random=() => ((scatter=(scatter*1664525+1013904223)>>>0)/4294967296);
    for (let i=0;i<300;i++) {
      const x=(random()*2-1)*(bounds-2), z=(random()*2-1)*(bounds-2);
      if (buildings.some(b => Math.abs(x-b.x)<b.w*.53 && Math.abs(z-b.z)<b.d*.53)) continue;
      if (roads.some(road=>Math.abs(x-road.x)<road.w/2 && Math.abs(z-road.z)<road.d/2)) continue;
      if (connectorPaving.some(patch=>Math.abs(x-patch.x)<patch.w/2 && Math.abs(z-patch.z)<patch.d/2)) continue;
      if (industrialSurfaceAt(x,z)!=='grass'||campusSurfaceAt(x,z)!=='grass') continue;
      const size=.15+random()*.45;
      add('box', i%3===0 ? 0x62705c : 0x3e4c44,x,.03,z,size,.055,size*.45,0,random()*Math.PI);
      if (i%4===0) this.grass(add,x,z,random());
    }
    for (const side of [-1,1]) for (let i=0;i<30;i++) {
      const x=side*(bounds+2+random()*17), z=-bounds+i*13.6+random()*3;
      if (i%3===0) {
        const w=4+random()*7, h=3+random()*6;
        add('box',0x4a5b54,x,h/2,z,w,h,4);
        add('box',0x52615a,x,h+.15,z,w+.45,.3,4.6);
      } else this.tree(add,x,z,1+random()*1.7);
    }
    const containers=new T.Group();
    containers.name='reference-containers';
    for (const [target,records] of [[root,stamps],[containers,containerStamps]] as const) for (const shape of Object.keys(this.geometry) as Shape[]) {
      const entries=records.filter(stamp => stamp.shape===shape);
      if (!entries.length) continue;
      const instances=new T.InstancedMesh(this.geometry[shape],this.material(0xffffff),entries.length);
      const color=new T.Color();
      entries.forEach((entry,i) => {
        instances.setMatrixAt(i,entry.matrix);
        instances.setColorAt(i,color.setHex(entry.color));
      });
      instances.castShadow=true;
      instances.receiveShadow=true;
      target.add(instances);
    }
    if (separateOutdoorProps) root.add(containers);
    this.sectorStudioBatches.push(...this.studio.addBatches(root,placements));
    return root;
  }

  private sectorSolid(add:Build,solid:Solid,placements:StudioPlacement[]) {
    if (solid.decorated) return;
    // The finish mesh supplies the visible wall faces and their shadow casters.
    if (solid.architecture?.kind==='shell'||solid.architecture?.kind==='partition') return;
    const {x,z,w,d,y,h,surface,tone}=solid;
    if (solid.studio) {
      placements.push({...solid.studio,x,y,z});
      return;
    }
    const color=tone ?? (surface==='steel' ? 0x65796f : surface==='wood' ? 0x706858 : surface==='glass' ? 0x557f83 : 0x758278);
    if (solid.rail || solid.fence) {
      const horizontal=w>d,length=Math.max(w,d),segments=Math.ceil(length/(solid.rail?2:3));
      if (solid.fence) add('box',0x566259,x,y+h*.38,z,w,h*.76,d);
      for (const height of [h*.76,h-.05]) add('box',0x707967,x,y+height,z,w,.08,d);
      if (solid.rail) add('box',0x626c62,x,y+.38,z,w,.075,d);
      for (let i=0;i<=segments;i++) {
        const offset=(i/segments-.5)*length;
        add('box',0x58675f,x+(horizontal?offset:0),y+h/2,z+(horizontal?0:offset),.13,h,.13);
      }
      return;
    }
    if (solid.furniture) {
      add('box',color,x,y+h-.075,z,w,.15,d);
      for (const dx of [-1,1]) for (const dz of [-1,1])
        add('box',0x4a534a,x+dx*w*.42,y+(h-.1)/2,z+dz*d*.38,.13,h-.1,.13);
      add('box',0x625f53,x,y+h*.58,z+d*.40,w*.85,.19,.12);
      return;
    }
    add('box',color,x,y+h/2,z,w,h,d);
    if (surface==='concrete' && y===0 && h>2) {
      add('box',0x4d5b52,x,.24,z,w+.035,.47,d+.035);
    }
    if (surface==='steel' && y===0 && w>1.5 && d>3 && h>1.5) {
      for (let offset=-d/2+.35; offset<d/2; offset+=.4) {
        add('box',0xa4a490,x,h*.5,z+offset,w+.05,h*.92,.075);
      }
      for (const side of [-1,1]) add('box',0x3d4d47,x,h/2,z+side*(d/2-.06),w+.09,h,.13);
    }
    if (surface==='wood' && h>.6) {
      for (const side of [-1,1]) {
        add('box',0x9a8763,x+side*w*.29,h/2,z,.12,h+.04,d+.045);
        add('box',0x4b4d3d,x,h/2,z+side*d*.33,w+.035,.12,.095);
      }
    }
  }

  sectorEditable(entry:SectorEditable) {
    const root=new T.Group(),world=new T.Group(),placements:StudioPlacement[]=[];
    const add=this.assembly(world);
    for (const solid of entry.solids) this.sectorSolid(add,solid,placements);
    if (entry.building) {
      world.add(this.sectorFinishes.build(entry.solids,false,[entry.building]));
      this.building(world,add,entry.building);
    }
    for (const {id,x,y,z,yaw,scale} of placements) {
      const model=this.studio.model(id);
      model.position.set(x,y,z);
      model.rotation.y=yaw??0;
      if (scale) model.scale.set(...scale);
      world.add(model);
    }
    world.position.set(-entry.position[0],-entry.position[1],-entry.position[2]);
    root.add(world);
    return root;
  }

  private addOutdoorPreview(root:T.Group) {
    const dummy=new T.Object3D(),color=new T.Color();
    for (const shape of Object.keys(this.geometry) as Shape[]) {
      const entries=outdoors.parts.filter(part=>part[0]===shape);
      if (!entries.length) continue;
      const batch=new T.InstancedMesh(this.geometry[shape],this.material(0xffffff),entries.length);
      entries.forEach(([,tint,x,y,z,w,h,d,rx=0,ry=0,rz=0],i)=>{
        dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();
        batch.setMatrixAt(i,dummy.matrix);batch.setColorAt(i,color.setHex(tint));
      });
      root.add(batch);
    }
  }

  private connectorPaving(add:Build) {
    for (const {x,z,w,d,surface,marks,long} of connectorPaving) {
      if (surface==='walk') {
        for (const side of [-1,1]) {
          add('box',0x929286,x+(long?side*(w/2-.07):0),.029,z+(long?0:side*(d/2-.07)),long?.14:w,.055,long?d:.14);
        }
      }
      if (marks==='parking') {
        for (const side of [-1,1]) {
          for (let offset=-w/2+5;offset<w/2-3;offset+=4.6)
            add('box',0xb2ab92,x+offset,.027,z+side*(d/2-4.8),.095,.007,7.25);
          add('box',0xa9a587,x,.026,z+side*(d/2-8.4),w-7,.006,.09);
        }
      }
      if (marks==='plaza') {
        for (const side of [-1,1]) add('box',0xb7a982,x+side*7.5,.029,z,.13,.006,10.4);
      }
      if (marks==='checkpoint') for (const side of [-1,1]) {
        add('box',0xada787,x+side*3.6,.027,z,.12,.007,d-2);
        for (const offset of [-7,1,8]) {
          add('box',0xb0aa91,x+side*2.2,.027,z+offset,.13,.007,1.8);
          add('box',0xb0aa91,x+side*2.2-.21,.027,z+offset-.53,.12,.007,.63,0,.59);
          add('box',0xb0aa91,x+side*2.2+.21,.027,z+offset-.53,.12,.007,.63,0,-.59);
        }
      }
    }
  }

  private building(root:T.Group,add:Build,b:Building) {
    add('box',0x414e48,b.x,b.h+.33,b.z,b.w+.74,.12,b.d+.73);
    const sign=this.sign(b.sign,'#26332c','#ddd0a9',Math.min(6,b.w*.45),.78);
    sign.position.set(b.x+Math.min(2,b.w*.14),b.h-.43,b.z+b.d/2+.18);
    root.add(sign);
    for (const side of ['n','s','e','w'] as const) {
      const horizontal=side==='n'||side==='s';
      const fixed=horizontal ? b.z+(side==='s' ? b.d/2 : -b.d/2) : b.x+(side==='e' ? b.w/2 : -b.w/2);
      for (const [p,width] of b.doors[side] ?? []) {
        for (const offset of [-1,1]) {
          const position=p+offset*(width/2+.045);
          add('box',0x384b43,horizontal ? position : fixed,1.42,horizontal ? fixed : position,
            horizontal ? .16 : .43,2.84,horizontal ? .43 : .16);
        }
        add('box',0xb59258,horizontal ? p : fixed,2.81,horizontal ? fixed : p,
          horizontal ? width+.2 : .42,.15,horizontal ? .42 : width+.2);
        add('box',0x918a66,horizontal ? p : fixed,.024,horizontal ? fixed : p,
          horizontal ? width : .65,.04,horizontal ? .65 : width);
      }
      for (const [p,width] of b.windows?.[side] ?? []) {
        for (const y of [1.25,1.82,2.38]) {
          add('box',0x324942,horizontal?p:fixed,y,horizontal?fixed:p,
            horizontal?width+.12:.38,.085,horizontal?.38:width+.12);
        }
        for (const along of [p-width/2,p,p+width/2]) {
          add('box',0x354d44,horizontal?along:fixed,1.82,horizontal?fixed:along,
            horizontal?.085:.39,1.21,horizontal?.39:.085);
        }
      }
    }
    for (const [offset,depth] of [[-.34,.34],[.39,-.32]]) {
      const x=b.x+b.w*offset,z=b.z+b.d*depth;
      add('box',0x929184,x,b.h-.43,z,1.65,.17,.27);
      add('box',b.light,x,b.h-.53,z,1.47,.09,.17);
    }
    for (const [level,label] of (b.floors??[]).entries()) {
      const inside=this.sign((level+1)+'F / '+label,'#37433a','#e4dab6',5.6,.48);
      const shaft=b.stair!;
      inside.position.set(b.x+shaft.x,level*floorHeight+2.29,b.z+shaft.z-5.0);
      root.add(inside);
      const entrance=this.sign((level+1)+'F / '+label,'#37433a','#e4dab6',5.6,.48);
      entrance.position.set(b.x+shaft.x,level*floorHeight+2.29,b.z+shaft.z+5.0);
      entrance.rotation.y=Math.PI;
      root.add(entrance);
    }
    if (b.h<5) {
      add('box',0x536157,b.x-b.w*.25,b.h+.76,b.z-.9,2.2,.89,1.45);
      for (let i=0;i<5;i++) add('box',0x849089,b.x-b.w*.25-.7+i*.35,b.h+1.21,b.z-.9,.08,.08,1.4);
    } else {
      for (const side of [-1,1]) add('box',0x67756a,b.x+side*b.w*.34,b.h+.66,b.z,1.2,.65,b.d*.8);
    }
    if (b.id==='broadcast') {
      const roof=b.h+.39;
      add('box',0x646d62,b.x+14,roof+.14,b.z-7,14,.26,8);
      for (const dx of [-19,-15,-11]) {
        add('box',0x46554c,b.x+dx,roof+.2,b.z+7,2.8,.4,1.9);
        add('barrel',0x8b826d,b.x+dx,roof+1.9,b.z+7,.12,3.7,.12);
        for (const height of [2.2,2.8,3.4])
          add('box',0x9d9475,b.x+dx,roof+height,b.z+7,2.0,.085,.085);
      }
      for (const dx of [9,14,19]) add('box',0x5c685d,b.x+dx,roof+.71,b.z-10,2.6,1.03,3.0);
      for (const side of [-1,1]) {
        add('box',0x7f8270,b.x,roof+.38,b.z+side*(b.d/2-.12),b.w,.52,.20);
        add('box',0x7f8270,b.x+side*(b.w/2-.12),roof+.38,b.z,.20,.52,b.d);
      }
    }
  }

  private exit(root:T.Group,add:Build,e:Exit) {
    const {x,z}=e;
    add('barrel',0x4d6455,x,.019,z,e.radius*2,.03,e.radius*2);
    for (let i=0;i<12;i++) {
      const a=i*Math.PI/6;
      add('box',0xc3c078,x+Math.cos(a)*2.36,.043,z+Math.sin(a)*2.36,.36,.025,.19,0,-a+Math.PI/2);
    }
    for (const dx of [-2.6,2.6]) {
      add('box',0x4a6357,x+dx,1.65,z-2.15,.22,3.3,.22);
      add('box',0x98e2a9,x+dx,2.92,z-2.15,.37,.36,.35);
    }
    add('box',0x495b52,x,3.04,z-2.15,5.4,.17,.23);
    const sign=this.sign(e.id+' / '+e.name,'#273d32','#c5e4ac',3.95,.56);
    sign.position.set(x,2.47,z-2.0);
    root.add(sign);
  }

  private tower(root:T.Group,place:Build,x:number,z:number,scale:number,main:boolean) {
    const add:Build=(shape,color,dx,y,dz,w,h,d,rx,ry,rz)=>place(shape,color,x+dx*scale,y*scale,z+dz*scale,w*scale,h*scale,d*scale,rx,ry,rz);
    for (const dx of [-1.25,1.25]) for (const dz of [-1.05,1.05]) {
      add('box',0x706253,dx,8,dz,.17,16,.17);
    }
    for (let y=2;y<16;y+=2.3) {
      for (const dx of [-1.25,1.25]) {
        add('box',0x9b775c,dx,y,0,.14,.14,2.17);
        add('box',0x806d58,dx,y+1.12,0,.1,3.13,.10,Math.PI/4);
      }
      for (const dz of [-1.05,1.05]) {
        add('box',0x9b775c,0,y,dz,2.62,.14,.14);
        add('box',0x806d58,0,y+1.13,dz,.10,3.36,.1,0,0,Math.PI/4);
      }
    }
    add('box',0x474f4a,0,15.3,0,3.35,.29,2.8);
    add('barrel',0xc49875,.2,17.3,0,.16,3.5,.16);
    add('box',0xa99c82,.2,17.9,0,3.9,.12,.12);
    add('box',0xa99c82,.2,18.7,0,2.9,.12,.12);
    if (!main) return;
    const lamp=new T.Mesh(this.geometry.box,new T.MeshBasicMaterial({color:0xf4935c}));
    this.extra.push(lamp.material);
    lamp.position.set(x+.2*scale,19.2*scale,z); lamp.scale.setScalar(.36*scale);
    root.add(lamp);
    const warning=this.sign('DF / 07','#342b23','#e9ac75',2.8,.58);
    warning.position.set(x,10.6*scale,z+1.2*scale);
    root.add(warning);
  }

  private grass(add:Build,x:number,z:number,v:number) {
    for (let i=0;i<3;i++) add('wedge',0x63725a,x+i*.12,.17,z+i*.07,.13,.34+i*.07,.13,0,v+i,.18);
  }

  private tree(add:Build,x:number,z:number,size:number) {
    add('barrel',0x4b5145,x,size*.75,z,size*.19,size*1.5,size*.19);
    for (let i=0;i<3;i++) add('shard',i===1 ? 0x526a5e : 0x485e51,x,size*(1.42+i*.32),z,size*(1.72-i*.38),size*1.25,size*(1.64-i*.4),0,i*.46);
  }

  /* 密封柜：立式单门气密柜。
     档案柜是横向三道抽屉，密封柜是竖向一扇门——先让轮廓成为两种东西，
     再用胶条、四角压紧扣、铅封和观察窗把「密封」讲清楚。 */
  private sealedCase(add:Build,body:number,trim:number,x:number,z:number,w:number,d:number,h:number) {
    const front=z+d/2;
    const doorW=w*.88, doorH=h*.76, doorY=h*.50;
    /* 柜体 + 两侧立柱：让正面门板像嵌在一个框里，而不是贴在方块上 */
    add('box',body,x,h*.48,z,w,h*.94,d);
    for (const side of [-1,1])
      add('box',0x2b3838,x+side*(w/2-.014),h*.47,z,.028,h*.92,d+.012);
    /* 顶部压条、压力表、排气短管 */
    add('box',trim,x,h-.026,z,w+.055,.052,d+.045);
    add('barrel',0x232e2c,x-w*.24,h+.007,z-.02,.135,.028,.135);
    add('barrel',0x9ec9b4,x-w*.24,h+.023,z-.02,.086,.010,.086);
    add('barrel',0x2c3835,x+w*.26,h+.011,z-.13,.072,.052,.072);
    /* 门框与门板 */
    add('box',0x2a3535,x,doorY,front+.008,w*.97,doorH+.062,.022);
    add('box',body,x,doorY,front+.030,doorW,doorH,.030);
    /* 密封胶条：门周一圈，近黑、比门板更凸，是「气密」最直接的信号 */
    add('box',0x141b1a,x-doorW/2-.007,doorY,front+.034,.024,doorH+.022,.040);
    add('box',0x141b1a,x+doorW/2+.007,doorY,front+.034,.024,doorH+.022,.040);
    add('box',0x141b1a,x,doorY+doorH/2+.007,front+.034,doorW+.022,.024,.040);
    add('box',0x141b1a,x,doorY-doorH/2-.007,front+.034,doorW+.022,.024,.040);
    /* 观察窗：深色玻璃 + 内部一点微光，暗示里面封着东西。
       微光层必须比玻璃更靠前，否则会被玻璃整块挡住；亮度压到只比玻璃亮一档，
       否则 1 米内看过去就是一块发光的屏幕。 */
    add('box',0x0f1615,x,doorY+doorH*.26,front+.047,w*.31,h*.150,.014);
    add('box',0x27443c,x,doorY+doorH*.26,front+.050,w*.23,h*.088,.010);
    /* 中央转盘锁 */
    add('barrel',trim,x,doorY-doorH*.04,front+.050,.145,.034,.145,Math.PI/2);
    add('barrel',0x1b2422,x,doorY-doorH*.04,front+.058,.092,.024,.092,Math.PI/2);
    /* 指针：一条细线加中心轴，别做成一枚白胶囊，否则远看像只眼睛 */
    add('box',0xc2cfc4,x,doorY-doorH*.04+h*.014,front+.070,.009,.022,.009);
    add('barrel',0xc2cfc4,x,doorY-doorH*.04,front+.070,.018,.010,.018,Math.PI/2);
    /* 四角压紧扣：门是「压」上去的，不是拉开抽屉 */
    for (const sx of [-1,1]) for (const sy of [-1,1]) {
      const px=x+sx*doorW*.42, py=doorY+sy*doorH*.42;
      add('box',0x6d7d74,px,py,front+.046,.070,.070,.024);
      add('barrel',0x2a3634,px,py,front+.060,.036,.020,.036,Math.PI/2);
    }
    /* 封条：贴在门缝上的一小片米白标签，压两道深色折线。
       铅块造型在 3 米外只会读成一根棍子，贴纸的「标签感」反而一眼就懂 */
    add('box',0xd2cab1,x+doorW*.39,doorY+doorH*.04,front+.050,.036,doorH*.17,.008);
    add('box',0x6b6350,x+doorW*.39,doorY+doorH*.09,front+.055,.026,.006,.004);
    add('box',0x6b6350,x+doorW*.39,doorY-doorH*.01,front+.055,.026,.006,.004);
    /* 门下通风栅 */
    for (let i=0;i<4;i++)
      add('box',0x1a2422,x,doorY-doorH*.40+i*h*.034,front+.044,doorW*.34,.012,.010);
    /* 踢脚与底部阴影缝 */
    add('box',0x232e2c,x,.078,z,w*.93,.150,d*.93);
    add('box',0x161e1d,x,.008,z,w*.90,.020,d*.90);
    /* 侧面提手 */
    for (const side of [-1,1]) {
      add('box',0x232e2c,x+side*(w/2+.008),h*.60,z,.018,h*.16,d*.34);
      add('box',0x4e5d57,x+side*(w/2+.016),h*.60,z,.014,h*.055,d*.26);
    }
  }

  /* 每种容器只按 containerSpecs 建模：同一种容器在所有点位共用同一外形与尺寸。
     高柜里档案柜做三层抽屉、密封柜单独一扇气密门，其余做箱体；医疗箱多一道红十字。
     新增的五种靠轮廓区分：圆形垃圾桶、软质旅行包、细长武器箱、宽厚装备箱、带转盘的保险箱。 */
  private caseParts(add:Build,kind:ContainerKind,x:number,z:number) {
    if (isNewLootContainer(kind)) {
      buildLootContainer(add,kind,x,z);
      return;
    }
    const [body,trim]=containers[kind];
    const {w,d,h}=containerSpecs[kind];
    if (kind==='trash') {
      add('barrel',body,x,h/2,z,w,h,d);
      add('barrel',0x2c332e,x,h*.985,z,w*.84,.03,d*.84);
      add('barrel',trim,x,h*.90,z,w*1.03,.075,d*1.03);
      add('barrel',trim,x,h*.30,z,w*1.01,.045,d*1.01);
      for (const side of [-1,1]) add('box',0x333c36,x+side*w*.47,h*.62,z,.035,h*.34,.075);
      return;
    }
    if (kind==='duffel') {
      /* 下腹略宽、上口收窄，靠轮廓读出「软包」而不是木箱 */
      add('box',body,x,h*.30,z,w,h*.60,d);
      add('box',body,x,h*.69,z,w*.90,h*.42,d*.88);
      add('box',trim,x,h*.90,z,w*.84,.055,d*.80);
      for (const offset of [-.28,.28]) {
        add('box',0x453a2c,x+offset*w,h*.48,z+d/2+.012,.085,h*.96,.022);
        add('box',0x453a2c,x+offset*w,h*.48,z-d/2-.012,.085,h*.96,.022);
      }
      add('box',trim,x,h*.34,z+d/2+.014,w*.32,h*.26,.018);
      add('box',0x5d4c36,x-w*.20,h+.03,z,.045,.06,.05);
      add('box',0x5d4c36,x+w*.20,h+.03,z,.045,.06,.05);
      add('box',0x5d4c36,x,h+.055,z,w*.42,.03,.045);
      return;
    }
    if (kind==='weapon') {
      add('box',body,x,h*.5,z,w,h,d);
      add('box',0x2f372f,x,h-.028,z,w+.045,.055,d+.03);
      for (const offset of [-.34,0,.34]) {
        add('box',0x2a312b,x+offset*w,h*.56,z+d/2+.016,.085,h*.44,.03);
        add('box',trim,x+offset*w,h*.56,z+d/2+.032,.05,.05,.02);
      }
      for (const side of [-1,1]) add('box',trim,x+side*(w/2+.015),h*.58,z,.03,.095,d*.42);
      return;
    }
    if (kind==='gear') {
      add('box',body,x,h*.5,z,w,h,d);
      add('box',trim,x,h-.045,z,w+.07,.10,d+.045);
      add('box',0x333c33,x,h*.32,z,w+.02,.055,d+.02);
      for (const sx of [-1,1]) for (const sz of [-1,1])
        add('box',0x333c33,x+sx*(w/2-.02),h*.5,z+sz*(d/2-.02),.07,h+.01,.07);
      for (const side of [-1,1]) add('box',trim,x+side*(w/2+.015),h*.62,z,.035,.10,d*.34);
      add('box',0x2b332d,x,h*.58,z+d/2+.02,.22,.10,.03);
      add('box',0x9aa06b,x,h*.20,z+d/2+.013,w*.5,.045,.015);
      return;
    }
    if (kind==='vault'||kind==='vaultPrivate') {
      /* 私人保险箱是同一台柜子换了漆：酒红柜体 + 黄铜包边，比钢灰那台贵一档。
         造型完全复用，只换 shell/plate 两个色，避免第二个「同款不同名」的模型分叉。 */
      const fancy=kind==='vaultPrivate';
      const shell=body, plate=trim;
      const front=z+d/2;
      /* 柜体、顶盖、落地踢脚 */
      add('box',shell,x,h*.50,z,w,h*.94,d*.96);
      add('box',0x2b3235,x,h*.985,z,w*1.02,.030,d*.99);
      add('box',0x1f2629,x,.085,z,w*.97,.13,d*.95);
      /* 门框、门板、内凹面板：三层缩进 */
      add('box',0x2b3235,x,h*.55,front+.010,w*.95,h*.78,.040);
      add('box',fancy?0x463033:0x55616a,x,h*.55,front+.038,w*.87,h*.72,.045);
      add('box',fancy?0x3a2b2d:0x353f47,x,h*.56,front+.062,(fancy?w*.84:w*.78),h*.64,.012);
      /* 转盘座：方形沙金板 + 圆形转盘。
         八边形圆柱直接嵌在门面上会读成一枚八卦，垫一块方板就把「机械」压住了 */
      add('box',plate,x,h*.62,front+.062,w*.30,h*.20,.018);
      add('barrel',0x2b3235,x,h*.62,front+.080,.22,.020,.22,Math.PI/2);
      add('barrel',fancy?0x5c4536:0x4a555e,x,h*.62,front+.092,.170,.016,.170,Math.PI/2);
      add('barrel',plate,x,h*.62,front+.104,.048,.016,.048,Math.PI/2);
      add('box',plate,x,h*.62+h*.032,front+.110,.010,.032,.010);
      for (let i=0;i<8;i++) {
        const a=i*Math.PI/4+Math.PI/8;
        add('box',0x9a8a5e,x+Math.cos(a)*w*.118,h*.62+Math.sin(a)*h*.085,front+.086,.015,.015,.008);
      }
      /* 铭牌压在转盘与把手之间，别让下半扇门空着 */
      add('box',plate,x,h*.495,front+.070,w*.17,.014,.010);
      add('box',0x2b3235,x,h*.495,front+.066,w*.20,.038,.008);
      /* 横向扳手：转盘下方，圆柱本体 + 深色底座 + 两端固定块 */
      add('box',0x2b3235,x,h*.40,front+.066,w*.30,.085,.025);
      add('barrel',fancy?0x9c7b46:0xa8a894,x,h*.40,front+.098,(fancy?.058:.068),(fancy?.24:.26),(fancy?.058:.068),0,0,Math.PI/2);
      for (const sx of [-1,1])
        add('box',fancy?0x9c7b46:0xa8a894,x+sx*(fancy?w*.120:w*.130),h*.40,front+.082,.048,(fancy?.066:.076),.044);
      /* 右侧铰链 */
      for (const hy of [.75,.35]) {
        add('box',0x1f2629,x+w*.445,h*hy,front+.020,.048,h*.13,.055);
        add('box',plate,x+w*.445,h*hy,front+.050,.024,h*.030,.014);
      }
      /* 四角防撬螺栓 */
      for (const sx of [-1,1]) for (const sy of [-1,1])
        add('box',fancy?0x8a7248:0x6a7378,x+sx*w*.385,h*(.55+sy*.315),front+.066,.045,.045,.020);
      /* 顶部铭牌与两侧提手 */
      add('box',plate,x,h*.993,z+w*.06,w*.40,.014,.032);
      for (const side of [-1,1])
        add('box',0x1f2629,x+side*(w/2+.006),h*.60,z,.018,h*.14,d*.30);
      /* 私人款专属：门上两道细暗金腰线（不压门框）+ 顶盖包边条 + 柜脚铜套。
         腰线宽度收在门板内，一旦拉到门框宽度整扇门会读成「金丝木匣」。 */
      if (fancy) {
        for (const hy of [.80,.27]) add('box',0x8a6a3c,x,h*hy,front+.070,w*.46,.010,.010);
        add('box',0x6b532f,x,h*.998,z,w*1.01,.008,d*.99);
        for (const sx of [-1,1]) add('box',0x8a6a3c,x+sx*w*.465,h*.10,z+d*.34,.020,.10,d*.10);
      }
      return;
    }
    if (kind==='sealed') {
      this.sealedCase(add,body,trim,x,z,w,d,h);
      return;
    }
    add('box',body,x,h/2,z,w,h,d);
    add('box',trim,x,h-.045,z,w+.07,.10,d+.04);
    if (kind==='file') {
      for (let i=0;i<3;i++) {
        const y=h*(.24+i*.25);
        for (const side of [-1,1]) {
          add('box',0x323b37,x,y-.10,z+side*(d/2-.008),w*.88,.025,.027);
          add('box',trim,x,y+.02,z+side*(d/2+.032),.22,.056,.046);
        }
      }
    } else {
      for (const offset of [-.3,.3]) add('box',trim,x+offset*w,h/2,z,.085,h,d+.02);
      for (const side of [-1,1]) add('box',0x26332d,x,h*.67,z+side*(d/2+.019),.25,.092,.073);
      if (kind==='medical') {
        add('box',0xab4a47,x,h*.58,z+d/2+.029,.37,.08,.026);
        add('box',0xab4a47,x,h*.58,z+d/2+.031,.09,.27,.031);
      }
    }
  }

  cache(kind:Exclude<LootKind,'echo_core'>) {
    const group=new T.Group(), add=this.assembly(group);
    if (isNewLootContainer(kind)) {
      this.caseParts(add,kind,0,0);
    } else if (kind==='anomaly') {
      add('shard',0x70b7a4,0,.18,0,.37,.34,.38,0,.27,.22);
      add('shard',0x507f77,.19,.10,.13,.19,.21,.17,0,-.4);
    } else {
      add('box',containers[kind][0],0,.16,0,.64,.29,.43);
      add('box',containers[kind][1],0,.30,0,.67,.08,.45);
      for (const side of [-1,1]) add('box',0x343c30,side*.20,.18,0,.07,.31,.46);
    }
    /* 贴体的细描边：默认隐形，由 View 按距离给透明度。
       用 EdgesGeometry 而不是缩放模型，线宽恒为 1px，不会随距离变粗。 */
    const box=new T.Box3().setFromObject(group);
    const size=box.getSize(new T.Vector3()).multiplyScalar(1.12);
    const edges=this.outlineGeometry(`crate:${kind}`,size.x,size.y,size.z);
    const line=this.outlineLine(edges,0);
    line.position.copy(box.getCenter(new T.Vector3()));
    group.add(line);
    group.userData.outline=line;
    return group;
  }

  private outlineGeometry(key:string,w:number,h:number,d:number) {
    let edges=this.outlines.get(key);
    if (!edges) {
      const cast=new T.BoxGeometry(w,h,d);
      edges=new T.EdgesGeometry(cast);
      cast.dispose();
      this.outlines.set(key,edges);
    }
    return edges;
  }

  private outlineLine(edges:T.EdgesGeometry,y:number) {
    const line=new T.LineSegments(edges,new T.LineBasicMaterial({
      color:0xffe2b4, transparent:true, opacity:0, depthWrite:false,
    }));
    line.position.y=y;
    line.name='outline';
    line.renderOrder=2;
    line.visible=false;
    return line;
  }

  /* 烤进地图网格的那批静态容器没有独立模型，描边单独生成，尺寸与 caseParts 对齐 */
  containerOutline(kind:LootKind) {
    const spec=containerSpecs[kind as ContainerKind];
    const edges=this.outlineGeometry(`container:${kind}`,spec.w*1.12,spec.h*1.12,spec.d*1.12);
    return this.outlineLine(edges,spec.h/2);
  }

  placedContainer(kind:ContainerKind,withOutline=true) {
    const group=new T.Group();
    this.caseParts(this.assembly(group),kind,0,0);
    if (withOutline) {
      const outline=this.containerOutline(kind);
      group.add(outline);
      group.userData.outline=outline;
    }
    return group;
  }

  /* 每个箱子的描边材质是独立的（透明度不同），回收时要单独释放 */
  disposeCache(model:T.Object3D) {
    const line=model.userData.outline as T.LineSegments|undefined;
    if (line) (line.material as T.Material).dispose();
    model.removeFromParent();
  }

  gun(id:WeaponId, firstPerson=true,entry?:Stack, skin?:SkinId):WeaponModel {
    const {optic,muzzle,magazine,stock,handguard,foregrip,reargrip}=entry?.attachments??{};
    const recipe=firstPerson && id==='ar56' && handguard?.id==='handguard_ar56_modular'
      ? ar56ModularRecipe : weaponRecipes[id];
    /* 涂装挂在 Stack.finish 上（存档已经会存这个字段），未注册的取值按原厂处理。 */
    const savedFinish=entry?.finish;
    const requested=skin ?? (isSkin(savedFinish) ? savedFinish : undefined);
    const paint=requested && supportsSkin(requested,id) ? requested : undefined;
    const glb=gunGlbs.get(id);
    const muzzleMount=glb?.mounts?.muzzle;
    const {root,nodes}=this.modelParts.build(recipe,firstPerson,{
      id,
      ...(paint && paint!=='candy-riot' && !glb ? {material:(color:number,zone:Zone,slot:string,part:string)=>this.skinMaterial(color,paint,id,zone,slot,part)} : {}),
    });
    if (paint==='candy-riot') applyCandyFinish(root,this.camo(paint),this.skinMaterials);
    const muzzleExit=muzzleMount?.exit??recipe.muzzle;
    const model=this.weaponEffects(root,muzzleExit,recipe.sightHeight,recipe.viewDepth);
    const support=nodes.get('support-hand');
    if (id==='ar56' && firstPerson && support) {
      model.handPose={variant:recipe===ar56ModularRecipe?'rail':'factory',node:support};
    }
    if (glb) this.replaceBodyWithGlb(root,model,nodes,glb,id,paint);
    if (stock&&acceptsMod(id,'stock',stock.id))
      this.replaceGunParts(root,nodes,id==='mp5'?mp5StockParts:['stock-assembly'],stock.id as AttachmentId,paint);
    if (handguard&&acceptsMod(id,'handguard',handguard.id)) {
      if (id==='s12k') {
        const factory=nodes.get('handguard-assembly')!;
        factory.parent!.add(this.attachment('handguard_s12k_modular'));
        factory.removeFromParent();
      } else this.replaceGunParts(root,nodes,id==='akm'&&!glb?akmHandguardParts:['handguard-assembly'],handguard.id as AttachmentId,paint);
    }
    if (reargrip && acceptsMod(id,'reargrip',reargrip.id))
      this.replaceRearGrip(root,nodes,reargrip.id as AttachmentId,Boolean(glb)||id==='hk416',paint);
    if (foregrip && acceptsMod(id,'foregrip',foregrip.id,entry?.attachments)) {
      const mount=root.getObjectByName('foregrip-mount');
      const factoryMount=glb?.mounts?.foregrip;
      if (mount || factoryMount) {
        const grip=this.attachment(foregrip.id as AttachmentId,paint);
        if (id==='s12k') grip.scale.setScalar(1.04);
        if (mount) grip.position.copy(root.worldToLocal(mount.getWorldPosition(new T.Vector3())));
        else if (factoryMount) grip.position.set(...factoryMount);
        root.add(grip);
        const handPose=model.handPose;
        if (handPose?.node.parent) {
          const gripFrame=grip.getObjectByName('foregrip-canted-handle')??grip;
          gripFrame.updateWorldMatrix(true,false);
          const placement=root.matrixWorld.clone().invert().multiply(gripFrame.matrixWorld);
          const hand=ar56ForegripHand(foregrip.id as keyof typeof foregrips,placement);
          if (hand) {
            const {root:rig}=this.modelParts.build({materials:recipe.materials,parts:[hand]},true);
            const node=rig.children[0];
            handPose.node.parent.add(node);
            handPose.node.removeFromParent();
            model.handPose={variant:foregrip.id as keyof typeof foregrips,node,placement};
          }
        }
      }
    }
    if (optic && acceptsMod(id,'optic',optic.id)) {
      nodes.get('carry-handle')?.removeFromParent();
      if (id==='hk416') root.getObjectByName('sights')?.removeFromParent();
      const sight=this.attachment(optic.id as AttachmentId,paint);
      const fieldOptic=fieldOptics[optic.id];
      const authoredMount=sideOpticMounts[optic.id]??glb?.mounts?.optic??opticMounts[id];
      // Both AKM bodies have a different cover height. Center the mount on the cover ahead of the old spot.
      const [height,depth,mountHeight]=authoredMount??(id==='akm'
        ? [glb ? .184 : .121,-.59,.014]
        : [.155,-.46,optic.id==='optic_test_01'?.039:0]);
      sight.position.set(0,height,depth);
      root.add(sight);
      if (mountHeight) {
        const mount=this.mesh('box',0x292e2f,0,-mountHeight/2+.001,0,authoredMount ? .075 : .113,mountHeight,.161);
        mount.name='reflex-receiver-mount';
        sight.add(mount);
      }
      model.sightHeight=sight.position.y+(fieldOptic?.height??(optic.id==='optic_test_01'?reflexSightHeight:holographicSightHeight));
      model.scope=fieldOptic?.scope;
      model.lowOptic=!model.scope;
    }
    if (muzzle && acceptsMod(id,'muzzle',muzzle.id)) {
      const device=this.attachment(muzzle.id as AttachmentId,paint);
      device.position.set(muzzleExit[0],muzzleExit[1],muzzleExit[2]+(opticMounts[id] ? .016 : .036));
      const factory=muzzleMount??factoryMuzzle[id];
      if (factory) {
        const barrel=root.getObjectByName(muzzleMount?.barrel??(id==='akm'&&glb ? 'barrel-front' : factory.barrel));
        if (barrel) {
          // Seat the game model slightly into the visible barrel and hide the old decorative muzzle.
          barrel.updateWorldMatrix(true,false);
          device.position.z=new T.Box3().setFromObject(barrel).min.z+.012;
          for (const part of factory.parts) root.getObjectByName(part)?.removeFromParent();
        }
      }
      root.add(device);
      const exit=device.getObjectByName('muzzle-effect-origin')!;
      model.flash.position.copy(root.worldToLocal(exit.getWorldPosition(new T.Vector3())));
      const definition=attachmentDefinitions[muzzle.id as AttachmentId];
      if ('flashScale' in definition) model.flash.scale.multiplyScalar(definition.flashScale);
    }
    if (magazine && acceptsMod(id,'magazine',magazine.id)) {
      const factory=nodes.get('magazine-assembly');
      const replacement=this.attachment(magazine.id as AttachmentId,paint);
      if (id==='s12k') {
        if (magazine.id==='s12k_drum') mountS12kDrum(replacement);
        factory!.parent!.add(replacement);
      } else {
        replacement.position.set(0,-.087,-.57);
        const body=replacement.getObjectByName('magazine-body')!;
        body.updateMatrix();
        const feedPoint=new T.Vector3(0,.5,0).applyMatrix4(body.matrix);
        // Pivot the assembled magazine around the upper end seated in the receiver.
        replacement.rotation.x=.33;
        replacement.position.add(feedPoint).sub(feedPoint.clone().applyEuler(replacement.rotation));
        root.add(replacement);
      }
      factory?.removeFromParent();
    }
    if (recipe.motion) {
      const joint=nodes.get(recipe.motion.part);
      if (!joint) throw new Error(`Missing motion part ${recipe.motion.part} for ${id}`);
      const at=joint.position.clone(), travel=new T.Vector3(...recipe.motion.travel);
      model.posePump=amount=>joint.position.copy(at).addScaledVector(travel,amount);
    }
    /* 缩放放在最后：瞄具、弹匣、抛壳口都已在模型空间里摆好，整体缩一次就够。
       sightHeight 要跟着缩，否则 ADS 时准星对不上相机中心。 */
    const scale=firstPerson ? firstPersonScale[id] ?? 1 : 1;
    if (scale!==1) {
      root.scale.setScalar(scale);
      model.sightHeight*=scale;
    }
    return model;
  }

  private replaceGunParts(root:T.Group,nodes:Map<string,T.Object3D>,names:readonly string[],id:AttachmentId,paint?:SkinId) {
    const original=names.flatMap(name=>{
      const node=nodes.get(name);
      return node?.parent?[node]:[];
    });
    const target=new T.Box3();
    for (const node of original) {
      node.updateWorldMatrix(true,false);
      target.expandByObject(node);
    }
    if (target.isEmpty()) return;
    // Keep the receiver end seated while shortening the visible stock toward the shoulder.
    if (id==='stock_compact') target.max.z=target.min.z+(target.max.z-target.min.z)*.84;
    const replacement=this.attachment(id,paint),source=new T.Box3().setFromObject(replacement);
    replacement.scale.copy(target.getSize(new T.Vector3()).divide(source.getSize(new T.Vector3())));
    replacement.position.copy(target.getCenter(new T.Vector3()))
      .sub(source.getCenter(new T.Vector3()).multiply(replacement.scale));
    for (const node of original) node.removeFromParent();
    root.add(replacement);
  }

  private replaceRearGrip(root:T.Group,nodes:Map<string,T.Object3D>,id:AttachmentId,completeAssembly:boolean,paint?:SkinId) {
    const original=nodes.get('grip');
    if (!original?.parent) return;
    original.updateWorldMatrix(true,false);
    const target=new T.Box3().setFromObject(original);
    if (target.isEmpty()) return;
    const replacement=this.attachment(id,paint);
    // Fit the main handle to the original grip. The flared palm shelf keeps its own outline.
    const source=new T.Box3().setFromObject(replacement.getObjectByName('rear-grip-body')!);
    const size=target.getSize(new T.Vector3());
    replacement.scale.copy(size.clone().divide(source.getSize(new T.Vector3())));
    replacement.scale.x=size.x/.09;
    replacement.position.copy(target.getCenter(new T.Vector3()))
      .sub(source.getCenter(new T.Vector3()).multiply(replacement.scale));
    original.removeFromParent();
    if (completeAssembly) nodes.get('grip-assembly')?.removeFromParent();
    else for (const detail of rearGripDetails) nodes.get(detail)?.removeFromParent();
    root.add(replacement);
  }

  /* 用 GLB 换掉枪体：程序化模型只留双手和枪口焰，
     这样第一人称的手、配件锚点、枪口焰坐标全都不用改。 */
  private replaceBodyWithGlb(root:T.Group,model:WeaponModel,nodes:Map<string,T.Object3D>,glb:GunGlb,weapon:WeaponId,skin?:SkinId) {
    for (const child of [...root.children]) {
      if (child===model.flash || child.name==='firing-hand' || child.name==='support-hand') continue;
      child.removeFromParent();
    }
    const body=glb.scene.clone(true);
    body.name='weapon-body';
    body.scale.setScalar(glb.fit.scale);
    body.position.set(...glb.fit.position);
    if (skin) body.traverse(node=>{
      if (!(node instanceof T.Mesh)) return;
      const slot=node.name,zone=partZone(weapon,slot);
      const style=skinZoneStyle(skin,weapon,zone,slot,slot);
      if (style?.mode==='factory'||style?.keep?.includes(slot)) return;
      const painted=(material:T.Material)=>material instanceof T.MeshStandardMaterial
        ? this.skinMaterial(material.color.getHex(),skin,weapon,zone,slot,slot,node.geometry) : material;
      node.material=Array.isArray(node.material)?node.material.map(painted):painted(node.material);
    });
    root.add(body);
    for (const [name,offset] of Object.entries(glb.mounts?.hands??{}))
      nodes.get(name)?.position.add(new T.Vector3(...offset));
    // Prefer a complete authored assembly so its trim and detail meshes are replaced together.
    for (const name of ['magazine','stock','handguard','grip']) {
      const assembly=name+'-assembly';
      const part=body.getObjectByName(name);
      const group=body.getObjectByName(assembly);
      nodes.delete(name);
      nodes.delete(assembly);
      if (part) nodes.set(name,part);
      if (group) nodes.set(assembly,group);
      else if (part && name!=='grip') nodes.set(assembly,part);
    }
    /* 枪顶就是瞄准线高度，和程序化模型取同一个口径 */
    model.sightHeight=new T.Box3().setFromObject(body).max.y;
  }

  attachment(id:AttachmentId,paint?:SkinId) {
    const spec=paint ? skins[paint] : undefined;
    const frost=paint==='zero-frequency' && spec?.tier==='premium' && spec.tailoredAttachments.includes(id);
    const handguardColor=spec && spec.tier!=='refined' ? spec.attachmentColors.handguard : undefined;
    const model=this.buildAttachment(id,frost,handguardColor);
    if (paint==='candy-riot') applyCandyFinish(model,this.camo(paint),this.skinMaterials,id);
    else if (paint && !frost) applyAttachmentFinish(model,id,paint,this.skinMaterials);
    return model;
  }

  private buildAttachment(id:AttachmentId,frost:boolean,handguardColor?:number) {
    if (id==='optic_test_01') {
      const model=this.reflexSight??=new ReflexSightModel();
      const root=model.build(color=>this.material(color),this.geometry.barrel);
      root.name=id;
      return root;
    }
    if (id==='optic_test_02') {
      const model=this.holographicSight??=new HolographicSightModel();
      const root=model.build(color=>this.material(color));
      root.name=id;
      return root;
    }
    const root=new T.Group(),add=this.assembly(root);
    root.name=id;
    const frame=0x3b4242, dark=0x262d2d, light=0x687270;
    const definition=attachmentDefinitions[id];
    const shotgunRecipe=shotgunPartRecipes[id];
    if (shotgunRecipe) {
      const {root:part}=this.modelParts.build(shotgunRecipe);
      part.name=id;
      if (definition.slot==='muzzle') {
        const origin=new T.Object3D();
        origin.name='muzzle-effect-origin';
        origin.position.z=new T.Box3().setFromObject(part).min.z;
        part.add(origin);
        part.scale.setScalar(1.7);
      }
      return part;
    }
    switch (definition.slot) {
      case 'optic': {
        const sight=(this.fieldOpticModels??=new FieldOpticModels()).build(fieldOptics[id]!,
          recipe=>this.modelParts.build(recipe).root,color=>this.material(color));
        sight.name=id;
        return sight;
      }
      case 'muzzle': {
        const model=muzzleDevices[id as keyof typeof muzzleDevices];
        const {root:device}=this.modelParts.build(model.recipe);
        const exit=new T.Object3D();
        exit.name='muzzle-effect-origin';exit.position.z=model.exitZ;
        device.name=id;device.add(exit);
        return device;
      }
      case 'magazine': {
        const extended=id==='magazine_test_01',length=extended?.36:.205;
        const body=this.mesh('box',extended?0x3d4947:0x53584d,0,-length*.46,-.024,.119,length,.146,-.15);
        body.name='magazine-body';root.add(body);
        add('box',dark,0,-length*.96,-.05,.13,.026,.158,-.15);
        for (const side of [-1,1]) {
          const rib=this.mesh('box',light,.061*side,-length*.45,-.038,.008,length*.65,.024,-.15);
          rib.name='magazine-rib';root.add(rib);
        }
        break;
      }
      case 'stock': {
        const recipe=universalStocks[id as keyof typeof universalStocks];
        const {root:stock}=this.modelParts.build(frost ? {...recipe,materials:{...recipe.materials,
          polymer:zeroFrequencyPalette.ice,edge:zeroFrequencyPalette.graphite,
        }} : recipe);
        stock.name=id;
        return stock;
      }
      case 'handguard': {
        if (definition.family==='s12k') throw new Error('Missing S12K handguard model');
        const point=buildModularHandguard(add,definition.family,frost ? {
          upper:zeroFrequencyPalette.blueGray,lower:zeroFrequencyPalette.ice,
          collar:zeroFrequencyPalette.graphite,mark:zeroFrequencyPalette.cyan,
        } : handguardColor===undefined ? undefined : {
          upper:handguardColor,lower:handguardColor,collar:0x343e43,
        });
        const anchor=new T.Object3D();
        anchor.name='foregrip-mount';anchor.position.set(...point);
        // The modular recipe adds the main shell before its rails and vents.
        if (id==='handguard_ar56_modular') root.children[0].name='handguard-shell';
        root.add(anchor);
        break;
      }
      case 'foregrip': {
        const {root:grip}=this.modelParts.build(foregrips[id as keyof typeof foregrips]);
        grip.name=id;
        return grip;
      }
      case 'reargrip': {
        const {root:grip}=this.modelParts.build(rearGrips[id as keyof typeof rearGrips]);
        grip.name=id;
        return grip;
      }
    }
    return root;
  }

  knife(firstPerson=true) {
    return this.modelParts.build(knifeRecipe,firstPerson).root;
  }

  /* 收集品的程序化模型：图标截图与游戏内掉落物共用同一份几何。
     以后要接 GLTF，只需要在这里换一次实现。 */
  prop(id:string) {
    if (isGlbItem(id)) return this.glbProp(id);
    if (isStudioItem(id)) return this.studio.model(id);
    if (isWearable(id)) return this.wearables.build(id);
    if (isCharmModel(id)) return this.charms.build(id);
    if (isBatchedProp(id)) return this.batchedProp(id);
    const root=new T.Group();
    buildProp(this.assembly(root),id);
    return root;
  }

  private batchedProp(id:string) {
    let prototype=this.propPrototypes.get(id);
    if (!prototype) {
      prototype=new T.Group();
      prototype.name=id;
      const parts=new T.Group();
      buildProp(this.assembly(parts),id);
      const surfaces=new Map<T.Material,T.BufferGeometry[]>();
      for (const mesh of parts.children as T.Mesh<T.BufferGeometry,T.Material>[]) {
        mesh.updateMatrix();
        const geometry=(mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrix);
        if (!surfaces.has(mesh.material)) surfaces.set(mesh.material,[]);
        surfaces.get(mesh.material)!.push(geometry);
      }
      for (const [material,geometries] of surfaces) {
        const geometry=geometries.length===1 ? geometries[0] : mergeGeometries(geometries);
        if (geometries.length>1) geometries.forEach(part=>part.dispose());
        const mesh=new T.Mesh(geometry,material);
        mesh.castShadow=mesh.receiveShadow=!material.transparent;
        prototype.add(mesh);
        this.extra.push(geometry);
      }
      this.propPrototypes.set(id,prototype);
    }
    return prototype.clone();
  }

  /* 带贴图的收集品：克隆预加载的原型。
     几何与材质在克隆之间共用一份——同屏最多几件，共用品反而只剩一次 draw call。 */
  private glbProp(id:string) {
    const prototype=itemGlbs.get(id);
    if (prototype) {
      /* 外面再包一层 Group：调用方（图标 / 检视 / 掉落物）都按 Group 处理，
         同时留下一个不会和原型共享变换的挂点。 */
      const root=new T.Group();
      root.add(prototype.clone(true));
      return root;
    }
    /* 未加载 / 加载失败：给一个同尺寸的方块占位，界面不会出现空洞。 */
    const root=new T.Group();
    const mesh=new T.Mesh(this.geometry.box,this.material(0x7a6a58));
    mesh.scale.set(.22,.345,.24);
    mesh.position.y=.1725;
    root.add(mesh);
    root.userData.placeholder=id;
    return root;
  }

  studioOutline(id:StudioAssetId) {
    const [w,h,d]=studioSize(id);
    return this.outlineLine(this.outlineGeometry(id,w*1.08,h*1.08,d*1.08),h/2);
  }

  private weaponEffects(root:T.Group,muzzle:XYZ,sightHeight:number,viewDepth=0):WeaponModel {
    const flash=new T.Mesh(this.geometry.shard,this.muzzleFlash);
    flash.position.set(...muzzle); flash.scale.set(.22,.2,.44); flash.visible=false;
    flash.name='flash'; root.add(flash);
    return {root,flash,sightHeight,viewDepth};
  }

  humanPrototype(kit:Kit,style:HumanStyle='uniform',variant=0,revision:HumanRevision='v2',shoulderProfile?:ShoulderProfile) {
    return this.humans.build(kit,style,variant,revision,shoulderProfile);
  }
  applyArmPalette(model:T.Object3D,palette:PlayerArmPalette) {
    model.traverse(part=>{
      if (!(part instanceof T.Mesh)) return;
      const slots=part.userData.armMaterialSlots as readonly string[]|undefined;
      if (!slots) return;
      const material=part.material as T.Material|T.Material[];
      const colors=Array.isArray(material)?material:[material];
      const next=colors.map((original,index)=>{
        const slot=slots[index];
        return Object.hasOwn(palette,slot)?this.material(palette[slot as keyof PlayerArmPalette]):original;
      });
      part.material=Array.isArray(material)?next:next[0];
    });
  }

  humanHead(appearance?:Appearance,eyes?:EyeTreatment) {
    return this.humans.face(appearance,'player','v2',eyes);
  }

  humanMotionPreview(kit:Kit,style:HumanStyle='uniform',variant=0,revision:HumanRevision='v2',shoulderProfile?:ShoulderProfile) {
    const rig=this.humanPrototype(kit,style,variant,revision,shoulderProfile),entry=firstFirearm(kit);
    const gun=this.gun((entry?.id??'ar56') as WeaponId,false,entry);
    return {...rig,pose:humanMotion(rig,gun.root)};
  }

  private actorHit(torso:T.Group) {
    const hit=new T.Mesh(this.geometry.box,this.impact);
    hit.position.set(0,.14,-.205);hit.scale.set(.27,.17,.028);hit.visible=false;
    torso.add(hit);
    return hit;
  }

  echo() {return new EchoRig(this.echoes??=new EchoModels());}
  drifter() {return new DrifterRig(this.drifters??=new DrifterModels());}
  echoCore() {return (this.echoes??=new EchoModels()).core();}

  actor(kind:Exclude<EnemyKind,AnomalyKind>,kit?:Kit,style?:HumanStyle):ActorModel {
    /* 拾荒者与受雇回收员都是人形，共用一个模型骨架。
       回收员穿的是同一套制服的旧版：贴图微调 + 编号派生的磨损微差。 */
    const variant=kind==='salvager' ? humanVariant(kit?.characterId) : 0;
    const rig=this.humanPrototype(kit??characterKit(kind),style??(kind==='scav'?'scav':'salvager'),variant);
    const weapon=firstFirearm(kit);
    const gun=this.gun((weapon?.id??'ar56') as WeaponId,false,weapon);
    gun.root.name='weapon';
    const pose=humanMotion(rig,gun.root);
    let heldReady:boolean|undefined;
    const holdRifle=(ready:boolean)=>{
      if (heldReady===ready) return;
      heldReady=ready;
      pose(ready?'ready':'patrol',0);
    };
    holdRifle(false);
    return {...rig,holdRifle,flash:gun.flash,hit:this.actorHit(rig.torso)};
  }
}
