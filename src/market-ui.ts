import { timeText } from './game-time.ts';
import { marketConfig, quoteSale } from './market-index.ts';
import type { MarketState } from './market-index.ts';
import type { Stack } from './inventory.ts';
import './market-ui.css';

type MarketQuote=ReturnType<typeof quoteSale>;
const credits=(value:number)=>value.toLocaleString('zh-CN')+' CR';
const signed=(value:number)=>value>0?'+':value<0?'−':'';
const tone=(value:number)=>value>0?'up':value<0?'down':'flat';
const magnitude=(difference:number,base:number)=>(Math.abs(difference)*100/base).toFixed(1)+'%';
const percentage=(difference:number,base:number)=>signed(difference)+magnitude(difference,base);

function priceText(quote:MarketQuote) {
  const change=quote.unit-quote.base;
  return credits(quote.unit)+(quote.indexed
    ? ` <span data-market-tone="${tone(change)}">(${percentage(change,quote.base)})</span>`:'');
}

export function marketCountdown(market:MarketState,playTime:number) {
  return timeText(Math.ceil(market.nextAt-playTime));
}

export function marketBanner(market:MarketState,playTime:number) {
  const delta=market.index-marketConfig.base;
  const direction=delta>0?'高于基准':delta<0?'低于基准':'持平基准';
  const previous=market.previous;
  const trend=previous===null?'暂无':percentage(market.index-previous,previous);
  return `<div class="market-banner-title"><span>环礁湾回收指数</span><strong data-market-tone="${tone(delta)}">${market.index}</strong></div>
    <div class="market-indicators"><span>较上轮 <b data-market-tone="${tone(previous===null?0:market.index-previous)}">${trend}</b></span>
    <span data-market-tone="${tone(delta)}">${direction} ${magnitude(delta,marketConfig.base)}</span>
    <span>下次报价 <b data-market-countdown>${marketCountdown(market,playTime)}</b></span></div>`;
}

export function itemMarketQuote(entry:Stack,market:MarketState) {
  const quote=quoteSale(entry,market);
  return `<dt>${quote.indexed?'本轮回收价':'基准回收价'}</dt><dd>${priceText(quote)}
    ${quote.indexed?`<small class="market-basis">基准 ${credits(quote.base)}</small>`:''}</dd>`;
}

export function marketSalePreview(entry:Stack,market:MarketState) {
  const quote=quoteSale(entry,market);
  const delta=quote.total-quote.baseTotal;
  return `${quote.indexed?`<div class="market-sale-detail">
      <div><span>本轮单价</span><strong>${priceText(quote)}</strong></div>
      <div><span>基准单价</span><strong>${credits(quote.base)}</strong></div>
      <div><span>与基准总额相比</span><strong data-market-tone="${tone(delta)}">${signed(delta)}${credits(Math.abs(delta))}</strong></div>
    </div>`:''}
    <div class="merchant-total">回收价 <strong>${credits(quote.total)}</strong></div>
    <button type="button" class="primary" data-action="sell" data-id="${entry.key}" data-value="${quote.token}">出售 · +${credits(quote.total)}</button>`;
}
