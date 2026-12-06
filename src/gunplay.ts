/* 准星扩散与后坐力 —— 机制移植自 tide（js/config.js 的 CFG.RECOIL、
   js/entities.js 的 Firearms.recover/kick、js/aim.js 的 ShootingStance.kick）。

   tide 是 2D 俯视，后坐位移用屏幕像素；这里换成第一人称 3D：
     · recoil 仍是 0~1 的「热度」，只负责散布，每发累加、停火后按半衰期指数恢复。
     · rV / rH 是叠加到视角的弧度偏移，各自累加封顶、各自延迟回正；
       相机与弹道共用这两个偏移，停火后自动回正，不再像旧版那样永久改写 player.pitch。
     · crossKick 是开火瞬间准星的纯视觉抖动，指数回弹，不改弹道。
     · 准星张开仍用屏幕像素，由当前散布（弧度）乘焦距换算。

   数值保留 tide 的比例与恢复曲线，只把绝对尺度换成 3D 现值：
     · 静止散布 = weapons[id].spread，满后坐 = 静止 × 6.5（tide .260/.040）
     · 单发垂直冲击 = weapons[id].recoil，水平按 tide 2.4/3.4 的比例换算
     · 开镜分两段收紧基础散布，开火热度与瞄准移动散布独立保留
     · 准星 1 弧度 ≈ 760px（1080p、FOV 71° 的焦距），对应 tide 的 crossScale=130 */

export const RECOIL = {
  perShot:.075,           // 每发累加的热度
  max:1,                  // 热度上限
  adsGrowth:.70,          // ADS 时热度增长倍率
  moveGrowth:1.25,        // 全速移动时的热度增长倍率
  sprintGrowth:2.6,       // 冲刺时热度增长倍率
  decayDelay:.15,         // 停火后多久开始恢复（秒）
  decayHalfLife:.18,      // 静止时每 0.18s 减半，约 1.2s 从满值回落到 1%
  decayMoveMult:.50,      // 移动中半衰期倍率（<1 更慢）
  decaySneakMult:1.30,    // 蹲伏中半衰期倍率（>1 更快）

  spreadMaxMul:6.5,       // 满后坐散布 / 静止散布
  adsRaisedSpread:.35,
  adsMoveSpread:.002,     // 满速瞄准移动时额外散布（弧度）
  moveSpread:1.35,        // 全速移动的散布倍率
  sprintSpread:1.80,      // 冲刺散布倍率
  crouchSpread:.84,       // 蹲伏散布倍率

  crossInner:2,           // 静止时准星线内端离中心的距离（px）
  crossScale:760,         // 散布（弧度）→ 屏幕像素
  crossArm:7,             // 准星线基础长度（px）
  crossArmGrow:3.2,       // 满热度时线额外拉长
  kickMin:3.5,            // 开火瞬间准星抖动基准幅度
  kickScale:13,           // 叠加热度后的额外幅度
  kickDecay:17,           // 抖动回弹速度

  /* 双轴后坐力：ratio 是相对 def.recoil 的单发冲击，maxShots 是累计上限（发数）。
     v 的 decayDelay 必须大于步枪射击间隔（.105s），否则连射攒不起来。 */
  axis:{
    v:{ratio:1, maxShots:8.82, ads:.85, move:1.10, sprint:1.80, decayDelay:.18, decay:5.0},
    h:{ratio:.706, randRatio:.265, maxShots:4.71, ads:.75, move:1.10, sprint:1.70, decayDelay:.10, decay:7.5},
  },
} as const;

export type Stance = {ads:number; settle:number; move:number; sprint:number; crouch:boolean};
export type WeaponPhysics = {recoil:number; spread:number; adsPrecision:number; pellets?:number; horizontalRecoil?:number;
  spreadGrowth?:number; pelletSpreadScale?:number};
export type Crosshair = {inner:number; arm:number; x:number; y:number; hot:number};

const clamp=(v:number,lo:number,hi:number) => Math.min(hi,Math.max(lo,v));
const mix=(a:number,b:number,t:number) => a+(b-a)*clamp(t,0,1);

export class Gunplay {
  recoil=0;              // 0~1 热度，驱动散布
  sinceShot=99;          // 距上次开火的秒数
  rV=0;                  // 垂直视角偏移（弧度，向上）
  rH=0;                  // 水平视角偏移（弧度，可正可负）
  readonly crossKick={x:0,y:0};
  spread=0;              // 当前散布（弧度），每帧重算

  reset() {
    this.recoil=0;this.sinceShot=99;this.rV=0;this.rH=0;
    this.crossKick.x=this.crossKick.y=0;this.spread=0;
  }

  private moving(s:Stance) { return clamp(s.move,0,1); }

  currentSpread(def:WeaponPhysics,s:Stance,pellets=def.pellets??1) {
    const R=RECOIL;
    const floor=pellets>1 ? def.adsPrecision : 0;
    const raised=R.adsRaisedSpread+(1-R.adsRaisedSpread)*floor;
    const precision=(1-s.ads)+s.ads*(raised*(1-s.settle)+floor*s.settle);
    const heat=(R.spreadMaxMul-1)*this.recoil*mix(1,def.adsPrecision,s.ads);
    const move=this.moving(s);
    const movement=s.sprint>.55 ? R.sprintSpread : mix(mix(1,R.moveSpread,move),1,s.ads);
    const aimMove=move*4<.05 ? 0 : clamp(move*4/(s.crouch ? 2.05 : 2.75),0,1);
    const spread=def.spread*(precision+heat)*movement*(s.crouch ? R.crouchSpread : 1)+R.adsMoveSpread*s.ads*aimMove;
    return spread*(pellets>1 ? def.pelletSpreadScale??1 : 1);
  }

  /** 弹道结算后累加热度与后坐，供接下来的射击和画面使用。 */
  kick(def:WeaponPhysics,s:Stance) {
    const R=RECOIL,move=this.moving(s),sprinting=s.sprint>.55;
    this.recoil=Math.min(R.max,this.recoil+R.perShot*(def.spreadGrowth??1)*mix(1,R.adsGrowth,s.ads)*
      (sprinting ? R.sprintGrowth : mix(1,R.moveGrowth,move)));
    this.sinceShot=0;

    const vMul=mix(1,R.axis.v.ads,s.ads)*(sprinting ? R.axis.v.sprint : mix(1,R.axis.v.move,move));
    const hMul=mix(1,R.axis.h.ads,s.ads)*(sprinting ? R.axis.h.sprint : mix(1,R.axis.h.move,move));
    this.rV=Math.min(def.recoil*R.axis.v.maxShots,this.rV+def.recoil*R.axis.v.ratio*vMul);
    const horizontal=def.horizontalRecoil??def.recoil;
    const jitter=(Math.random()+Math.random()-1)*horizontal*R.axis.h.randRatio;
    const sign=Math.random()<.5 ? -1 : 1;
    const hMax=horizontal*R.axis.h.maxShots;
    this.rH=clamp(this.rH+(horizontal*R.axis.h.ratio+jitter)*hMul*sign,-hMax,hMax);

    const kick=R.kickMin+this.recoil*R.kickScale;
    this.crossKick.x=clamp(this.crossKick.x+(Math.random()*2-1)*kick,-16,16);
    this.crossKick.y=clamp(this.crossKick.y+(Math.random()*2-1)*kick,-16,16);
    this.spread=this.currentSpread(def,s);
  }

  /** 每帧调用：停火延迟后按半衰期恢复热度、双轴各自回正、抖动回弹 */
  recover(dt:number,def:WeaponPhysics,s:Stance) {
    const R=RECOIL;
    this.sinceShot+=dt;
    const moving=s.move>.15;
    if (this.sinceShot>R.decayDelay && this.recoil>0) {
      const stance=s.crouch ? R.decaySneakMult : moving ? R.decayMoveMult : 1;
      this.recoil*=Math.pow(.5,dt*stance/R.decayHalfLife);
      if (this.recoil<.01) this.recoil=0;
    }
    const axisStance=s.crouch ? 1.3 : moving ? .7 : 1;
    if (this.rH!==0 && this.sinceShot>R.axis.h.decayDelay) {
      this.rH*=Math.exp(-R.axis.h.decay*axisStance*dt);
      if (Math.abs(this.rH)<.0005) this.rH=0;
    }
    if (this.rV!==0 && this.sinceShot>R.axis.v.decayDelay) {
      this.rV*=Math.exp(-R.axis.v.decay*axisStance*dt);
      if (this.rV<.0005) this.rV=0;
    }
    const kd=Math.exp(-R.kickDecay*dt);
    this.crossKick.x*=kd;this.crossKick.y*=kd;
    if (Math.abs(this.crossKick.x)<.06) this.crossKick.x=0;
    if (Math.abs(this.crossKick.y)<.06) this.crossKick.y=0;
    this.spread=this.currentSpread(def,s);
  }

  /** HUD 用：准星线内端、线长、抖动与热度（热度让线变暖、变亮） */
  crosshair():Crosshair {
    const R=RECOIL,scale=this.spread*R.crossScale;
    return {
      inner:R.crossInner+scale,
      arm:R.crossArm+scale*.35+R.crossArmGrow*this.recoil,
      x:this.crossKick.x,y:this.crossKick.y,hot:this.recoil,
    };
  }
}
