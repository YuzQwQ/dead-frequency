export const injuryKinds=['bleeding','fracture','severe'] as const;
export type InjuryKind=typeof injuryKinds[number];
export type SuppressibleInjury=Exclude<InjuryKind,'bleeding'>;

export const injuryEffects={
  bleedingPerSecond:.8,
  fractureMove:.75,
  fractureJumpHeight:.5,
  severeHealth:.8,
  severeAimTime:1.3,
  severeReloadTime:1.25,
  severeStaminaRegen:.7,
} as const;

export const injuryLabels={
  bleeding:{name:'流血',short:'−0.8 HP/s',description:'每秒损失 0.8 HP。使用止血药物解除。'},
  fracture:{name:'骨折',short:'禁止冲刺',description:'移动速度 −25%，禁止冲刺，跳跃高度 −50%。使用固定夹板解除。'},
  severe:{name:'重伤',short:'操控受损',description:'生命上限 −20%，开镜时间 +30%，换弹时间 +25%，体力恢复速度 −30%。使用手术药物解除。'},
} as const;

type Medicine={
  uses:number;seconds:number;cures?:readonly InjuryKind[];
  suppresses?:readonly SuppressibleInjury[];suppressionSeconds?:number;
};

export const injuryMedicines={
  med_bandage:{uses:1,seconds:3,cures:['bleeding']},
  med_tourniquet:{uses:2,seconds:1.5,cures:['bleeding']},
  med_splint:{uses:1,seconds:5,cures:['fracture']},
  med_polymer_splint:{uses:3,seconds:3,cures:['fracture']},
  med_surgery_kit:{uses:2,seconds:12,cures:['severe']},
  med_trauma_kit:{uses:5,seconds:8,cures:['severe','bleeding']},
  med_painkillers:{uses:3,seconds:3,suppresses:['fracture'],suppressionSeconds:60},
  med_combat_analgesic:{uses:1,seconds:1.5,suppresses:['fracture','severe'],suppressionSeconds:120},
} as const satisfies Record<string,Medicine>;

export type InjuryMedicineId=keyof typeof injuryMedicines;
export const isInjuryMedicine=(id:string):id is InjuryMedicineId=>Object.hasOwn(injuryMedicines,id);
export const medicineStats=(id:InjuryMedicineId):Medicine=>injuryMedicines[id];
