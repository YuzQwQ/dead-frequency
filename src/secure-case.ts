export type SecureCaseCapacity=2|4;
export const secureCaseUpgrade={id:'secureBrick',name:'Brick 安全箱',capacity:4,price:120_000} as const;
export const isSecureCase=(id:string|undefined)=>id==='secureAtom'||id===secureCaseUpgrade.id;
