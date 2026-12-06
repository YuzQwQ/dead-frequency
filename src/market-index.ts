import { items, merchantOfferUnitPrice, merchantResalePrices, vendors } from './data.ts';
import type { ItemId } from './data.ts';
import { sellPrice } from './inventory.ts';
import type { Stack } from './inventory.ts';

export const marketConfig={base:1000,min:950,max:1050,interval:20*60};
const marketItems=[
  'life01','life06','life03','life08','life11','life33','sewHead','typewriter',
  'elec01','elec03','elec02','elec05','board','vcr','datalogger',
  'ind01','ind02','ind03','valveBlock','gyro','ballscrew','mat_motor',
  'antiq02','lux02','mask','musicBox','microscope',
] as const satisfies readonly ItemId[];

function indexedUnitPrice(base:number,index:number) {
  return Math.max(1,Math.floor(base*index/marketConfig.base));
}

// A fixed shelf price must cover the highest possible buyback across all traders.
const shelfPrices=new Map<ItemId,number>();
for (const vendor of vendors) for (const offer of vendor.offers) {
  const [id]=offer;
  shelfPrices.set(id,Math.min(merchantOfferUnitPrice(offer),shelfPrices.get(id)??Infinity));
}
const eligible=new Set<ItemId>(marketItems.filter(id=>items[id].kind==='salvage'&&
  (shelfPrices.get(id)??Infinity)>=indexedUnitPrice(merchantResalePrices[id]??items[id].price,marketConfig.max)));

export type MarketState={
  version:1; seed:number; round:number; index:number; previous:number|null; nextAt:number;
};

export function newMarket(playTime:number,seed=crypto.getRandomValues(new Uint32Array(1))[0]):MarketState {
  return {version:1,seed,round:1,index:marketConfig.base,previous:null,nextAt:playTime+marketConfig.interval};
}

const validIndex=(index:unknown):index is number=>
  typeof index==='number'&&Number.isInteger(index)&&index>=marketConfig.min&&index<=marketConfig.max;

export function readMarket(raw:unknown,playTime:number):MarketState {
  const saved=raw&&typeof raw==='object'?raw as Partial<MarketState>:undefined;
  if (saved?.version!==1||!Number.isInteger(saved.seed)||saved.seed!<0||saved.seed!>0xffffffff||
    !Number.isSafeInteger(saved.round)||saved.round!<1||!validIndex(saved.index)||
    !(saved.previous===null||validIndex(saved.previous))||typeof saved.nextAt!=='number'||
    !Number.isFinite(saved.nextAt)||saved.nextAt<marketConfig.interval||
    saved.nextAt>playTime+marketConfig.interval+1) return newMarket(playTime);
  const market:MarketState={version:1,seed:saved.seed!,round:saved.round!,index:saved.index,previous:saved.previous,nextAt:saved.nextAt};
  refreshMarket(market,playTime);
  return market;
}

function draw(seed:number,round:number,salt:number) {
  let value=seed^Math.imul(round,salt);
  value=Math.imul(value^(value>>>16),0x7feb352d);
  value=Math.imul(value^(value>>>15),0x846ca68b);
  return ((value^(value>>>16))>>>0)/4294967296;
}

export function refreshMarket(market:MarketState,playTime:number) {
  if (playTime<market.nextAt) return false;
  const passed=Math.floor((playTime-market.nextAt)/marketConfig.interval)+1;
  for (let i=0;i<passed;i++) {
    market.round++;
    market.previous=market.index;
    const {seed,round,index}=market;
    const bucket=draw(seed,round,0x9e3779b9),width=draw(seed,round,0x85ebca6b);
    const step=bucket<.15?Math.floor(width*3):bucket<.95?3+Math.floor(width*8):11+Math.floor(width*5);
    const up=draw(seed,round,0xc2b2ae35)<.5-.32*(index-marketConfig.base)/(marketConfig.max-marketConfig.base);
    market.index=Math.max(marketConfig.min,Math.min(marketConfig.max,index+(up?step:-step)));
  }
  market.nextAt+=passed*marketConfig.interval;
  return true;
}

export function quoteSale(entry:Stack,market:MarketState) {
  const base=sellPrice(entry);
  const indexed=eligible.has(entry.id);
  const unit=indexed?indexedUnitPrice(base,market.index):base;
  const total=unit*entry.qty,baseTotal=base*entry.qty;
  return {base,unit,total,baseTotal,indexed,token:`${indexed?market.round:'fixed'}/${entry.qty}/${base}/${unit}`};
}
