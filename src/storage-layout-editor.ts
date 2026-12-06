import { items } from './data.ts';
import { currentStorageLayouts, defaultStorageLayout, layoutLimit, parseStorageLayouts, serializeStorageLayouts, storageIds, validStorageLayout } from './storage-layout.ts';
import type { StorageId, StorageLayouts, StoragePart } from './storage-layout.ts';
import './storage-layout-editor.css';

const fields=[['x','列位置 X'],['y','行位置 Y'],['columns','宽（格）'],['rows','高（格）']] as const;
type Drag={pointer:number;index:number;anchorX:number;anchorY:number;part:StoragePart};

export class StorageLayoutEditor {
  private dialog=document.createElement('dialog');
  private board:HTMLElement;
  private select:HTMLSelectElement;
  private json:HTMLTextAreaElement;
  private form:HTMLElement;
  private message:HTMLElement;
  private total:HTMLElement;
  private draft:StorageLayouts={};
  private id:StorageId='rigLight';
  private selected=0;
  private drag?:Drag;

  constructor(private apply:(layouts:StorageLayouts)=>void) {
    this.dialog.className='storage-editor';
    this.dialog.innerHTML=`<div class="section-head"><h2>容量布局编辑器</h2><button data-command="close">关闭</button></div>
      <label>装备型号 <select>${storageIds.map(id=>`<option value="${id}">${items[id].name}</option>`).join('')}</select></label>
      <div class="storage-editor-workspace">
        <div class="storage-editor-viewport"><div class="storage-editor-board" aria-label="收纳分区画布"></div></div>
        <section class="storage-editor-controls">
          <p>拖动分区对齐格线，也可输入坐标。坐标从左上角 0,0 开始。</p>
          <div class="storage-editor-fields">${fields.map(([key,label])=>`<label>${label}<input type="number" data-field="${key}"
            min="${key==='x'||key==='y'?0:1}" max="${layoutLimit}" step="1"></label>`).join('')}</div>
          <strong class="storage-editor-total"></strong>
          <button data-command="reset">恢复当前型号默认布局</button>
        </section>
      </div>
      <p class="storage-editor-message" role="status"></p>
      <details><summary>导入或导出布局</summary>
        <textarea aria-label="布局 JSON" rows="4" spellcheck="false" placeholder="粘贴布局 JSON"></textarea>
        <button data-command="import">载入 JSON</button> <button data-command="export">下载 JSON</button>
      </details>
      <div class="detail-actions"><button data-command="close">取消</button><button data-command="save" class="primary">保存并应用</button></div>`;
    this.dialog.setAttribute('aria-label','容量布局编辑器');
    this.board=this.dialog.querySelector('.storage-editor-board')!;
    this.select=this.dialog.querySelector('select')!;
    this.json=this.dialog.querySelector('textarea')!;
    this.form=this.dialog.querySelector('.storage-editor-fields')!;
    this.message=this.dialog.querySelector('.storage-editor-message')!;
    this.total=this.dialog.querySelector('.storage-editor-total')!;
    this.select.addEventListener('change',()=>{
      this.id=this.select.value as StorageId;this.selected=0;this.refresh();
    });
    this.form.addEventListener('change',event=>{
      const input=event.target as HTMLInputElement;
      const field=input.dataset.field as keyof StoragePart;
      if (!field) return;
      this.edit({...this.parts[this.selected],[field]:input.valueAsNumber});
    });
    this.board.addEventListener('pointerdown',this.start);
    this.board.addEventListener('pointermove',this.move);
    this.board.addEventListener('pointerup',this.end);
    this.board.addEventListener('pointercancel',()=>{this.drag=undefined;this.refresh();});
    this.board.addEventListener('keydown',event=>{
      const part=(event.target as HTMLElement).closest<HTMLElement>('[data-part]');
      if (!part) return;
      const movement={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[event.key];
      this.selected=Number(part.dataset.part);
      if (!movement) {if (event.key==='Enter'||event.key===' ') this.refresh(true);return;}
      event.preventDefault();
      const current=this.parts[this.selected];
      this.edit({...current,x:current.x+movement[0],y:current.y+movement[1]},true);
    });
    this.dialog.addEventListener('click',event=>{
      const action=(event.target as HTMLElement).closest<HTMLElement>('[data-command]')?.dataset.command;
      if (action==='close') this.dialog.close();
      if (action==='reset') {delete this.draft[this.id];this.refresh();}
      if (action==='import') {
        try {this.draft=parseStorageLayouts(JSON.parse(this.json.value));this.refresh();this.message.textContent='已载入草稿';}
        catch (error) {this.showError(error);}
      }
      if (action==='export') this.download();
      if (action==='save') {
        try {this.apply(this.draft);this.dialog.close();}
        catch (error) {this.showError(error);}
      }
    });
    document.body.append(this.dialog);
  }

  show() {
    if (this.dialog.open) return;
    this.draft=currentStorageLayouts();
    this.selected=0;
    this.select.value=this.id;
    this.json.value='';
    this.refresh();
    this.dialog.showModal();
  }

  dispose() {this.dialog.remove();}

  private get parts() {return this.draft[this.id]??defaultStorageLayout(this.id);}

  private refresh(focus=false) {
    this.message.textContent='';
    this.paint();
    const part=this.parts[this.selected];
    for (const [field] of fields) this.form.querySelector<HTMLInputElement>(`[data-field="${field}"]`)!.value=String(part[field]);
    this.total.textContent=`分区 ${this.selected+1} / ${this.parts.length} · 合计 ${this.parts.reduce((sum,row)=>sum+row.rows*row.columns,0)} 格`;
    if (focus) this.board.querySelector<HTMLButtonElement>(`[data-part="${this.selected}"]`)?.focus();
  }

  private paint(ghost?:StoragePart) {
    const layout=this.parts;
    this.board.innerHTML=layout.map((part,index)=>{
      const preview=ghost && index===this.selected ? ghost : part;
      const invalid=ghost && index===this.selected && !validStorageLayout(this.id,this.replace(ghost));
      return `<button type="button" data-part="${index}" aria-pressed="${index===this.selected}" class="${invalid?'invalid':''}"
        style="grid-area:${preview.y+1}/${preview.x+1}/span ${preview.rows}/span ${preview.columns}"
        aria-label="分区 ${index+1}，${preview.columns} × ${preview.rows} 格">${index+1}</button>`;
    }).join('');
  }

  private replace(part:StoragePart) {
    return this.parts.map((current,index)=>this.selected===index ? part : current);
  }

  private edit(part:StoragePart,focus=false) {
    const next=this.replace(part);
    const valid=validStorageLayout(this.id,next);
    if (valid) this.draft[this.id]=next;
    this.refresh(focus);
    if (!valid) this.message.textContent='分区不能重叠、越界或使用非整数尺寸。';
  }

  private cellPoint(event:PointerEvent) {
    const bounds=this.board.getBoundingClientRect();
    const unit=bounds.width/layoutLimit;
    return {x:Math.floor((event.clientX-bounds.left)/unit),y:Math.floor((event.clientY-bounds.top)/unit)};
  }

  private start=(event:PointerEvent)=>{
    const element=(event.target as HTMLElement).closest<HTMLElement>('[data-part]');
    if (!element||event.button!==0||this.drag) return;
    this.selected=Number(element.dataset.part);
    const part=this.parts[this.selected],point=this.cellPoint(event);
    this.board.setPointerCapture(event.pointerId);
    this.drag={pointer:event.pointerId,index:this.selected,anchorX:point.x-part.x,anchorY:point.y-part.y,part};
    this.refresh();
  };

  private dragPart(event:PointerEvent,drag:Drag) {
    const point=this.cellPoint(event);
    return {...drag.part,
      x:Math.max(0,Math.min(layoutLimit-drag.part.columns,point.x-drag.anchorX)),
      y:Math.max(0,Math.min(layoutLimit-drag.part.rows,point.y-drag.anchorY))};
  }
  private move=(event:PointerEvent)=>{
    if (this.drag?.pointer===event.pointerId) this.paint(this.dragPart(event,this.drag));
  };
  private end=(event:PointerEvent)=>{
    const drag=this.drag;
    if (drag?.pointer!==event.pointerId) return;
    this.drag=undefined;
    this.selected=drag.index;
    this.edit(this.dragPart(event,drag),true);
  };

  private download() {
    const text=serializeStorageLayouts(this.draft);
    const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download='dead-frequency-storage-layout.json';link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    this.json.value=text;
  }

  private showError(error:unknown) {
    this.message.textContent=error instanceof Error ? error.message : '操作失败';
  }
}
