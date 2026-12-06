import { isProvision, provisionsStamina } from './data.ts';
import { burdenLoadScale, moveSpeedScale, sprintDrainScale, sprintSpeedScale, staminaRegenScale } from './charms.ts';
import { carriedGrids, kitWeight, protectedDamage, remove, wornProtectionModifiers } from './inventory.ts';
import { humanHealth } from './ballistics-data.ts';
import { Injuries } from './injuries.ts';
import { injuryEffects } from './injury-data.ts';
import type { Kit, Stack } from './inventory.ts';
import type { Input } from './input.ts';
import type { Collision } from './collision.ts';
import type { Settings } from './save.ts';
import type { Point } from './sector.ts';
import { ironSightTiming } from './weapon-stats.ts';
import type { WeaponAim } from './weapon-stats.ts';

const RADIUS=.31;
const clamp=(value:number,min:number,max:number) => Math.min(max,Math.max(min,value));
const damp=(a:number,b:number,speed:number,dt:number) => a+(b-a)*(1-Math.exp(-speed*dt));
const defaultAim={...ironSightTiming,aimMovement:1};
export const carryWeightLimit=(kit:Kit,bonus=0)=>14+(30+bonus)*burdenLoadScale(kit);

export class Player {
  x:number;
  z:number;
  feet=0;
  yaw:number;
  pitch=0;
  hp:number=humanHealth;
  readonly injuries=new Injuries();
  stamina:number;
  /* 借来的肺：剩余的自由冲刺秒数，结束时体力清零 */
  sprintFree=0;
  /* 怯懦者的尾巴：触发后这段时间内不自然恢复体力 */
  regenLock=0;
  ads=0;
  aimSettle=0;
  sprint=0;
  kick=0;
  crouched=false;
  speed=0;
  phase=0;
  step=false;
  landed=false;
  damaged=0;
  private eye=1.64;
  private vx=0;
  private vz=0;
  private vy=0;
  private grounded=true;
  private tired=false;
  private stepDistance=0;
  private burden=0;
  private aimRaise=0;

  constructor(start:Point & {heading:number},readonly kit:Kit,private training={stamina:0,carry:0}) {
    this.x=start.x;this.z=start.z;this.yaw=start.heading;
    this.stamina=this.staminaMax;
    this.updateLoad();
  }

  /* 驮罪石把负重上限抬高 15%，同样的重量算出来的 burden 更小 */
  get staminaMax() { return 100+this.training.stamina; }
  get hpMax() { return humanHealth*this.injuries.healthFactor; }
  get carryLimit() { return carryWeightLimit(this.kit,this.training.carry); }

  applyTraining(training:{stamina:number;carry:number}) {
    this.training=training;
    this.stamina=Math.min(this.stamina,this.staminaMax);
    this.updateLoad();
  }

  updateLoad() { this.burden=clamp((kitWeight(this.kit)-14)/(this.carryLimit-14),0,1); }

  get eyeY() { return this.feet+this.eye; }
  get bodyHeight() { return this.crouched ? 1.20 : 1.76; }
  get walking() { return this.speed>.4; }

  look(input:Pick<Input,'dx'|'dy'>,sensitivity:number) {
    this.yaw=(this.yaw-input.dx*.00215*sensitivity)%(Math.PI*2);
    this.pitch=clamp(this.pitch-input.dy*.00192*sensitivity,-1.43,1.43);
    input.dx=input.dy=0;
  }

  private moveAxis(collision:Collision,x:number,z:number) {
    if (x===this.x && z===this.z) return;
    let feet=this.feet;
    if (collision.blocked(x,z,RADIUS,feet,this.bodyHeight)) {
      if (!this.grounded) return;
      const step=collision.floor(x,z,RADIUS,feet+.21);
      if (step<=feet || collision.blocked(x,z,RADIUS,step,this.bodyHeight)) return;
      feet=step;
    }
    this.x=x;this.z=z;this.feet=feet;
  }

  resetAim() {
    this.ads=this.aimRaise=this.aimSettle=0;
  }

  private updateAim(dt:number,aim:boolean,timing:WeaponAim,armorAimSpeed:number) {
    if (aim) {
      const raiseTime=timing.aimRaiseTime/armorAimSpeed*(this.injuries.impaired?injuryEffects.severeAimTime:1);
      const toRaise=Math.min(dt,(1-this.aimRaise)*raiseTime);
      this.aimRaise=dt-toRaise>1e-9 ? 1 : Math.min(1,this.aimRaise+toRaise/raiseTime);
      this.aimSettle=clamp(this.aimSettle+(dt-toRaise)/timing.aimSettleTime,0,1);
      if (1-this.aimSettle<1e-9) this.aimSettle=1;
    } else {
      this.aimRaise=Math.max(0,this.aimRaise-dt/.140);
      this.aimSettle=0;
    }
    const t=this.aimRaise;
    this.ads=t*t*(3-2*t);
  }

  update(dt:number,input:Pick<Input,'aim'|'down'|'pop'>,collision:Collision,aim=input.aim,allowSprint=true,weaponAim=defaultAim) {
    const duck=input.down.has('KeyC') || input.down.has('ControlLeft') || input.down.has('ControlRight');
    this.crouched=duck || (this.crouched && collision.blocked(this.x,this.z,RADIUS,this.feet,1.76));
    const fwd=Number(input.down.has('KeyW'))-Number(input.down.has('KeyS'));
    const strafe=Number(input.down.has('KeyD'))-Number(input.down.has('KeyA'));
    const length=Math.max(1,Math.hypot(fwd,strafe));
    /* 借来的肺允许在力竭、零体力时照常冲刺，只忽略体力这一条限制 */
    const lungsOpen=this.sprintFree>0;
    const hasBreath=lungsOpen || (this.stamina>0 && !this.tired);
    const fractured=this.injuries.fractured;
    const sprinting=allowSprint && !fractured && !this.crouched && !aim && hasBreath && fwd>0 &&
      (input.down.has('ShiftLeft') || input.down.has('ShiftRight'));
    const protection=wornProtectionModifiers(this.kit);
    const pace=(this.crouched ? 2.05 : sprinting ? 6.15*(1-.12*this.burden)*sprintSpeedScale(this.kit) : aim ? 2.75 : 4.05)
      *protection.moveSpeed*(aim ? weaponAim.aimMovement : 1)*moveSpeedScale(this.kit)*(fractured?injuryEffects.fractureMove:1);
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw);
    this.vx=damp(this.vx,pace*(strafe*cos-fwd*sin)/length,19,dt);
    this.vz=damp(this.vz,pace*(-strafe*sin-fwd*cos)/length,19,dt);
    const prevX=this.x,prevZ=this.z;
    this.moveAxis(collision,this.x+this.vx*dt,this.z);
    this.moveAxis(collision,this.x,this.z+this.vz*dt);
    const distance=Math.hypot(this.x-prevX,this.z-prevZ);
    this.speed=distance/dt;
    const jump=input.pop('Space') && this.grounded && !this.crouched && this.stamina>=12;
    if (jump) { this.vy=5.05*(fractured?Math.sqrt(injuryEffects.fractureJumpHeight):1);this.grounded=false;this.stamina-=12; }
    this.vy-=17.5*dt;
    const nextFeet=this.feet+this.vy*dt;
    this.landed=false;
    const support=collision.floor(this.x,this.z,RADIUS,this.feet);
    if (this.vy<=0 && nextFeet<=support) {
      this.landed=!this.grounded && this.vy<-.7;
      this.grounded=true;
      this.feet=support;
      this.vy=0;
    } else if (this.vy>0 && collision.blocked(this.x,this.z,RADIUS,nextFeet,this.bodyHeight)) {
      this.vy=0;
    } else {
      this.feet=nextFeet;
      this.grounded=false;
    }
    /* 体力：冲刺消耗受躁动之心影响，自然恢复在肺生效与尾巴封锁期间停摆。
       肺的效果走完那一帧把剩余体力清零，之后要靠自然恢复重新攒到 24 才能再冲。 */
    const freeSprint=this.sprintFree>0;
    let staminaDelta=0;
    if (sprinting && this.walking && !freeSprint) staminaDelta-=24*(1+.3*this.burden)*sprintDrainScale(this.kit);
    else if (!freeSprint && this.regenLock<=0)
      staminaDelta+=17*staminaRegenScale(this.kit)*(this.injuries.impaired?injuryEffects.severeStaminaRegen:1);
    this.stamina=clamp(this.stamina+staminaDelta*dt,0,this.staminaMax);
    if (freeSprint) {
      this.sprintFree=Math.max(0,this.sprintFree-dt);
      if (this.sprintFree===0) this.stamina=0;
    }
    this.regenLock=Math.max(0,this.regenLock-dt);
    if (this.stamina===0) this.tired=true;
    if (this.stamina>24) this.tired=false;
    this.updateAim(dt,aim && !sprinting,weaponAim,protection.aimSpeed);
    this.sprint=damp(this.sprint,sprinting && this.walking ? 1 : 0,12,dt);
    this.kick=damp(this.kick,0,13,dt);
    this.damaged=Math.max(0,this.damaged-dt*1.8);
    this.eye=damp(this.eye,this.crouched ? 1.08 : 1.64,17,dt);
    this.step=false;
    if (this.grounded && distance>.001) {
      const stride=sprinting ? 1.75 : this.crouched ? 1.32 : 1.48;
      this.phase=(this.phase+distance*Math.PI/stride)%(2*Math.PI);
      this.stepDistance+=distance;
      if (this.stepDistance>=stride) { this.stepDistance-=stride;this.step=true; }
    }
  }

  viewBob(settings:Pick<Settings,'bob'>) {
    const hipMotion=1-this.ads;
    return settings.bob ? -Math.cos(this.phase*2)*Math.min(this.speed/4,1)*.035*hipMotion*hipMotion : 0;
  }

  hurt(amount:number,region:'head'|'body'='body',resolved=false) {
    if (!resolved) amount=protectedDamage(this.kit,amount,region);
    this.hp=Math.max(0,this.hp-amount);
    this.damaged=1;
    return amount;
  }

  useProvision(entry:Stack) {
    if (!isProvision(entry.id)||this.stamina>=this.staminaMax) return false;
    const source=carriedGrids(this.kit).find(grid=>grid!==this.kit.secure&&grid.includes(entry));
    if (!source) return false;
    this.stamina=Math.min(this.staminaMax,this.stamina+provisionsStamina[entry.id]);
    remove(source,entry,1);
    this.updateLoad();
    return true;
  }

}
