import { enemyTypes, isAnomaly, weapons } from './data.ts';
import { Injuries } from './injuries.ts';
import { injuryEffects } from './injury-data.ts';
import { firstFirearm, protectedDamage, reloadLoose, salvagerKit, scavKit } from './inventory.ts';
import { ammunition, armorDefinition } from './ballistics-data.ts';
import type { AmmoId, HitRegion } from './ballistics-data.ts';
import { applyBallistic, damageFalloff, fireAmmo } from './ballistics.ts';
import type { BallisticResult } from './ballistics.ts';
import { actorVolumes, playerVolumes, traceHuman } from './human-hit.ts';
import { Ray, Vector3 } from 'three';
import type { Kit } from './inventory.ts';
import type { EnemyKind, WeaponId } from './data.ts';
import { buildingAt, enemySites } from './sector.ts';
import type { EnemySite, Point } from './sector.ts';
import { hostile, RIVAL_CONFIRM_SECONDS, RIVAL_EXIT_RADIUS, RIVAL_SEARCH_SECONDS, rivalPhase } from './rivals.ts';
import type { Faction, RivalExit, RivalSpawn } from './rivals.ts';
import type { ActorModel } from './assets.ts';
import type { Collision, Navigator } from './collision.ts';
import { surfaceNormal } from './collision.ts';
import { Player } from './player.ts';
import type { Audio } from './audio.ts';
import { effectiveWeapon } from './weapon-stats.ts';
import type { View } from './view.ts';
import { EchoRig } from './models/echo.ts';
import { DrifterRig } from './models/drifter.ts';
import { DrifterBolts } from './drifter-bolts.ts';
import { drifterRules } from './drifter-rules.ts';
import { echoAttack, echoDissolve, echoHitVolumes } from './echo-rules.ts';
import { npcAppearance } from './appearance.ts';
import { chooseDirectorDeployment, director, directorKit, insideLegendHome, LegendSquad } from './director.ts';
import type { DirectorDebug, LegendRole } from './director.ts';
import { baseStrength, stationArrivalDistance, stationEntries, StationReinforcements } from './station-reinforcements.ts';
import type { EnemyStrength } from './station-reinforcements.ts';
import type { ThrowableActor } from './throwables/world.ts';
import type { CombatLog, DamageSource } from './combat-log.ts';

type State = 'patrol'|'investigate'|'chase'|'aim'|'attack'|'extract'|'dead';
type Noise = Point & {radius:number; time:number};
type GunInvestigation={origin:Point;goal:Point;remaining:number;until:number};
/** 交战目标：玩家或另一个 AI 单位，字段一致才能共用同一套感知与开火逻辑。 */
type Target = {kind:Faction; x:number; z:number; eyeY:number; speed:number; crouched:boolean; unit?:Enemy; dist:number; face:number};
type LegendIdentity={squad:LegendSquad;role:LegendRole;id:string;index:number};
type RivalTeam={members:Enemy[];poi?:Point;contact?:{point:Point;until:number};pause:number;pauseLimit:number;confirm:number};
const labels:Record<EnemyKind,string> = {scav:'拾荒者',echo:'回响体',drifter:'游离体',salvager:'受雇回收员'};
const eyeHeights:Record<EnemyKind,number> = {scav:1.55,echo:1.51,drifter:drifterRules.coreY,salvager:1.55};
const angleDiff=(a:number,b:number) => Math.atan2(Math.sin(a-b),Math.cos(a-b));
const heading=(dx:number,dz:number) => Math.atan2(-dx,-dz);
const withinDrifterArea=(unit:Enemy,point:Point)=>Math.hypot(unit.site.x-point.x,unit.site.z-point.z)<=drifterRules.leash;
const living=(unit:Enemy)=>!unit.gone&&unit.state!=='dead';
const anomalyOrder=['echo','drifter','echo','drifter','echo'] as const;
const legendProfile=(unit:Enemy)=>unit.legend && director.profiles[unit.legend.role==='leader'?'leader':'guard'];
const enemyLabel=(unit:Enemy)=>unit.legend?(unit.legend.role==='leader'?'总监':'总监护卫'):labels[unit.kind];
const humanAim={
  scav:{near:.66,far:.84,waver:.46,accuracy:.59,rangePenalty:.012,openingPenalty:.12,headChance:.025,
    spacing:.34,burst:1,extra:1,pause:1.05,pauseJitter:.58},
  equippedScav:{near:.54,far:.72,waver:.33,accuracy:.70,rangePenalty:.011,openingPenalty:.09,headChance:.045,
    spacing:.28,burst:2,extra:1,pause:.91,pauseJitter:.38},
  salvager:{near:.46,far:.61,waver:.26,accuracy:.79,rangePenalty:.010,openingPenalty:.065,headChance:.065,
    spacing:.25,burst:2,extra:0,pause:.82,pauseJitter:.34},
  elite:{near:.37,far:.48,waver:.21,accuracy:.84,rangePenalty:.009,openingPenalty:.04,headChance:.085,
    spacing:.29,burst:3,extra:1,pause:.70,pauseJitter:.28},
  guard:{near:.38,far:.51,waver:.24,accuracy:.86,rangePenalty:.009,openingPenalty:.035,headChance:.075,
    spacing:.37,burst:3,extra:1,pause:.73,pauseJitter:.36},
  leader:{near:.31,far:.42,waver:.17,accuracy:.89,rangePenalty:.008,openingPenalty:.025,headChance:.10,
    spacing:.30,burst:4,extra:1,pause:.61,pauseJitter:.28},
};

class Enemy {
  x:number; z:number; yaw:number;
  model:ActorModel|EchoRig|DrifterRig;
  hp:number;
  readonly hpBase:number;
  readonly injuries=new Injuries();
  bleedingFromPlayer=false;
  readonly id:string;
  state:State='patrol';
  hitTime=0;
  flashTime=0;
  blind?:{strength:number;until:number;duration:number};
  deadTime=0;
  deathDrop?:()=>void;
  swing?:number;
  chargeTarget?:Enemy|Player;
  charge=0;
  recoil=0;
  perch?:Point;
  side=1;
  visualTime=0;
  aimTime=0;
  aimTarget?:Enemy|Player;
  cooldown=0;
  alert=0;
  sound=0;
  phase=0;
  patrol=0;
  wait=0;
  moved=0;
  moveX=0;
  moveZ=0;
  last:Point;
  lastVisual?:Point;
  gunInvestigation?:GunInvestigation;
  route:Point[]=[];
  routeTarget?:Point;
  nextPath=0;
  burst=0;
  shotsInBurst=0;
  kit?:Kit;
  arrival?:Point;
  gone=false;

  constructor(readonly site:EnemySite|RivalSpawn,readonly kind:EnemyKind,view:View,index:number,collision:Collision,
    readonly legend?:LegendIdentity,readonly rival?:RivalSpawn,readonly strength=baseStrength,entry?:Point) {
    this.id=legend?.id??`${kind}-${index}`;
    this.x=entry?.x??site.x;this.z=entry?.z??site.z;this.yaw=site.heading;
    this.arrival=entry?site:undefined;
    const roll=Math.random(),offset=legend||rival||entry?0:(roll-.5)*1.55;
    if (legend) this.kit=directorKit(legend.role,legend.id);
    else if (kind==='scav'||kind==='salvager') {
      let seed=(Math.floor(roll*1e8)^index)>>>0;
      const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
      this.kit=kind==='scav' ? scavKit('scav-'+index,random,'weapon' in site?site.weapon:undefined) : salvagerKit('salvager-'+index,random);
      this.kit.appearance=npcAppearance(kind,random);
    }
    if (!collision.blocked(this.x+offset,this.z-offset,.46)) { this.x+=offset;this.z-=offset; }
    this.last={x:this.x,z:this.z};
    this.hp=isAnomaly(kind)?enemyTypes[kind].hp*strength.health:
      legend?(legend.role==='leader'?director.profiles.leader:director.profiles.guard).hp:enemyTypes[kind].hp;
    this.hpBase=this.hp;
    this.model=kind==='echo' ? view.assets.echo() : kind==='drifter' ? view.assets.drifter() : view.assets.actor(kind,this.kit,legend?.role==='leader'?'director':undefined);
    this.visualTime=index*.41;
    this.model.root.position.set(this.x,0,this.z);
    this.model.root.rotation.y=this.yaw;
    /* 定点敌人错开寻路时刻；回收员要立刻开跑，不然开局会先呆站半分钟。 */
    this.nextPath=rival||entry ? 0 : index*.032;
    view.dynamic.add(this.model.root);
  }

  get exit():RivalExit|undefined {return this.rival?.exit;}
}

export class Enemies {
  private daylightSight=1;
  private daylightFireRange=1;
  sightObstruction?:(x:number,y:number,z:number,tx:number,ty:number,tz:number)=>boolean;

  private blindness(unit:Enemy) {
    const effect=unit.blind;
    return effect ? effect.strength*Math.max(0,(effect.until-this.time)/effect.duration) : 0;
  }

  *throwableActors():Iterable<ThrowableActor> {
    for (const unit of this.units) if (living(unit)) yield {
      x:unit.x,y:unit.model.root.position.y,z:unit.z,eyeY:unit.model.root.position.y+eyeHeights[unit.kind],yaw:unit.yaw,pitch:0,
      hurt:(amount,label,origin,damageType)=>this.damage(unit,amount,origin,'body',false,{attackerId:'player',label,damageType}),
      flash:(strength,duration)=>{
        const sensitivity=enemyTypes[unit.kind].flash;
        if (!sensitivity) return;
        const peak=Math.max(strength*sensitivity,this.blindness(unit));
        duration=Math.max(duration,(unit.blind?.until??0)-this.time);
        unit.blind={strength:peak,until:this.time+duration,duration};
      },
    };
  }

  setDaylight(sight:number,fireRange:number) {
    this.daylightSight=sight;
    this.daylightFireRange=fireRange;
  }

  setWeatherVision(sight:number) {this.sightScale=sight;}
  readonly units:Enemy[];
  readonly legendSquad?:LegendSquad;
  private time=0;
  private noise:Noise={x:0,z:0,radius:0,time:-100};
  private pois:readonly Point[];
  private bolts?:DrifterBolts;
  private readonly teams=new Map<string,RivalTeam>();
  private readonly reinforcements?:StationReinforcements;
  private arrivalSequence=0;
  private anomalySequence=0;

  constructor(private view:View,private collision:Collision,private nav:Navigator,private audio:Audio,
    private onDeath:(kind:EnemyKind,x:number,z:number,kit?:Kit,legend?:LegendRole,credited?:Enemy)=>(()=>void)|undefined,
    private onHurt:(damage:number,label:string,region?:'head'|'body',ballistic?:BallisticResult,source?:DamageSource)=>void, private caption:(text:string,origin:Point)=>void,
    sites?:readonly EnemySite[],rivals:readonly RivalSpawn[]=[],pois:readonly Point[]=[],private sightScale=1,
    station?:{start:Point;debug?:DirectorDebug},private readonly combatLog?:CombatLog) {
    this.pois=pois;
    const active=sites??enemySites;
    if (station) this.reinforcements=new StationReinforcements();
    const deployment=station&&chooseDirectorDeployment(collision,nav,station.start,active,Math.random,station.debug,false);
    const echoCount=active.filter(site=>site.kind==='echo').length;
    let budget=Math.min(echoCount-1,Math.max(1,Math.floor(echoCount*.4)));
    this.units=active.map((site,i)=>{
      const drifter=site.kind==='echo' && site.drifter && budget>0 && Math.random()<drifterRules.spawnWeight;
      if (drifter) budget--;
      return new Enemy(site,drifter?'drifter':site.kind,view,i,collision);
    });
    /* 受雇回收员不从固定点位表里抽，他们走玩家没用的入场口。 */
    for (const spawn of rivals) {
      const unit=new Enemy(spawn,'salvager',view,900+this.units.length,collision,undefined,spawn);
      this.units.push(unit);
      let team=this.teams.get(spawn.squadId);
      if (!team) {
        team={members:[],pause:0,pauseLimit:0,confirm:0};
        this.teams.set(spawn.squadId,team);
      }
      team.members.push(unit);
    }
    if (deployment) {
      const squad=this.legendSquad=new LegendSquad(crypto.randomUUID(),deployment.id,deployment.home,director.alertSeconds);
      for (const [index,{site,role}] of deployment.members.entries()) {
        const id=`${squad.id}:${index}`;
        squad.memberIds.add(id);
        if (role==='leader') squad.leaderId=id;
        this.units.push(new Enemy(site,'scav',view,1000+index,collision,{squad,role,id,index}));
      }
    }
  }

  dispose() {
    this.bolts?.dispose();
    for (const unit of this.units) {
      if (unit.gone) continue;
      unit.model.root.removeFromParent();
      if (unit.model instanceof EchoRig || unit.model instanceof DrifterRig) unit.model.dispose();
      else unit.model.disposeSleeves?.();
    }
  }

  advanceStation(time:number,player:Player,exits:readonly (Point&{radius:number})[]) {
    this.reinforcements?.advance(time,
      ()=>this.units.filter(unit=>living(unit)&&unit.kind==='scav'&&!unit.legend).length,
      ()=>this.units.filter(unit=>living(unit)&&isAnomaly(unit.kind)).length,
      limit=>this.stationArrivals(limit,'scav',baseStrength,player,exits),
      strength=>{
        const kind=anomalyOrder[this.anomalySequence%anomalyOrder.length];
        this.anomalySequence+=this.stationArrivals(1,kind,strength,player,exits);
      });
  }

  private stationArrivals(limit:number,kind:'scav'|'echo'|'drifter',strength:EnemyStrength,player:Player,
    exits:readonly (Point&{radius:number})[]) {
    const start=Math.floor(Math.random()*stationEntries.length);
    let group:{site:EnemySite;points:Point[]}|undefined;
    for (let i=0;i<stationEntries.length;i++) {
      const {entry,rally}=stationEntries[(start+i)%stationEntries.length];
      const yaw=heading(rally.x-entry.x,rally.z-entry.z);
      const sideX=Math.cos(yaw),sideZ=-Math.sin(yaw);
      const points=[0,-3.2,3.2].map(offset=>({x:entry.x+sideX*offset,z:entry.z+sideZ*offset})).filter(point=>{
        const dx=point.x-player.x,dz=point.z-player.z;
        if (Math.hypot(dx,dz)<stationArrivalDistance || this.collision.blocked(point.x,point.z,.55) ||
            exits.some(exit=>Math.hypot(point.x-exit.x,point.z-exit.z)<exit.radius+14) ||
            this.units.some(unit=>living(unit)&&Math.hypot(point.x-unit.x,point.z-unit.z)<3)) return false;
        if (Math.abs(angleDiff(heading(dx,dz),player.yaw))<1.15 &&
            this.collision.visible(player.x,player.eyeY,player.z,point.x,1.5,point.z)) return false;
        return this.collision.clearPath(point.x,point.z,rally.x,rally.z,.49)||this.nav.path(point,rally).length>0;
      }).slice(0,limit);
      if (points.length>(group?.points.length??0)) group={site:{...rally,kind,heading:yaw},points};
      if (points.length===limit) break;
    }
    if (!group) return 0;
    for (const point of group.points)
      this.units.push(new Enemy(group.site,kind,this.view,300+this.arrivalSequence++,this.collision,undefined,undefined,strength,point));
    return group.points.length;
  }

  alert(x:number,z:number,radius:number,time:number,gunfire?:Faction) {
    Object.assign(this.noise,{x,z,radius,time});
    if (gunfire) this.hearGunfire({x,z},radius,time,gunfire);
  }

  gunfire(origin:Point,weapon:WeaponId,suppressed:boolean,time:number,faction:Faction,squadId?:string) {
    // Preserve the local noise heard by anomalies. Human gunshot investigation uses its own range.
    if (faction==='player') this.alert(origin.x,origin.z,weapon==='k9'?17:30,time);
    const caliber=weapons[weapon].caliber;
    const noise=caliber==='9x19'?58:90;
    this.hearGunfire(origin,noise*(suppressed?.5:1),time,faction,squadId);
  }

  private hearGunfire(origin:Point,radius:number,time:number,faction:Faction,squadId?:string) {
    for (const unit of this.units) {
      if (!living(unit)||isAnomaly(unit.kind)||!hostile(unit.kind,faction,unit.rival?.squadId,squadId)) continue;
      const profile=legendProfile(unit);
      if (Math.hypot(unit.x-origin.x,unit.z-origin.z)>=Math.min(radius,profile?.hearing??enemyTypes[unit.kind].hearing)) continue;
      unit.legend?.squad.alert(time);
      const shot=unit.gunInvestigation;
      if (shot&&shot.until>time&&Math.hypot(shot.origin.x-origin.x,shot.origin.z-origin.z)<9) continue;
      let goal={x:origin.x,z:origin.z};
      if (unit.legend) {
        const {x,z,w,d}=unit.legend.squad.home;
        goal={x:Math.min(x+w/2-1,Math.max(x-w/2+1,origin.x)),z:Math.min(z+d/2-1,Math.max(z-d/2+1,origin.z))};
      }
      unit.gunInvestigation={origin:{x:origin.x,z:origin.z},goal,remaining:unit.legend?10:unit.rival?22:16,until:time+9};
      unit.alert=Math.max(unit.alert,4);
      unit.nextPath=0;
    }
  }

  private investigateShot(unit:Enemy,dt:number,time:number) {
    const shot=unit.gunInvestigation;
    if (!shot||shot.until<=time) return false;
    unit.state='investigate';
    const x=shot.goal.x-unit.x,z=shot.goal.z-unit.z;
    const distance=Math.hypot(x,z);
    if (shot.remaining>.08 && distance>2.4) {
      const beforeX=unit.x,beforeZ=unit.z;
      const step=Math.min(shot.remaining,distance-2.4);
      this.move(unit,shot.goal,dt,Math.min(enemyTypes[unit.kind].pace,step/dt));
      shot.remaining-=Math.hypot(unit.x-beforeX,unit.z-beforeZ);
    } else {
      const {origin}=shot;
      unit.yaw+=angleDiff(heading(origin.x-unit.x,origin.z-unit.z),unit.yaw)*Math.min(1,dt*8);
    }
    return true;
  }

  private move(unit:Enemy,target:Point,dt:number,pace:number) {
    const def=enemyTypes[unit.kind];
    const distance=Math.hypot(target.x-unit.x,target.z-unit.z);
    if (distance<.28 || dt<=0) return;
    pace*=unit.strength.speed*(unit.injuries.fractured?injuryEffects.fractureMove:1);
    let next=target;
    if (!this.collision.clearPath(unit.x,unit.z,target.x,target.z,def.radius+.10)) {
      if ((unit.legend||unit.rival)&&(!unit.routeTarget||Math.hypot(unit.routeTarget.x-target.x,unit.routeTarget.z-target.z)>3)) {
        unit.route.length=0;unit.nextPath=0;unit.routeTarget={...target};
      }
      if (unit.nextPath<=0) {
        unit.route=this.nav.path(unit,target);
        if (unit.legend&&unit.route.some(step=>!insideLegendHome(unit.legend!.squad.home,step))) unit.route.length=0;
        unit.nextPath=.49+Math.random()*.23;
      }
      while (unit.route.length && Math.hypot(unit.route[0].x-unit.x,unit.route[0].z-unit.z)<.50) unit.route.shift();
      if (!unit.route.length) return;
      next=unit.route[0];
    }
    const dx=next.x-unit.x,dz=next.z-unit.z;
    const len=Math.hypot(dx,dz);
    if (len<.015) return;
    unit.yaw+=angleDiff(heading(dx,dz),unit.yaw)*Math.min(1,dt*9);
    const beforeX=unit.x,beforeZ=unit.z;
    this.collision.slide(unit,dx/len*Math.min(len,dt*pace),dz/len*Math.min(len,dt*pace),def.radius);
    if (unit.legend&&(!insideLegendHome(unit.legend.squad.home,unit)||this.units.some(other=>{
      if (other===unit||other.legend?.squad!==unit.legend!.squad||other.state==='dead'||other.gone) return false;
      const spacing=Math.hypot(unit.x-other.x,unit.z-other.z);
      return spacing<.88&&spacing<Math.hypot(beforeX-other.x,beforeZ-other.z);
    }))) {unit.x=beforeX;unit.z=beforeZ;}
    if (unit.kind==='drifter' && !unit.arrival && !withinDrifterArea(unit,unit)
        && Math.hypot(unit.x-unit.site.x,unit.z-unit.site.z)>=Math.hypot(beforeX-unit.site.x,beforeZ-unit.site.z)) {
      unit.x=beforeX;unit.z=beforeZ;unit.route.length=0;unit.nextPath=0;
    }
    unit.moveX=(unit.x-beforeX)/dt;unit.moveZ=(unit.z-beforeZ)/dt;
    unit.moved=Math.hypot(unit.moveX,unit.moveZ);
  }

  private pose(unit:Enemy,dt:number) {
    if (unit.model instanceof DrifterRig) {
      const rig=unit.model;
      rig.root.position.set(unit.x,0,unit.z);rig.root.rotation.y=unit.yaw;
      const sin=Math.sin(unit.yaw),cos=Math.cos(unit.yaw),pace=enemyTypes.drifter.pace*unit.strength.speed;
      rig.pose(unit.visualTime+=dt,dt,{moving:Math.min(1,unit.moved/pace),alert:unit.alert>0,
        dragX:-(unit.moveX*cos-unit.moveZ*sin)/pace,dragZ:-(unit.moveX*sin+unit.moveZ*cos)/pace,
        charge:unit.charge/drifterRules.charge,recovery:unit.recoil/drifterRules.recovery,hit:unit.hitTime/.17,
        dead:unit.state==='dead' ? unit.deadTime : undefined});
      return;
    }
    if (unit.model instanceof EchoRig) {
      const rig=unit.model;
      rig.root.position.set(unit.x,0,unit.z);rig.root.rotation.y=unit.yaw;
      const lunge=unit.swing===undefined ? 0 :
        Math.max(0,this.collision.cast(unit.x,1.14,unit.z,-Math.sin(unit.yaw),0,-Math.cos(unit.yaw),.75).distance-.24);
      rig.pose(unit.visualTime+=dt,dt,{moving:Math.min(unit.moved/(enemyTypes.echo.pace*unit.strength.speed),1),alert:unit.alert>0,
        swing:unit.swing,side:unit.side,hit:unit.hitTime/.17,dead:unit.state==='dead' ? unit.deadTime : undefined,lunge});
      return;
    }
    const {root,torso,head,limbs,hit,flash}=unit.model;
    root.position.set(unit.x,0,unit.z);
    root.rotation.y=unit.yaw;
    hit.visible=unit.hitTime>0;
    flash.visible=unit.flashTime>0;
    if (unit.state==='dead') {
      const ease=1-Math.pow(1-Math.min(1,unit.deadTime/.43),3);
      root.rotation.z=-ease*1.55; root.position.y=ease*.22;
      return;
    }
    const moving=Math.min(unit.moved/2.1,1);
    const attack=unit.state==='attack';
    unit.phase+=dt*(3+unit.moved*2.9);
    const cycle=Math.sin(unit.phase)*moving;
    const ready=unit.state==='aim' || attack || unit.state==='chase';
    unit.model.holdRifle?.(ready);
    torso.rotation.x=moving*.07;
    torso.position.y=.94+Math.abs(cycle)*.035;
    torso.rotation.z=unit.hitTime*.75+cycle*.029;
    head.rotation.x=0;
    for (let i=0;i<2;i++) {
      const direction=i===0 ? 1 : -1;
      limbs[i*2+1].rotation.x=cycle*direction*.42;
    }
    unit.model.updateArmorPose?.();
  }

  /* 感知：在视野锥、视距内且没有被掩体挡住就锁定。敌我按阵营矩阵判定，
     所以回收员会打拾荒者，拾荒者也会还手打他。 */
  private acquire(unit:Enemy,player:Player) {
    const def=enemyTypes[unit.kind], anomaly=isAnomaly(unit.kind);
    const eye=eyeHeights[unit.kind];
    const profile=legendProfile(unit);
    const alerted=unit.legend&&unit.legend.squad.alertUntil>this.time;
    const investigating=Boolean(unit.gunInvestigation&&unit.gunInvestigation.until>this.time);
    const blindness=this.blindness(unit);
    const view=(profile ? alerted ? profile.alert : profile.calm : def.view)*this.sightScale*this.daylightSight*(1-.86*blindness);
    const angle=profile ? (alerted?2.18:1.44) : (unit.alert>0||investigating?Math.PI:1.31);
    let best:Target|undefined;
    const consider=(kind:Faction,x:number,z:number,eyeY:number,speed:number,crouched:boolean,other?:Enemy)=>{
      if (!hostile(unit.kind,kind,unit.rival?.squadId,other?.rival?.squadId)) return;
      if (unit.chargeTarget && unit.chargeTarget!==(other??player)) return;
      const dx=x-unit.x,dz=z-unit.z,dist=Math.hypot(dx,dz);
      if (best && dist>=best.dist) return;
      if (dist>=view*(crouched ? .78 : 1)) return;
      const face=heading(dx,dz);
      const delta=Math.abs(angleDiff(face,unit.yaw));
      const inSight=dist<(profile?6:3.25)||anomaly||delta<angle;
      if (!inSight) return;
      if (this.sightObstruction?.(unit.x,eye,unit.z,x,eyeY-.17,z) || !this.collision.visible(unit.x,eye,unit.z,x,eyeY-.17,z)) return;
      best={kind,x,z,eyeY,speed,crouched,unit:other,dist,face};
    };
    if (player.hp>0) {
      consider('player',player.x,player.z,player.eyeY,player.speed,player.crouched);
      if (best) this.combatLog?.detected(unit.id);
    }
    for (const other of this.units) {
      if (other===unit || other.gone || other.state==='dead') continue;
      consider(other.kind,other.x,other.z,eyeHeights[other.kind],other.moved,false,other);
    }
    if (best) {
      const memory=unit.lastVisual??={x:best.x,z:best.z};
      memory.x=best.x;memory.z=best.z;
    }
    return best;
  }

  /* 脚步、搜刮等近距离响动。枪声调查单独记忆，避免被后续脚步覆盖。 */
  private heard(unit:Enemy,time:number,echo:boolean,def:{hearing:number}) {
    if (time-this.noise.time>=.45) return false;
    const reach=echo ? Math.min(this.noise.radius*1.4,def.hearing)
      : unit.kind==='salvager' ? Math.min(this.noise.radius*1.9,def.hearing)
      : Math.min(this.noise.radius,def.hearing);
    return Math.hypot(unit.x-this.noise.x,unit.z-this.noise.z)<reach;
  }

  private strike(unit:Enemy,target:Target,amount:number,region:'head'|'body'='body') {
    const source:DamageSource={attackerId:unit.id,label:enemyLabel(unit),damageType:'anomaly'};
    if (target.unit) this.damage(target.unit,amount,unit,region,false,source);
    else this.onHurt(amount,source.label,region,undefined,source);
  }

  private rangedAnomaly(unit:Enemy,target:Target|undefined,player:Player,dt:number) {
    const def=enemyTypes.drifter,rig=unit.model as DrifterRig;
    const range=def.range*this.daylightFireRange;
    const {charge,interval,recovery,retreat,idealMin,idealMax}=drifterRules;
    const rate=unit.strength.attackRate;
    unit.recoil=Math.max(0,unit.recoil-dt*rate);
    if (unit.chargeTarget) {
      if (!target || target.dist>range) {
        unit.chargeTarget=undefined;unit.charge=0;unit.cooldown=.38/rate;
      } else {
        unit.yaw+=angleDiff(target.face,unit.yaw)*Math.min(1,dt*12);
        unit.charge+=dt*rate;
        if (unit.charge+1e-9>=charge) {
          unit.chargeTarget=undefined;unit.charge=0;unit.recoil=recovery;unit.state='attack';
          unit.cooldown=(interval-charge)/rate;
          const y=target.eyeY-.32,dx=target.x-unit.x,dz=target.z-unit.z;
          if (this.collision.visible(unit.x,rig.coreY,unit.z,target.x,y,target.z)) {
            this.bolts??=new DrifterBolts(this.view.dynamic,this.collision,point=>{
              this.view.impact(point.x,point.y,point.z,'echo');this.audio.play('drifterImpact',point);
            });
            const front=Math.min(.21,target.dist*.3)/Math.max(.001,target.dist);
            this.bolts.launch(unit.x+dx*front,rig.coreY,unit.z+dz*front,{x:target.x,y,z:target.z},def.damage*unit.strength.damage,unit.id);
            this.audio.play('drifterFire',unit);
          }
        }
        return;
      }
    }

    if (target) {
      unit.perch=undefined;
      unit.yaw+=angleDiff(target.face,unit.yaw)*Math.min(1,dt*9);
      if (target.dist>range || (target.dist>idealMax && unit.cooldown>.20)) {
        unit.state='chase';
        if (withinDrifterArea(unit,target)) this.move(unit,target,dt,def.pace);
        return;
      }
      if (target.dist<retreat || (target.dist<idealMin && unit.cooldown>.25)) {
        const bearing=heading(target.x-unit.x,target.z-unit.z);
        for (const angle of [0,.66,-.66]) {
          const point={x:unit.x+Math.sin(bearing+angle)*1.35,z:unit.z+Math.cos(bearing+angle)*1.35};
          if (!withinDrifterArea(unit,point) || !this.collision.clearPath(unit.x,unit.z,point.x,point.z,def.radius)) continue;
          unit.state='chase';this.move(unit,point,dt,def.pace);
          unit.yaw+=angleDiff(target.face,unit.yaw)*Math.min(1,dt*16);
          return;
        }
      }
      unit.state=unit.recoil>0 ? 'attack' : 'aim';
      if (unit.cooldown<=0 && this.collision.visible(unit.x,rig.coreY,unit.z,target.x,target.eyeY-.32,target.z)) {
        unit.chargeTarget=target.unit??player;unit.charge=0;unit.state='aim';
        this.audio.play('drifterCharge',unit);
      }
      return;
    }

    if (unit.alert>0 && withinDrifterArea(unit,unit.last)) {
      unit.state='investigate';
      if (!unit.perch) {
        const face=heading(unit.last.x-unit.x,unit.last.z-unit.z);
        for (const side of [1,-1]) {
          const candidate={x:unit.x+side*Math.cos(face)*2.9,z:unit.z-side*Math.sin(face)*2.9};
          if (withinDrifterArea(unit,candidate) && this.collision.clearPath(unit.x,unit.z,candidate.x,candidate.z,def.radius)
              && this.collision.visible(candidate.x,rig.coreY,candidate.z,unit.last.x,1.25,unit.last.z)) {
            unit.perch=candidate;break;
          }
        }
        unit.perch??={...unit.last};
      }
      this.move(unit,unit.perch,dt,def.pace);
    } else {
      unit.state='patrol';unit.perch=undefined;
      if (Math.hypot(unit.x-unit.site.x,unit.z-unit.site.z)>3.5) this.move(unit,unit.site,dt,1.4);
      else if ((unit.wait-=dt)<=0) {
        const angle=unit.patrol*.94+unit.site.heading;
        const wander={x:unit.site.x+Math.cos(angle)*2.6,z:unit.site.z+Math.sin(angle)*2.6};
        if (this.collision.blocked(wander.x,wander.z,def.radius) || Math.hypot(wander.x-unit.x,wander.z-unit.z)<.35) {
          unit.patrol++;unit.wait=1.3;
        } else this.move(unit,wander,dt,1.4);
      }
    }
  }

  private updateBolts(dt:number,player:Player) {
    if (!this.bolts?.count) return;
    const targets=this.units.filter(unit=>!isAnomaly(unit.kind) && unit.state!=='dead' && !unit.gone).map(unit=>({
      x:unit.x,z:unit.z,feet:0,height:1.72,radius:.31,hit:(origin:Point,damage:number,attackerId:string)=>
        this.damage(unit,damage,origin,'body',false,{attackerId,label:labels.drifter,damageType:'anomaly'}),
    }));
    if (player.hp>0) targets.push({x:player.x,z:player.z,feet:player.feet,height:player.bodyHeight,radius:.31,
      hit:(_origin:Point,damage:number,attackerId:string)=>
        this.onHurt(damage,labels.drifter,'body',undefined,{attackerId,label:labels.drifter,damageType:'anomaly'})});
    this.bolts.update(dt,targets);
  }

  private swingEcho(unit:Enemy,target:Target|undefined,dt:number) {
    const def=enemyTypes.echo;
    const inReach=target && target.dist<def.range;
    if (unit.swing===undefined) {
      if (!inReach) return false;
      unit.state='attack';
      unit.yaw+=angleDiff(target.face,unit.yaw)*Math.min(1,dt*14);
      if (unit.cooldown>0) return true;
      unit.swing=0;unit.side=-unit.side;unit.cooldown=echoAttack.interval/unit.strength.attackRate;
    }
    const before=unit.swing;
    if (target && before<echoAttack.windup) unit.yaw+=angleDiff(target.face,unit.yaw)*Math.min(1,dt*12);
    unit.swing+=dt*unit.strength.attackRate;
    if (before<echoAttack.impact && unit.swing>=echoAttack.impact) {
      this.audio.play('echoSwing',unit);
      if (inReach && Math.abs(angleDiff(target.face,unit.yaw))<1.15) this.strike(unit,target,def.damage*unit.strength.damage);
    }
    if (unit.swing>=echoAttack.end) unit.swing=undefined;
    return true;
  }

  private engage(unit:Enemy,target:Target,dt:number,player:Player,previousSpeed:number) {
    const def=enemyTypes[unit.kind];
    const opponent=target.unit??player;
    const alive=target.unit ? living(target.unit) : player.hp>0;
    const rifle=firstFirearm(unit.kit);
    if (!rifle||!unit.kit||!alive) return;
    const shot=rifle.id as WeaponId,gun=effectiveWeapon(shot,rifle.attachments);
    const armorLevel=armorDefinition(unit.kit.gear.armor?.id)?.level??0;
    const equipped=shot==='ar56'||shot==='mp5'||armorLevel>=3;
    const profile=unit.legend?.role==='leader'?humanAim.leader:unit.legend?humanAim.guard:
      unit.kind==='salvager'?(armorLevel===4?humanAim.elite:humanAim.salvager):
      equipped?humanAim.equippedScav:humanAim.scav;
    const nextBurst=()=>profile.burst+Math.floor(Math.random()*(profile.extra+1));
    unit.yaw+=angleDiff(target.face,unit.yaw)*Math.min(1,dt*14);
    if (unit.aimTarget!==opponent || unit.state!=='aim' && unit.state!=='attack') {
      unit.aimTarget=opponent;
      const squadDelay=(unit.legend?.index??0)*.135;
      unit.aimTime=(target.dist<6?profile.near:profile.far)+(gun.aimRaiseTime-.22)+(Math.random()-.5)*profile.waver+squadDelay;
      if (unit.injuries.impaired) unit.aimTime*=injuryEffects.severeAimTime;
      unit.state='aim';
      unit.burst=nextBurst();
      unit.shotsInBurst=0;
    }
    unit.aimTime-=dt;
    if (unit.aimTime>0 || unit.cooldown>0) return;
    unit.state='attack';
    const ammo=fireAmmo(rifle,gun.ammo);
    if (!ammo) {
      const loaded=reloadLoose(unit.kit,rifle,gun.ammo,gun.singleLoad?1:gun.capacity);
      unit.cooldown=loaded?gun.reload*(unit.injuries.impaired?injuryEffects.severeReloadTime:1):.75;
      if (loaded) {
        unit.burst=nextBurst();unit.shotsInBurst=0;
        this.audio.play('reload',unit);
      }
      return;
    }
    unit.flashTime=.075;
    const suppressed=gun.suppressed;
    this.audio.gun(shot,unit,suppressed);
    this.gunfire(unit,shot,suppressed,this.time,unit.kind,unit.rival?.squadId);
    const burstPenalty=unit.shotsInBurst===0?profile.openingPenalty:(unit.shotsInBurst-1)*.035;
    const accuracy=profile.accuracy-target.dist*profile.rangePenalty-target.speed*.024-previousSpeed*.032
      -(target.crouched?.11:0)+Math.sin(unit.phase*1.7)*.055-burstPenalty;
    const onTarget=Math.random()<Math.max(.08,Math.min(profile.accuracy,accuracy))*(1-.88*this.blindness(unit));
    const crystal=target.unit?.model instanceof DrifterRig ? target.unit.model : undefined;
    const head=onTarget&&!crystal&&Math.random()<profile.headChance;
    // Measure the lateral aim error perpendicular to the sightline at any facing.
    const lateral=onTarget?0:(Math.random()>.5?1:-1)*(.55+target.dist*.009+Math.random()*.7);
    const tx=target.x+Math.cos(target.face)*lateral;
    const tz=target.z-Math.sin(target.face)*lateral;
    const ty=onTarget&&crystal?crystal.coreY:target.eyeY-(head?.025:.37)+(onTarget?0:(Math.random()-.5)*1.3);
    const eye=eyeHeights[unit.kind]+unit.model.root.position.y;
    const aim=new Vector3(tx-unit.x,ty-eye,tz-unit.z).normalize();
    const ray=new Ray(new Vector3(unit.x,eye,unit.z));
    const pellets=ammunition[ammo].projectileCount;
    const scatter=(pellets>1?gun.spread:gun.spread*gun.adsPrecision)*(1+previousSpeed*.22);
    const playerHitVolumes=player.hp>0?playerVolumes(player):[];
    for (let i=0;i<pellets;i++) {
      ray.direction.copy(aim).add(new Vector3((Math.random()-.5)*scatter,(Math.random()-.5)*scatter,
        (Math.random()-.5)*scatter)).normalize();
      const {x:dx,y:dy,z:dz}=ray.direction;
      const world=this.collision.cast(unit.x,eye,unit.z,dx,dy,dz,gun.range);
      const ground=dy<0?-eye/dy:Infinity,range=Math.min(world.distance,ground);
      const actor=this.hitRay(unit.x,eye,unit.z,dx,dy,dz,range,unit);
      const human=player.hp>0?traceHuman(ray,actor?.length??range,playerHitVolumes):undefined;
      const distance=human?.length??actor?.length??range;
      const hx=unit.x+dx*distance,hy=eye+dy*distance,hz=unit.z+dz*distance;
      this.view.tracer(unit.x,eye,unit.z,hx,hy,hz);
      const scale=damageFalloff(distance,gun.range,ammo);
      if (human) {
        const result=applyBallistic(ammo,human.region,player.hp,player.kit,scale);
        const label=enemyLabel(unit);
        this.onHurt(result.healthDamage,label,undefined,result,{
          attackerId:unit.id,label,damageType:'ballistic',weaponId:shot,ammoId:ammo,hitZone:human.region,
        });
      } else if (actor) {
        if (hostile(unit.kind,actor.victim.kind,unit.rival?.squadId,actor.victim.rival?.squadId))
          this.ballisticDamage(actor.victim,ammo,actor.region,scale*(actor.weakpoint?drifterRules.weakpoint:1),unit,shot);
      } else if (world.hit&&world.distance<=ground) {
        this.view.bulletHole(hx,hy,hz,surfaceNormal(world.hit,hx,hy,hz),world.hit.surface);
      }
    }
    if (--unit.burst===0) {
      unit.cooldown=Math.max(gun.interval,profile.pause+Math.random()*profile.pauseJitter);
      unit.burst=nextBurst();unit.shotsInBurst=0;
    } else {
      unit.cooldown=Math.max(profile.spacing,gun.interval);
      unit.shotsInBurst++;
    }
    if (target.dist>.01 && target.dist<5.5) {
      const dx=target.x-unit.x,dz=target.z-unit.z;
      const back={x:unit.x-dx/target.dist*2.2,z:unit.z-dz/target.dist*2.2};
      if ((!unit.legend||insideLegendHome(unit.legend.squad.home,back))&&this.collision.clearPath(unit.x,unit.z,back.x,back.z,.48)) {
        const pace=1.7*(unit.injuries.fractured?injuryEffects.fractureMove:1);
        this.collision.slide(unit,-dx/target.dist*dt*pace,-dz/target.dist*dt*pace,def.radius);
        unit.moved=pace;
      }
    }
  }

  private canEngage(unit:Enemy,target:Target) {
    const gun=firstFirearm(unit.kit);
    return Boolean(gun&&target.dist<Math.min(legendProfile(unit)?.range??enemyTypes[unit.kind].range,
      weapons[gun.id as WeaponId].range)*this.daylightFireRange);
  }

  private updateLegend(unit:Enemy,target:Target|undefined,dt:number,time:number,player:Player,previousSpeed:number) {
    const {squad,role,index}=unit.legend!;
    unit.alert=Math.max(0,unit.alert-dt);
    if (target) {
      squad.alert(time);
      unit.last.x=target.x;unit.last.z=target.z;
      unit.alert=6;
      if (this.canEngage(unit,target)) {
        this.engage(unit,target,dt,player,previousSpeed);
        return;
      }
    }
    if (!target&&this.investigateShot(unit,dt,time)) return;
    if (squad.alertUntil>time) {
      unit.state=target?'chase':'investigate';
      if (unit.alert>0&&insideLegendHome(squad.home,unit.last)&&Math.hypot(unit.last.x-unit.x,unit.last.z-unit.z)>.8)
        this.move(unit,unit.last,dt,enemyTypes.scav.pace);
      else if (target) unit.yaw+=angleDiff(target.face,unit.yaw)*Math.min(1,dt*9);
      else unit.yaw+=dt*1.05;
      return;
    }

    unit.state='patrol';
    if (squad.state!=='calm') {this.move(unit,unit.site,dt,1.18);return;}
    const leader=squad.leaderId&&this.units.find(other=>other.legend?.id===squad.leaderId);
    if (role!=='leader'&&leader) {
      const gap=Math.hypot(unit.x-leader.x,unit.z-leader.z);
      if (gap>=3&&gap<=7) return;
      const angle=index*Math.PI*.5;
      const offset={x:leader.x+Math.cos(angle)*4.4,z:leader.z+Math.sin(angle)*4.4};
      const point=insideLegendHome(squad.home,offset)&&!this.collision.blocked(offset.x,offset.z,.55)?offset:unit.site;
      this.move(unit,point,dt,1.18);
      return;
    }
    unit.wait-=dt;
    if (unit.wait>0) return;
    const angle=unit.patrol*Math.PI*.5+unit.site.heading;
    const point={x:unit.site.x+Math.cos(angle)*2.2,z:unit.site.z+Math.sin(angle)*2.2};
    if (!insideLegendHome(squad.home,point)||!this.collision.clearPath(unit.x,unit.z,point.x,point.z,.48)||Math.hypot(unit.x-point.x,unit.z-point.z)<.55) {
      unit.patrol++;unit.wait=1.4;
    } else this.move(unit,point,dt,1.18);
  }

  /* 受雇回收员的日常：抢高资点，最后几分钟回自己的出口。 */
  private rivalIdle(unit:Enemy,dt:number,time:number,player:Player) {
    const {squadId,exit,member}=unit.rival!;
    const team=this.teams.get(squadId)!;
    const active=team.members.filter(living);
    const leader=active[0];
    const pace=enemyTypes.salvager.pace;
    if (rivalPhase(time)==='extract') {
      unit.state='extract';
      if (Math.hypot(unit.x-exit.x,unit.z-exit.z)>=RIVAL_EXIT_RADIUS) {
        team.confirm=0;
        this.move(unit,exit,dt,pace*1.12);
      } else if (unit===leader) {
        const ready=active.every(other=>other.alert<=0&&Math.hypot(other.x-exit.x,other.z-exit.z)<RIVAL_EXIT_RADIUS);
        team.confirm=ready ? team.confirm+dt : 0;
        if (team.confirm>=RIVAL_CONFIRM_SECONDS) for (const other of active) this.depart(other,player);
      }
      return;
    }
    unit.state='patrol';
    if (unit!==leader) {
      if (Math.hypot(unit.x-leader.x,unit.z-leader.z)<2.6) return;
      const side=member%2===0?1.25:-1.25;
      const follow={x:leader.x+Math.sin(leader.yaw)*2.2+Math.cos(leader.yaw)*side,
        z:leader.z+Math.cos(leader.yaw)*2.2-Math.sin(leader.yaw)*side};
      this.move(unit,this.collision.blocked(follow.x,follow.z,.48)?leader:follow,dt,pace*1.12);
      return;
    }
    if (!team.poi) this.chooseTeamPoi(team,unit);
    if (!team.poi) return;
    if (Math.hypot(team.poi.x-unit.x,team.poi.z-unit.z)>2.4) {
      if (active.every(other=>Math.hypot(other.x-unit.x,other.z-unit.z)<14)) this.move(unit,team.poi,dt,pace);
      return;
    }
    team.pause+=dt;unit.yaw+=dt*.8;
    if (team.pause>=team.pauseLimit) this.chooseTeamPoi(team,unit);
  }

  private chooseTeamPoi(team:RivalTeam,leader:Enemy) {
    const reserved=[...this.teams.values()].filter(other=>other!==team&&other.poi&&other.members.some(living));
    const picks=this.pois.filter(candidate=>{
      if (candidate===team.poi || Math.hypot(candidate.x-leader.x,candidate.z-leader.z)<8) return false;
      const room=buildingAt(candidate.x,candidate.z);
      return !reserved.some(other=>Math.hypot(other.poi!.x-candidate.x,other.poi!.z-candidate.z)<16 ||
        Boolean(room&&room===buildingAt(other.poi!.x,other.poi!.z)));
    }).sort((a,b)=>Math.hypot(a.x-leader.x,a.z-leader.z)-Math.hypot(b.x-leader.x,b.z-leader.z));
    const [min,max]=RIVAL_SEARCH_SECONDS;
    team.pauseLimit=min+Math.random()*(max-min);
    team.pause=0;
    const preferred=Math.floor(Math.random()*Math.min(3,picks.length));
    team.poi=undefined;
    for (const candidate of [...picks.slice(preferred),...picks.slice(0,preferred)]) {
      const path=this.nav.path(leader,candidate);
      const approach=path.at(-1);
      if (!approach || Math.hypot(approach.x-candidate.x,approach.z-candidate.z)>2.35) continue;
      team.poi=candidate;
      leader.route=path;leader.routeTarget=candidate;leader.nextPath=.65;
      break;
    }
    if (!team.poi) leader.wait=1.5;
  }

  private shareContact(unit:Enemy,point:Point,until:number) {
    const team=unit.rival&&this.teams.get(unit.rival.squadId);
    if (!team) return;
    if (!team.contact||until>=team.contact.until) team.contact={point:{x:point.x,z:point.z},until};
    team.confirm=0;
  }

  private depart(unit:Enemy,player:Player) {
    unit.gone=true;
    unit.model.root.removeFromParent();
    if (!(unit.model instanceof EchoRig) && !(unit.model instanceof DrifterRig)) unit.model.disposeSleeves?.();
    const exit=unit.exit;
    /* 跑远了他悄悄走，不刷一条看不见的提示；听得见的距离才播字幕。 */
    if (Math.hypot(unit.x-player.x,unit.z-player.z)<45)
      this.caption(`受雇回收员从${exit ? exit.name : '出口'}撤离`,unit);
    this.audio.play('ping',unit);
  }

  update(dt:number,time:number,player:Player) {
    this.time=time;
    let legendSeesEnemy=false;
    this.updateBolts(dt,player);
    for (const unit of this.units) {
      if (unit.gone) continue;
      // Distance affects rendering only. Patrol and combat continue off-screen.
      unit.model.root.visible=Math.hypot(unit.x-player.x,unit.z-player.z)<112;
      unit.hitTime=Math.max(0,unit.hitTime-dt);
      unit.flashTime=Math.max(0,unit.flashTime-dt);
      if (unit.state==='dead') {
        if (unit.model instanceof EchoRig || unit.model instanceof DrifterRig) {
          unit.deadTime+=dt;this.pose(unit,dt);
          if (unit.deadTime>=(unit.model instanceof DrifterRig ? drifterRules.dissolve : echoDissolve)) {
            unit.deathDrop?.();unit.deathDrop=undefined;
            unit.model.root.removeFromParent();unit.model.dispose();unit.gone=true;
          }
        } else {
          unit.model.updateGear?.();
          if (unit.deadTime<.5) { unit.deadTime+=dt;this.pose(unit,dt); }
        }
        continue;
      }
      const bleed=unit.injuries.update(dt);
      if (bleed>0) {
        unit.hp=Math.max(0,unit.hp-bleed);
        if (unit.hp===0) {this.kill(unit,unit.bleedingFromPlayer);continue;}
      }
      const def=enemyTypes[unit.kind], echo=unit.kind==='echo', drifter=unit.kind==='drifter', smart=Boolean(unit.rival);
      unit.nextPath-=dt;
      unit.cooldown-=dt;
      unit.sound-=dt;
      if (smart) unit.wait-=dt;
      const previousSpeed=unit.moved;
      unit.moved=0;
      unit.moveX=unit.moveZ=0;
      const target=this.acquire(unit,player);
      if (!target) unit.aimTarget=undefined;
      if (unit.legend) {
        legendSeesEnemy ||= Boolean(target);
        this.updateLegend(unit,target,dt,time,player,previousSpeed);
        if (unit.moved>.8&&Math.hypot(unit.x-player.x,unit.z-player.z)<12&&unit.sound<=0) {
          unit.sound=.7;this.audio.play('step',unit);
        }
        this.pose(unit,dt);
        continue;
      }
      const heard=this.heard(unit,time,echo||drifter,def);
      unit.alert=Math.max(0,unit.alert-dt);
      if (target) {
        if (!unit.alert) {
          this.audio.play(drifter ? 'drifterAlert' : echo ? 'echo' : 'scav',unit);
          this.caption(drifter ? '游离体的结晶开始共鸣' : echo ? '回响体的嗡鸣骤然变化' :
            labels[unit.kind]+(target.unit?'正在交战':'发现了你'),unit);
        }
        unit.alert=smart ? 9 : drifter ? 5.5 : echo ? 6.5 : 7.5;
        unit.last.x=target.x;unit.last.z=target.z;
        if (smart) this.shareContact(unit,target,time+4);
      } else if (heard) {
        unit.alert=Math.max(unit.alert,drifter ? 3.5 : echo ? 5 : smart ? 6 : 4);
        unit.last.x=this.noise.x;unit.last.z=this.noise.z;
        if (smart) this.shareContact(unit,this.noise,time+3);
      } else if (unit.rival) {
        const contact=this.teams.get(unit.rival.squadId)?.contact;
        if (contact&&contact.until>time&&unit.alert<contact.until-time) {
          unit.alert=contact.until-time;
          Object.assign(unit.last,contact.point);
        }
      }
      if (unit.arrival) {
        if (Math.hypot(unit.arrival.x-unit.x,unit.arrival.z-unit.z)<2.4) unit.arrival=undefined;
        else if (!target && unit.alert<=0 && unit.swing===undefined) {
          unit.state='patrol';
          this.move(unit,unit.arrival,dt,def.pace);
          this.pose(unit,dt);
          continue;
        }
      }
      if (drifter) {
        this.rangedAnomaly(unit,target,player,dt);
        if (!unit.chargeTarget && unit.sound<=0 && Math.hypot(unit.x-player.x,unit.z-player.z)<12) {
          unit.sound=unit.moved>.5 ? .85 : 1.6;
          this.audio.play(unit.moved>.5?'echoGlide':'echoHum',unit);
        }
        this.pose(unit,dt);continue;
      }
      if (echo && this.swingEcho(unit,target,dt)) {
        this.pose(unit,dt);continue;
      }
      const investigating=!echo&&!target&&this.investigateShot(unit,dt,time);
      if (!echo && target && this.canEngage(unit,target)) {
        this.engage(unit,target,dt,player,previousSpeed);
      } else if (unit.alert>0||investigating) {
        if (!investigating) {
          unit.state=target ? 'chase' : 'investigate';
          if (Math.hypot(unit.last.x-unit.x,unit.last.z-unit.z)>.68) this.move(unit,unit.last,dt,def.pace);
          else unit.yaw+=dt*(echo?2.0:1.23);
        }
      } else if (smart) {
        if (unit.wait<=0||rivalPhase(time)==='extract') this.rivalIdle(unit,dt,time,player);
      } else {
        unit.state='patrol';
        unit.wait-=dt;
        const a=unit.patrol*.94+unit.site.heading;
        const wander={x:unit.site.x+Math.cos(a)*2.4,z:unit.site.z+Math.sin(a)*2.4};
        if (unit.wait<=0) {
          if (this.collision.blocked(wander.x,wander.z,.49) || Math.hypot(wander.x-unit.x,wander.z-unit.z)<.55) {
            unit.patrol++;unit.wait=.48+Math.random()*1.3;
          } else this.move(unit,wander,dt,echo ? 1.45 : 1.18);
        }
      }
      if ((echo||unit.moved>.8) && Math.hypot(unit.x-player.x,unit.z-player.z)<12 && unit.sound<=0) {
        unit.sound=echo ? (unit.moved>.8 ? .69 : 1.45) : .7;
        this.audio.play(echo ? (unit.moved>.8 ? 'echoGlide' : 'echoHum') : 'step',unit);
      }
      this.pose(unit,dt);
    }
    this.legendSquad?.update(time,legendSeesEnemy,this.units.every(unit=>!unit.legend||unit.state==='dead'||
      Math.hypot(unit.x-unit.site.x,unit.z-unit.site.z)<.75));
  }

  hitRay(x:number,y:number,z:number,dx:number,dy:number,dz:number,range:number,ignore?:Enemy) {
    const ray=new Ray(new Vector3(x,y,z),new Vector3(dx,dy,dz));
    let victim:Enemy|undefined;
    let length=range,region:HitRegion='chest',weakpoint=false,headshot=false;
    for (const unit of this.units) {
      if (unit===ignore||unit.state==='dead'||unit.gone) continue;
      const tx=unit.x-x,tz=unit.z-z,along=tx*dx+tz*dz;
      if (Math.hypot(tx-dx*along/(dx*dx+dz*dz||1),tz-dz*along/(dx*dx+dz*dz||1))>1.2) continue;
      if (unit.model instanceof DrifterRig) {
        const hit=unit.model.trace(x,y,z,dx,dy,dz,length);
        if (hit) {victim=unit;length=hit.length;region='chest';weakpoint=hit.weakpoint;headshot=false;}
        continue;
      }
      const rig=unit.model instanceof EchoRig ? unit.model : undefined;
      if (!rig) {
        const hit=traceHuman(ray,length,actorVolumes(unit.model as ActorModel));
        if (hit) {victim=unit;length=hit.length;region=hit.region;weakpoint=false;headshot=hit.region==='head';}
        continue;
      }
      const lift=rig.lift,reach=rig.reach;
      const sin=Math.sin(unit.yaw),cos=Math.cos(unit.yaw);
      const ox=(x-unit.x)*cos-(z-unit.z)*sin,oz=(x-unit.x)*sin+(z-unit.z)*cos;
      const vx=dx*cos-dz*sin,vz=dx*sin+dz*cos;
      for (const [cx,height,cz,rx,ry,rz,isHead] of echoHitVolumes) {
        const ax=(cx-ox)/rx,ay=(height+lift-y)/ry,az=(cz-reach-oz)/rz;
        const sx=vx/rx,sy=dy/ry,sz=vz/rz;
        const speed=sx*sx+sy*sy+sz*sz,dot=ax*sx+ay*sy+az*sz;
        if (dot<0) continue;
        const closest=ax*ax+ay*ay+az*az-dot*dot/speed;
        if (closest>1) continue;
        const t=dot/speed-Math.sqrt((1-closest)/speed);
        if (t<0 || t>=length) continue;
        victim=unit;length=t;region='chest';weakpoint=false;headshot=isHead;
      }
    }
    return victim ? {victim,length,region,headshot,weakpoint} : null;
  }

  ballisticDamage(unit:Enemy,ammo:AmmoId,region:HitRegion,scale:number,origin:Point,weaponId?:WeaponId) {
    if (unit.state==='dead'||unit.gone) return;
    const result=applyBallistic(ammo,region,unit.hp,unit.kit,scale);
    const source:DamageSource|undefined=this.combatLog?{
      attackerId:origin instanceof Enemy?origin.id:origin instanceof Player?'player':'unknown',
      label:origin instanceof Enemy?enemyLabel(origin):origin instanceof Player?'玩家':'未知',
      damageType:'ballistic',weaponId,ammoId:ammo,hitZone:isAnomaly(unit.kind)?undefined:region,
    }:undefined;
    this.damage(unit,result.healthDamage,origin,undefined,true,source,result);
    if (unit.hp>0&&!isAnomaly(unit.kind)) {
      const injury=unit.injuries.hit(result);
      if (injury==='bleeding') unit.bleedingFromPlayer=origin instanceof Player;
      if (injury) unit.hp=Math.min(unit.hp,unit.hpBase*unit.injuries.healthFactor);
    }
    return result;
  }

  damage(unit:Enemy,amount:number,origin:Point,region:'head'|'body'='body',resolved=false,
    source?:DamageSource,ballistic?:BallisticResult) {
    if (unit.state==='dead' || unit.gone) return;
    unit.hitTime=.17;
    const before=unit.hp,final=unit.kit&&!resolved ? protectedDamage(unit.kit,amount,region) : amount;
    unit.hp=Math.max(0,before-final);
    this.combatLog?.damage(unit.id,before,unit.hp,amount,final,source??{attackerId:'unknown',label:'未知',damageType:'other'},ballistic);
    if (!unit.legend) {
      unit.alert=7;
      unit.last.x=origin.x;unit.last.z=origin.z;
      if (unit.hp>0) this.shareContact(unit,origin,this.time+4);
    } else if (unit.hp>0) unit.legend.squad.alert(this.time);
    if (unit.hp<=0) this.kill(unit,(source?.attackerId??(origin instanceof Player?'player':'unknown'))==='player');
    else this.audio.enemyHurt(unit.kind,unit);
  }

  private kill(unit:Enemy,credited:boolean) {
    unit.state='dead';unit.flashTime=0;
    unit.swing=undefined;
    unit.chargeTarget=undefined;unit.charge=0;
    this.audio.enemyDeath(unit.kind,unit);
    if (unit.legend) unit.legend.squad.remove(unit.legend.id,this.time);
    unit.deathDrop=this.onDeath(unit.kind,unit.x,unit.z,unit.kit,unit.legend?.role,credited?unit:undefined);
  }
}
