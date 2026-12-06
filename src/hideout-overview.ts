import mapArt from '../art/previews/hideout-graybox.png?url';
import './hideout-overview.css';
import { items, inventorySizes } from './data.ts';
import { timeText, worldTimeText } from './game-time.ts';
import { lightPeriod } from './daylight.ts';
import { coastalWeather, weatherAt } from './coastal-weather.ts';
import { forecastRows } from './weather-ui.ts';
import { itemIcon } from './icons.ts';
import { constructionIssue, constructionSeconds, costIssue, facilities, facilityIds, facilityStashRows, materialCount, nextUpgrade,
  productionFacilities, recipeById, recipes, recoveryBenefits, trainingBenefits } from './hideout-facilities.ts';
import type { Construction, FacilityId, FacilityLevel, ItemAmount, Recipe } from './hideout-facilities.ts';
import { profileStashRows } from './save.ts';
import type { Profile } from './save.ts';

const positions:Record<FacilityId,[number,number]>={stash:[23,48],generator:[57,18],rest:[40,73],
  workbench:[40,31],living:[56,49],medical:[65,65],training:[79,40]};
const credits=(amount:number)=>amount.toLocaleString('en-US');
const timer=(doneAt:number,now:number)=>`<time data-facility-deadline="${doneAt}">${timeText(Math.ceil(doneAt-now))}</time>`;

function materials(profile:Profile,entries:readonly ItemAmount[]) {
  return `<ul class="facility-materials">${entries.map(([id,qty])=>{
    const icon=itemIcon(id),owned=materialCount(profile.stash,id);
    return `<li class="rarity-${items[id].r}">${icon?`<img src="${icon}" alt="">`:''}<span>${items[id].name}</span>
      <strong class="${owned<qty?'material-missing':''}">${owned} / ${qty}</strong></li>`;
  }).join('')}</ul>`;
}

function benefits(id:FacilityId,level:FacilityLevel,profile:Profile) {
  if (!level) return '设施尚未建成';
  if (id==='stash') return `${facilityStashRows(level,profileStashRows(profile))*inventorySizes.stash[0]} 格仓库空间`;
  if (id==='generator') return `提供 Lv.${level} 供电，解锁对应等级的生产设施`;
  if (id==='training') {
    const {stamina,carry}=trainingBenefits(level);
    return `体力上限 +${stamina} · 负重上限 +${carry} kg`;
  }
  if (id==='rest'||id==='medical') {
    const label=id==='rest'?'非生命状态':'生命';
    return `${id==='medical'?`解锁 Lv.${level} 医疗配方 · `:''}局外${label}恢复 +${recoveryBenefits(id,level)}%（待跨局状态接入）`;
  }
  return `解锁 Lv.${level} ${id==='workbench'?'制造与加工':level===1?'饮水加工':'饮水与食品加工'}配方`;
}

function recipeMarkup(recipe:Recipe,profile:Profile,id:FacilityId) {
  const state=profile.facilities[id];
  const output=recipe.outputs.map(([item,qty])=>`${items[item].name} ×${qty}`).join(' · ');
  const issue=state.production?'生产槽已占用':state.level<recipe.level?`需要设施 Lv.${recipe.level}`:
    costIssue(profile.stash,profile.credits,recipe.credits,recipe.materials,recipe.tools);
  return `<div class="facility-recipe"><h4>${recipe.name} <small>Lv.${recipe.level}</small></h4><p>${output}</p>
    ${materials(profile,recipe.materials)}${recipe.tools?.length?`<p>工具 · 需持有，不消耗</p>${materials(profile,recipe.tools)}`:''}
    <p>${credits(recipe.credits)} CR · ${timeText(recipe.seconds)}</p>
    ${issue?`<p class="facility-note">${issue}</p>`:''}
    <button type="button" data-action="facility-produce" data-id="${recipe.id}" ${issue?'disabled':''}>开始生产</button></div>`;
}

export function facilityStatus(profile:Profile,id:FacilityId) {
  const state=profile.facilities[id];
  const upgrade=nextUpgrade(state,id);
  const unlocked=!constructionIssue(profile.facilities,id);
  const ready=unlocked&&upgrade&&!costIssue(profile.stash,profile.credits,upgrade.credits,upgrade.materials,upgrade.tools);
  const frame=state.construction?'施工中':state.level===3?'已满级':ready?(state.level?'可升级':'可建造'):
    state.level?'已建成':unlocked?'材料筹备':'待解锁';
  const production=state.production&&(state.production.doneAt<=profile.time.playTime?'待领取':'生产中');
  return production?`${frame} · ${production}`:frame;
}

export function facilityDetails(profile:Profile,id:FacilityId) {
  const state=profile.facilities[id],current=state.level,target=(current+1) as Construction['target'];
  const upgrade=nextUpgrade(state,id);
  const missing=constructionIssue(profile.facilities,id)||(upgrade&&costIssue(profile.stash,profile.credits,upgrade.credits,upgrade.materials,upgrade.tools));
  const job=state.production;
  const output=job?.outputs.map(([item,qty])=>`${items[item].name} ×${qty}`).join(' · ');
  const producing=productionFacilities.some(facility=>facility===id);
  return `<header class="facility-heading"><h2>${facilities[id].name} <small>Lv.${current} / 3</small></h2>
    <p data-facility-status="${id}">${facilityStatus(profile,id)}</p></header>
    <p class="facility-effect">${benefits(id,current,profile)}</p>
    ${upgrade?`<section class="facility-next"><h3>下一等级 · Lv.${target}</h3><p>${benefits(id,target,profile)}</p></section>
      <section><h3>${current?'升级':'建造'}条件</h3>
      ${upgrade.prerequisites.length?`<ul class="facility-requirements">${upgrade.prerequisites.map(([facility,level])=>{
        const owned=profile.facilities[facility].level;
        return `<li><span>${facilities[facility].name} Lv.${level}</span><strong class="${owned<level?'material-missing':''}">当前 Lv.${owned}</strong></li>`;
      }).join('')}</ul>`:''}
      <p class="facility-price"><span>信用点</span><strong class="${profile.credits<upgrade.credits?'material-missing':''}">${credits(upgrade.credits)} CR</strong></p>
      ${materials(profile,upgrade.materials)}${upgrade.tools.length?`<p>工具 · 需持有，不消耗</p>${materials(profile,upgrade.tools)}`:''}
      ${state.construction?`<p class="facility-job">施工剩余 ${timer(state.construction.doneAt,profile.time.playTime)}</p>`:
        `<p class="facility-note">${timeText(constructionSeconds[target])}${missing?' · '+missing:''}</p>
        <button class="primary" type="button" data-action="facility-build" data-id="${id}" ${missing?'disabled':''}>${current?'升级':'建造'}</button>`}</section>`:''}
    ${producing?`<section><h3>生产</h3>${job?`<p>${recipeById.get(job.recipeId)?.name??'生产产物'} · ${output}</p>
      ${job.doneAt>profile.time.playTime?`<p data-production-pending>生产剩余 ${timer(job.doneAt,profile.time.playTime)}</p>`:
        `<button type="button" data-action="facility-collect" data-id="${id}">领取产物</button>`}`:
      `<p class="facility-note">生产槽空闲</p><details><summary>配方</summary>${recipes.filter(recipe=>recipe.facility===id).map(recipe=>recipeMarkup(recipe,profile,id)).join('')}</details>`}</section>`:''}
    ${id==='stash'?'<button type="button" data-action="tab" data-id="stash">打开仓库</button>':
      id==='workbench'?'<button type="button" data-action="hideout-workbench">枪械改装</button>':''}`;
}

export function hideoutOverview(profile:Profile,selected:FacilityId) {
  const {weather,time:{worldTime}}=profile;
  const built=facilityIds.filter(id=>profile.facilities[id].level>0).length;
  return `<main class="hideout-overview" aria-labelledby="hideout-title">
    <header class="hideout-intro"><div><p>环礁湾 · 中继值班室</p><h1 id="hideout-title">藏身处</h1></div>
      <div><div class="hideout-clock" aria-label="当前时间和天气"><strong data-world-now>${worldTimeText(worldTime)}</strong><span data-world-period>${lightPeriod(worldTime)}</span><span data-world-weather>${coastalWeather[weatherAt(weather,worldTime).type].label}</span></div>
      <details class="hideout-forecast"><summary>24 小时天气预报</summary><ol class="weather-forecast" data-weather-forecast>${forecastRows(weather,worldTime)}</ol></details></div></header>
    <div class="hideout-layout"><div class="hideout-map-column"><div class="hideout-stage">
      <img class="hideout-room-art" src="${mapArt}" width="1240" height="800" alt="藏身处单层模型，七个设施由公共走廊连通" draggable="false">
      <div class="hideout-facilities" role="group" aria-label="基建设施">
        ${facilityIds.map(id=>`<button type="button" class="hideout-node" data-action="facility-select" data-id="${id}"
          aria-pressed="${selected===id}" aria-controls="hideout-facility-details" style="--x:${positions[id][0]}%;--y:${positions[id][1]}%">
          <span>${facilities[id].name} <small>Lv.${profile.facilities[id].level}</small></span>
          <small data-facility-status="${id}">${facilityStatus(profile,id)}</small>
        </button>`).join('')}</div></div>
      <footer class="hideout-map-footer"><div><span>设施进度 <strong>${built} / ${facilityIds.length}</strong></span>
        <progress aria-label="设施建设进度" value="${built}" max="${facilityIds.length}"></progress></div>
        <div class="hideout-map-actions"><button type="button" class="secondary" data-action="tab" data-id="brief">通信终端</button>
        <button type="button" class="secondary" data-action="hideout-enter">进入藏身处</button></div></footer></div>
      <aside id="hideout-facility-details" class="hideout-detail" aria-label="设施详情">${facilityDetails(profile,selected)}</aside></div>
  </main>`;
}
