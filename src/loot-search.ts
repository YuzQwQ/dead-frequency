import { items } from './data.ts';
import type { LootKind } from './data.ts';
import { gridOf } from './grid-inventory.ts';
import type { Stack } from './inventory.ts';

// The per-item timings follow TidalLine's six loot rarities.
export const searchSeconds=[.45,.85,1.4,1.8,2.1,3] as const;

/* 接线时长：唯一能被受击打断的一段，之后 20 秒不可取消。 */
export const WIRE_SECONDS=2;

/** 投放式破解：接线后机器自己响 seconds 秒，noise 是破解期半径，end 是完成瞬间那一下。 */
export type Crack = { seconds:number; noise:number; end:number };
export const opening:Record<LootKind,{seconds:number;cue:'open'|'zip'|'lock';noise:number;crack?:Crack}>={
  drop:{seconds:0,cue:'open',noise:0},
  trash:{seconds:.25,cue:'open',noise:3},
  anomaly:{seconds:.35,cue:'open',noise:3},
  echo_core:{seconds:.35,cue:'open',noise:3},
  corpse:{seconds:.4,cue:'zip',noise:3},
  duffel:{seconds:.45,cue:'zip',noise:4},
  file:{seconds:.45,cue:'open',noise:4},
  tool:{seconds:.55,cue:'open',noise:5},
  medical:{seconds:.55,cue:'zip',noise:4},
  supply:{seconds:.7,cue:'open',noise:6},
  gear:{seconds:.8,cue:'open',noise:7},
  weapon:{seconds:.85,cue:'lock',noise:8},
  sealed:{seconds:1.15,cue:'lock',noise:12},
  /* 机械保险柜：手动 3 秒转盘，人在场、噪音 14 低于所有敌人听觉，所以不招人。 */
  vault:{seconds:3,cue:'lock',noise:14},
  /* 私人保险箱：同一套转盘，钥匙房里的高波动版本。 */
  vaultPrivate:{seconds:3,cue:'lock',noise:14},
  /* T6 两件走投放式破解：20 秒里人可以去干别的，但机器声会把整层的人都叫来。 */
  safeElectronic:{seconds:2,cue:'lock',noise:6,crack:{seconds:20,noise:30,end:38}},
  sealedCrate:{seconds:2,cue:'lock',noise:6,crack:{seconds:20,noise:36,end:44}},
  drawer:{seconds:.35,cue:'open',noise:3},
  storageBox:{seconds:.55,cue:'open',noise:5},
  electronicsCabinet:{seconds:.8,cue:'open',noise:6},
  wallFirstAid:{seconds:.45,cue:'open',noise:4},
  ammoBox:{seconds:.6,cue:'lock',noise:5},
  smallSafe:{seconds:1.15,cue:'lock',noise:10},
  workwear:{seconds:.25,cue:'zip',noise:2},
};

export class LootSearch {
  private readonly hidden=new Set<Stack>();
  private elapsed=0;
  private duration=0;
  private readonly scale:number;
  active?:Stack;
  automatic=false;

  constructor(grids:Stack[][],durationScale=1) {
    this.scale=durationScale;
    for (const entries of grids) {
      for (const entry of entries) this.hidden.add(entry);
      const grid=gridOf(entries);
      if (grid) grid.locked=this.isHidden;
    }
  }

  readonly isHidden=(entry:Stack)=>this.hidden.has(entry);
  get remaining() { return this.hidden.size; }
  get progress() { return this.active ? this.elapsed/this.duration : 0; }

  start(entry?:Stack) {
    if (entry && (!this.isHidden(entry) || entry===this.active)) return;
    this.automatic=!entry;
    this.select(entry ?? this.hidden.values().next().value);
  }

  private select(entry?:Stack) {
    this.active=entry;
    this.elapsed=0;
    this.duration=entry ? searchSeconds[items[entry.id].r-1]*this.scale : 0;
    if (!entry) this.automatic=false;
  }

  stop() { this.select(); }

  update(dt:number) {
    if (!this.active) return;
    this.elapsed+=dt;
    if (this.elapsed+1e-9<this.duration) return;
    const entry=this.active;
    this.hidden.delete(entry);
    this.select(this.automatic ? this.hidden.values().next().value : undefined);
    return entry;
  }
}
