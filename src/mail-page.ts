import { items } from './data.ts';
import { itemIcon } from './icons.ts';
import { planMailClaim } from './mail.ts';
import type { Profile } from './save.ts';
import './mail-page.css';

const esc=(text:string)=>text.replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]!));

export function mailPage(profile:Profile,selected?:string) {
  const {mailbox,stash}=profile;
  const message=mailbox.find(entry=>entry.id===selected)??mailbox.find(entry=>!entry.claimed)??mailbox[0];
  if (!message) return '<section class="mail-page"><h1>邮件</h1><p>收件箱暂无邮件。</p></section>';
  const pending=!message.claimed;
  const fits=pending&&Boolean(planMailClaim(stash,message.attachments));

  return `<section class="mail-page" aria-labelledby="mail-title">
    <h1 id="mail-title">邮件</h1>
    <div class="mail-layout">
      <section class="mail-list" aria-labelledby="mail-list-title">
        <h2 id="mail-list-title">收件箱</h2>
        <ul>${mailbox.map(entry=>`<li>
          <button type="button" data-action="mail-open" data-id="${esc(entry.id)}" aria-pressed="${entry===message}">
            <span>${esc(entry.sender)}</span><strong>${esc(entry.title)}</strong>
            <small class="${entry.claimed?'':'mail-pending'}">${entry.claimed?'已领取':'待领取'}</small>
          </button>
        </li>`).join('')}</ul>
      </section>
      <section class="mail-message" aria-labelledby="mail-message-title">
        <header><p>${esc(message.sender)}</p><h2 id="mail-message-title">${esc(message.title)}</h2></header>
        ${message.body?`<p class="mail-body">${esc(message.body)}</p>`:''}
        ${pending?`<h3>附件</h3>
          <ul class="mail-attachments">
            ${message.credits?`<li><span class="mail-icon">CR</span><span>信用点</span><strong>${message.credits.toLocaleString('zh-CN')} CR</strong></li>`:''}
            ${message.attachments.map(entry=>{
              const icon=itemIcon(entry.id),def=items[entry.id];
              return `<li><span class="mail-icon">${icon?`<img src="${icon}" alt="">`:esc(def.mark)}</span>
                <span>${esc(def.name)}</span><strong>× ${entry.qty}</strong></li>`;
            }).join('')}
          </ul>
          <div class="mail-actions">
            <button type="button" class="primary" data-action="mail-claim" data-id="${esc(message.id)}" ${fits?'':'disabled aria-describedby="mail-full"'}>领取附件</button>
            ${fits?'':'<button type="button" class="secondary" data-action="tab" data-id="stash">前往仓库</button>'}
          </div>
          ${fits?'':'<p id="mail-full">仓库空间不足，腾出空间后即可领取。附件会保留在邮件中。</p>'}`
          : '<p class="mail-collected">附件已领取。</p>'}
      </section>
    </div>
  </section>`;
}
