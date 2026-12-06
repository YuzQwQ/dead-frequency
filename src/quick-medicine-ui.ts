import { items } from './data.ts';
import { capacityText } from './health-medicine.ts';
import { itemIcon } from './icons.ts';
import { medicineWheelRadius } from './quick-medicine.ts';
import type { QuickMedicineChoice, QuickMedicineWheel } from './quick-medicine.ts';
import './quick-medicine-ui.css';

const full=Math.PI*2,center=220,outer=216,inner=79,labelRadius=149;
const point=(radius:number,angle:number)=>[center+radius*Math.sin(angle),center-radius*Math.cos(angle)];

function wedge(index:number,count:number) {
  if (count===1)
    return `<circle data-med-segment="0" cx="${center}" cy="${center}" r="${(outer+inner)/2}" stroke-width="${outer-inner}"/>`;
  const step=full/count,mid=index*step;
  const start=mid-step/2+.013,end=mid+step/2-.013;
  const [ox,oy]=point(outer,start),[ex,ey]=point(outer,end);
  const [ix,iy]=point(inner,end),[sx,sy]=point(inner,start);
  return `<path data-med-segment="${index}" d="M${ox} ${oy} A${outer} ${outer} 0 0 1 ${ex} ${ey}
    L${ix} ${iy} A${inner} ${inner} 0 0 0 ${sx} ${sy} Z"/>`;
}

function stockText(choice:QuickMedicineChoice) {
  const count=choice.count>1?`×${choice.count} · `:'';
  return `${count}${capacityText(choice.remaining,choice.maximum).replaceAll(' ','')} ${choice.unit}`;
}

function icon(choice:QuickMedicineChoice) {
  const source=itemIcon(choice.id),item=items[choice.id];
  return source?`<img src="${source}" alt="" draggable="false">`:`<span>${item.mark}</span>`;
}

const stockKey=({id,count,remaining}:QuickMedicineChoice)=>`${id}/${count}/${remaining}`;

export function updateMedicineShortcut(root:HTMLElement,choice?:QuickMedicineChoice) {
  const key=choice?stockKey(choice):'empty';
  if (key===root.dataset.stock) return;
  root.dataset.stock=key;
  root.innerHTML=choice?`<kbd>5</kbd><span class="quick-medicine-icon r${items[choice.id].r}">${icon(choice)}</span>
    <span><strong>${items[choice.id].short??items[choice.id].name}</strong><small>${stockText(choice)}</small></span>`
    : '<kbd>5</kbd><span>无随身药品</span>';
}

export function updateMedicineWheel(root:HTMLElement,wheel?:QuickMedicineWheel) {
  root.hidden=!wheel;
  if (!wheel) return;
  const {choices,selected}=wheel;
  const key=choices.map(stockKey).join('|');
  if (root.dataset.stock!==key) {
    root.dataset.stock=key;
    delete root.dataset.selection;
    root.innerHTML=`<div class="medical-dial" role="listbox" aria-label="医疗品">
      <svg class="medical-dial-sectors" viewBox="0 0 440 440" aria-hidden="true">
        ${choices.map((_,i)=>wedge(i,choices.length)).join('')}
        <circle class="medical-dial-edge" cx="${center}" cy="${center}" r="${outer}"/>
      </svg>
      <div class="medical-dial-center" data-med-center></div>
      ${choices.map((choice,index)=>{
        const [x,y]=point(labelRadius,index*full/choices.length),item=items[choice.id];
        return `<div class="medical-dial-choice r${item.r}" data-med-choice="${index}" data-medicine-id="${choice.id}" role="option"
          aria-label="${item.name}" style="--med-x:${x/4.4}%;--med-y:${y/4.4}%">
          <span class="quick-medicine-icon">${icon(choice)}</span>
          <strong>${item.short??item.name}</strong><small>${stockText(choice)}</small>
          <progress value="${choice.remaining}" max="${choice.maximum}" aria-hidden="true"></progress></div>`;
      }).join('')}
      <i class="medical-dial-pointer" data-med-pointer aria-hidden="true" hidden></i>
    </div>`;
  }
  const pointer=root.querySelector<HTMLElement>('[data-med-pointer]')!;
  pointer.hidden=selected<0;
  if (selected>=0) {
    pointer.style.left=`${50+wheel.x/medicineWheelRadius*45}%`;
    pointer.style.top=`${50+wheel.y/medicineWheelRadius*45}%`;
  }
  if (root.dataset.selection===String(selected)) return;
  root.dataset.selection=String(selected);
  for (const segment of root.querySelectorAll<SVGElement>('[data-med-segment]'))
    segment.classList.toggle('active',Number(segment.dataset.medSegment)===selected);
  for (const choice of root.querySelectorAll<HTMLElement>('[data-med-choice]'))
    choice.setAttribute('aria-selected',String(Number(choice.dataset.medChoice)===selected));
  const choice=choices[selected];
  root.querySelector('[data-med-center]')!.innerHTML=choice
    ? `<strong>${items[choice.id].name}</strong><small>松开 5 使用<br>X 取消</small>`
    : '<strong>医疗轮盘</strong><small>移动鼠标选择<br>X 取消</small>';
}
