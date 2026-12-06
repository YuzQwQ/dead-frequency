import { items } from './data.ts';
import { ar56HandAngleControls, ar56HandControls, ar56HandPositionControls, ar56HandStorageKey,
  defaultAr56HandTuning, normalizeAr56HandTuning } from './ar56-hand-tuning.ts';
import type { Ar56HandTunings, Ar56HandVariant } from './ar56-hand-tuning.ts';
import type { AdsMotionPreview } from './ads-motion.ts';
import './viewmodel-panel.css';

function sliderMarkup({key,label,min,max,step}:typeof ar56HandControls[number]) {
  return `<label class="hand-tuning-angle"><span>${label}</span><input type="range" data-control="${key}"
    min="${min}" max="${max}" step="${step}" aria-label="${label}"><output data-value="${key}"></output></label>`;
}

export class HandTuningPanel {
  private readonly host=document.createElement('aside');
  private readonly part:HTMLElement;
  private readonly status:HTMLElement;
  private readonly aim:HTMLInputElement;
  private variant:Ar56HandVariant='factory';

  get open() {return !this.host.hidden;}
  get ads():0|1 {return this.aim.checked?1:0;}

  constructor(private readonly settings:Ar56HandTunings,onClose:()=>void,onViewChange:()=>void) {
    this.host.className='viewmodel-panel';
    this.host.hidden=true;
    this.host.setAttribute('aria-label','持枪手部调试');
    this.host.innerHTML=`<header><h2>持枪手部调试</h2><button type="button" data-close>返回现场</button></header>
      <p data-part></p>
      <label class="viewmodel-check"><input type="checkbox" data-aim>机瞄预览</label>
      <fieldset aria-describedby="hand-position-directions"><legend>左手位置</legend>
        <p id="hand-position-directions">正值向右、向上、向前</p>
        ${ar56HandPositionControls.map(sliderMarkup).join('')}</fieldset>
      <fieldset><legend>左手与前臂角度</legend>${ar56HandAngleControls.map(sliderMarkup).join('')}</fieldset>
      <footer><button type="button" data-reset>恢复默认</button><button type="button" data-save>保存本地</button>
        <button type="button" data-export>导出 JSON</button></footer>
      <p role="status"></p>`;
    this.part=this.host.querySelector('[data-part]')!;
    this.status=this.host.querySelector('[role="status"]')!;
    this.aim=this.host.querySelector('[data-aim]')!;
    this.aim.addEventListener('change',onViewChange);
    for (const {key} of ar56HandControls) {
      const slider=this.slider(key);
      slider.addEventListener('input',()=>{
        const next=normalizeAr56HandTuning({...this.settings[this.variant],[key]:slider.valueAsNumber});
        this.settings[this.variant]=next;
        this.refresh();
        this.status.textContent='当前调整尚未保存';
      });
    }
    this.host.querySelector('[data-close]')!.addEventListener('click',onClose);
    this.host.querySelector('[data-reset]')!.addEventListener('click',()=>{
      delete this.settings[this.variant];
      this.refresh();
      this.status.textContent='当前握持已恢复默认，保存后会记住此设置';
    });
    this.host.querySelector('[data-save]')!.addEventListener('click',()=>{
      try {
        localStorage.setItem(ar56HandStorageKey,this.serialize());
        this.status.textContent='手部姿势已保存到本地';
      } catch {this.status.textContent='本地保存失败，可以导出 JSON';}
    });
    this.host.querySelector('[data-export]')!.addEventListener('click',()=>{
      const url=URL.createObjectURL(new Blob([this.serialize()],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;
      link.download='dead-frequency-ar56-hand.json';
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
      this.status.textContent='已导出手部姿势';
    });
    document.body.append(this.host);
  }

  show(variant:Ar56HandVariant) {
    this.variant=variant;
    this.part.textContent='M4A1 · '+(variant==='factory'?'原厂护木':variant==='rail'?'模块化护木':items[variant].name);
    this.aim.checked=false;
    this.status.textContent='';
    this.refresh();
    this.host.hidden=false;
    this.slider('rightCm').focus({preventScroll:true});
  }

  hide() {this.host.hidden=true;}
  dispose() {this.host.remove();}
  preview():AdsMotionPreview {return {phase:0,pace:0,kickEnvelope:0,ads:this.ads};}

  private slider(key:string) {
    return this.host.querySelector<HTMLInputElement>(`[data-control="${key}"]`)!;
  }

  private refresh() {
    const settings=this.settings[this.variant]??defaultAr56HandTuning;
    for (const {key,unit} of ar56HandControls) {
      this.slider(key).value=String(settings[key]);
      this.host.querySelector(`[data-value="${key}"]`)!.textContent=settings[key]+unit;
    }
  }

  private serialize() {return JSON.stringify({version:1,poses:this.settings},null,2)+'\n';}
}
