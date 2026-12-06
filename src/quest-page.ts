import { items } from './data.ts';
import { activeQuest, countRecoveryRelays, mainQuestIds, questCategories, questStatus, recoveryMailId, recoveryQuests,
  recoveryRelays, tutorial, tutorialLoadout } from './quests.ts';
import type { QuestCategory, QuestId, RecoveryQuest } from './quests.ts';
import { secureCaseUpgrade } from './secure-case.ts';
import type { ItemId } from './data.ts';
import type { Profile } from './save.ts';
import { questExperience } from './recycler-experience.ts';
import './quest-page.css';

const steps=[
  {id:'prepare',title:'出发前整备',description:'装备一把已装弹的枪，并把治疗品放进口袋或弹挂。'},
  {id:'search',title:'搜索一处容器',description:'开始一次正式行动，靠近可搜索的容器后按 E 打开。'},
  {id:'extract',title:'带出一件物资',description:'拾取本局发现的任意杂物。按 M 查看可用撤离点，成功撤离后物资会带有 √ 标记。'},
  {id:'sell',title:'卖出战利品',description:'先把战利品存回仓库，再卖出一件带 √ 的杂物。维克托会收购所有杂物。'},
] as const;

const titles:Record<QuestCategory,string>={main:'主线任务',merchant:'商人任务',side:'支线任务'};
const statusLabels={locked:'待解锁',active:'进行中',ready:'待确认',done:'已完成',offer:'可接取'};

function reward(profile:Profile,questId:QuestId,mailId:string,credits:number,supplies:readonly (readonly [ItemId,number])[],done:boolean) {
  const pending=profile.mailbox.some(message=>message.id===mailId&&!message.claimed);
  return `<section class="quest-reward" aria-labelledby="quest-reward-title">
    <h3 id="quest-reward-title">任务奖励</h3>
    <ul>
      <li><span>回收员经验</span><strong>${questExperience[questId]} EXP</strong></li>
      <li><span>信用点</span><strong>${credits.toLocaleString('zh-CN')} CR</strong></li>
      ${supplies.map(([id,count])=>`<li><span>${items[id].name}</span><strong>× ${count}</strong></li>`).join('')}
    </ul>
    <p class="quest-reward-state">${pending?'补给邮件待领取。':done?'补给已领取。':'完成任务时计入经验，补给发至邮箱。'}</p>
  </section>`;
}

function tutorialDetail(profile:Profile) {
  const phase=profile.quests.tutorial;
  const complete=phase==='complete',ready=profile.quests.ready==='tutorial';
  const current=complete||ready ? steps.length : steps.findIndex(step=>step.id===phase);
  const loadout=phase==='prepare'?tutorialLoadout(profile.kit):undefined;
  const action=(id:string,label:string,disabled=false)=>`<button type="button" class="primary" data-action="tutorial" data-id="${id}" ${disabled?'disabled':''}>${label}</button>`;
  const controls=phase==='offer'?action('accept','接取任务')
    : loadout?action('prepare','确认整备',!loadout.firearm||!loadout.medical):'';

  return `<div class="quest-detail-columns">
      <section class="quest-objectives" aria-labelledby="quest-objectives-title">
        <h3 id="quest-objectives-title">任务目标</h3>
        <ol>${steps.map((step,index)=>{
          const done=index<current,active=index===current;
          return `<li${active?' aria-current="step"':''}>
            <span class="quest-stage" aria-hidden="true">${done?'✓':index+1}</span>
            <div><h4>${step.title}</h4><p>${step.description}</p>
            ${active&&loadout?`<ul class="quest-checks">
              <li>${loadout.firearm?'已装备':'待装备'} · 已装弹的枪</li>
              <li>${loadout.medical?'已放入':'待放入'} · 口袋或弹挂内的治疗品</li>
            </ul>`:''}</div>
            <small>${done?'已完成':active?'进行中':'待开启'}</small>
          </li>`;
        }).join('')}</ol>
        ${controls?`<div class="quest-actions">${controls}</div>`:''}
      </section>
      ${reward(profile,'tutorial',tutorial.mailId,tutorial.credits,tutorial.supplies,complete)}
    </div>`;
}

function recoveryDetail(profile:Profile,id:RecoveryQuest,progress:ReturnType<typeof questStatus>,relays:number) {
  const quest=recoveryQuests[id];
  const previous=id==='survey'?tutorial.name:id==='relays'?recoveryQuests.survey.name:recoveryQuests.relays.name;
  return `<div class="quest-detail-columns">
    <section class="quest-objectives" aria-labelledby="quest-objectives-title">
      <h3 id="quest-objectives-title">任务目标</h3><p>${quest.description}</p>
      ${progress==='locked'?`<p class="quest-progress">前置任务 · ${previous}</p>`:''}
      ${id==='relays'&&(progress==='active'||progress==='ready')
        ?`<p class="quest-progress">仓库内可上交 ${Math.min(relays,recoveryRelays)} / ${recoveryRelays}</p>`:''}
      ${id==='records'?`<div class="quest-unlock">
        <h4>${secureCaseUpgrade.name}</h4>
        <p>完成后可在玛拉商店购买 · ${secureCaseUpgrade.price.toLocaleString('zh-CN')} CR</p>
      </div>`:''}
    </section>
    ${reward(profile,id,recoveryMailId(id),quest.credits,quest.supplies,progress==='done')}
  </div>`;
}

export function questPage(profile:Profile,selected:QuestId|undefined,openGroups:ReadonlySet<QuestCategory>) {
  const id=selected??activeQuest(profile.quests);
  const title=id==='tutorial'?tutorial.name:recoveryQuests[id].name;
  const relays=countRecoveryRelays(profile.stash);
  const progress=questStatus(profile.quests,id,relays);
  return `<section class="quest-page" aria-labelledby="quest-title">
    <h1 id="quest-title">任务</h1>
    <div class="quest-columns">
      <nav class="quest-list" aria-label="任务列表">${questCategories.map(group=>{
        const open=openGroups.has(group);
        return `<div class="quest-group">
          <button type="button" class="quest-group-title" data-action="quest-group" data-id="${group}" aria-expanded="${open}"
            aria-controls="quest-group-${group}"><span>${titles[group]}</span><span class="quest-chevron" aria-hidden="true"></span></button>
          <div id="quest-group-${group}" ${open?'':'hidden'}>${group==='main'?`<ul>
            ${mainQuestIds.map(quest=>`<li><button type="button" class="quest-list-entry" data-action="quest-select"
              data-id="${quest}" aria-pressed="${quest===id}"><strong>${quest==='tutorial'?tutorial.name:recoveryQuests[quest].name}</strong>
              <small>${statusLabels[questStatus(profile.quests,quest,relays)]}</small></button></li>`).join('')}</ul>`
            :`<p>暂无${titles[group]}</p>`}</div>
        </div>`;
      }).join('')}</nav>
      <section class="quest-detail" aria-labelledby="quest-detail-title">
        <header><h2 id="quest-detail-title">${title}</h2><span>${statusLabels[progress]}</span></header>
        ${id==='tutorial'?tutorialDetail(profile):recoveryDetail(profile,id,progress,relays)}
        ${progress==='ready'?`<div class="quest-actions"><button type="button" class="primary" data-action="quest-complete" data-id="${id}">完成任务</button></div>`:''}
      </section>
    </div>
  </section>`;
}
