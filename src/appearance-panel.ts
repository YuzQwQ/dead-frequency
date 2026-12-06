import { appearanceLabels, appearanceOptions, faceParts, facePresets, matchingFacePreset, randomAppearance, readAppearance } from './appearance.ts';
import type { Appearance, AppearancePart } from './appearance.ts';
import { InventoryPreview } from './inventory-preview.ts';

export class AppearancePanel {
  private readonly dialog=document.createElement('dialog');
  private readonly preview=new InventoryPreview('face');
  private draft=readAppearance(undefined);

  constructor(private readonly save:(appearance:Appearance)=>string|undefined) {
    this.dialog.className='weapon-mod-dialog appearance-dialog';
    this.dialog.setAttribute('aria-labelledby','appearance-title');
    this.dialog.innerHTML=`<form><header><h2 id="appearance-title">编辑形象</h2></header>
      <div class="appearance-layout"><div data-face-preview aria-label="面部 3D 预览"></div><fieldset><legend>面部组件</legend>
      <label>面部预设<select name="facePreset"><option value="" disabled>自定义</option>
      ${facePresets.map(({id,label})=>`<option value="${id}">${label}</option>`).join('')}</select></label>
      ${faceParts.map(part=>`<label>${appearanceLabels[part]}<select name="${part}">${appearanceOptions[part]
        .map((name,index)=>`<option value="${index}">${name}</option>`).join('')}</select></label>`).join('')}
      <div class="appearance-actions"><button type="button" data-face-action="random">随机组合</button>
      <button type="button" data-face-action="reset">恢复默认</button></div></fieldset></div>
      <footer><span role="status"></span><button type="button" data-face-action="cancel">取消</button>
      <button type="submit" class="primary">保存形象</button></footer></form>`;
    document.body.append(this.dialog);
    this.dialog.addEventListener('change',event=>{
      const select=event.target;
      if (!(select instanceof HTMLSelectElement)) return;
      if (select.name==='facePreset') {
        const preset=facePresets.find(entry=>entry.id===select.value);
        if (!preset) return;
        const {brows,eyes,mouth,beard}=preset;
        Object.assign(this.draft,{brows,eyes,mouth,beard});
      } else {
        this.draft[select.name as AppearancePart]=Number(select.value);
      }
      this.refresh();
    });
    this.dialog.addEventListener('click',event=>{
      const action=(event.target as Element).closest<HTMLElement>('[data-face-action]')?.dataset.faceAction;
      if (action==='cancel') {this.dialog.close();return;}
      if (!action) return;
      const next=action==='random' ? randomAppearance() : readAppearance(undefined);
      for (const part of faceParts) this.draft[part]=next[part];
      this.refresh();
    });
    this.dialog.addEventListener('submit',event=>{
      event.preventDefault();
      const error=this.save({...this.draft});
      if (error) this.dialog.querySelector('[role="status"]')!.textContent=error;
      else this.dialog.close();
    });
    this.dialog.addEventListener('close',()=>this.preview.show());
  }

  show(appearance?:Appearance) {
    this.draft=readAppearance(appearance);
    this.dialog.querySelector('[role="status"]')!.textContent='';
    this.dialog.showModal();this.refresh();this.preview.resetView();
  }

  private refresh() {
    for (const select of this.dialog.querySelectorAll('select')) {
      select.value=select.name==='facePreset'?matchingFacePreset(this.draft)?.id??'':String(this.draft[select.name as AppearancePart]);
    }
    this.preview.show(this.dialog.querySelector<HTMLElement>('[data-face-preview]')!,
      {characterId:'player',appearance:this.draft,gear:{},bag:[]});
  }

  dispose() {this.preview.dispose();this.dialog.remove();}
}
