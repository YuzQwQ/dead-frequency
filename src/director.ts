import { armorDefinition, humanHealth } from './ballistics-data.ts';
import type { AmmoId } from './ballistics-data.ts';
import { setAmmo } from './ballistics.ts';
import { weapons } from './data.ts';
import type { ItemId, WeaponId } from './data.ts';
import { characterKit, insert, quickGrids, stack } from './inventory.ts';
import type { Kit } from './inventory.ts';
import type { Collision, Navigator } from './collision.ts';
import { buildings } from './sector.ts';
import type { Building, EnemySite, Point } from './sector.ts';
import { defaultAppearance, npcAppearance } from './appearance.ts';

export type LegendRole='leader'|'rifle'|'shotgun'|'smg';
export type DirectorArea='broadcast'|'security';
type Company=readonly [number,readonly LegendRole[]];
export const director={
  id:'boss_director',map:'sector07',chance:.30,alertSeconds:45,
  profiles:{
    leader:{hp:humanHealth,calm:100,alert:130,hearing:82,range:55},
    guard:{hp:humanHealth,calm:88,alert:112,hearing:72,range:49},
  },
  areas:{
    broadcast:[[115,-58],[119,-55],[113,-54],[117,-62],[123,-58]],
    security:[[76,72],[81,70],[73,70],[80,75],[76,78]],
  },
  companies:[
    [.40,['leader','rifle','shotgun']],
    [.35,['leader','rifle','rifle','shotgun']],
    [.15,['leader','rifle','shotgun','smg']],
    [.10,['leader','rifle','rifle','shotgun','smg']],
  ] satisfies readonly Company[],
  loot:{receiverChance:.15,existingChance:.5,existing:['intel','elec02','board'] as const},
} as const;

export type DirectorDebug={area?:DirectorArea;company?:number};
export type LegendMember={role:LegendRole;site:EnemySite};
export type LegendDeployment={id:string;home:Building;members:LegendMember[];replaced:EnemySite[]};
export const insideLegendHome=(home:Building,point:Point)=>
  Math.abs(point.x-home.x)<=home.w/2-.55 && Math.abs(point.z-home.z)<=home.d/2-.55;
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const offsets=[[0,0],[-1.5,0],[1.5,0],[0,-1.5],[0,1.5],[-1.5,-1.5],[1.5,1.5]] as const;

export function chooseDirectorDeployment(collision:Collision,nav:Navigator,start:Point,active:readonly EnemySite[],
  random=Math.random,debug?:DirectorDebug,replacePatrols=true):LegendDeployment|undefined {
  if (!debug&&random()>=director.chance) return;
  let roll=random();
  const company=director.companies[debug?.company??-1]??director.companies.find(([weight])=>(roll-=weight)<0)??director.companies[3];
  const preferred=debug?.area??(random()<.5?'broadcast':'security');
  for (const area of [preferred,preferred==='broadcast'?'security':'broadcast'] as const) {
    const home=buildings.find(building=>building.id===area)!;
    const replaced=replacePatrols?active.filter(site=>site.kind==='scav'&&insideLegendHome(home,site)).slice(0,2):[];
    const remaining=active.filter(site=>!replaced.includes(site));
    const members:LegendMember[]=[];
    const anchors=director.areas[area];
    for (const [index,role] of company[1].entries()) {
      const [x,z]=anchors[index];
      const site=offsets.map(([dx,dz]):EnemySite=>({x:x+dx,z:z+dz,kind:'scav',heading:index*Math.PI*.4})).find(point=>{
        if (!insideLegendHome(home,point)||distance(start,point)<24||collision.blocked(point.x,point.z,.55)||
            collision.visible(start.x,1.55,start.z,point.x,1.55,point.z)||
            remaining.some(other=>distance(other,point)<2.2)||members.some(other=>distance(other.site,point)<1.5)) return false;
        const anchor=members[0]?.site??{x:home.x,z:home.z};
        if (collision.clearPath(point.x,point.z,anchor.x,anchor.z,.48)) return true;
        const route=nav.path(point,anchor);
        return route.length>0&&route.every(step=>insideLegendHome(home,step));
      });
      if (!site) break;
      members.push({role,site});
    }
    if (members.length===company[1].length) return {id:director.id,home,members,replaced};
  }
}

export type LegendAlertState='calm'|'alert'|'combat'|'search'|'recover';
export class LegendSquad {
  readonly memberIds=new Set<string>();
  leaderId?:string;
  state:LegendAlertState='calm';
  alertUntil=0;

  constructor(readonly id:string,readonly definitionId:string,readonly home:Building,private alertSeconds:number) {}

  alert(time:number) {
    this.alertUntil=Math.max(this.alertUntil,time+this.alertSeconds);
    if (this.state==='calm'||this.state==='recover') this.state='alert';
  }

  remove(id:string,time:number) {
    this.alert(time);
    this.memberIds.delete(id);
    if (this.leaderId===id) this.leaderId=undefined;
  }

  update(time:number,seesEnemy:boolean,atHome:boolean) {
    if (seesEnemy) {this.alert(time);this.state='combat';}
    else if (this.state!=='calm'&&time>=this.alertUntil) this.state=atHome?'calm':'recover';
    else if (this.state==='combat') this.state='search';
  }
}

const choose=<T>(entries:readonly T[],random:()=>number)=>entries[Math.floor(random()*entries.length)];
const rifles:readonly WeaponId[]=['akm','sks','ar56'];
const helmets=['helmet_highcut','helmetHeavy'] as const;
const armors=['armor_light_tactical','armor_steel_plate'] as const;
export const directorAppearance={...defaultAppearance,hair:7,hairColor:5,brows:7,eyes:7,beard:3,mouth:7};

export function directorKit(role:LegendRole,id:string,random=Math.random):Kit {
  const kit=characterKit(id),leader=role==='leader';
  const rifle:WeaponId=leader?'akm':role==='shotgun'?'p12':role==='smg'?'uzi':choose(rifles,random);
  const ammo:AmmoId=rifle==='p12'?'ammo_1270_flechette':rifle==='uzi'?'ammo_919_ap63':rifle==='ar56'?'ammo_556_m856a1':'ammo_76239_ps';
  const gun=kit.gear.primary=stack(rifle,1,true);
  gun.preferredAmmo=ammo;
  setAmmo(gun,[{id:ammo,count:weapons[rifle].capacity,provenance:'found'}]);
  if (rifle==='akm'||rifle==='ar56') gun.attachments={muzzle:stack('muzzle_test_01',1,true)};
  if (leader) gun.attachments!.optic=stack('optic_test_01',1,true);
  const wear=(item:ItemId)=>{
    const entry=stack(item,1,true),max=armorDefinition(item)!.max;
    entry.integrity=max*(.75+random()*.25);
    return entry;
  };
  kit.gear.armor=wear(leader||role==='shotgun'?'plate':choose(armors,random));
  if (!leader) kit.gear.helmet=wear(choose(role==='smg'?[...helmets,'helmetLight','helmet_patrol'] as const:helmets,random));
  kit.gear.rig=stack(role==='shotgun'?'rigLight':'rigStandard',1,true);
  if (leader) kit.gear.backpack=stack('packSmall',1,true);
  kit.appearance=leader?{...directorAppearance}:npcAppearance('salvager',random);
  const quick=quickGrids(kit);
  insert(quick[0],stack(ammo,leader?24:role==='shotgun'?8:role==='smg'?15:Math.ceil(weapons[rifle].capacity/2),true));
  insert(quick[1],stack(leader?'medkit':'bandage',1,true));
  if (leader) {
    insert(kit.bag,stack('director_badge',1,true));
    if (random()<director.loot.receiverChance) insert(kit.bag,stack('director_receiver',1,true));
    if (random()<director.loot.existingChance) insert(kit.bag,stack(choose(director.loot.existing,random),1,true));
  }
  return kit;
}
