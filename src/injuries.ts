import type { HitRegion } from './ballistics-data.ts';
import type { BallisticResult } from './ballistics.ts';
import { injuryEffects, injuryKinds, medicineStats } from './injury-data.ts';
import type { InjuryKind, InjuryMedicineId, SuppressibleInjury } from './injury-data.ts';

// Order matches injuryKinds. The rolls are conditional on an injury occurring.
const head=[.60,0,.40] as const,chest=[.70,0,.30] as const,abdomen=[.80,0,.20] as const;
const arm=[.55,.40,.05] as const,leg=[.40,.55,.05] as const;
const weights:Record<HitRegion,readonly [number,number,number]>={head,chest,abdomen,leftArm:arm,rightArm:arm,leftLeg:leg,rightLeg:leg};

export type InjuryReading={kind:InjuryKind;suppressedFor:number};

export class Injuries {
  private readonly conditions=new Set<InjuryKind>();
  private readonly suppression={fracture:0,severe:0};

  has(kind:InjuryKind) { return this.conditions.has(kind); }
  get bleeding() { return this.has('bleeding'); }
  get fractured() { return this.has('fracture')&&this.suppression.fracture<=0; }
  get impaired() { return this.has('severe')&&this.suppression.severe<=0; }
  get healthFactor() { return this.has('severe')?injuryEffects.severeHealth:1; }

  add(kind:InjuryKind) {
    if (this.has(kind)) return false;
    this.conditions.add(kind);
    return true;
  }

  /* 直接移除一个已存在的状态：替罪人偶拦下刚施加的骨折、蜕壳清空流血。
     返回是否真的移除了东西，调用方据此决定要不要扣耐久。 */
  clear(kind:InjuryKind) {
    return this.conditions.delete(kind);
  }

  /* 压制操控惩罚但不移除状态：缄默之舌把重伤的「手抖」压回去，
     生命上限仍然按 has('severe') 扣，玩家只是能正常开镜、换弹、回体力。 */
  suppress(kind:SuppressibleInjury, seconds:number) {
    this.suppression[kind]=Math.max(this.suppression[kind],seconds);
  }

  hit(result:BallisticResult,random=Math.random):InjuryKind|undefined {
    if (result.injuryChance<=0||random()>=result.injuryChance) return;
    const [bleeding,fracture]=weights[result.region],roll=random();
    const kind=roll<bleeding?'bleeding':roll<bleeding+fracture?'fracture':'severe';
    if (this.add(kind)) return kind;
  }

  readings():InjuryReading[] {
    return injuryKinds.filter(kind=>this.has(kind))
      .map(kind=>({kind,suppressedFor:kind==='bleeding'?0:Math.ceil(this.suppression[kind])}));
  }

  update(dt:number) {
    this.suppression.fracture=Math.max(0,this.suppression.fracture-dt);
    this.suppression.severe=Math.max(0,this.suppression.severe-dt);
    return this.has('bleeding')?dt*injuryEffects.bleedingPerSecond:0;
  }

  canTreat(id:InjuryMedicineId) {
    const {cures,suppresses,suppressionSeconds=0}=medicineStats(id);
    return Boolean(cures?.some(kind=>this.has(kind))||suppresses?.some(kind=>this.suppression[kind]<suppressionSeconds));
  }

  treat(id:InjuryMedicineId) {
    if (!this.canTreat(id)) return false;
    const {cures,suppresses,suppressionSeconds=0}=medicineStats(id);
    for (const kind of cures??[]) this.conditions.delete(kind);
    for (const kind of suppresses??[])
      this.suppression[kind]=Math.max(this.suppression[kind],suppressionSeconds);
    return true;
  }
}
