import { marketExits } from './supermarket.ts';
import type { MarketExitId } from './supermarket.ts';

export type ExitState='LOCKED'|'UNAVAILABLE'|'READY'|'OPENING'|'OPEN';
export const MARKET_UNLOCK=300;

export class MarketExtraction {
  selected?:MarketExitId;
  private openedAt?:number;

  activate(elapsed:number,random=Math.random,forced?:MarketExitId) {
    if (elapsed<MARKET_UNLOCK || this.selected) return;
    this.selected=forced ?? (random()<.5 ? 'A' : 'B');
    return marketExits.find(site=>site.id===this.selected)!;
  }

  start(id:MarketExitId,elapsed:number) {
    if (this.state(id,elapsed)!=='READY') return false;
    this.openedAt=elapsed;
    return true;
  }

  fraction(id:MarketExitId,elapsed:number) {
    if (id!==this.selected || this.openedAt===undefined) return 0;
    const delay=marketExits.find(site=>site.id===id)!.delay;
    return delay ? Math.min(1,Math.max(0,(elapsed-this.openedAt)/delay)) : 1;
  }

  state(id:MarketExitId,elapsed:number):ExitState {
    if (!this.selected) return 'LOCKED';
    if (id!==this.selected) return 'UNAVAILABLE';
    if (this.openedAt===undefined) return 'READY';
    return this.fraction(id,elapsed)<1 ? 'OPENING' : 'OPEN';
  }

  label(id:MarketExitId,elapsed:number) {
    switch (this.state(id,elapsed)) {
      case 'LOCKED': return '尚未激活 · 第 5 分钟解锁';
      case 'UNAVAILABLE': return '本局不可用';
      case 'READY': return id==='A' ? '前往设备维护室开启货运出口' : '前往安保监控室开启正门';
      case 'OPENING': return `卷帘门开启中 · 剩余 ${Math.ceil(15*(1-this.fraction(id,elapsed)))} 秒`;
      case 'OPEN': return '撤离点已开放';
    }
  }
}
