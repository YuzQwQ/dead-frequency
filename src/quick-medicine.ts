import { capacityMedicine, isHealthMedicine, isTreatmentMedicine } from './health-medicine.ts';
import type { TreatmentMedicineId } from './health-medicine.ts';
import { medicineStats } from './injury-data.ts';
import { carriedGrids } from './inventory.ts';
import type { Kit, Stack } from './inventory.ts';

export const manualMedicineKeys=['4','6','7'] as const;
export const medicineWheelHold=.25;
export const medicineWheelRadius=120;

export type QuickMedicineChoice={
  id:TreatmentMedicineId; count:number; remaining:number; maximum:number; unit:'HP'|'次';
};
export type QuickMedicineWheel={choices:readonly QuickMedicineChoice[];selected:number;x:number;y:number};
type MedicineGroup=QuickMedicineChoice & {entry:Stack};

export function quickMedicineGroups(kit:Kit) {
  const groups=new Map<TreatmentMedicineId,MedicineGroup>();
  for (const grid of carriedGrids(kit)) {
    if (grid===kit.secure) continue;
    const ordered=[...grid].sort((a,b)=>(a.y??0)-(b.y??0)||(a.x??0)-(b.x??0));
    for (const entry of ordered) {
      if (!isTreatmentMedicine(entry.id)||entry.qty<=0) continue;
      const capacity=capacityMedicine(entry.id);
      const maximum=capacity?.capacity??(isHealthMedicine(entry.id)?1:medicineStats(entry.id).uses);
      const remaining=Math.min(maximum,entry.integrity??maximum);
      if (remaining<=0) continue;
      const group=groups.get(entry.id);
      if (!group) {
        groups.set(entry.id,{entry,id:entry.id,count:entry.qty,remaining,maximum,unit:capacity?'HP':'次'});
      } else {
        group.count+=entry.qty;
        if (group.remaining===group.maximum&&remaining<maximum) {
          group.entry=entry;
          group.remaining=remaining;
        }
      }
    }
  }
  return groups;
}

export function medicineWheelSelection(x:number,y:number,count:number) {
  if (!count||Math.hypot(x,y)<30) return -1;
  const full=Math.PI*2;
  const angle=(Math.atan2(x,-y)+full)%full;
  return Math.round(angle*count/full)%count;
}
