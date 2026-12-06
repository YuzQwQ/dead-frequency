import { BoxGeometry, BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, Group, Mesh, Quaternion, Shape, Vector3 } from 'three';
import type { Material } from 'three';
import { fitHelmet, helmetDesigns } from './models/helmet-shell.ts';
import type { HeadRevision, HelmetDesign } from './models/helmet-shell.ts';
import { fitVest, vestDesigns } from './models/vest-fitting.ts';
import type { VestDesign, VestRow } from './models/vest-fitting.ts';
import { fitChestRig, isChestRig } from './models/chest-rig.ts';
import type { RigModelId } from './models/chest-rig.ts';
import { fitBackpack, isPackModel } from './models/backpack-fit.ts';
import type { PackModelId } from './models/backpack-fit.ts';
import type { ShoulderProfile } from './human-outfits.ts';

export const wearableViews={
  vest:[13,28],plate:[13,28],
  armor_civilian:[13,28],armor_legacy_patrol:[13,28],armor_light_aramid:[13,28],armor_light_tactical:[13,28],
  armor_steel_plate:[13,28],armor_heavy_assault:[13,28],
  rigLight:[15,25],rigStandard:[15,25],rigUtility:[15,25],rigTactical:[15,25],
  packSmall:[16,32],packTactical:[16,32],packLegacy:[16,32],packPatrol:[16,32],packExpedition:[16,32],
  helmetLight:[15,30],helmetHeavy:[15,30],
  helmet_soft:[15,30],helmet_legacy_steel:[15,30],helmet_patrol:[15,30],helmet_highcut:[15,30],
  helmet_composite:[15,30],helmet_heavy_assault:[15,30],
  knitCap:[13,28],workCap:[13,28],
  headsetScout:[10,25],headsetQuiet:[10,25],
} as const;
export type WearableId=keyof typeof wearableViews;
export function isWearable(id:string):id is WearableId {return Object.hasOwn(wearableViews,id);}

type XYZ=readonly [number,number,number];
type XY=readonly [number,number];
const dark=0x343c35, web=0x51584a, hardware=0x7d8478;
const up=new Vector3(0,1,0);

/** All worn models use Y up and -Z towards the actor's front. */
export class WearableModels {
  private models=new Map<string,Group>();
  private geometry=new Set<BufferGeometry>();
  private box=new BoxGeometry();

  constructor(private material:(color:number)=>Material) {}

  build(id:WearableId,revision:HeadRevision='v2',profile?:ShoulderProfile,layers?:{armor?:WearableId;rig?:WearableId}) {
    const helmet=helmetDesigns[id],vest=vestDesigns[id];
    const fittedRig=isChestRig(id),fittedPack=isPackModel(id);
    const armorId=(fittedRig||fittedPack)&&layers?.armor&&vestDesigns[layers.armor]?layers.armor:undefined;
    const rigId=fittedPack&&layers?.rig&&isChestRig(layers.rig)?layers.rig:undefined;
    const shapeKey=id+':'+revision+':'+(profile??'default');
    const key=fittedPack?shapeKey+':'+(armorId??'shirt')+':'+(rigId??'plain'):
      fittedRig?shapeKey+':'+(armorId??'shirt'):vest?shapeKey:helmet?id+':'+revision:id;
    let model=this.models.get(key);
    if (!model) {
      model=new Group();
      model.name=id;
      if (vest) this.armor(model,vest,revision,profile);
      else if (helmet) this.helmet(model,helmet,revision);
      else if (fittedRig) this.rig(model,id,revision,profile,armorId ? this.build(armorId,revision,profile) : undefined);
      else if (fittedPack) {
        const covers=[
          armorId ? this.build(armorId,revision,profile) : undefined,
          rigId ? this.build(rigId,revision,profile,{armor:armorId}) : undefined,
        ].filter((cover):cover is Group=>Boolean(cover));
        this.pack(model,id,revision,profile,covers);
      }
      else if (id==='knitCap'||id==='workCap') this.cap(model,id==='knitCap');
      else this.headset(model,id==='headsetQuiet');
      this.models.set(key,model);
    }
    return model.clone(true);
  }

  fitHeadsetBand(band:Group,crownHeight:number) {
    const cushionBottom=.220;
    const restingHeight=crownHeight-.005;
    band.scale.y=Math.max(1,(restingHeight-band.position.y)/(cushionBottom-band.position.y));
  }

  dispose() {
    this.box.dispose();
    for (const geometry of this.geometry) geometry.dispose();
    this.models.clear();
  }

  private part(root:Group,name:string,color:number,geometry:BufferGeometry,at:XYZ) {
    const mesh=new Mesh(geometry,this.material(color));
    mesh.name=name;mesh.position.set(...at);
    mesh.castShadow=mesh.receiveShadow=true;
    root.add(mesh);
    return mesh;
  }

  private block(root:Group,name:string,color:number,at:XYZ,size:XYZ) {
    const mesh=this.part(root,name,color,this.box,at);
    mesh.scale.set(...size);
    return mesh;
  }

  private strap(root:Group,name:string,color:number,from:XYZ,to:XYZ,width:number,thick:number) {
    const direction=new Vector3(...to).sub(new Vector3(...from));
    const center=new Vector3(...from).addScaledVector(direction,.5);
    const mesh=this.block(root,name,color,[center.x,center.y,center.z],[width,direction.length()+thick*.65,thick]);
    mesh.quaternion.copy(new Quaternion().setFromUnitVectors(up,direction.normalize()));
  }

  private outline(root:Group,name:string,color:number,points:XY[],z:number,depth:number,bevel:number) {
    const shape=new Shape();
    points.forEach(([x,y],i)=>i ? shape.lineTo(x,y) : shape.moveTo(x,y));
    shape.closePath();
    const geom=new ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,steps:1});
    this.geometry.add(geom);
    this.part(root,name,color,geom,[0,0,z-depth/2]);
  }

  private case(root:Group,name:string,color:number,at:XYZ,size:XYZ,bevel:number) {
    const [x,y,z]=at, [w,h,d]=size;
    const a=w/2,b=h/2,cut=Math.min(w,h)*.16;
    this.outline(root,name,color,[
      [x-a+cut,y-b],[x+a-cut,y-b],[x+a,y-b+cut],[x+a,y+b-cut],
      [x+a-cut,y+b],[x-a+cut,y+b],[x-a,y+b-cut],[x-a,y-b+cut],
    ],z,d,bevel);
  }

  private armor(root:Group,design:VestDesign,revision:HeadRevision,profile?:ShoulderProfile) {
    const {cloth,edge,accent,width,hem,top,wall,strap,belt,style}=design;
    const fit=fitVest(revision,profile);
    const heavy=style==='assault'||style==='steel';
    const pocket=style==='patrol'||style==='carrier'||style==='steel'||style==='ceramic'||style==='assault';
    const skin=.009;
    const shape=(name:string,color:number,data:ReturnType<typeof fit.panel>)=>{
      this.surface(root,name,color,data.points,data.indices);
    };
    const curved=(name:string,color:number,side:-1|1,rows:readonly VestRow[],space:number,thick:number,rigid=false)=>{
      shape(name,color,fit.panel(rows,side,space,thick,rigid));
    };
    for (const side of [-1,1] as const) {
      const front=side<0;
      const neckline=front?.053:.022;
      const base=front&&style==='assault'?hem+.062:hem;
      const rows:VestRow[]=[[base,width*.79],[base+.029,width],[.113,width],
        [.223,width*.96],[top-.059,width*.83],[top,width*.73,neckline]];
      curved(front?'front armor panel':'back armor panel',edge,side,rows,skin,wall*.66);
      curved('fabric cover',cloth,side,rows.map(([y,w,notch])=>[
        y===base?y+.008:y===top?y-.006:y,w-.007,notch,
      ]),skin+wall*.33,wall*.75);
      const outer=skin+wall*1.05;
      if (pocket) {
        const low=style==='assault'?-.040:hem+.035;
        const high=front?top-.083:top-.056;
        const plateWidth=width*(style==='carrier'?.85:.81);
        const clip=style==='steel'||style==='patrol'?.014:.032;
        curved('plate pocket binding',edge,side,[[low,plateWidth-.022],[low+.023,plateWidth],
          [high-.052,plateWidth],[high,plateWidth-clip]],outer-.004,.019,true);
        curved('outer plate pocket',accent,side,[[low+.011,plateWidth-.024],[low+.032,plateWidth-.009],
          [high-.053,plateWidth-.009],[high-.010,plateWidth-clip-.004]],outer+.007,style==='steel'?.023:.016,true);
        if (front&&(style==='carrier'||style==='assault')) {
          for (const y of [low+.044,low+.079,low+.114]) {
            const z=fit.bodyZ(side,0,y)+side*(outer+.022);
            this.case(root,'attachment webbing',edge,[0,y,z],[plateWidth*1.49,.014,.006],.002);
            for (const x of [-.041,.041]) this.block(root,'bar tack',cloth,[x,y,z-.004],[.006,.014,.003]);
          }
        }
        if (front&&style==='ceramic') {
          const z=fit.bodyZ(side,0,high-.023)-outer-.027;
          this.case(root,'insert retention flap',cloth,[0,high-.023,z],[plateWidth*1.50,.023,.008],.004);
          for (const x of [-.041,.041]) this.case(root,'pull loop',0x9f926e,[x,high-.039,z-.003],[.019,.023,.006],.003);
        }
        if (front&&style==='patrol') {
          for (const x of [-.059,.059]) {
            const y=high-.043,z=fit.bodyZ(side,x,y)-outer-.025;
            this.case(root,'patrol retention tab',edge,[x,y,z],[.034,.068,.009],.004);
            this.case(root,'patrol snap',hardware,[x,y-.020,z-.007],[.014,.012,.005],.002);
          }
        }
        if (front&&heavy) {
          const barY=low+.028;
          const z=fit.bodyZ(side,0,barY)-outer-.030;
          this.case(root,'lower retaining rail',edge,[0,barY,z],[plateWidth*1.62,.018,.009],.003);
          for (const x of [-plateWidth*.70,plateWidth*.70]) {
            const screwZ=fit.bodyZ(side,x,high-.065)-outer-.027;
            this.case(root,'fastener',hardware,[x,high-.065,screwZ],[.012,.011,.007],.002);
          }
        }
        if (style==='assault') {
          const lowFlap=front?-.144:-.119;
          const flap=new Group();
          flap.name=front?'armor front flap':'armor rear flap';
          const y=-.035,z=fit.bodyZ(side,0,y)+side*(outer+.006);
          flap.position.set(0,y,z);
          root.add(flap);
          const layer=(name:string,color:number,rows:readonly VestRow[],space:number,thickness:number)=>{
            const {points,indices}=fit.panel(rows,side,space,thickness,true);
            this.surface(flap,name,color,points.map(([x,py,pz])=>[x,py-y,pz-z]),indices);
          };
          layer('lower protection flap',edge,[[lowFlap,.118],[lowFlap+.025,.151],[-.035,.148]],outer+.005,.024);
          layer('lower flap inset',accent,[[lowFlap+.010,.105],[lowFlap+.033,.137],[-.043,.135]],outer+.020,.014);
        }
      } else {
        const quilt=style==='quilt';
        const padTop=top-.096, padBase=hem+.028,padWidth=width*(quilt?.82:.86);
        curved(quilt?'quilted lining':'soft armor insert',accent,side,[
          [padBase,padWidth-.021],[padBase+.026,padWidth],[padTop-.033,padWidth],[padTop,padWidth-.020],
        ],outer-.006,quilt?.013:.008);
        const y=(padBase+padTop)/2;
        for (const x of quilt?[-.083,0,.083]:[-.086,.086]) {
          const z=fit.bodyZ(side,x,y)+side*(outer+.007);
          const seam=this.block(root,quilt?'quilt seam':'stitched seam',cloth,[x,y,z],[quilt?.012:.007,(padTop-padBase)*.82,.008]);
          seam.rotation.z=(x<0?-1:1)*(quilt?.024:.048);
        }
        if (front) {
          const z=fit.bodyZ(side,0,y)-outer-.008;
          this.case(root,'closure flap',edge,[0,y,z],[quilt?.035:.023,(padTop-padBase)*.83,.009],.003);
          this.block(root,'closure pull',0xb2a581,[.004,padTop-.039,z-.009],[.014,.022,.006]);
        }
      }
    }
    const waistY=Math.max(.026,hem+.060);
    for (const side of [-1,1] as const) {
      const shoulderX=width*.21+.087;
      shape('body-fitted shoulder strap',edge,fit.shoulder(side,shoulderX,strap,.012,top-.021));
      if (pocket) shape('shoulder pad',cloth,fit.shoulder(side,shoulderX,strap*.79,heavy?.023:.017,top-.007));
      shape('shaped waist closure',edge,fit.waist(side,waistY,width,belt,heavy?.022:.013));
      const x=side*width*.84,z=fit.bodyZ(-1,x,waistY)-skin-.020;
      this.case(root,'waist fastening',accent,[x,waistY,z],[.041,belt*.59,.013],.003);
      this.block(root,'buckle slot',edge,[x,waistY,z-.008],[.020,.005,.004]);
    }
  }

  private rig(root:Group,id:RigModelId,revision:HeadRevision,profile?:ShoulderProfile,armor?:Group) {
    const {design,body,bib,pockets,halfWidth,top,beltY,frontSpace,backSpace}=fitChestRig(id,revision,profile,armor);
    const {base,edge,fabric,flap,pull,style,strap,belt}=design;
    this.surface(root,'chest bib',base,bib.points,bib.indices);
    const fitted=Boolean(armor);
    const shoulderX=.060+halfWidth*.36;
    const rearZ=body.bodyZ(1,0,beltY)+backSpace+.017;
    const midpoint=(a:XYZ,b:XYZ):XYZ=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
    for (const side of [-1,1] as const) {
      const cap=body.shoulder(side,shoulderX,strap,style==='canvas'?.010:.018,.304);
      const rowCount=cap.points.length/8;
      const route=cap.points.map(([x,y,z],index):XYZ=>{
        const t=Math.floor((index%(rowCount*4))/4)/(rowCount-1);
        const reach=t<.5?-frontSpace(top)*Math.max(0,1-t*3):backSpace*Math.max(0,t*3-2);
        return [x,y+(fitted?.017:0),z+reach];
      });
      this.surface(root,'fitted shoulder webbing',edge,route,cap.indices);
      const start=midpoint(route[0],route[3]);
      const end=midpoint(route[(rowCount-1)*4],route[rowCount*4-1]);
      const bibX=side*halfWidth*.69,frontZ=body.bodyZ(-1,bibX,top-.019)-frontSpace(top-.019)-.014;
      this.strap(root,'front shoulder webbing',edge,[bibX,top-.025,frontZ],start,strap,.012);
      const adjusterY=top+.020;
      const t=(adjusterY-(top-.025))/(start[1]-(top-.025));
      const adjusterX=bibX+(start[0]-bibX)*t;
      const adjusterZ=frontZ+(start[2]-frontZ)*t;
      this.case(root,'strap adjuster',pull,[adjusterX,adjusterY,adjusterZ-.008],[strap*1.10,.023,.009],.002);
      this.block(root,'adjuster slot',edge,[adjusterX,adjusterY,adjusterZ-.014],[strap*.55,.005,.003]);
      this.strap(root,'rear shoulder webbing',edge,end,[side*(style==='canvas'?-.092:.100),beltY+.011,rearZ],strap*.89,.012);
      const wrap=body.waist(side,beltY,halfWidth,belt,.012,{front:frontSpace(beltY),back:backSpace,side:fitted?.016:0});
      this.surface(root,'fitted side waist webbing',edge,wrap.points,wrap.indices);
      const lockX=side*halfWidth*.84;
      const lockZ=body.bodyZ(-1,lockX,beltY)-frontSpace(beltY)-.019;
      this.case(root,'waist clip',flap,[lockX,beltY,lockZ],[.033,.026,.013],.003);
    }
    this.case(root,'rear belt',edge,[0,beltY,rearZ],[.229,belt,.014],.004);
    this.case(root,'belt adjuster',pull,[0,beltY,rearZ+.010],[.031,.020,.009],.002);

    for (const part of pockets) {
      const {kind,x,y,w,h}=part;
      const magazine=kind==='magazine pouch',wide=kind==='wide utility pouch',horizontal=kind==='general pouch';
      const thickness=wide?.067:magazine?.047:horizontal?.042:.039;
      const flare=Math.max(0,-y-.019)*.43;
      const slot=new Group();
      slot.name=kind;
      slot.position.set(x,y,body.bodyZ(-1,x,y)-frontSpace(y)-flare-thickness/2-.014);
      slot.rotation.y=-x/halfWidth*.10;
      slot.userData.storagePart={index:part.index,columns:part.columns,rows:part.rows};
      root.add(slot);
      this.case(slot,'gusset',edge,[0,0,0],[w*.93,h*.96,thickness],.004);
      this.case(slot,'fabric pocket',fabric,[0,-.002,-.009],[w*.91,h*.88,thickness*.74],.006);
      const lip=-thickness*.54;
      if (magazine&&(style==='elastic'||style==='zip')) {
        this.case(slot,'reinforced opening',edge,[0,h*.43,lip+.008],[w*.96,.018,.016],.003);
        this.block(slot,'retention tape',flap,[0,h*.10,lip-.004],[w*.79,.017,.007]);
        this.strap(slot,'retention pull',pull,[-w*.15,h*.30,lip],[0,h*.49,lip-.005],.010,.005);
        this.strap(slot,'retention pull',pull,[0,h*.49,lip-.005],[w*.15,h*.30,lip],.010,.005);
      } else if (wide||horizontal) {
        const zipperY=h*.29;
        this.case(slot,'zipper tape',edge,[0,zipperY,lip-.005],[w*.85,.012,.008],.002);
        this.block(slot,'zipper seam',flap,[0,zipperY,lip-.010],[w*.69,.003,.003]);
        this.case(slot,'zipper pull',pull,[w*.27,zipperY-.008,lip-.012],[.012,.019,.006],.002);
        if (wide) this.case(slot,'fabric label',flap,[-w*.13,-h*.15,lip-.004],[w*.51,.027,.006],.003);
      } else {
        const flapHeight=magazine?.037:.026;
        this.case(slot,'folded pocket flap',flap,[0,h*.48-flapHeight/2,lip+.002],[w*.99,flapHeight,.017],.004);
        this.case(slot,'flap pull',pull,[0,h*.48-flapHeight,lip-.010],[magazine?.018:.014,.018,.006],.002);
      }
      for (const side of [-1,1]) this.block(slot,'edge stitching',flap,
        [side*w*.34,-h*.23,lip+.003],[.004,h*.21,.005]);
    }
  }

  private pack(root:Group,id:PackModelId,revision:HeadRevision,profile:ShoulderProfile|undefined,covers:Group[]) {
    const fit=fitBackpack(id,revision,profile,covers);
    const {design,layout,mainIndex,bounds,top,back,front,halfWidth,outer}=fit;
    const {cloth,panel,binding,pull,width,height,depth,bottom,strap,shape}=design;
    const centerY=bottom+height*.49;
    const main=this.surface(root,'main fabric body',cloth,fit.points,fit.indices);
    const store=(slot:Group|Mesh,index:number)=>{
      const {columns,rows}=layout[index];
      slot.userData.storagePart={index,columns,rows};
    };
    store(main,mainIndex);
    const outerY=bottom+height*.73;
    const zipZ=front(outerY)+.003;
    this.case(root,'main closure tape',binding,[0,outerY,zipZ],[halfWidth(outerY)*1.77,.016,.007],.003);
    this.case(root,'main zipper pull',pull,[width*.29,outerY-.009,zipZ+.008],[.017,.024,.008],.002);
    if (shape==='legacy'||shape==='tactical') {
      const lidY=top-height*.105;
      this.case(root,'upper flap',panel,[0,lidY,front(lidY)-.001],
        [shape==='legacy'?width*.92:width*.78,height*.18,.030],.011);
      if (shape==='tactical') {
        this.case(root,'attachment panel',binding,[0,centerY-.047,front(centerY)+.004],[width*.64,.132,.018],.009);
        for (const y of [centerY-.007,centerY-.040,centerY-.073]) {
          this.case(root,'attachment webbing',panel,[0,y,front(centerY)+.018],[width*.58,.012,.006],.002);
          for (const x of [-width*.15,0,width*.15]) this.block(root,'stitched slot',binding,[x,y,front(centerY)+.022],[.006,.012,.003]);
        }
      } else {
        const seamY=bottom+height*.18,z=front(seamY)+.004;
        this.case(root,'canvas base binding',binding,[0,seamY,z],[width*.78,.019,.008],.003);
        this.strap(root,'canvas diagonal stitch',panel,[-width*.28,seamY+.036,front(seamY+.036)+.002],
          [-width*.17,seamY+.060,front(seamY+.060)+.002],.005,.003);
        this.strap(root,'canvas diagonal stitch',panel,[width*.28,seamY+.036,front(seamY+.036)+.002],
          [width*.17,seamY+.060,front(seamY+.060)+.002],.005,.003);
      }
    } else if (shape==='soft') {
      this.case(root,'stitched reinforcement',panel,[0,centerY-.046,front(centerY)+.004],[width*.62,.100,.012],.010);
      this.case(root,'woven label',pull,[.030,centerY-.063,front(centerY)+.014],[.048,.025,.006],.003);
    }

    for (const [index,part] of layout.entries()) {
      if (index===mainIndex) continue;
      const isTop=part.y===0;
      const isBottom=part.y+part.rows===bounds.rows&&part.columns>1;
      const y=isTop?top-height*.151:isBottom?bottom+height*.135:
        top-(part.y+part.rows/2)/bounds.rows*height;
      const slot=new Group();
      slot.name=isTop?'top utility pouch':isBottom?'bottom pouch':'side pouch';
      store(slot,index);
      const pouchDepth=isTop?.045:isBottom?.057:.060;
      const pouchWidth=isTop?width*.90*part.columns/bounds.columns-.008:isBottom?width*.70:depth*.57;
      const pouchHeight=isTop?height*.13:isBottom?height*.173:height*.87*part.rows/bounds.rows;
      if (isTop||isBottom) {
        const x=(part.x+part.columns/2-bounds.columns/2)/bounds.columns*width*.90;
        slot.position.set(x,y,front(y)+pouchDepth*.33);
      } else {
        const side=part.x===0?-1:1;
        slot.position.set(side*(halfWidth(y)+pouchDepth*.28),y,back+depth*.56);
        slot.rotation.y=side*Math.PI/2;
      }
      root.add(slot);
      this.case(slot,'pouch gusset',binding,[0,0,0],[pouchWidth,pouchHeight,pouchDepth],.007);
      this.case(slot,'pouch fabric',panel,[0,-.002,pouchDepth*.18],[pouchWidth*.94,pouchHeight*.90,pouchDepth*.82],.006);
      const lip=pouchDepth*.69;
      if (isTop||isBottom) {
        const tapeY=pouchHeight*.23;
        this.case(slot,'pouch zipper',binding,[0,tapeY,lip],[pouchWidth*.87,.012,.007],.002);
        this.case(slot,'pouch zipper pull',pull,[pouchWidth*.26,tapeY-.010,lip+.004],[.012,.020,.007],.002);
      } else {
        this.case(slot,'side-pocket flap',cloth,[0,pouchHeight*.31,lip-.001],[pouchWidth*.94,.032,.012],.004);
        this.case(slot,'side-pocket buckle',pull,[0,pouchHeight*.19,lip+.005],[.019,.021,.009],.002);
      }
    }

    const handle=width*.16,handleZ=back+depth*.39;
    this.strap(root,'handle anchor',binding,[-handle,top-.008,handleZ],[-handle*.74,top+.031,handleZ],.017,.013);
    this.strap(root,'carry handle',binding,[-handle*.74,top+.031,handleZ],[handle*.74,top+.031,handleZ],.019,.014);
    this.strap(root,'handle anchor',binding,[handle*.74,top+.031,handleZ],[handle,top-.008,handleZ],.017,.013);
    for (const side of [-1,1] as const) {
      const padX=side*width*.24,padY=bottom+height*.53;
      const skin=outer(1,padX,padY)+.006;
      const padDepth=Math.max(.013,back-skin+.004);
      this.case(root,'contoured back pad',binding,[padX,padY,back+.004-padDepth/2],
        [width*.28,height*.69,padDepth],.005);
      const x=width*.22+.072;
      const cap=fit.body.shoulder(side,x,strap,shape==='expedition'?.024:.015,.307);
      const points=cap.points.map(([px,y,z]):XYZ=>[px,y+(covers.length?.019:0),z]);
      this.surface(root,'fitted shoulder padding',binding,points,cap.indices);
      const last=points.length/2;
      const anchor=(a:XYZ,b:XYZ):XYZ=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2];
      const from=anchor(points[0],points[3]),to=anchor(points[last-4],points[last-1]);
      const upperY=top-height*.17;
      this.strap(root,'upper pack anchor',binding,to,[side*width*.26,upperY,back+.018],strap,.016);
      const strapX=side*(x+.030),strapY=.184,strapZ=outer(-1,strapX,strapY)-.014;
      this.strap(root,'front shoulder strap',binding,from,[strapX,strapY,strapZ],strap*.78,.016);
      this.case(root,'shoulder strap adjuster',pull,[strapX,strapY+.009,strapZ-.008],[strap,.025,.010],.003);
      const lower:XYZ=[side*Math.max(.191,width*.51),bottom+height*.22,.028];
      this.strap(root,'side return strap',binding,[strapX,strapY,strapZ],lower,strap*.63,.012);
      this.strap(root,'lower pack anchor',binding,lower,[side*width*.42,bottom+height*.19,back+.037],strap,.013);
      if (shape==='legacy'||shape==='tactical'||shape==='expedition') {
        const lockX=side*width*(shape==='expedition'?.43:.29),lockY=top-height*.26;
        const lockZ=front(lockY)+.015;
        const compressionEnd=shape==='legacy'?centerY-height*.21:centerY+.015;
        this.strap(root,'compression strap',binding,[lockX,top-height*.07,front(top-height*.07)+.010],
          [lockX,compressionEnd,front(compressionEnd)+.017],strap*.55,.012);
        this.case(root,'compression buckle',pull,[lockX,lockY,lockZ],[strap*.77,.024,.010],.003);
      }
    }
  }

  private surface(root:Group,name:string,color:number,points:XYZ[],index:number[]) {
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(points.flat(),3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    this.geometry.add(geometry);
    return this.part(root,name,color,geometry,[0,0,0]);
  }

  private helmet(root:Group,design:HelmetDesign,revision:HeadRevision) {
    const fit=fitHelmet(design,revision);
    this.surface(root,'continuous shell',design.color,fit.shell,fit.capIndices);
    this.surface(root,'rim band',design.trim,fit.shell,fit.rimIndices);
    this.surface(root,'inner liner',0x4e5347,fit.liner,fit.linerIndices);
    this.surface(root,'open brim',design.trim,fit.lip,fit.lipIndices);
    this.helmetTrim(root,design,fit);
  }

  private helmetTrim(root:Group,design:HelmetDesign,fit:ReturnType<typeof fitHelmet>) {
    const {color,trim,front,sides,rear,parts}=design;
    if (parts==='cloth') {
      const [x,y,z]=fit.brow(front+.022);
      this.case(root,'sewn brow patch',0x515557,[x,y,z-.002],[.090,.023,.006],.002);
      const high=fit.brow(.216);
      this.strap(root,'crown tape',trim,[x,y+.008,z-.003],[high[0],high[1],high[2]-.003],.012,.003);
      const [bx,by,bz]=fit.back(rear+.019);
      this.case(root,'cuff tab',trim,[bx,by,bz+.003],[.046,.025,.008],.003);
      return;
    }

    if (parts==='rim') {
      const [,y,z]=fit.brow(front+.011);
      this.case(root,'rolled steel lip',trim,[0,y,z+.001],[.132,.013,.012],.004);
      for (const x of [-.039,.039]) this.case(root,'brim rivet',hardware,[x,y+.004,z-.006],[.009,.009,.004],.001);
      return;
    }

    const reinforced=parts==='heavy'||parts==='guards';
    const railed=parts==='rails'||parts==='shroud';
    const mountWidth=reinforced?(parts==='guards'?.145:.115):parts==='shroud'?.077:.055;
    const mountY=front+(reinforced?.024:.026);
    const [,y,z]=fit.brow(mountY);
    this.case(root,reinforced?'brow reinforcement':'front mount',trim,[0,y,z-.003],
      [mountWidth,reinforced?.033:.030,.012],.003);
    if (railed || parts==='tabs') {
      this.case(root,'mount socket',0x292f2d,[0,y+.002,z-.012],[mountWidth*.48,.018,.008],.002);
    }
    if (parts==='light') this.block(root,'mount plate',0xa29a7f,[0,y+.003,z-.011],[.035,.010,.005]);
    if (parts==='tabs') {
      const [,backY,backZ]=fit.back(rear+.028);
      this.case(root,'rear fastening plate',trim,[0,backY,backZ+.002],[.084,.028,.012],.004);
    }

    if (!reinforced && !railed) return;
    for (const sign of [-1,1]) {
      const guard=parts==='guards';
      const [x,y,z]=fit.side(sign,sides+(reinforced?(guard?.038:.042):.022));
      const plate=new Group();plate.name=reinforced?'temple protection':'accessory rail';
      plate.position.set(x+sign*.004,y,z);
      plate.rotation.y=Math.PI/2;
      root.add(plate);
      const length=reinforced?(guard?.096:.071):parts==='shroud'?.094:.105;
      this.case(plate,reinforced?'faceted cheek plate':'rail body',trim,[0,0,0],
        [length,reinforced?(guard?.050:.033):.020,.012],.003);
      if (reinforced) {
        this.case(plate,'outer reinforcement',color,[.004,0,sign*.009],[length*.73,.023,.005],.002);
        for (const end of [-1,1]) this.case(plate,'fastener',hardware,
          [end*length*.29,.003,sign*.013],[.009,.010,.004],.001);
      } else {
        this.block(plate,'rail channel',0x262d2a,[0,.001,sign*.009],[length*.84,.007,.003]);
        for (const offset of [-.023,0,.023]) this.block(plate,'rail notch',color,[offset,.001,sign*.012],[.004,.011,.004]);
      }
    }
  }

  private cap(root:Group,knit:boolean) {
    const segments=12;
    const fabric=knit ? 0x55473a : 0x575646;
    const band=knit ? 0x40352c : 0x464638;
    const contours=knit ? [[.141,.165,.153],[.153,.170,.157],[.189,.168,.154],[.207,.153,.141],
      [.245,.137,.123],[.280,.109,.097],[.303,.062,.059]] :
      [[.155,.165,.150],[.170,.170,.153],[.195,.164,.149],[.244,.145,.131],[.271,.107,.105],[.283,.051,.061]];
    const points:XYZ[]=contours.flatMap(([y,rx,rz])=>Array.from({length:segments},(_,i):XYZ=>{
      const angle=i*Math.PI*2/segments;
      return [Math.cos(angle)*rx,y,Math.sin(angle)*rz+.008];
    }));
    const bandIndices:number[]=[],crownIndices:number[]=[];
    for (let row=0;row<contours.length-1;row++) for (let i=0;i<segments;i++) {
      const a=row*segments+i,b=row*segments+(i+1)%segments;
      (row<(knit?2:1) ? bandIndices : crownIndices).push(a,a+segments,b,b,a+segments,b+segments);
    }
    const top=points.length-segments;
    points.push([.005,knit?.308:.287,.009]);
    for (let i=0;i<segments;i++) crownIndices.push(top+i,points.length-1,top+(i+1)%segments);
    this.surface(root,knit?'rolled knit cuff':'cap sweatband',band,points,bandIndices);
    this.surface(root,'cloth crown',fabric,points,crownIndices);
    const lip:XYZ[]=points.slice(0,segments);
    lip.push(...lip.map(([x,y,z]):XYZ=>[x*.91,y+.012,.008+(z-.008)*.91]));
    const lipIndices:number[]=[];
    for (let i=0;i<segments;i++) {
      const next=(i+1)%segments;
      lipIndices.push(i,next,i+segments,next,next+segments,i+segments);
    }
    this.surface(root,'cloth hem',band,lip,lipIndices);
    if (!knit) {
      const visor:XYZ[]=[[-.128,.168,-.088],[-.092,.177,-.124],[0,.181,-.149],[.092,.177,-.124],[.128,.168,-.088],
        [.113,.150,-.192],[.072,.150,-.244],[0,.151,-.263],[-.072,.150,-.244],[-.113,.150,-.192]];
      const outline=visor.length;
      visor.push(...visor.map(([x,y,z]):XYZ=>[x,y-.009,z]));
      const panels:number[]=[];
      for (let i=1;i<outline-1;i++) panels.push(0,i,i+1,outline,outline+i+1,outline+i);
      for (let i=0;i<outline;i++) {
        const next=(i+1)%outline;
        panels.push(i,outline+i,next,next,outline+i,outline+next);
      }
      this.surface(root,'stitched curved visor',0x676451,visor,panels);
    }
  }

  private headset(root:Group,quiet:boolean) {
    const frame=quiet ? 0x414d48 : 0x657052;
    const cup=quiet ? 0x465550 : 0x697663;
    const outer:XY[]=[[.153,.104],[.152,.155],[.136,.193],[.098,.222],[.049,.238],[0,.242]];
    const inner:XY[]=[[.140,.105],[.140,.152],[.125,.186],[.090,.214],[.044,.228],[0,.232]];
    const arc:XY[]=[...outer,...outer.slice(0,-1).reverse().map(([x,y]):XY=>[-x,y]),
      ...inner.map(([x,y]):XY=>[-x,y]),...inner.slice(0,-1).reverse()];
    const band=new Group();
    band.name='headset headband';
    band.position.y=.104;
    root.add(band);
    this.outline(band,'continuous headband',frame,arc.map(([x,y]):XY=>[x,y-band.position.y]),0,quiet?.035:.027,.002);
    this.case(band,'headband pad',dark,[0,.227-band.position.y,0],[.080,.010,.037],.002);
    for (const side of [-1,1]) {
      const ear=new Group();
      ear.rotation.y=Math.PI/2;
      root.add(ear);
      this.case(ear,'ear cushion',0x303832,[0,.066,side*.138],[.088,.100,.020],.006);
      this.case(ear,'faceted ear cup',cup,[0,.066,side*(quiet?.162:.159)],
        [quiet?.103:.091,quiet?.116:.105,.025],.007);
      this.case(ear,'band joint',frame,[0,.117,side*.152],[.025,.048,.020],.004);
      this.block(ear,'hinge pin',hardware,[0,.109,side*.169],[.016,.014,.007]);
      this.case(ear,'control module',dark,[quiet?.021:.016,.043,side*.180],[quiet?.039:.028,.035,.007],.003);
      this.block(ear,'control dial',quiet?0xa29968:hardware,[.020,.051,side*.186],[.012,.013,.006]);
    }
  }
}
