import { experienceLabels, recyclerLevel } from './recycler-experience.ts';
import type { ExperienceSettlement } from './recycler-experience.ts';
import './recycler-ui.css';

const number=(value:number)=>value.toLocaleString('zh-CN');

export function recyclerProfile(total:number) {
  const {level,rank,earned,required}=recyclerLevel(total);
  const info=required===undefined?`MAX · 生涯 ${number(total)} EXP`:`${number(earned)} / ${number(required)} EXP`;
  return `<div class="recycler-profile" data-recycler-exp="${total}" title="${rank[1]} · ${info}">
    <span class="recycler-rank" aria-label="${rank[1]}">${rank[0]}</span>
    <div class="recycler-readout"><span><strong>Lv.${level}</strong><small>${rank[1]}</small></span>
    <progress value="${required===undefined?1:earned}" max="${required??1}" aria-label="回收员经验进度"></progress>
    <span class="recycler-xp">${required===undefined?'MAX':info}</span></div></div>`;
}

export function experienceSummary(summary:ExperienceSettlement) {
  const {before,after,breakdown,rate,regular,permanent,gained}=summary;
  const start=recyclerLevel(before),end=recyclerLevel(after);
  const promoted=end.level>start.level;
  return `<section class="experience-result" aria-labelledby="experience-result-title">
    <header><h2 id="experience-result-title">回收员经验</h2><strong data-experience-gained>+${number(gained)} EXP</strong></header>
    <dl class="experience-breakdown">${Object.entries(experienceLabels).map(([key,label])=>
      `<div><dt>${label}</dt><dd>${number(breakdown[key as keyof typeof breakdown])}</dd></div>`).join('')}</dl>
    <div class="experience-factors"><span>结算倍率 ${rate}% · 局内 +${number(regular)}</span>
    ${permanent?`<span>首次探索 +${number(permanent)}</span>`:''}</div>
    ${promoted?`<strong class="experience-promotion">升级 · Lv.${start.level} → Lv.${end.level}
      ${start.rank!==end.rank?` · ${end.rank[1]}`:''}</strong>`:''}
    ${recyclerProfile(after)}
  </section>`;
}
