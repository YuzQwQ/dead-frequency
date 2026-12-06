import type { EnemyKind, LootKind } from './data.ts';

export const echoAttack={windup:.17,impact:.25,end:.66,interval:1.08};
export const echoDissolve=.84;
// Local center, half-extents and headshot flag. The fading tail and detached shards are visual only.
export const echoHitVolumes=[
  [0,1.52,0,.142,.145,.122,true], [0,1.165,0,.283,.155,.133,false],
  [0,.946,.02,.179,.161,.111,false], [.017,.665,.074,.105,.170,.096,false],
] as const;

type RemainsLayer={id:string; title:string; pool:Exclude<LootKind,'drop'>};
export type AnomalyRemains={name:string;kind:'echo_core';height:number;layers:readonly [RemainsLayer,...RemainsLayer[]]};
export const anomalyRemains:Partial<Record<EnemyKind,AnomalyRemains>>={
  echo:{name:'残响核心',kind:'echo_core',height:.35,layers:[{id:'core',title:'容器内容',pool:'echo_core'}]},
  drifter:{name:'残响核心',kind:'echo_core',height:.35,layers:[{id:'core',title:'容器内容',pool:'echo_core'}]},
};
