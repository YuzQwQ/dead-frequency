import { defaultAdsMotion } from './ads-motion.ts';
import type { AdsMotion, AdsMotionPreview } from './ads-motion.ts';
import './viewmodel-panel.css';

const controls=[
  ['walkSway','步行摆动'],
  ['kickPitch','开火上抬'],
  ['kickSlide','开火后移'],
] as const;

export class RangeAdsPanel {
  private readonly host=document.createElement('aside');
  private readonly walk:HTMLInputElement;
  private readonly status:HTMLElement;
  private shotAt=-Infinity;

  get open() {return !this.host.hidden;}

  constructor(private readonly settings:AdsMotion,onClose:()=>void) {
    this.host.className='viewmodel-panel';
    this.host.setAttribute('aria-label','开镜抖动调试');
    this.host.hidden=true;
    this.host.innerHTML=`<header><h2>开镜抖动调试</h2><button type="button" data-close>返回练习</button></header>
      <fieldset><legend>开镜后幅度（相对腰射）</legend>${controls.map(([key,label])=>
        `<label>${label}<input data-setting="${key}" type="range" min="0" max="100" step="1" aria-label="${label}">
          <output data-value="${key}"></output></label>`).join('')}</fieldset>
      <fieldset><legend>预览</legend><label class="viewmodel-check"><input type="checkbox" data-walk>模拟步行</label>
        <button type="button" data-shot>模拟开火</button></fieldset>
      <footer><button type="button" data-reset>恢复默认</button><button type="button" data-export>导出 JSON</button></footer>
      <p role="status"></p>`;
    this.walk=this.host.querySelector<HTMLInputElement>('[data-walk]')!;
    this.status=this.host.querySelector('p')!;
    for (const [key] of controls) {
      const field=this.host.querySelector<HTMLInputElement>(`[data-setting="${key}"]`)!;
      field.addEventListener('input',()=>{
        this.settings[key]=field.valueAsNumber/100;
        this.refresh();
      });
    }
    this.host.querySelector('[data-close]')!.addEventListener('click',onClose);
    this.host.querySelector('[data-shot]')!.addEventListener('click',()=>{this.shotAt=performance.now();});
    this.host.querySelector('[data-reset]')!.addEventListener('click',()=>{
      Object.assign(this.settings,defaultAdsMotion);
      this.refresh();
      this.status.textContent='已恢复默认幅度';
    });
    this.host.querySelector('[data-export]')!.addEventListener('click',()=>this.export());
    document.body.append(this.host);
  }

  show() {
    this.host.hidden=false;
    this.walk.checked=true;
    this.status.textContent='';
    this.shotAt=-Infinity;
    this.refresh();
    this.host.querySelector('input')?.focus({preventScroll:true});
  }

  hide() {this.host.hidden=true;}
  dispose() {this.host.remove();}

  preview(now:number):AdsMotionPreview {
    return {phase:now*.0058,pace:this.walk.checked ? 2.75/4 : 0,
      kickEnvelope:Math.exp(-13*Math.max(0,now-this.shotAt)/1000)};
  }

  private refresh() {
    for (const [key] of controls) {
      const percent=Math.round(this.settings[key]*100);
      this.host.querySelector<HTMLInputElement>(`[data-setting="${key}"]`)!.value=String(percent);
      this.host.querySelector(`[data-value="${key}"]`)!.textContent=percent+'%';
    }
  }

  private export() {
    const name='dead-frequency-ads-motion.json';
    const json=JSON.stringify({version:1,adsMotion:this.settings},null,2)+'\n';
    const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download=name;link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    this.status.textContent='已导出 '+name;
  }
}
