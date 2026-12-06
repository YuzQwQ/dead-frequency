import { foregrips } from './models/foregrips.ts';

export const ar56HandPositionControls=[
  {key:'rightCm',label:'左右位移',min:-8,max:8,default:0,step:.1,unit:' cm'},
  {key:'upCm',label:'上下位移',min:-8,max:8,default:0,step:.1,unit:' cm'},
  {key:'forwardCm',label:'前后位移',min:-8,max:8,default:0,step:.1,unit:' cm'},
] as const;
export const ar56HandAngleControls=[
  {key:'palmPitch',label:'手掌俯仰',min:-25,max:25,default:0,step:1,unit:'°'},
  {key:'palmYaw',label:'手掌侧偏',min:-25,max:25,default:0,step:1,unit:'°'},
  {key:'palmRoll',label:'手掌翻转',min:-30,max:30,default:0,step:1,unit:'°'},
  {key:'armPitch',label:'前臂俯仰',min:-40,max:40,default:0,step:1,unit:'°'},
  {key:'armOut',label:'前臂外展',min:-40,max:40,default:0,step:1,unit:'°'},
  {key:'wristLimit',label:'手腕弯曲上限',min:0,max:25,default:25,step:1,unit:'°'},
] as const;
export const ar56HandControls=[...ar56HandPositionControls,...ar56HandAngleControls] as const;
export type Ar56HandTuning=Record<typeof ar56HandControls[number]['key'],number>;
export type Ar56HandVariant='factory'|'rail'|keyof typeof foregrips;
export type Ar56HandTunings=Partial<Record<Ar56HandVariant,Ar56HandTuning>>;
export const ar56HandStorageKey='dead-frequency.ar56-hand.v1';
export const defaultAr56HandTuning=Object.fromEntries(ar56HandControls.map(control=>[control.key,control.default])) as Ar56HandTuning;

export function normalizeAr56HandTuning(value:unknown):Ar56HandTuning {
  const object=value!==null && typeof value==='object' ? value as Record<string,unknown> : {};
  return Object.fromEntries(ar56HandControls.map(({key,min,max,step,default:initial})=>{
    const candidate=object[key];
    const precision=1/step;
    return [key,typeof candidate==='number'&&Number.isFinite(candidate)
      ? Math.round(Math.max(min,Math.min(max,candidate))*precision)/precision : initial];
  })) as Ar56HandTuning;
}

export function loadAr56HandTunings():Ar56HandTunings {
  try {
    const data=JSON.parse(localStorage.getItem(ar56HandStorageKey)??'null');
    if (data?.version!==1 || !data.poses || typeof data.poses!=='object') return {};
    const variants=['factory','rail',...Object.keys(foregrips)] as Ar56HandVariant[];
    return Object.fromEntries(variants.filter(variant=>Object.hasOwn(data.poses,variant))
      .map(variant=>[variant,normalizeAr56HandTuning(data.poses[variant])]));
  } catch {return {};}
}
