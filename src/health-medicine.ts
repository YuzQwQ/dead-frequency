import { isInjuryMedicine } from './injury-data.ts';
import type { InjuryMedicineId } from './injury-data.ts';

export const healthMedicines={
  bandage:{capacity:28,startup:1,interval:.8,amount:7,singleUse:true},
  medkit:{capacity:60,startup:1.6,interval:.75,amount:10,singleUse:false},
  medkit_blue:{capacity:90,startup:1.15,interval:.6,amount:12,singleUse:false},
  medkit_purple:{capacity:120,startup:.75,interval:.5,amount:15,singleUse:false},
} as const;

export type HealthMedicineId=keyof typeof healthMedicines;
export type TreatmentMedicineId=HealthMedicineId|InjuryMedicineId;
export type HealthMedicine=typeof healthMedicines[HealthMedicineId];
export const isHealthMedicine=(id:string):id is HealthMedicineId=>Object.hasOwn(healthMedicines,id);
export const isTreatmentMedicine=(id:string):id is TreatmentMedicineId=>isHealthMedicine(id)||isInjuryMedicine(id);

export function capacityMedicine(id:string) {
  if (!isHealthMedicine(id)) return;
  const medicine=healthMedicines[id];
  if (!medicine.singleUse) return medicine;
}

export function recoveryDose(medicine:HealthMedicine,remaining:number,missingHealth:number,scale:number) {
  const spent=Math.max(0,Math.min(remaining,medicine.amount,missingHealth/scale));
  return {spent,healed:Math.min(missingHealth,spent*scale)};
}

export const capacityText=(remaining:number,maximum:number)=>
  `${remaining>0?Math.max(.1,Number(remaining.toFixed(1))):0} / ${maximum}`;
