import { ammunition, regions } from './ballistics-data.ts';
import type { AmmoId, HitRegion } from './ballistics-data.ts';
import type { BallisticResult } from './ballistics.ts';
import type { WeaponId } from './data.ts';

export type DamageSource={
  attackerId:string;label:string;damageType:'ballistic'|'melee'|'blast'|'fire'|'anomaly'|'other';
  weaponId?:WeaponId;ammoId?:AmmoId;hitZone?:HitRegion;
};

export type DamageReviewEntry={label:string;weaponId?:WeaponId;damage:number};
const encounterDamageGap=15;

export class PlayerDamageReview {
  private readonly hits:DamageReviewEntry[]=[];
  private lastHit?:number;

  get entries():readonly DamageReviewEntry[] { return this.hits; }

  record(timestamp:number,damage:number,source:Pick<DamageSource,'label'|'weaponId'>,continuous=false) {
    if (damage<=0) return;
    if (this.lastHit!==undefined&&timestamp-this.lastHit>=encounterDamageGap) this.hits.length=0;
    this.lastHit=timestamp;
    const last=this.hits.at(-1);
    if (continuous&&last?.label===source.label&&last.weaponId===source.weaponId) {
      last.damage+=damage;
      return;
    }
    this.hits.push({label:source.label,weaponId:source.weaponId,damage});
  }
}

export type DamageDebugRecord=DamageSource & {
  timestamp:number;targetId:string;baseDamage:number;hitMultiplier:number;
  rawDamage:number;armorDamageReduction:number;finalDamage:number;
  healthBefore:number;healthAfter:number;armorId?:string;armorDurabilityLoss?:number;
  penetrated?:boolean;armorProtection?:number;
};

export class CombatLog {
  readonly records:DamageDebugRecord[]=[];
  private readonly detectedAt=new Map<string,number>();

  constructor(private timestamp:()=>number) {}

  detected(attackerId:string) {
    if (!this.detectedAt.has(attackerId)) this.detectedAt.set(attackerId,this.timestamp());
  }

  damage(targetId:string,healthBefore:number,healthAfter:number,base:number,finalDamage:number,
    source:DamageSource,ballistic?:BallisticResult) {
    const rawDamage=ballistic?.rawDamage??base;
    this.records.push({...source,timestamp:this.timestamp(),targetId,healthBefore,healthAfter,rawDamage,finalDamage,
      baseDamage:source.ammoId?ammunition[source.ammoId].damage:base,
      hitMultiplier:ballistic?regions[ballistic.region]:1,
      armorDamageReduction:Math.max(0,rawDamage-finalDamage),
      armorId:ballistic?.armor?.id,armorDurabilityLoss:ballistic?.durabilityLoss,
      penetrated:ballistic?.penetrated,armorProtection:ballistic?.protection,
    });
  }

  death() {
    const hits=this.records.filter(row=>row.targetId==='player'&&row.finalDamage>0);
    const first=hits[0],last=hits.at(-1);
    if (!first||!last||last.healthAfter>0) return;
    const attackers=new Set(hits.map(hit=>hit.attackerId).filter(id=>id!=='player'&&id!=='unknown'));
    const detected=Math.min(...[...attackers].map(id=>this.detectedAt.get(id)??Infinity));
    return {hits,attackers:attackers.size,ttk:last.timestamp-first.timestamp,
      survival:Number.isFinite(detected)&&detected<=last.timestamp?last.timestamp-detected:undefined,
      total:hits.reduce((sum,row)=>sum+row.finalDamage,0)};
  }
}
