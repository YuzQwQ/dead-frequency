import { charmMaxDurability, items, merchantBuys, merchantOfferUnitPrice, rarityNames, vendors, weapons } from './data.ts';
import { charmEffectText, charmLifeText } from './charms.ts';
import { isKeyItem, keyMaxUses } from './key-durability.ts';
import type { ItemId, MerchantId, MerchantOffer, WeaponId } from './data.ts';
import { findAvailablePosition, footprint, place } from './grid-inventory.ts';
import type { Inventory } from './grid-inventory.ts';
import { GridInventory } from './grid-inventory-ui.ts';
import { itemIcon } from './icons.ts';
import { isLoaded, sellPrice } from './inventory.ts';
import { isSkin, skins, skinTiers } from './skins.ts';
import type { Stack } from './inventory.ts';
import { brickPurchaseBlock } from './save.ts';
import type { Profile } from './save.ts';
import { ammunition, armorDefinition, armorMaterials, calibers, isAmmo } from './ballistics-data.ts';
import { isInjuryMedicine, medicineStats } from './injury-data.ts';
import { capacityText, healthMedicines, isHealthMedicine } from './health-medicine.ts';
import { armorCondition, armorRepairQuote } from './armor-service.ts';
import { merchantOfferBlock, stockLimit } from './merchant-stock.ts';
import { formatMerchantRep, merchantLoyaltyRequirements } from './merchant-loyalty.ts';
import { recyclerLevel } from './recycler-experience.ts';
import { timeText } from './game-time.ts';
import { secureCaseUpgrade } from './secure-case.ts';
import { marketBanner, marketSalePreview } from './market-ui.ts';
import './merchant-ui.css';

export type MerchantScreen = {id:MerchantId;mode:'buy'|'sell';filter:string;selected?:string};
const portraits=import.meta.glob<string>('../assets/merchants/*.webp',{eager:true,query:'?url',import:'default'});
const number=(value:number)=>value.toLocaleString('zh-CN');
const categories:Partial<Record<(typeof items)[ItemId]['kind'],string>>={
  weapon:'枪械',ammo:'弹药',attachment:'配件',armor:'护甲',helmet:'头盔',headset:'耳机',
  backpack:'背包',rig:'弹挂',medical:'医疗',salvage:'物资',skin:'涂装',container:'收纳',throwable:'投掷物',
  charm:'异常饰品',
};
const portrait=(vendor:(typeof vendors)[number])=>portraits[`../assets/merchants/${vendor.portrait}.webp`];
const button=(label:string,action:string,id='',value='',style='secondary')=>
  `<button type="button" class="${style}" data-action="${action}" data-id="${id}" data-value="${value}">${label}</button>`;

function stockGrid(offers:MerchantOffer[]) {
  const grid:Inventory={inventoryId:'merchant-stock',type:'stash',columns:10,rows:20,items:[]};
  for (const [id,qty] of offers) {
    const entry:Stack={id,qty,key:'offer-'+id};
    /* 钥匙要显示满耐久：货架格子上的耐久条与详情里的「耐久」都读这两个字段 */
    if (isKeyItem(id)) entry.integrity=entry.maxDurability=keyMaxUses[id]!;
    let position=findAvailablePosition(grid,entry);
    if (!position) {
      grid.rows+=footprint(entry).height;
      position=findAvailablePosition(grid,entry);
    }
    if (!position) continue;
    place(grid,entry,position);
    grid.items.push(entry);
  }
  grid.rows=Math.max(5,...grid.items.map(item=>(item.y??0)+footprint(item).height));
  return grid;
}

function offerTile(entry:Stack,unitPrice:number,selected?:string,sold?:string,remaining?:number,locked?:string) {
  const def=items[entry.id],icon=itemIcon(entry.id);
  const quantity=remaining===undefined ? '' : ` · 剩余 ${remaining} ${def.kind==='ammo'?'发':'件'}`;
  return `<button type="button" class="cell r${def.r}${def.kind==='charm'?' charm-frame':''} with-name ${def.kind==='ammo'?'narrow ':''}${icon?'has-icon':''}" data-action="merchant-item"
    data-id="${entry.id}" aria-pressed="${selected===entry.id}" title="${def.name} · ${number(unitPrice*entry.qty)} CR${quantity}${locked?' · '+locked:sold?' · '+sold:''}">
    ${icon?`<img class="cell-img" src="${icon}" alt="" draggable="false">`:`<span class="cell-mark">${def.mark}</span>`}
    <span class="cell-name">${def.short??def.name}</span>${sold?`<i>${sold}</i>`:entry.qty>1?`<i>${entry.qty}</i>`:''}
  </button>`;
}

function loyaltyPanel(profile:Profile,vendorId:MerchantId) {
  const {level,rep,turnover}=profile.merchantLoyalty[vendorId];
  const next=merchantLoyaltyRequirements[vendorId].find(stage=>stage.level===level+1);
  const playerLevel=recyclerLevel(profile.recycler.totalExp).level;
  const row=(label:string,current:number,target:number,format:(value:number)=>string)=>{
    const met=current>=target;
    return `<div class="${met?'met':''}"><dt>${label}</dt><dd>${format(current)} / ${format(target)}${met?'<span aria-label="已满足">✓</span>':''}</dd></div>`;
  };
  return `<section class="merchant-loyalty" aria-labelledby="merchant-loyalty-title">
    <header><h2 id="merchant-loyalty-title">忠诚等级</h2><strong>LL${level}</strong></header>
    ${next?`<p>升至 LL${next.level} 的条件</p><dl>
      ${row('回收员等级',playerLevel,next.playerLevel,value=>'Lv.'+value)}
      ${row('好感度',rep,next.rep,formatMerchantRep)}
      ${row('累计交易额',turnover,next.turnover,number)}
    </dl><small>交易额以 CR 计 · 好感度来自商人任务</small>`:`<p>已达到最高忠诚等级</p><dl>
      <div><dt>好感度</dt><dd>${formatMerchantRep(rep)}</dd></div>
      <div><dt>累计交易额</dt><dd>${number(turnover)} CR</dd></div>
    </dl>`}
  </section>`;
}

export function merchantPage(profile:Profile,state:MerchantScreen|undefined,renderSales:(items:Stack[])=>string) {
  const vendor=vendors.find(entry=>entry.id===state?.id);
  if (!vendor||!state) return `<section class="screen merchant-overview">
    <div class="screen-heading"><div><p class="overline">藏身处</p><h1>商人</h1></div></div>
    <div class="merchant-cards">${vendors.map(entry=>`<button class="merchant-card" type="button" data-action="merchant-open" data-id="${entry.id}">
      <span class="merchant-card-picture"><img src="${portrait(entry)}" alt="">
      <span class="merchant-card-name"><strong>${entry.name}</strong><small>${entry.english}</small><span>${entry.call}</span></span></span>
      <span class="merchant-card-copy">${entry.summary}<span class="merchant-card-link">${entry.id==='elena'?'进入事务所':'进入商店'} →</span></span>
    </button>`).join('')}</div></section>`;

  const buying=state.mode==='buy'&&vendor.offers.length>0;
  const filters=[...new Set(vendor.offers.map(([id])=>items[id].kind))];
  const offers=vendor.offers.filter(([id])=>state.filter==='all'||state.filter===items[id].kind);
  const prices=new Map(offers.map(offer=>[offer[0],merchantOfferUnitPrice(offer)]));
  const stock=stockGrid(buying?offers:[]);
  const sales=buying?[]:profile.stash.filter(entry=>!isLoaded(entry)&&merchantBuys(vendor.id,entry.id));
  const selection=buying
    ? stock.items.find(item=>item.id===state.selected)??stock.items[0]
    : sales.find(item=>item.key===state.selected)??sales[0];
  const def=selection?items[selection.id]:undefined;
  const skin=isSkin(def?.skin) ? skins[def.skin] : undefined;
  const weapon=def?.kind==='weapon'?weapons[selection!.id as WeaponId]:undefined;
  const ammo=selection&&isAmmo(selection.id)?ammunition[selection.id]:undefined;
  const medicine=selection&&isInjuryMedicine(selection.id)?medicineStats(selection.id):undefined;
  const recovery=selection&&isHealthMedicine(selection.id)?healthMedicines[selection.id]:undefined;
  const armor=armorDefinition(selection?.id);
  const condition=selection&&armorCondition(selection);
  const icon=selection&&itemIcon(selection.id);
  const sold=(id:ItemId)=>{
    const skin=items[id].skin;
    return isSkin(skin)&&profile.unlockedSkins.includes(skin);
  };
  const limit=(id:ItemId)=>stockLimit(profile.merchantStock,vendor.id,id);
  const brickStatus=vendor.id==='mara'?brickPurchaseBlock(profile):undefined;
  const offerBlock=(id:ItemId)=>merchantOfferBlock(profile,vendor.id,id);
  const selectionBlock=buying&&selection?offerBlock(selection.id):undefined;
  const lockedBrick=buying&&selection?.id===secureCaseUpgrade.id
    ? brickStatus??(profile.credits<secureCaseUpgrade.price?'信用点不足':undefined) : undefined;
  const saleState=(item:Stack)=>item.id===secureCaseUpgrade.id&&brickStatus ? brickStatus
    : offerBlock(item.id)?'待解锁':sold(item.id)?'已出售':(limit(item.id)?.remaining??Infinity)<item.qty?'待补货':undefined;
  const lockReason=(id:ItemId)=>id===secureCaseUpgrade.id&&brickStatus==='任务未完成'
    ?'完成主线「失联记录」后开放购买':offerBlock(id);
  const selectionLimit=buying&&selection ? limit(selection.id) : undefined;
  const awaitingStock=selectionLimit&&selection&&selectionLimit.remaining<selection.qty;
  const restockAt=profile.merchantStock[vendor.id]?.nextRestockAt;
  const unitPrice=selection?(buying?prices.get(selection.id)!:sellPrice(selection)):0;
  const total=selection?unitPrice*selection.qty:0;
  return `<section class="screen merchant-shop">
    <aside class="merchant-identity">
      ${button('‹ 商人总览','merchant-back')}
      <div class="merchant-card-picture"><img src="${portrait(vendor)}" alt="">
        <span class="merchant-card-name"><strong>${vendor.name}</strong><small>${vendor.english}</small><span>${vendor.call}</span></span>
      </div>
      <blockquote>「${vendor.quote}」</blockquote>
      ${buying&&restockAt!==undefined?`<div class="merchant-restock"><span>下次补货</span><strong data-merchant-countdown>${timeText(Math.ceil(restockAt-profile.time.playTime))}</strong></div>`:''}
      <div class="merchant-modes">${vendor.offers.length?button('商品购买','merchant-mode','buy','',buying?'primary':'secondary'):''}
      ${button('商品出售','merchant-mode','sell','',buying?'secondary':'primary')}</div>
      ${loyaltyPanel(profile,vendor.id)}
    </aside>
    <section class="box merchant-shelves">${buying?'':`<div class="market-banner" data-market-banner>${marketBanner(profile.market,profile.time.playTime)}</div>`}<div class="section-head">
      <h2>${buying?'商品货架':'仓库回收'}</h2><span>${buying?`${offers.length} 种商品`:`${sales.length} 堆可出售物资`}</span>
    </div>
    ${buying?`<div class="merchant-filters">${['all',...filters].map(id=>button(id==='all'?'全部':categories[id as keyof typeof categories]??id,
       'merchant-filter',id,'',state.filter===id?'primary':'secondary')).join('')}</div>
       ${GridInventory(stock,stock.items,item=>offerTile(item,prices.get(item.id)!,selection?.id,saleState(item),limit(item.id)?.remaining,lockReason(item.id)))}`
      : `<p class="merchant-hint">${vendor.id==='viktor'?'回收各类仓库物资。':'仅显示符合该商人回收范围的物资。'}</p>
         <div data-merchant-sale>${renderSales(sales)}</div>` }
    </section>
    <aside class="box merchant-details">${def&&selection?`<h2>${def.name}</h2>
      <div class="merchant-item-preview r${def.r}${def.kind==='charm'?' charm-frame':''}">${icon?`<img src="${icon}" alt="">`:def.mark}</div>
      <p>${def.description}</p>
      ${lockedBrick==='任务未完成'?'<p>完成主线「失联记录」后开放购买。</p>':''}
      ${selectionBlock?`<p>${selectionBlock}</p>`:''}
      <dl><div><dt>${ammo?'弹药等级':'品质'}</dt><dd>${ammo?ammo.tier:rarityNames[def.r]}</dd></div>${def.skin?'<div><dt>解锁方式</dt><dd>永久</dd></div>':`<div><dt>占格</dt><dd>${def.width} × ${def.height}</dd></div><div><dt>本次交易</dt><dd>×${selection.qty}</dd></div>`}
      ${selectionLimit?`<div><dt>本轮剩余 / 限购</dt><dd data-merchant-limit>${selectionLimit.remaining} / ${selectionLimit.maximum} ${ammo?'发':'件'}</dd></div>`:
        buying&&!def.skin?'<div><dt>供货</dt><dd>不限购</dd></div>':''}
      ${ammo?`<div><dt>单发${buying?'售价':'回收价'}</dt><dd>${number(unitPrice)} CR</dd></div>
        <div><dt>口径</dt><dd>${calibers[ammo.caliber].name}</dd></div><div><dt>单弹丸伤害</dt><dd>${ammo.damage}</dd></div>
        <div><dt>穿透值</dt><dd>${ammo.penetration}</dd></div><div><dt>致残率</dt><dd>${Math.round(ammo.injuryChance*100)}%</dd></div>
        <div><dt>总重量</dt><dd>${(def.weight*selection.qty).toFixed(3)} kg</dd></div>`:''}
      ${medicine?`<div><dt>剩余次数</dt><dd>${selection.integrity??medicine.uses} / ${medicine.uses}</dd></div>
        <div><dt>使用时间</dt><dd>${medicine.seconds} 秒</dd></div>`:''}
      ${recovery?`<div><dt>${recovery.singleUse?'单次总回复':'剩余容量'}</dt>
        <dd>${recovery.singleUse?recovery.capacity:capacityText(selection.integrity??recovery.capacity,recovery.capacity)} HP</dd></div>
        <div><dt>启动时间</dt><dd>${recovery.startup} 秒</dd></div>
        <div><dt>回血速度</dt><dd>每 ${recovery.interval} 秒回复 ${recovery.amount} HP</dd></div>`:''}
      ${weapon?`<div><dt>弹药</dt><dd>${items[weapon.ammo].name}</dd></div><div><dt>容量</dt><dd>${weapon.capacity} 发</dd></div>`:''}
      ${def.kind==='charm'?`<div><dt>耐久</dt><dd>${charmMaxDurability} / ${charmMaxDurability} · ${charmLifeText(charmMaxDurability,selection.id)}</dd></div>`:''}
      ${isKeyItem(selection.id)?`<div><dt>耐久</dt><dd>${keyMaxUses[selection.id]} 次开锁</dd></div>`:''}
      ${armor&&condition?`<div><dt>防护等级</dt><dd>Lv.${armor.level}</dd></div><div><dt>材质</dt><dd>${armorMaterials[armor.material].name}</dd></div>
        <div><dt>耐久 / 当前上限</dt><dd>${Number(condition.current.toFixed(2))} / ${Number(condition.maximum.toFixed(2))}</dd></div>`:''}
      ${skin?`<div><dt>涂装档位</dt><dd title="${skinTiers[skin.tier].detail}">${skinTiers[skin.tier].name}</dd></div>
        <div><dt>适用枪械</dt><dd>${items[skin.previewWeapon].name}</dd></div>`:''}</dl>
      ${def.kind==='charm'&&charmEffectText[selection.id]?`<div class="charm-effect"><b>效果</b>${charmEffectText[selection.id]}</div>`:''}
      ${!buying?`<div class="market-sale" data-market-sale="${selection.key}">${marketSalePreview(selection,profile.market)}</div>`:
        sold(selection.id)?'<div class="merchant-total"><strong>已出售</strong></div><button type="button" disabled>已解锁</button>':`
        <div class="merchant-total">售价 <strong>${number(total)} CR</strong></div>
        ${lockedBrick||selectionBlock?`<button type="button" disabled>${lockedBrick??'待解锁'}</button>`
          : awaitingStock?'<button type="button" disabled>等待补货</button>':button(`买入 · ${number(total)} CR`,'buy',selection.id,String(selection.qty),'primary')}`}
      ${vendor.id==='mara'&&!buying&&armorRepairQuote(selection)?button('维修','armor-repair',selection.key):''}
    `:`<h2>物品详情</h2><p>没有可交易的物资。</p>`}</aside>
  </section>`;
}
