import assert from 'node:assert/strict';
import test from 'node:test';
import { marketConfig, newMarket, quoteSale, readMarket, refreshMarket } from '../src/market-index.ts';
import { insert, sellPrice, stack } from '../src/inventory.ts';
import { decode, newProfile, Saves } from '../src/save.ts';
import { readTimeState, TimeManager } from '../src/game-time.ts';

test('index follows elapsed play time, keeps its saved phase, and skips no rounds',()=>{
  const time=readTimeState(),interval=marketConfig.interval,initial=newMarket(0,7381);
  let now=0;
  const clock=new TimeManager(()=>time,()=>now);
  clock.skipWorldTime(24*3600);
  assert.equal(time.playTime,0);
  now=(interval-1)*1000;
  clock.pause('raid-pause');
  now+=5*interval*1000;
  clock.resume('raid-pause');
  assert.equal(refreshMarket(initial,time.playTime),false);
  assert.equal(initial.index,1000);
  assert.deepEqual(readMarket(JSON.parse(JSON.stringify(initial)),time.playTime),initial);
  const oneAtATime={...initial},caughtUp={...initial};
  for (let i=1;i<=12;i++) assert.equal(refreshMarket(oneAtATime,i*interval),true);
  assert.equal(refreshMarket(caughtUp,12*interval+541),true);
  assert.deepEqual(caughtUp,oneAtATime);
  assert.deepEqual(readMarket(caughtUp,12*interval+541),caughtUp);
  const old=newProfile();
  old.version=27;
  old.time.playTime=5893.75;
  delete old.market;
  const restored=decode(JSON.parse(JSON.stringify(old)));
  assert.equal(restored.market.index,1000);
  assert.equal(restored.market.nextAt,5893.75+interval);
});

test('market stays within bounds and most rounds move 3 to 10 points',()=>{
  const market=newMarket(0,88571);
  let ordinary=0,sum=0;
  for (let i=1;i<=20000;i++) {
    refreshMarket(market,i*marketConfig.interval);
    const change=Math.abs(market.index-market.previous);
    if (change>=3&&change<=10) ordinary++;
    sum+=market.index;
    assert.ok(market.index>=950&&market.index<=1050);
  }
  assert.ok(ordinary/20000>.75);
  assert.ok(Math.abs(sum/20000-1000)<3);
});

test('buyback uses the base per unit and keeps fixed supplies and shelf goods stable',()=>{
  const market={...newMarket(0,1),index:1033};
  const item=stack('life01',3);
  const quote=quoteSale(item,market);
  assert.equal(quote.base,900);
  assert.equal(quote.unit,929);
  assert.equal(quote.total,2787);
  assert.equal(quote.baseTotal,2700);
  assert.notEqual(quote.token,quoteSale(item,{...market,round:2}).token);
  for (const id of ['relay','copper','life04','loot_bottled_water','tool_repair_kit','bandage','ammo_556_m856a1','vest','station_duty_record']) {
    const entry=stack(id);
    const fixed=quoteSale(entry,{...market,index:1050});
    assert.equal(fixed.indexed,false,id);
    assert.equal(fixed.total,sellPrice(entry),id);
  }
});

test('failed sale restores the item, credits, earnings and quest readiness',()=>{
  let stored=null,deny=false;
  const saves=new Saves({getItem:()=>stored,setItem:(_key,value)=>{
    if (deny) throw new Error('write denied');
    stored=value;
  }});
  const profile=saves.profile,entry=stack('life01');
  entry.extracted=true;
  profile.quests.tutorial='sell';
  insert(profile.stash,entry);
  const item=profile.stash.find(row=>row.key===entry.key),credits=profile.credits;
  assert.equal(saves.write(),true);
  const snapshot=stored;
  const quote=quoteSale(item,profile.market);
  deny=true;
  assert.equal(saves.commitMerchantSale(item,quote.total,'viktor'),false);
  assert.equal(profile.credits,credits);
  assert.equal(profile.stats.earnings,0);
  assert.equal(profile.quests.ready,undefined);
  assert.equal(profile.merchantLoyalty.viktor.turnover,0);
  assert.ok(profile.stash.includes(item));
  assert.equal(stored,snapshot);
  deny=false;
  assert.equal(saves.commitMerchantSale(item,quote.total,'viktor'),true);
  assert.equal(profile.credits,credits+quote.total);
  assert.equal(profile.stats.earnings,quote.total);
  assert.deepEqual(profile.merchantLoyalty.viktor,{level:1,rep:0,turnover:quote.total});
  assert.equal(profile.quests.ready,'tutorial');
  assert.equal(profile.stash.includes(item),false);
});
