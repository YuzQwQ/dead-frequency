import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Group, Mesh, Quaternion, Vector3 } from 'three';
import type { Material } from 'three';
import type { Kit } from './inventory.ts';
import { armorDefinition } from './ballistics-data.ts';
import { ScavClothing } from './scav-clothing.ts';
import { HumanClothing } from './human-clothing.ts';
import type { HumanLook, HumanPart } from './human-clothing.ts';
import { CartoonFaces, FACE_LOOKS } from './cartoon-face.ts';
import type { EyeTreatment, FaceLook } from './cartoon-face.ts';
import { defaultAppearance, hairColors, readAppearance, skinColors } from './appearance.ts';
import type { Appearance } from './appearance.ts';
import { bodySection as section, hairGeometry, headForms, headProfiles, noseGeometry, standardHead, wornHeadOffsetY } from './human-head.ts';
import type { BodyRing as Ring } from './human-head.ts';
import { footwear, gloves, kneeRing, legacyJacket, lowerWear, playerArmPalette, shoulderHeight, trialUpperWear, upperWear,
  waist } from './human-outfits.ts';
import type { Piece, ShoulderProfile } from './human-outfits.ts';
import { isWearable } from './wearables.ts';
import type { WearableModels } from './wearables.ts';

/** 人形外观：玩家制式制服、拾荒者拼凑装、受雇回收员的旧制服。 */
export type HumanStyle='uniform'|'scav'|'salvager'|'director';
export type HumanRevision='v1'|'v2';

/** 由单位编号派生 0–2 的外观微差：臂章高度、磨损、背部编号各不相同。 */
export function humanVariant(id?:string) {
  let hash=7;
  for (const char of id ?? 'uniform') hash=(hash*31+char.charCodeAt(0))>>>0;
  return hash%3;
}

type Palette={coat:number;trim:number;trousers:number;skin:number;boots:number};
type RingOptions={open?:'top'|'bottom';uvBottom?:number;uvTop?:number};
/* 肤色与发色和面部贴图共用一份，避免脸和脖子/耳朵对不上色。 */
const uniform:Palette={coat:0x626d57,trim:0x424d41,trousers:0x51594e,
  skin:FACE_LOOKS.player,boots:0x343b38};
/* 同一套制服穿旧了：色调整体压暗压冷，肤色与发色也有细微差别。 */
const salvager:Palette={coat:0x4d5749,trim:0x39422f,trousers:0x464e45,
  skin:FACE_LOOKS.salvager,boots:0x2e3432};
const shoulderInset=.052;
export class HumanModels {
  private shapes=new Map<string,BufferGeometry>();
  private posedGeometry=new Set<BufferGeometry>();
  private clothing=new ScavClothing();
  private uniforms=new HumanClothing();
  private faces=new CartoonFaces();
  private hair=new Map<number,BufferGeometry>();
  private nose?:BufferGeometry;

  constructor(private material:(color:number)=>Material,private wearables:WearableModels) {}

  dispose() {
    for (const shape of this.shapes.values()) shape.dispose();
    for (const geometry of this.posedGeometry) geometry.dispose();
    this.shapes.clear();
    this.posedGeometry.clear();
    this.clothing.dispose();
    this.uniforms.dispose();
    this.faces.dispose();
    for (const shape of this.hair.values()) shape.dispose();
    this.hair.clear();
    this.nose?.dispose();this.nose=undefined;
  }

  private ringGeometry(key:string,rings:readonly Ring[],options:RingOptions={}) {
    let geometry=this.shapes.get(key);
    if (!geometry) {
      const vertices=rings.flatMap(([height,width,depth,center=0])=>section.flatMap(([u,v])=>[u*width,height,center+v*depth]));
      const uvBottom=options.uvBottom??rings[0][0];
      const top=(rings.length-1)*8,height=(options.uvTop??rings.at(-1)![0])-uvBottom;
      const uv=rings.flatMap(([y])=>section.flatMap((_,i)=>[((i+6)%8)/8,(y-uvBottom)/height]));
      const seamStart=vertices.length/3;
      // Duplicate the rear-side seam so no face interpolates across the texture wrap.
      rings.forEach(([y],row)=>{
        const seam=(row*8+2)*3;
        vertices.push(...vertices.slice(seam,seam+3));
        uv.push(1,(y-uvBottom)/height);
      });
      const indices:number[]=[];
      for (let row=1;row<rings.length;row++) {
        const upper=row*8,lower=upper-8;
        for (let i=0;i<8;i++) {
          const next=(i+1)%8;
          const lowerNext=next===2 ? seamStart+row-1 : lower+next;
          const upperNext=next===2 ? seamStart+row : upper+next;
          indices.push(lower+i,upper+i,lowerNext,lowerNext,upper+i,upperNext);
        }
      }
      for (let i=1;i<7;i++) {
        if (options.open!=='bottom') indices.push(0,i,i+1);
        if (options.open!=='top') indices.push(top,top+i+1,top+i);
      }
      geometry=new BufferGeometry();
      geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
      geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
      geometry.setIndex(indices.reverse());
      geometry.computeVertexNormals();
      this.shapes.set(key,geometry);
    }
    return geometry;
  }

  private form(parent:Group,name:string,color:number|Material,rings:readonly Ring[],x=0,y=0,z=0,key=name,options?:RingOptions) {
    const geometry=this.ringGeometry(key,rings,options);
    const mesh=new Mesh(geometry,typeof color==='number' ? this.material(color) : color);
    mesh.name=name;mesh.position.set(x,y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }

  private articulated(upper:Group,lower:Group,joint:Group,names:readonly [string,string],color:number|Material,
    key:string,rings:readonly Ring[],crease:number,offset:(row:number)=>number,
    shapeShoulder?:(vertex:Vector3,row:number,corner:number)=>void) {
    const uvBottom=rings[0][0],uvTop=rings.at(-1)![0];
    const parts=[{parent:lower,start:0,end:crease+1,open:'top',name:names[1]},
      {parent:upper,start:crease,end:rings.length,open:'bottom',name:names[0]}] as const;
    const vertex=new Vector3(),rotated=new Vector3(),inverse=new Quaternion();
    const sections=parts.map(({parent,start,end,open,name})=>{
      const mesh=this.form(parent,name,color,rings.slice(start,end),0,0,0,key+':'+open,{open,uvBottom,uvTop});
      const rest=mesh.geometry.getAttribute('position');
      const geometry=mesh.geometry=mesh.geometry.clone();
      const position=(geometry.getAttribute('position') as Float32BufferAttribute).setUsage(DynamicDrawUsage);
      this.posedGeometry.add(geometry);
      return {mesh,start,open,seamStart:(end-start)*section.length,rest,geometry,position};
    });
    const update=()=>{
      inverse.copy(joint.quaternion).invert();
      for (const {start,open,seamStart,rest,geometry,position} of sections) {
        for (let i=0;i<position.count;i++) {
          const seam=i>=seamStart;
          const row=start+(seam?i-seamStart:Math.floor(i/8));
          vertex.fromBufferAttribute(rest,i);
          vertex.x+=offset(row);
          if (row===crease) {
            // Each component uses the same blended joint ring, in its own local coordinates.
            rotated.copy(vertex).sub(joint.position).applyQuaternion(joint.quaternion).add(joint.position);
            vertex.lerp(rotated,.5);
          }
          if (open==='top') {
            vertex.sub(joint.position);
            if (row===crease) vertex.applyQuaternion(inverse);
          } else shapeShoulder?.(vertex,row,seam?2:i%8);
          position.setXYZ(i,vertex.x,vertex.y,vertex.z);
        }
        position.needsUpdate=true;
        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
      }
    };
    update();
    for (const {geometry} of sections) {
      geometry.computeBoundingSphere();
      geometry.boundingSphere!.radius+=.15;
    }
    const dispose=()=>{
      for (const {mesh,geometry} of sections) {
        mesh.removeFromParent();
        if (this.posedGeometry.delete(geometry)) geometry.dispose();
      }
    };
    return {update,dispose};
  }

  private sleeve(arm:Group,forearm:Group,side:number,color:number|Material,fit:'v1'|'uniform'|'work',
    profile?:ShoulderProfile,cuffColor?:number) {
    const measured=fit!=='v1',work=fit==='work';
    const rings:Ring[]=measured?[
      [-.489,.039,.045,-.010],[-.368,work?.059:.053,work?.061:.056,-.010],
      [-.316,work?.063:.059,.062,-.010],[forearm.position.y,.059,.063,forearm.position.z],
      [-.185,.064,.067,-.004],[-.037,work?.074:.070,.073,.001],[.024,.066,.066,.002],[.047,.045,.051,.004],
    ]:[
      [-.489,.049,.052,-.010],[-.368,.061,.062,-.010],[-.316,.064,.066,-.010],
      [forearm.position.y,.064,.067,forearm.position.z],[-.185,.069,.073,-.006],[-.026,.076,.084],
      [.030,.071,.074],[.049,.050,.061],
    ];
    const cuff=cuffColor===undefined?undefined:this.form(forearm,'sleeve cuff',cuffColor,[
      [-.239,.040,.046],[-.235,.041,.047],[-.210,work?.047:.045,.050],
    ],-side*.025,0,0,'sleeve cuff:'+fit);
    const elbowRing=3;
    const shoulderStart=5;
    const sleeveInset=measured?[.050,.043,.032,0,.037,.064,.064,.059]:[.050,.043,.032,0,.038,.064,.064,.064];
    const shoulderRings=[
      {inset:measured?.017:.014,slope:measured?.006:.005,anchor:0},
      {inset:measured?.048:.041,slope:measured?.018:.013,anchor:.55},
      {inset:measured?.059:.054,slope:measured?.024:.022,anchor:.90},
    ];
    const bent=new Vector3(),shoulderInverse=new Quaternion();
    const shapeShoulder=(vertex:Vector3,row:number,corner:number)=>{
      const shoulder=shoulderRings[row-shoulderStart];
      if (!shoulder) return;
      shoulderInverse.copy(arm.quaternion).invert();
      const outwardLift=Math.max(0,side*bent.set(0,-1,0).applyQuaternion(arm.quaternion).x);
      const medial=(1-section[corner][0]*side)/2;
      vertex.x-=side*shoulder.inset*medial;
      vertex.y+=shoulder.slope*(2*medial-1);
      if (profile&&row>shoulderStart) {
        const top=shoulderHeight(profile,arm.position.x+vertex.x)-arm.position.y;
        vertex.y=top-(row===rings.length-1?.004:.036);
      }
      if (row===rings.length-1) vertex.x+=side*.023*outwardLift*(1-medial);
      // The inside of the shoulder stays attached to the jacket when the arm lifts.
      bent.copy(vertex).applyQuaternion(shoulderInverse);
      vertex.lerp(bent,shoulder.anchor*medial*medial);
    };
    const sleeve=this.articulated(arm,forearm,forearm,['sleeve','forearm sleeve'],color,'sleeve:'+fit,
      rings,elbowRing,row=>row===elbowRing?forearm.position.x:side*(shoulderInset-sleeveInset[row]),shapeShoulder);
    return {update:sleeve.update,dispose:()=>{
      cuff?.removeFromParent();
      sleeve.dispose();
    }};
  }


  face(value:Appearance=defaultAppearance,look:FaceLook='player',revision:HumanRevision='v2',eyes?:EyeTreatment) {
    const legacy=revision==='v1',root=new Group(),appearance=readAppearance(value);
    const form=headForms[revision];
    const [sx,sy,sz]=form.scale;
    root.name='head geometry';
    root.scale.set(sx,sy,sz);
    const skin=legacy?FACE_LOOKS[look]:skinColors[appearance.skin];
    const skullGeometry=(index:number)=>legacy ? this.ringGeometry('skull:v1',form.skull)
      : this.ringGeometry('skull:v2:'+index,headProfiles[index],{uvBottom:standardHead[0][0]});
    let headIndex=appearance.head;
    const skull=new Mesh(skullGeometry(headIndex),this.material(skin));
    skull.name='faceted skull';
    skull.castShadow=skull.receiveShadow=true;
    root.add(skull);
    const skinParts:Mesh[]=[];
    for (const side of [-1,1]) skinParts.push(this.form(root,'ear',skin,
      form.ear,side*form.earX,0,.014,'ear:'+revision));
    if (!legacy) {
      const nose=new Mesh(this.nose??=noseGeometry(),this.material(skin));
      nose.name='nose';root.add(nose);skinParts.push(nose);
    }
    const hair=new Mesh(skull.geometry,[this.material(0),this.material(0)]);
    hair.name='hair';hair.castShadow=true;
    let material:ReturnType<CartoonFaces['acquire']>|undefined;
    let details='',hairStyle=-1,hairColor=-1,skinIndex=-1,hidden=false;
    const update=(next:Appearance)=>{
      const key=[next.brows,next.eyes,next.eyeStyle,next.mouth,next.beard,next.skin,next.hairColor,legacy?next.hair:0].join(':');
      if (key!==details) {
        const fresh=this.faces.acquire(look,next,legacy,eyes);
        material?.dispose();material=fresh;skull.material=fresh.material;details=key;
      }
      if (legacy) return;
      if (next.head!==headIndex) {
        headIndex=next.head;
        skull.geometry=skullGeometry(headIndex);
      }
      if (next.skin!==skinIndex) {
        skinIndex=next.skin;
        for (const part of skinParts) part.material=this.material(skinColors[skinIndex]);
      }
      if (next.hair!==hairStyle) {
        hairStyle=next.hair;
        let geometry=this.hair.get(hairStyle);
        if (!geometry) {
          geometry=hairGeometry(hairStyle);
          if (geometry) this.hair.set(hairStyle,geometry);
        }
        if (geometry) {
          hair.geometry=geometry;
          root.add(hair);
        } else hair.removeFromParent();
      }
      if (next.hairColor!==hairColor) {
        hairColor=next.hairColor;
        const color=hairColors[hairColor];
        hair.material=[this.material(color),this.material(new Color(color).lerp(new Color(0xc0a179),.18).getHex())];
      }
      hair.visible=!hidden;
    };
    update(appearance);
    const crownHeight=()=>{
      const geometry=hair.parent&&hair.visible?hair.geometry:skull.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      return root.position.y+geometry.boundingBox!.max.y*root.scale.y;
    };
    return {root,update,crownHeight,hideHair:(hide:boolean)=>{hidden=hide;hair.visible=!hide;},dispose:()=>material?.dispose()};
  }

  build(kit:Kit,style:HumanStyle='uniform',variant=0,revision:HumanRevision='v2',shoulderProfile?:ShoulderProfile) {
    const legacy=revision==='v1',scav=style==='scav';
    const profile=legacy?undefined:shoulderProfile;
    const palette=scav ? {...uniform,coat:0x606454,trim:0x414539,trousers:0x514a40,boots:0x40372d} : style==='salvager' ? salvager :
      style==='director'?{...uniform,coat:0x594334,trim:0x343638,trousers:0x56584e,boots:0x39312b}:uniform;
    const {coat,trim,trousers,skin,boots}=palette;
    const look:HumanLook=style==='director'||style==='salvager'?style:'player';
    const faceLook:FaceLook=style==='salvager'?'salvager':'player';
    const legacyCloth=(part:HumanPart,fabric:Parameters<ScavClothing['material']>[0])=>
      scav ? this.clothing.material(fabric):this.uniforms.material(look,part,variant);
    const root=new Group(),torso=new Group(),head=new Group();
    root.name='human-prototype';
    torso.name='torso';torso.position.y=.94;root.add(torso);
    head.name='head';head.position.y=.57;torso.add(head);
    const headVisual=new Group();
    headVisual.name='head visuals';headVisual.position.y=legacy?0:profile?-.045:-.007;head.add(headVisual);
    const config=readAppearance(kit.appearance);
    const face=this.face(config,faceLook,revision);
    face.root.position.y=wornHeadOffsetY;headVisual.add(face.root);
    const upper=new Group(),abdomen=new Group(),chestDetails=new Group(),lower=new Group();
    upper.name='upper wear';chestDetails.name='covered chest details';lower.name='lower wear';
    abdomen.name='abdomen wear';
    torso.add(upper,abdomen);upper.add(chestDetails);root.add(lower);
    const neckRings:readonly Ring[]=legacy?[[.445,.086,.074],[.481,.076,.066],[.548,.070,.060]]
      :profile?[[.423,.095,.079],[.451,.081,.072],[.477,.075,.066],[.506,.070,.063]]
      :[[.428,.091,.079],[.464,.079,.071],[.508,.071,.064],[.544,.070,.062]];
    const neck=this.form(torso,'neck',skin,neckRings,0,0,.012,'neck:'+(profile?'trial':revision));
    const limbs:Group[]=[];
    const sides=[-1,1].map(side=>{
      const arm=new Group(),forearm=new Group(),leg=new Group(),shin=new Group();
      arm.name='arm';arm.position.set(side*(.34-shoulderInset),.32,0);torso.add(arm);
      forearm.name='forearm joint';forearm.position.set(side*(shoulderInset-.024),-.252,-.010);arm.add(forearm);
      leg.name='leg';leg.position.set(side*.145,.87,.015);root.add(leg);
      shin.name='shin joint';shin.position.set(0,-.388,.007);leg.add(shin);
      const trousers=new Group(),calf=new Group(),hand=new Group(),shoe=new Group();
      trousers.name='thigh wear';calf.name='calf wear';hand.name='hand wear';shoe.name='footwear';
      leg.add(trousers);shin.add(calf,shoe);forearm.add(hand);
      limbs.push(arm,leg);
      return {side,arm,forearm,shin,trousers,calf,hand,shoe};
    });
    let sleeves:ReturnType<HumanModels['sleeve']>[]=[];
    let legs:ReturnType<HumanModels['articulated']>[]=[];
    const mountPieces=(parent:Group,pieces:readonly Piece[],key:string,
      colors:Partial<Record<Exclude<Piece['color'],number>,number|Material>>,x=0,side=1)=>{
      for (const [index,piece] of pieces.entries()) {
        const color=typeof piece.color==='number'?piece.color:colors[piece.color]!;
        this.form(parent,piece.name,color,piece.rings,x+side*(piece.x??0),0,piece.z??0,key+':'+index,
          {open:piece.open,uvBottom:piece.uv?.[0],uvTop:piece.uv?.[1]});
      }
    };
    const fitHeadsetBand=()=>{
      const band=headVisual.getObjectByName('headset headband');
      if (band instanceof Group && band.visible) this.wearables.fitHeadsetBand(band,face.crownHeight());
    };
    let appearanceSignature:Appearance|undefined;
    const updateAppearance=(value:Appearance|undefined=kit.appearance)=>{
      const next=readAppearance(value);
      const previous=appearanceSignature;
      const arms=playerArmPalette(next);
      face.update(next);
      if (next.hair!==previous?.hair) fitHeadsetBand();
      if (!legacy) neck.material=this.material(skinColors[next.skin]);

      if (!previous || next.upper!==previous.upper) {
        sleeves.forEach(sleeve=>sleeve.dispose());
        upper.clear();abdomen.clear();chestDetails.clear();upper.add(chestDetails);
        const outfit=(profile?trialUpperWear[profile]:upperWear)[next.upper];
        let sleeveColor:number|Material;
        if (legacy) {
          this.form(upper,'jacket',legacyCloth('jacket','jacket'),legacyJacket,0,0,0,'jacket:v1');
          this.form(upper,'collar',trim,[[.429,.104,.083],[.480,.088,.072]],0,0,.011,'collar:v1');
          sleeveColor=coat;
        } else {
          sleeveColor=style==='uniform'?arms.sleeve:outfit.color??coat;
          const colors={
            fabric:scav&&outfit.sleeve==='work'?this.clothing.material('jacket'):sleeveColor,
            trim:style==='uniform'?arms.cuff:outfit.trim??trim,
            pocket:style==='uniform'?0x747f62:sleeveColor,
            badge:style==='salvager'?0xb57a45:style==='director'?0xa18b57:0x858c75,
          };
          const garmentKey=(profile??revision)+':'+next.upper;
          mountPieces(upper,outfit.body,'upper:'+garmentKey,colors);
          mountPieces(abdomen,[outfit.abdomen],'abdomen:'+garmentKey,colors);
          mountPieces(chestDetails,outfit.details,'details:'+garmentKey,colors);
        }
        const textured=legacy||style==='salvager'&&outfit.sleeve==='uniform'||scav&&outfit.sleeve==='work';
        const cuffColor=!legacy&&style==='uniform'?arms.cuff:undefined;
        sleeves=sides.map(({side,arm,forearm})=>this.sleeve(arm,forearm,side,
          textured?legacyCloth('sleeve',side<0?'band':'sleeve'):sleeveColor,legacy?'v1':outfit.sleeve,profile,cuffColor));
      }
      if (!previous || next.lower!==previous.lower) {
        legs.forEach(leg=>leg.dispose());
        lower.clear();
        for (const {trousers,calf} of sides) {trousers.clear();calf.clear();}
        const outfit=lowerWear[next.lower];
        if (legacy) {
          const fabric=legacyCloth('trousers','trousers');
          this.form(lower,'trouser seat',fabric,
            [[.721,.059,.078,.017],[.756,.135,.104,.012],[.812,.177,.120,.016],[.891,.181,.116,.015],[.914,.169,.110,.012]],0,0,0,'seat:v1');
          this.form(lower,'belt',trim,[[.800,.191,.126,.012],[.840,.196,.128,.012]],0,0,0,'belt:v1');
          this.form(lower,'buckle',0x77796a,[[.807,.026,.012],[.833,.026,.012]],0,0,-.118);
          for (const {side,trousers,calf} of sides) {
            this.form(trousers,'thigh',fabric,
              [[-.421,.083,.091,-.008],[-.297,.089,.101],[-.131,.092,.107],[-.015,.088,.104],[.039,.074,.092]],
              -side*.034,0,0,'thigh:v1');
            this.form(calf,'trouser leg',legacyCloth('trousers',side<0?'knee':'cuff'),
              [[-.317,.073,.080,.010],[-.159,.079,.087,.009],[.032,.082,.092]],-side*.027,0,0,'calf:v1');
          }
        } else {
          const colors={fabric:(scav?outfit.scavColor:undefined)??outfit.color??(style==='uniform'?0x59644e:trousers)};
          mountPieces(lower,waist,'waist',colors);
          legs=sides.map(({side,shin,trousers,calf})=>{
            mountPieces(trousers,outfit.thigh,'thigh:'+next.lower,colors,-side*.034,side);
            mountPieces(calf,outfit.calf,'calf:'+next.lower,colors,-side*.027,side);
            const offset=(row:number)=>-side*(row<kneeRing?.027:row===kneeRing?.031:.034);
            return this.articulated(trousers,calf,shin,['thigh','trouser leg'],colors.fabric,
              'trousers:'+next.lower,outfit.leg,kneeRing,offset);
          });
        }
      }
      if (!previous || next.gloves!==previous.gloves || gloves[next.gloves].color===undefined && next.skin!==previous.skin) {
        const outfit=gloves[next.gloves];
        for (const {side,hand} of sides) {
          hand.clear();
          const handColor=legacy?legacyCloth('gloves','gloves'):arms.glove;
          this.form(hand,'gloved hand',handColor,legacy?
            [[-.345,.041,.045],[-.310,.054,.052],[-.258,.054,.055],[-.229,.046,.046]]
            :[[-.343,.030,.035],[-.322,.042,.046],[-.291,.047,.049],[-.255,.045,.047],[-.223,.038,.042]],
          -side*.026,0,-.012,'hand:'+revision);
          this.form(hand,'thumb',legacy?(scav?legacyCloth('gloves','gloves'):trim):handColor,
            legacy?[[-.309,.014,.020],[-.279,.018,.026],[-.254,.015,.017]]
              :[[-.306,.011,.016],[-.282,.016,.022],[-.254,.013,.016]],-side*(legacy?.068:.060),0,-.032,'thumb:'+revision);
          if (!legacy) mountPieces(hand,outfit.parts,'gloves:'+next.gloves,{},-side*.026,side);
        }
      }
      if (!previous || next.boots!==previous.boots) {
        const outfit=footwear[next.boots];
        for (const {side,shoe} of sides) {
          shoe.clear();
          if (legacy) {
            const boot=legacyCloth('boots','boots'),x=-side*.027;
            this.form(shoe,'boot ankle',boot,[[-.450,.082,.104,-.026],[-.354,.075,.084],[-.302,.069,.072,.009]],x,0,0,'ankle:v1');
            this.form(shoe,'boot upper',boot,[[-.463,.090,.135,-.060],[-.420,.089,.131,-.057],[-.383,.071,.094,-.021]],x,0,0,'upper-boot:v1');
            this.form(shoe,'boot sole',scav?0x2c2722:0x292f2b,
              [[-.482,.087,.135,-.061],[-.464,.096,.141,-.061],[-.447,.092,.137,-.060]],x,0,0,'sole:v1');
          } else {
            const fabric=outfit.color??(style==='uniform'?0x4a5341:boots);
            mountPieces(shoe,outfit.parts,'boots:'+next.boots,{fabric},-side*.027,side);
          }
        }
      }
      appearanceSignature=next;
    };
    updateAppearance(config);
    let signature='';
    let mounted:Group[]=[];
    let frontFlap:Group|undefined,rearFlap:Group|undefined;
    const updateArmorPose=()=>{
      if (!frontFlap||!rearFlap) return;
      const left=limbs[1].rotation.x,right=limbs[3].rotation.x;
      frontFlap.rotation.x=Math.min(.72,1.55*Math.max(0,Math.max(left,right)-.18));
      rearFlap.rotation.x=-Math.min(.49,Math.max(0,-Math.min(left,right)-.13));
    };
    const updateGear=()=>{
      const {helmet,headset,armor,rig,backpack}=kit.gear;
      const next=[helmet,headset,armor,rig,backpack].map(item=>item?.id??'').join(',');
      if (next===signature) return;
      signature=next;
      mounted.forEach(model=>model.removeFromParent());
      mounted=this.mount(kit,headVisual,torso,revision,profile);
      const wornArmor=armor&&mounted.find(model=>model.name===armor.id);
      const front=wornArmor?.getObjectByName('armor front flap'),rear=wornArmor?.getObjectByName('armor rear flap');
      frontFlap=front instanceof Group?front:undefined;
      rearFlap=rear instanceof Group?rear:undefined;
      updateArmorPose();
      const hideHair=Boolean(helmet&&(armorDefinition(helmet.id)?.slot==='helmet'||helmet.id==='knitCap'||helmet.id==='workCap'));
      face.hideHair(hideHair);
      fitHeadsetBand();
      chestDetails.visible=!armor&&!rig;
    };
    updateGear();
    return {root,torso,head,limbs,updateGear,updateAppearance,updateArmorPose,
      updateJoints:()=>{sleeves.forEach(sleeve=>sleeve.update());legs.forEach(leg=>leg.update());updateArmorPose();},
      disposeSleeves:()=>{sleeves.forEach(sleeve=>sleeve.dispose());legs.forEach(leg=>leg.dispose());face.dispose();}};
  }

  private mount(kit:Kit,head:Group,torso:Group,revision:HumanRevision,profile?:ShoulderProfile) {
    const {helmet,headset,armor,rig,backpack}=kit.gear;
    const helmetDefinition=armorDefinition(helmet?.id);
    const protection=helmetDefinition?.slot==='helmet';
    const armorId=armor&&isWearable(armor.id)?armor.id:undefined;
    const rigId=rig&&isWearable(rig.id)?rig.id:undefined;
    const mounted:Group[]=[];
    for (const item of [helmet,headset,armor,rig,backpack]) {
      if (!item||!isWearable(item.id)||item===headset&&helmetDefinition?.headsetCompatible===false) continue;
      const model=this.wearables.build(item.id,revision,profile,{armor:armorId,rig:rigId});
      if (item===headset) {
        model.position.z=.014;
        const band=model.getObjectByName('headset headband');
        if (band) band.visible=!protection&&helmet?.id!=='knitCap'&&helmet?.id!=='workCap';
      }
      (item===helmet || item===headset ? head : torso).add(model);
      mounted.push(model);
    }
    return mounted;
  }
}
