import { firearmHotkeys, firearmSlots, isAnomaly, weapons } from './data.ts';
import { reloadTimeScale } from './charms.ts';
import { injuryEffects } from './injury-data.ts';
import { drifterRules } from './drifter-rules.ts';
import type { FirearmSlot, WeaponId } from './data.ts';
import { Gunplay } from './gunplay.ts';
import type { Stance } from './gunplay.ts';
import type { AdsMotionPreview } from './ads-motion.ts';
import { carriedGrids, quickAmmo, quickGrids } from './inventory.ts';
import { ammunition, caliberMatches } from './ballistics-data.ts';
import type { AmmoId } from './ballistics-data.ts';
import { addAmmo, armorImpact, damageFalloff, fireAmmo, loadedAmmo, setAmmo } from './ballistics.ts';
import { ammoChoices, changeGunAmmo, fillFromReserve } from './ammo-handling.ts';
import type { Stack } from './inventory.ts';
import type { Player } from './player.ts';
import type { Input } from './input.ts';
import type { View } from './view.ts';
import type { Enemies } from './enemies.ts';
import type { Collision, Normal } from './collision.ts';
import { surfaceNormal } from './collision.ts';
import type { Audio } from './audio.ts';
import { Melee, meleeAttacks, sweepMelee } from './melee.ts';
import type { MeleeKind } from './melee.ts';
import { effectiveWeapon } from './weapon-stats.ts';

export type AmmoWheel={choices:ReturnType<typeof ammoChoices>;selected:number};

export class Combat {
  private slot:FirearmSlot|'knife';
  readonly melee=new Melee();
  readonly gunplay=new Gunplay();
  reload=0;
  private reloadDuration=0;
  flash=0;
  hit=0;
  headshot=false;
  private interval=0;
  private cycleRemaining=0;
  private cycleSound=false;
  private near=0;
  private equipped:string|undefined;
  private drawRemaining=0;
  private drawDuration=0;
  private drawShot=false;
  private drawHeavy=false;
  private drawReload=false;
  private reloadHold?:{key:string;seconds:number;long:boolean;x:number;y:number};
  private reloadGrids?:Stack[][];
  private reloadPriority?:AmmoId;
  ammoWheel?:AmmoWheel;

  constructor(private player:Player,private view:View,private collision:Collision,private enemies:Enemies,
    private audio:Audio,private message:(text:string)=>void) {
    this.slot=firearmSlots.find(slot=>player.kit.gear[slot])??'knife';
    this.equipped=this.entry?.key;
  }

  get usingKnife() { return this.slot==='knife'; }
  get entry():Stack|undefined { return this.slot==='knife' ? undefined : this.player.kit.gear[this.slot]; }
  get id() { return this.entry?.id as WeaponId|undefined; }
  get stats() {
    const entry=this.entry;
    return entry ? effectiveWeapon(entry.id as WeaponId,entry.attachments) : undefined;
  }
  get reserve() {
    const id=this.id;
    if (id&&this.view.range) return Infinity;
    return id ? quickAmmo(this.player.kit,weapons[id].ammo).reduce((sum,[,count])=>sum+count,0) : 0;
  }
  get cycling() { return this.cycleRemaining>0; }
  private get reloadProgress() { return this.reload>0 ? 1-this.reload/this.reloadDuration : 0; }
  private get cycleProgress() {
    const id=this.id,cycle=id&&weapons[id].cycle;
    return cycle&&this.cycling ? 1-this.cycleRemaining/cycle.duration : 0;
  }

  // Handling moves only the rendered camera and returns to zero at both ends of each action.
  get handlingPitch() {
    const reload=this.reloadProgress*Math.PI,cycle=this.cycleProgress*Math.PI;
    return Math.sin(reload)*Math.sin(4*reload)*.009 + Math.sin(cycle)*Math.sin(3*cycle)*.012;
  }

  get equipProgress() { return this.drawDuration>0 ? 1-this.drawRemaining/this.drawDuration : 1; }
  /* 实际视角 = 玩家输入累积的基准角 + 后坐力临时偏移。
     相机、弹道共用它；偏移停火后自动回正，不再永久改写 player.pitch。 */
  get aimYaw() { return this.player.yaw+this.gunplay.rH; }
  get aimPitch() { return Math.max(-1.43,Math.min(1.43,this.player.pitch+this.gunplay.rV)); }

  private select(slot:FirearmSlot|'knife') {
    if (slot===this.slot || this.melee.active) return;
    const gear=slot==='knife' ? undefined : this.player.kit.gear[slot];
    if (slot!=='knife' && !gear) { this.message('该武器槽为空');return; }
    this.slot=slot;
    this.audio.switchTo(slot==='knife' ? 'knife' : gear!.id as WeaponId);
    this.inventoryChanged();
  }

  private stance():Stance {
    const p=this.player;
    return {ads:p.ads,settle:p.aimSettle,move:Math.min(1,p.speed/4),sprint:p.sprint,crouch:p.crouched};
  }

  inventoryChanged() {
    this.reload=this.cycleRemaining=this.flash=0;
    this.reloadGrids=undefined;
    this.reloadPriority=undefined;
    this.audio.cancelReload();
    this.gunplay.reset();
    this.cycleSound=false;
    if (this.slot!=='knife' && !this.entry)
      this.slot=firearmSlots.find(slot=>this.player.kit.gear[slot])??'knife';
    const equipped=this.entry?.key;
    if (equipped!==this.equipped) {
      this.equipped=equipped;
      this.player.resetAim();
      this.drawDuration=this.drawRemaining=this.usingKnife ? .34 : .42;
      this.interval=this.near=0;
      this.clearQueuedActions();
    }
  }

  clearQueuedActions() {
    this.drawShot=this.drawHeavy=this.drawReload=false;
    this.cancelAmmoWheel();
    this.melee.clearQueue();
  }

  raiseAfterThrow() {
    this.drawDuration=this.drawRemaining=.22;
  }

  cancelAmmoWheel() {
    const open=Boolean(this.ammoWheel);
    this.ammoWheel=undefined;
    this.reloadHold=undefined;
    return open;
  }

  stopReload(gun:Stack) {
    if (gun!==this.entry) return;
    this.reload=0;
    this.reloadGrids=undefined;
    this.reloadPriority=undefined;
    this.clearQueuedActions();
    this.audio.cancelReload();
  }

  reloadInput(dt:number,input:Input) {
    const gun=this.entry,stats=this.stats;
    if (input.pop('KeyR')&&gun&&stats)
      this.reloadHold={key:gun.key,seconds:0,long:false,x:0,y:0};
    const hold=this.reloadHold;
    if (!hold||!stats||gun?.key!==hold.key) {this.cancelAmmoWheel();return false;}
    if (!hold.long&&input.down.has('KeyR')&&(hold.seconds+=dt)>=.25) {
      hold.long=true;
      if (this.reload>0||this.cycling||this.player.sprint>.65) return false;
      const runs=loadedAmmo(gun,stats.ammo);
      const choices=this.view.range
        ? Object.keys(ammunition).filter((id):id is AmmoId=>caliberMatches(stats.ammo,id)).map(id=>({
          id,reserve:Infinity,loaded:runs.reduce((sum,run)=>sum+(run.id===id?run.count:0),0),
        })).sort((a,b)=>ammunition[b.id].tier-ammunition[a.id].tier)
        : ammoChoices(this.fieldAmmoGrids(),stats.ammo,runs);
      if (choices.length) this.ammoWheel={choices,selected:-1};
      else this.message('没有同口径弹药');
    }
    const wheel=this.ammoWheel;
    if (wheel) {
      hold.x+=input.dx;hold.y+=input.dy;
      const length=Math.hypot(hold.x,hold.y);
      if (length>100) {hold.x*=100/length;hold.y*=100/length;}
      const sectors=wheel.choices.length;
      const angle=(Math.atan2(hold.x,-hold.y)+2*Math.PI)%(2*Math.PI);
      wheel.selected=length<12?-1:Math.round(angle*sectors/(2*Math.PI))%sectors;
      input.dx=input.dy=0;
      input.fire=input.shot=input.altShot=false;
      this.drawShot=this.drawHeavy=false;
    }
    if (!input.down.has('KeyR')) {
      const selected=wheel?.choices[wheel.selected];
      this.cancelAmmoWheel();
      if (!hold.long) this.drawReload=true;
      else if (selected&&!this.reload&&!this.cycling&&this.player.sprint<=.65) {
        const grids=this.fieldAmmoGrids();
        if (this.view.range) setAmmo(gun,[]);
        const result=gun.rounds ? changeGunAmmo(gun,{type:'unload'},[],grids) : {ok:true} as const;
        if (result.ok) {
          gun.preferredAmmo=selected.id;
          this.drawReload=true;
          this.reloadGrids=grids;this.reloadPriority=selected.id;
        } else this.message(result.reason);
      }
    }
    return Boolean(wheel);
  }

  fieldAmmoGrids() {
    const kit=this.player.kit;
    return carriedGrids(kit).filter(grid=>grid!==kit.secure);
  }

  private startReload(user=true) {
    const id=this.id, entry=this.entry;
    if (!id || !entry || this.reload>0 || this.cycling || this.player.sprint>.65) return;
    const stats=this.stats!;
    if ((entry.rounds ?? 0)>=stats.capacity) return;
    const grids=this.reloadGrids??quickGrids(this.player.kit);
    if (!this.view.range&&!ammoChoices(grids,stats.ammo).length) {
      if (user) { this.message('没有匹配的备用弹药');this.audio.play('empty'); }
      this.reloadGrids=undefined;this.reloadPriority=undefined;
      return;
    }
    this.reload=this.reloadDuration=stats.reload*reloadTimeScale(this.player.kit)*(this.player.injuries.impaired?injuryEffects.severeReloadTime:1);
    this.audio.reload(id,this.reload);
  }

  selectFrom(input:Input,beforeSelection?:()=>void) {
    for (const slot of firearmSlots) {
      const key=firearmHotkeys[slot],code=key==='Q'?'KeyQ':'Digit'+key;
      if (input.pop(code)) {beforeSelection?.();this.select(slot);}
    }
    if (input.pop('Digit3')) {beforeSelection?.();this.select('knife');}
    const direction=input.popWheel();
    if (!direction||this.slot==='knife') return;
    const equipped=firearmSlots.filter(slot=>this.player.kit.gear[slot]);
    if (equipped.length<2) return;
    const index=equipped.indexOf(this.slot);
    beforeSelection?.();
    this.select(equipped[(index+direction+equipped.length)%equipped.length]);
  }

  update(dt:number,time:number,input:Input) {
    const shot=input.shot||this.drawShot,altShot=input.altShot||this.drawHeavy;
    input.shot=input.altShot=false;
    this.hit=Math.max(0,this.hit-dt);
    const reload=this.drawReload;
    if (this.ammoWheel) return;
    this.drawRemaining=Math.max(0,this.drawRemaining-dt);
    if (this.drawRemaining>0) {
      this.drawShot=shot;this.drawHeavy=altShot;this.drawReload=reload;
      return;
    }
    this.drawShot=this.drawHeavy=this.drawReload=false;
    if (this.usingKnife) {
      this.melee.step(dt,shot,altShot,kind=>this.strike(kind,time),input.fire);
      return;
    }
    const id=this.id, entry=this.entry;
    if (!id || !entry) return;
    const def=this.stats!;
    const p=this.player;
    const stance=this.stance();
    this.gunplay.recover(dt,def,stance);
    const probe=this.collision.cast(p.x,p.eyeY,p.z,-Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),-Math.cos(p.yaw)*Math.cos(p.pitch),1.3);
    this.near+=(Math.max(0,1-probe.distance/1.3)-this.near)*Math.min(1,dt*16);
    const previousInterval=this.interval;
    this.interval=Math.max(0,previousInterval-dt);
    this.flash=Math.max(0,this.flash-dt);
    if (def.cycle && this.cycling) {
      this.cycleRemaining=Math.max(0,this.cycleRemaining-dt);
      if (this.cycleRemaining<def.cycle.duration*(.52/.77) && this.cycleSound) {
        this.audio.play(def.cycle.kind);this.cycleSound=false;
      }
    }
    if (this.reload>0) {
      this.reload=Math.max(0,this.reload-dt);
      if (def.singleLoad && shot && (entry.rounds ?? 0)>0) {
        this.reload=0;this.reloadGrids=undefined;this.reloadPriority=undefined;
      }
      else if (this.reload===0) {
        const rounds=entry.rounds ?? 0;
        const needed=def.singleLoad?1:def.capacity-rounds, preferred=this.reloadPriority??entry.preferredAmmo;
        if (this.view.range) addAmmo(entry,def.ammo,preferred??def.ammo,needed);
        else fillFromReserve(entry,def.ammo,this.reloadGrids??quickGrids(this.player.kit),needed,preferred);
        /* 单发装填一次只压一发：没开火、没按住扳机就接着压下一发，
           玩家随时可以开火打断（弹仓里至少有一发时）。 */
        if (def.singleLoad && !shot && !input.fire && (entry.rounds ?? 0)<def.capacity) this.startReload(false);
        else {this.reloadGrids=undefined;this.reloadPriority=undefined;}
      }
    }
    if (reload) this.startReload();
    if (this.reload>0 || this.cycling || this.interval>0 || this.player.sprint>.55 || !(shot || (def.automatic && input.fire))) return;
    if (!entry.rounds) {
      if (shot) { this.audio.play('empty');this.message('空仓 · R 装填'); }
      this.interval=.21;
      return;
    }
    const ammo=fireAmmo(entry,def.ammo);
    if (!ammo) return;
    // Held automatic fire carries the last step's overshoot so cadence does not round up every shot.
    const overshoot=def.automatic && input.fire && !shot && previousInterval>0 ? dt-previousInterval : 0;
    this.interval=Math.max(0,def.interval-overshoot);
    this.flash=.055;
    this.audio.gun(id,undefined,def.suppressed);
    this.enemies.gunfire(p,id,def.suppressed,time,'player');
    this.shoot(id,ammo,this.gunplay.currentSpread(def,stance,ammunition[ammo].projectileCount));
    this.gunplay.kick(def,stance);
    p.kick=Math.min(1.6,p.kick+def.recoil*17);
    if (def.cycle) { this.cycleRemaining=def.cycle.duration; this.cycleSound=true; }
  }

  private shoot(id:WeaponId,ammo:AmmoId,spread=this.gunplay.spread) {
    const def=weapons[id], p=this.player;
    const range=this.view.range ? Math.max(65,def.range) : def.range;
    const x=p.x,y=p.eyeY,z=p.z;
    const yaw=this.aimYaw,pitch=this.aimPitch;
    let connected=false;
    let armorFeedback:ReturnType<typeof armorImpact>;
    this.headshot=false;
    for (let i=0;i<ammunition[ammo].projectileCount;i++) {
      const shotYaw=yaw+(Math.random()+Math.random()-1)*spread;
      const shotPitch=pitch+(Math.random()+Math.random()-1)*spread;
      const dx=-Math.sin(shotYaw)*Math.cos(shotPitch),dy=Math.sin(shotPitch),dz=-Math.cos(shotYaw)*Math.cos(shotPitch);
      const world=this.collision.cast(x,y,z,dx,dy,dz,range);
      const ground=dy<0 ? -y/dy : Infinity;
      const limit=Math.min(world.distance,ground);
      const plate=this.view.range?.hitRay(x,y,z,dx,dy,dz,limit);
      const target=plate ? null : this.enemies.hitRay(x,y,z,dx,dy,dz,limit);
      const length=plate?.length??target?.length??(world.hit || ground<range ? limit-.018 : range);
      this.view.playerTracer(id,x+dx*length,y+dy*length,z+dz*length);
      if (plate) {
        this.hit=.16;this.headshot||=plate.headshot;connected=true;
        this.view.impact(x+dx*length,y+dy*length,z+dz*length,'steel');
      } else if (target) {
        const scale=damageFalloff(target.length,def.range,ammo)*(target.weakpoint?drifterRules.weakpoint:1);
        const result=this.enemies.ballisticDamage(target.victim,ammo,target.region,scale,p,id);
        const blocked=Boolean(result?.protection&&!result.penetrated);
        const feedback=armorImpact(result);
        if (feedback&&(!armorFeedback||feedback.sound==='armorBreak')) armorFeedback=feedback;
        this.hit=.16;
        this.headshot||=target.headshot;
        const hx=x+dx*target.length,hy=y+dy*target.length,hz=z+dz*target.length;
        this.view.impact(hx,hy,hz,blocked?'steel':isAnomaly(target.victim.kind)?'echo':'enemy');
        /* 命中角色只留火花与命中反馈，不再贴弹孔：贴花挂在角色上会随移动 / 倒地穿模。 */
        connected=true;
      } else if (world.hit || ground<range) {
        const hx=x+dx*length,hy=y+dy*length,hz=z+dz*length;
        const groundHit=ground<world.distance;
        const surface=groundHit ? 'concrete' : world.hit!.surface;
        this.view.impact(hx,hy,hz,surface);
        const normal:Normal=groundHit ? [0,1,0] : surfaceNormal(world.hit!,hx,hy,hz);
        this.view.bulletHole(hx,hy,hz,normal,surface);
      }
    }
    if (armorFeedback) this.message(armorFeedback.label);
    if (armorFeedback?.sound) this.audio.play(armorFeedback.sound);
    else if (connected) this.audio.bulletHit(this.headshot);
  }

  private strike(kind:MeleeKind,time:number) {
    const p=this.player;
    this.audio.play(kind==='light' ? 'knifeSwing' : 'knifeThrust');
    this.enemies.alert(p.x,p.z,kind==='light' ? 3.4 : 4.8,time);
    const target=sweepMelee(kind,{x:p.x,y:p.eyeY-.15,z:p.z,yaw:p.yaw,pitch:p.pitch},this.collision,
      (...ray)=>this.enemies.hitRay(...ray));
    if (!target) return;
    this.enemies.damage(target.victim,meleeAttacks[kind].damage*(target.weakpoint?drifterRules.weakpoint:1),p,'body',false,
      {attackerId:'player',label:'玩家 · 近战',damageType:'melee',hitZone:isAnomaly(target.victim.kind)?undefined:target.region});
    this.hit=.16;
    this.headshot=false;
    this.view.impact(target.x,target.y,target.z,isAnomaly(target.victim.kind) ? 'echo' : 'enemy');
    this.audio.meleeHit();
  }

  render(preview?:AdsMotionPreview) {
    const id=this.id,p=this.player;
    if (this.usingKnife) {
      this.view.knife(p.phase,Math.min(p.speed/4,1),this.melee.active,this.equipProgress);
      return;
    }
    if (preview) {
      const {phase,pace,kickEnvelope}=preview;
      const kick=Math.min(1.6,(this.stats?.recoil??0)*17)*kickEnvelope;
      this.view.weapon(id,preview.ads??1,0,kick,0,0,false,phase,
        {x:Math.sin(phase)*pace,z:Math.cos(phase*2)*pace},this.near,1,this.entry);
      return;
    }
    const visualReload=Math.sin(this.reloadProgress*Math.PI);
    const action=Math.sin(this.cycleProgress*Math.PI);
    this.view.weapon(id,p.ads,p.sprint,p.kick,visualReload,action,this.flash>0,p.phase,
      {x:Math.sin(p.phase)*Math.min(p.speed/4,1),z:Math.cos(p.phase*2)*Math.min(p.speed/4,1)},this.near,this.equipProgress,this.entry);
  }
}
