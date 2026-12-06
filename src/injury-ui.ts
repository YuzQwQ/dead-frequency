import { injuryLabels } from './injury-data.ts';
import type { InjuryKind } from './injury-data.ts';
import type { InjuryReading } from './injuries.ts';
import type { HudData } from './raid.ts';
import './injury-ui.css';

const paths:Record<InjuryKind,string>={
  bleeding:'M12 3c-2.7 4.6-6 7.8-6 11.3a6 6 0 0 0 12 0C18 10.8 14.7 7.6 12 3ZM9 14.5a3 3 0 0 0 3 3',
  fracture:'M9 7a2.5 2.5 0 1 0-3.5 3.5l-1.4 1.4a2.5 2.5 0 1 0 3.5 3.5l2.4-2.4 2 2 2.4-2.4a2.5 2.5 0 1 0 3.5-3.5l1.4-1.4a2.5 2.5 0 1 0-3.5-3.5L13 7l-2-2-2 2Z',
  severe:'M3 10a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 3-2.3 5.5-9 11C5.3 15.5 3 13 3 10Zm2 3h4l1.5-3 3 5 1.5-2h4',
};

export const injuryStrip='<div class="injury-strip" data-injury-strip hidden></div>';

export function treatmentProgress(interactive=false) {
  return `<div class="treatment-status" data-treatment-status hidden>
    <div><span data-treatment-label></span>${interactive
      ? '<button type="button" data-action="cancel-treatment">取消（X）</button>' : '<span>X 取消</span>'}</div>
    <progress max="1" aria-label="治疗进度"></progress></div>`;
}

export function updateInjuryStrip(root:HTMLElement,injuries:readonly InjuryReading[],interactive=false) {
  const key=injuries.map(({kind,suppressedFor})=>kind+suppressedFor).join('/');
  if (root.dataset.injuryState===key) return;
  root.dataset.injuryState=key;
  root.hidden=!injuries.length;
  root.innerHTML=injuries.map(({kind,suppressedFor})=>{
    const {name,short,description}=injuryLabels[kind];
    const info=suppressedFor
      ? `镇痛剩余 ${suppressedFor} 秒。${kind==='severe'?'生命上限仍受损。':''}${description}`
      : description;
    const content=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[kind]}"/></svg>
      <strong>${name}</strong><span>${suppressedFor?`镇痛 ${suppressedFor}s`:short}</span>`;
    const attrs=`class="injury-card${suppressedFor?' injury-suppressed':''}" data-injury="${kind}" title="${info}"`;
    return interactive
      ? `<button type="button" ${attrs} aria-label="${name}。${info} 打开治疗选项。">${content}</button>`
      : `<div ${attrs}>${content}</div>`;
  }).join('');
}

export function updateTreatmentProgress(root:HTMLElement,treatment:HudData['treatment']) {
  root.hidden=!treatment;
  if (!treatment) return;
  const label=root.querySelector('[data-treatment-label]')!;
  const phase=treatment.phase==='startup'?'准备中 · ':treatment.phase==='recovery'?'下次回血 · ':'';
  const text=`${treatment.name} · ${phase}${Math.max(0,treatment.remaining).toFixed(1)} 秒`;
  if (label.textContent!==text) label.textContent=text;
  root.querySelector('progress')!.value=1-treatment.remaining/treatment.duration;
}
