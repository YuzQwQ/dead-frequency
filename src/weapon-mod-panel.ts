import { items, rarityNames } from './data.ts';
import type { ItemId, WeaponId } from './data.ts';
import { InventoryPreview } from './inventory-preview.ts';
import type { Profile } from './save.ts';
import { itemIcon } from './icons.ts';
import { acceptsMod, attachmentIds, effectiveWeapon, modSlotNames, weaponSlots } from './weapon-stats.ts';
import type { ActiveModSlot } from './weapon-stats.ts';
import { attachmentOffer, canCustomizeWeapon, modifyWeapon } from './weapon-mods.ts';
import type { ModSelection } from './weapon-mods.ts';
import { hasWeaponSkins, isSkin, skins, skinTiers, supportsSkin } from './skins.ts';
import type { SkinId } from './skins.ts';
import { merchantOfferBlock, reserveMerchantStock, stockLimit } from './merchant-stock.ts';
import type { MerchantTrade } from './merchant-loyalty.ts';
import './weapon-mod-panel.css';

export class WeaponModPanel {
  private readonly dialog=document.createElement('dialog');
  private readonly checkout=document.createElement('dialog');
  private readonly preview=new InventoryPreview('workbench');
  private profile?:Profile;
  private quote?:Extract<ReturnType<typeof modifyWeapon>,{ok:true}>;
  private key='';
  private slot:ActiveModSlot='optic';
  private pending:ModSelection={};
  private pendingFinish?:SkinId|'';

  constructor(private save:(purchases:readonly MerchantTrade[])=>string|undefined,private changed:()=>void) {
    this.dialog.className='weapon-mod-dialog';
    this.dialog.setAttribute('aria-labelledby','weapon-mod-title');
    this.dialog.innerHTML=`<header><h2 id="weapon-mod-title"></h2><button type="button" data-mod-close aria-label="关闭改装">关闭</button></header>
      <div class="weapon-mod-layout">
        <section><h3>枪械属性</h3><dl data-mod-stats></dl></section>
        <section><div class="weapon-mod-preview" aria-label="枪械预览"></div><button type="button" data-mod-reset>恢复视角</button></section>
        <section data-mod-attachments><nav data-mod-slots aria-label="改装槽位"></nav><div data-mod-choices></div></section>
      </div>
      <section class="weapon-mod-finishes" data-mod-finishes hidden></section>
      <footer><span role="status" data-mod-status></span><button type="button" data-mod-close>取消</button>
        <button type="button" class="primary" data-mod-apply>应用</button></footer>`;
    document.body.append(this.dialog);
    this.checkout.className='weapon-mod-dialog weapon-mod-checkout';
    this.checkout.setAttribute('aria-labelledby','weapon-mod-checkout-title');
    this.checkout.innerHTML=`<header><h2 id="weapon-mod-checkout-title">购买配件</h2></header>
      <ul data-checkout-items></ul><p data-checkout-total></p><p data-checkout-error role="status"></p>
      <footer><button type="button" data-checkout-cancel>返回改装</button>
      <button type="button" class="primary" data-checkout-confirm>确认结算并安装</button></footer>`;
    document.body.append(this.checkout);
    this.checkout.querySelector('[data-checkout-cancel]')!.addEventListener('click',()=>this.checkout.close());
    this.checkout.querySelector('[data-checkout-confirm]')!.addEventListener('click',()=>this.apply(true));
    this.checkout.addEventListener('close',()=>{this.quote=undefined;});
    this.dialog.addEventListener('click',event=>{
      const button=(event.target as Element).closest('button');
      if (!button) return;
      if (button.hasAttribute('data-mod-close')) this.dialog.close();
      else if (button.hasAttribute('data-mod-reset')) this.preview.resetView();
      else if (button.hasAttribute('data-mod-apply')) this.apply();
      else if (button.dataset.modFinish!==undefined) {
        const finish=button.dataset.modFinish;
        if (finish!==''&&(!isSkin(finish)||!this.availableFinishes.includes(finish))) return;
        this.pendingFinish=(this.base?.finish??'')===finish?undefined:finish;
        this.refresh();
      }
      else if (button.dataset.modSlot) {
        this.slot=button.dataset.modSlot as ActiveModSlot;this.refresh();
      } else if (button.dataset.modPart!==undefined) {
        const current=this.base?.attachments?.[this.slot]?.id??'';
        if (button.dataset.modPart===current) delete this.pending[this.slot];
        else this.pending[this.slot]=button.dataset.modPart ? {id:button.dataset.modPart as ItemId} : '';
        if (this.slot==='handguard' && !button.dataset.modPart) delete this.pending.foregrip;
        this.refresh();
      }
    });
    this.dialog.addEventListener('close',()=>{this.pending={};this.pendingFinish=undefined;this.preview.show();});
  }

  private get stash() {return this.profile!.stash;}
  private get base() {return this.stash.find(item=>item.key===this.key);}
  private get availableFinishes() {return this.profile!.unlockedSkins.filter(id=>supportsSkin(id,this.base?.id));}

  private lockedPurchase(quote:NonNullable<WeaponModPanel['quote']>) {
    return quote.purchases.map(({id,vendorId})=>merchantOfferBlock(this.profile!,vendorId,id)).find(Boolean);
  }

  show(profile:Profile,key:string) {
    this.profile=profile;this.key=key;this.pending={};this.pendingFinish=undefined;this.slot='optic';
    const base=this.base;
    if (!base || !canCustomizeWeapon(base.id)) return;
    const finishOnly=!weaponSlots(base.id).length;
    this.dialog.classList.toggle('finish-only',finishOnly);
    this.dialog.querySelector<HTMLElement>('[data-mod-attachments]')!.hidden=finishOnly;
    this.dialog.querySelector('h2')!.textContent=items[base.id].name+(finishOnly ? ' · 涂装' : ' · 改装');
    this.dialog.showModal();
    this.refresh();this.preview.resetView();
  }

  private refresh() {
    const base=this.base;
    if (!base) {this.dialog.close();return;}
    const result=modifyWeapon(this.stash,this.key,this.pending);
    const finish=this.pendingFinish===undefined?base.finish:this.pendingFinish||undefined;
    const next={...(result.gun??base),finish};
    const slots=weaponSlots(base.id,next.attachments);
    if (!slots.includes(this.slot)) this.slot='handguard';
    const baseStats=effectiveWeapon(base.id as WeaponId,base.attachments),nextStats=effectiveWeapon(base.id as WeaponId,next.attachments);
    const stats=[
      ['垂直后坐力',baseStats.recoil*1000,nextStats.recoil*1000,' mrad',-1,1],
      ['水平后坐力',baseStats.horizontalRecoil*1000,nextStats.horizontalRecoil*1000,' mrad',-1,1],
      ['人体工学',baseStats.ergonomics,nextStats.ergonomics,'',1,0],
      ['开镜时间',baseStats.aimRaiseTime*1000,nextStats.aimRaiseTime*1000,' ms',-1,0],
      ['开镜后稳定时间',baseStats.aimSettleTime*1000,nextStats.aimSettleTime*1000,' ms',-1,0],
      ['瞄准时移速倍率',baseStats.aimMovement,nextStats.aimMovement,'×',1,2],
      ['腰射散布',baseStats.spread*1000,nextStats.spread*1000,' mrad',-1,1],
      ['重量',baseStats.weight,nextStats.weight,' kg',-1,2],
      ['弹匣容量',baseStats.capacity,nextStats.capacity,' 发',1,0],
      ['瞄具倍率',baseStats.zoom,nextStats.zoom,'×',0,2],
      ['射速',60/baseStats.interval,60/nextStats.interval,' RPM',0,0],
      ['换弹时间',baseStats.reload,nextStats.reload,' s',-1,2],
    ] as const;
    this.dialog.querySelector('[data-mod-stats]')!.innerHTML=stats.map(([label,before,after,unit,direction,digits])=>{
      const delta=after-before,changed=Math.abs(delta)>1e-6;
      const effect=direction*delta;
      return `<div><dt>${label}</dt><dd class="${effect>0?'better':effect<0?'worse':''}">${before.toFixed(digits)}${unit}
        ${changed ? `→ ${after.toFixed(digits)}${unit} (${delta>0?'+':''}${delta.toFixed(digits)})` : ''}</dd></div>`;
    }).join('');
    this.dialog.querySelector('[data-mod-slots]')!.innerHTML=slots.map(slot=>
      `<button type="button" data-mod-slot="${slot}" aria-pressed="${slot===this.slot}">${modSlotNames[slot]}</button>`).join('');
    const current=base.attachments?.[this.slot],active=next.attachments?.[this.slot]?.id??'';
    const choice=(id:ItemId)=>{
      const def=items[id],icon=itemIcon(id),offer=attachmentOffer(id);
      const required=offer&&merchantOfferBlock(this.profile!,offer.vendorId,id);
      const soldOut=offer&&stockLimit(this.profile!.merchantStock,offer.vendorId,id)?.remaining===0;
      const count=this.stash.reduce((sum,part)=>sum+(part.id===id ? part.qty : 0),0);
      const label=current?.id===id ? `已安装${count ? ` · 仓库已拥有 ×${count}` : ''}` : count ? `仓库已拥有 ×${count}`
        : required ? required : soldOut ? '本轮售罄 · 仅可预览'
          : offer ? `${offer.vendor}在售 · ${offer.price.toLocaleString('zh-CN')} CR` : '暂无出售渠道 · 仅可预览';
      return `<button type="button" data-mod-part="${id}" aria-pressed="${active===id}">
        ${icon ? `<img src="${icon}" alt="">` : ''}<span><strong>${def.name}</strong><small>${rarityNames[def.r]} · ${label} · ${def.description}</small></span></button>`;
    };
    this.dialog.querySelector('[data-mod-choices]')!.innerHTML=slots.length ?
      `<button type="button" data-mod-part="" aria-pressed="${active===''}">${this.slot==='foregrip'?'不安装前握把':'使用原厂部件'}</button>
      ${attachmentIds.filter(id=>acceptsMod(base.id,this.slot,id,next.attachments)).map(choice).join('')}` : '';
    const finishes=this.dialog.querySelector<HTMLElement>('[data-mod-finishes]')!;
    const owned=this.availableFinishes;
    finishes.hidden=!hasWeaponSkins(base.id);
    finishes.innerHTML=finishes.hidden?'':`<h3>已拥有的涂装</h3><div>${(['',...owned] as const).map(id=>{
      const skin=id ? skins[id] : undefined;
      const tier=skin && skinTiers[skin.tier];
      return `<button type="button" data-mod-finish="${id}" aria-pressed="${(finish??'')===id}"${tier ? ` title="${tier.detail}"` : ''}>
        ${skin?.name ?? '原厂外观'}${tier ? ` <small>${tier.name}</small>` : ''}</button>`;
    }).join('')}</div>`;
    const detach=base.attachments?.foregrip && this.pending.handguard==='' && !next.attachments?.foregrip;
    const required=result.ok&&this.lockedPurchase(result);
    this.dialog.querySelector('[data-mod-status]')!.textContent=required||
      (result.ok ? detach?'更换为原厂护木时，前握把也会退回仓库':'' : result.reason);
    this.dialog.querySelector<HTMLButtonElement>('[data-mod-apply]')!.disabled=Boolean(required)||!result.ok||(!Object.keys(this.pending).length&&this.pendingFinish===undefined);
    this.preview.show(this.dialog.querySelector<HTMLElement>('.weapon-mod-preview')!,undefined,next);
  }

  private apply(confirm=false) {
    const profile=this.profile!;
    if (this.pendingFinish&&!this.availableFinishes.includes(this.pendingFinish)) {this.refresh();return;}
    const quote=confirm ? this.quote : modifyWeapon(this.stash,this.key,this.pending);
    if (!quote?.ok) {this.refresh();return;}
    const required=this.lockedPurchase(quote);
    if (required) {
      if (this.checkout.open) this.checkout.close();
      this.refresh();return;
    }
    if (!confirm && quote.purchases.length) {
      this.quote=quote;
      this.checkout.querySelector('[data-checkout-items]')!.innerHTML=quote.purchases.map(({id,price})=>
        `<li><span>${items[id].name} ×1</span><strong>${price.toLocaleString('zh-CN')} CR</strong></li>`).join('');
      this.checkout.querySelector('[data-checkout-total]')!.textContent=
        `合计 ${quote.total.toLocaleString('zh-CN')} CR · 余额 ${profile.credits.toLocaleString('zh-CN')} CR`;
      this.checkout.querySelector('[data-checkout-error]')!.textContent=profile.credits<quote.total ? '信用点不足' : '';
      this.checkout.querySelector<HTMLButtonElement>('[data-checkout-confirm]')!.disabled=profile.credits<quote.total;
      this.checkout.showModal();return;
    }
    const before=this.stash.slice(),balance=profile.credits;
    const result=modifyWeapon(this.stash,this.key,this.pending,true,{credits:balance,purchases:quote.purchases});
    const status=this.checkout.open ? '[data-checkout-error]' : '[data-mod-status]';
    const report=(message:string)=>(this.checkout.open ? this.checkout : this.dialog).querySelector(status)!.textContent=message;
    if (!result.ok) {report(result.reason);return;}
    const reservation=reserveMerchantStock(profile.merchantStock,result.purchases.map(part=>({...part,qty:1})));
    if (!reservation.ok) {
      this.stash.splice(0,this.stash.length,...before);
      report(reservation.reason);
      return;
    }
    if (this.pendingFinish!==undefined) {
      if (this.pendingFinish) result.gun.finish=this.pendingFinish;
      else delete result.gun.finish;
    }
    profile.credits-=result.total;
    const error=this.save(result.purchases);
    if (error) {
      reservation.undo();
      this.stash.splice(0,this.stash.length,...before);
      profile.credits=balance;
      report(error);
      return;
    }
    if (this.checkout.open) this.checkout.close();
    this.dialog.close();this.changed();
  }
}
