import type { MouseButtonChange } from '../input.ts';
import { pruneQuick, quickGrids, remove } from '../inventory.ts';
import type { Kit } from '../inventory.ts';
import { isThrowable, throwableIds, throwables } from './definitions.ts';
import type { ThrowableId } from './definitions.ts';

const windup=.18, duration=.26;

export class ThrowableController {
  private selected?:ThrowableId;
  private held=false;
  private aiming?:{button:MouseButtonChange['button'];age:number};
  private followThrough?:{low:boolean;age:number;from:number};
  get active() {return this.held;}
  get id() {return this.held ? this.selected : undefined;}
  get previewing() {return this.aiming!==undefined;}
  get progress() {
    const follow=this.followThrough;
    return follow ? follow.from+(1-follow.from)*Math.min(1,follow.age/duration) : .22*(this.aiming?.age??0)/windup;
  }
  get released() {return this.followThrough!==undefined;}
  get low() {return this.followThrough?.low??(this.aiming?.button===2);}

  constructor(private kit:Kit,private notice:(text:string)=>void) {}

  cancel() {this.held=false;this.aiming=undefined;this.followThrough=undefined;}

  equip() {
    if (this.held) {this.cancel();return false;}
    const choices=this.choices();
    this.selected=this.selected && choices.includes(this.selected) ? this.selected : choices[0];
    this.held=this.selected!==undefined;
    if (!this.held) this.notice('口袋或弹挂内无可用投掷物');
    return this.held;
  }

  private choices() {
    const available=new Set(quickGrids(this.kit).flat().filter(entry=>entry.qty>0&&isThrowable(entry.id)).map(entry=>entry.id));
    return throwableIds.filter(id=>available.has(id));
  }

  update(dt:number,cycle:boolean,buttons:readonly MouseButtonChange[],launch:(id:ThrowableId,low:boolean)=>void) {
    if (!this.held) return false;
    if (this.followThrough) {
      this.followThrough.age+=dt;
      if (this.followThrough.age>=duration) this.cancel();
      return false;
    }
    if (cycle && !this.aiming) {
      const choices=this.choices();
      const index=this.selected ? choices.indexOf(this.selected) : -1;
      this.selected=choices.length ? choices[(index+1)%choices.length] : undefined;
    }
    const id=this.selected;
    if (!id) {this.cancel();return false;}
    for (const {button,down} of buttons) {
      if (down) this.aiming??={button,age:0};
      else if (this.aiming?.button===button) {
        const from=this.progress,low=button===2;
        this.aiming=undefined;
        for (const grid of quickGrids(this.kit)) {
          const entry=grid.find(item=>item.id===id && item.qty>0);
          if (!entry) continue;
          launch(id,low);
          remove(grid,entry,1);
          pruneQuick(this.kit);
          this.followThrough={low,age:0,from};
          return true;
        }
        this.notice(throwables[id].item.name+'已不在口袋或弹挂内');
        this.cancel();
        return false;
      }
    }
    if (this.aiming) this.aiming.age=Math.min(windup,this.aiming.age+dt);
    return false;
  }
}
