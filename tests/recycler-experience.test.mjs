import assert from 'node:assert/strict';
import test from 'node:test';
import { checkRecyclerLevel, grantExperience, questExperience, RaidExperience, readRecyclerProgress,
  recyclerLevel, recyclerLevelThresholds, settleRaidExperience } from '../src/recycler-experience.ts';
import { decode, newProfile, Saves } from '../src/save.ts';
import { merchantLoyaltyRequirements } from '../src/merchant-loyalty.ts';
import { merchantOfferBlock, merchantUnlockReasons, readMerchantStock, refreshMerchantStock, reserveMerchantStock, stockLimit } from '../src/merchant-stock.ts';

const result=(outcome,experience)=>({outcome,experience,elapsed:80,kills:1,searched:1,found:0,haul:0,lost:0});

test('career levels span 1–60, keep remainder and retain total EXP at the cap',()=>{
  assert.equal(recyclerLevelThresholds.length,60);
  assert.deepEqual([1,10,20,30,40,50,60].map(level=>recyclerLevelThresholds[level-1]),
    [0,5375,24100,65050,137125,249325,410675]);
  const progress=readRecyclerProgress(undefined);
  assert.equal(recyclerLevel(progress.totalExp).level,1);
  grantExperience(progress,5480);
  assert.equal(recyclerLevel(progress.totalExp).level,10);
  assert.equal(recyclerLevel(progress.totalExp).earned,105);
  assert.deepEqual(checkRecyclerLevel(progress.totalExp,11),{ok:false,current:10,required:11,reason:'需要 Lv.11，当前 Lv.10'});
  grantExperience(progress,500000);
  assert.equal(progress.totalExp,505480);
  assert.equal(recyclerLevel(progress.totalExp).level,60);
  assert.equal(recyclerLevel(progress.totalExp).required,undefined);
  assert.equal(recyclerLevel(progress.totalExp).rank[0],'VI');
});

test('one expedition can cross maps, distinct sources count once and only an escape adds survival EXP',()=>{
  const raid=new RaidExperience(),firstEnemy={},firstCache={};
  raid.kill(firstEnemy,'sector07','scav');
  raid.kill(firstEnemy,'sector07','scav');
  raid.search(firstCache,'sector07','supply');
  raid.search(firstCache,'sector07','supply');
  raid.search({},'coastal_highway','drop');
  raid.kill({},'coastal_highway','salvager');
  raid.search({},'supermarket','drawer');
  assert.deepEqual(raid.report('coastal_highway','dead').breakdown,
    {combat:193,search:27,exploration:0,survival:0,other:0});
  const success=raid.report('coastal_highway','escaped');
  assert.equal(success.breakdown.survival,286);
  const progress=readRecyclerProgress(undefined);
  const settlement=settleRaidExperience(progress,success,'escaped');
  assert.equal(settlement.rate,120);
  assert.equal(settlement.regular,607);
  assert.equal(settlement.permanent,270);
});

test('raid settlement and discoveries persist once, including on loss and after switching expeditions',()=>{
  let raw=null;
  const storage={getItem:()=>raw,setItem:(_key,value)=>{raw=value;}};
  const saves=new Saves(storage),first=new RaidExperience();
  const kit=saves.deploy({id:first.id,map:'sector07'});
  assert.equal(saves.profile.recycler.totalExp,150);
  first.addEntryDiscovery(150);
  first.kill({},'sector07','scav');
  first.search({},'sector07','supply');
  const lost=result('dead',first.report('sector07','dead'));
  saves.finish(lost,kit);
  assert.equal(lost.experienceSettlement.gained,186);
  assert.equal(lost.experienceSettlement.permanent,150);
  assert.equal(saves.profile.recycler.totalExp,186);
  saves.finish(lost,kit);
  assert.equal(saves.profile.recycler.totalExp,186);

  const restored=new Saves(storage),second=new RaidExperience();
  const next=restored.deploy({id:second.id,map:'sector07'});
  assert.equal(restored.profile.recycler.totalExp,186);
  restored.finish(lost,kit);
  assert.equal(restored.profile.active,true);
  assert.equal(restored.profile.recycler.totalExp,186);
  const escaped=result('escaped',second.report('sector07','escaped'));
  restored.finish(escaped,next);
  assert.equal(escaped.experienceSettlement.permanent,230);
  assert.deepEqual(restored.profile.recycler.discoveries,['visit:sector07','escape:sector07']);
  const third=new RaidExperience(),repeated=restored.deploy({id:third.id,map:'sector07'});
  const secondEscape=result('escaped',third.report('sector07','escaped'));
  restored.finish(secondEscape,repeated);
  assert.equal(secondEscape.experienceSettlement.permanent,0);
  const fourth=new RaidExperience(),withdrawn=restored.deploy({id:fourth.id,map:'sector07'});
  fourth.kill({},'sector07','salvager');
  const abandoned=result('abandoned',fourth.report('sector07','abandoned'));
  restored.finish(abandoned,withdrawn);
  assert.equal(abandoned.experienceSettlement.gained,0);
});

test('interrupted raids keep first discoveries and old saves start at level one',()=>{
  const old=newProfile();old.version=29;delete old.recycler;
  old.stats.kills=400;
  assert.equal(decode(old).recycler.totalExp,0);
  let raw=null;
  const storage={getItem:()=>raw,setItem:(_key,value)=>{raw=value;}};
  const saves=new Saves(storage),raid=new RaidExperience();
  saves.deploy({id:raid.id,map:'supermarket'});
  raid.kill({},'supermarket','salvager');
  const reopened=new Saves(storage);
  assert.equal(reopened.profile.active,false);
  assert.equal(reopened.profile.activeExpedition,undefined);
  assert.equal(reopened.profile.recycler.totalExp,100);
});

test('quest EXP is awarded once with quest completion and rolls back on a failed mail save',()=>{
  let raw=null,deny=false;
  const saves=new Saves({getItem:()=>raw,setItem:(_key,value)=>{
    if (deny) throw new Error('write denied');
    raw=value;
  }});
  saves.profile.quests={tutorial:'sell',recovery:'survey',ready:'tutorial'};
  assert.equal(saves.write(),true);
  deny=true;
  assert.ok(saves.completeQuest('tutorial'));
  assert.equal(saves.profile.recycler.totalExp,0);
  assert.equal(saves.profile.quests.ready,'tutorial');
  assert.equal(saves.profile.mailbox.length,0);
  deny=false;
  assert.equal(saves.completeQuest('tutorial'),undefined);
  assert.equal(saves.profile.recycler.totalExp,questExperience.tutorial);
  assert.ok(saves.completeQuest('tutorial'));
  assert.equal(saves.profile.recycler.totalExp,questExperience.tutorial);
});

test('merchant loyalty initializes old profiles and rechecks all three thresholds when a player levels up',()=>{
  const old=newProfile();old.version=30;delete old.merchantLoyalty;
  const legacy=decode(old);
  assert.equal(Object.keys(legacy.merchantLoyalty).length,5);
  assert.ok(Object.values(legacy.merchantLoyalty).every(row=>row.level===1&&row.rep===0&&row.turnover===0));
  let raw=null;
  const saves=new Saves({getItem:()=>raw,setItem:(_key,value)=>{raw=value;}});
  const profile=saves.profile,target=merchantLoyaltyRequirements.mara[0];
  profile.recycler.totalExp=recyclerLevelThresholds[target.playerLevel-1]-1;
  const draft={id:'test-loyalty',sender:'玛拉',title:'任务测试',body:'',credits:1,attachments:[]};
  assert.ok(saves.writeMerchantPurchase([{vendorId:'mara',price:target.turnover-1},{vendorId:'lin',price:650}]));
  assert.equal(saves.deliverMail(draft,{vendorId:'mara',rep:target.rep}),undefined);
  assert.ok(saves.writeMerchantPurchase([{vendorId:'mara',price:1}]));
  assert.equal(profile.merchantLoyalty.mara.level,1);
  grantExperience(profile.recycler,1);
  assert.ok(saves.write());
  assert.deepEqual(profile.merchantLoyalty.mara,{level:2,rep:20,turnover:80_000});
  assert.deepEqual(profile.merchantLoyalty.lin,{level:1,rep:0,turnover:650});
  assert.deepEqual(decode(JSON.parse(raw)).merchantLoyalty,profile.merchantLoyalty);
});

test('merchant REP and turnover roll back on failed writes, and quest REP cannot be awarded twice',()=>{
  let raw=null,deny=false;
  const saves=new Saves({getItem:()=>raw,setItem:(_key,value)=>{
    if (deny) throw new Error('write denied');
    raw=value;
  }});
  const standing=()=>saves.profile.merchantLoyalty.edgar;
  const draft={id:'test-rep',sender:'埃德加',title:'任务测试',body:'',credits:1,attachments:[]};
  const reward={vendorId:'edgar',rep:120};
  saves.profile.recycler.totalExp=recyclerLevelThresholds[44];
  assert.ok(saves.writeMerchantPurchase([{vendorId:'edgar',price:3_000_000}]));
  deny=true;
  assert.equal(saves.writeMerchantPurchase([{vendorId:'edgar',price:100}]),false);
  assert.ok(saves.deliverMail(draft,reward));
  assert.deepEqual(standing(),{level:1,rep:0,turnover:3_000_000});
  assert.equal(saves.profile.mailbox.length,0);
  deny=false;
  assert.equal(saves.deliverMail(draft,reward),undefined);
  assert.match(saves.deliverMail(draft,reward),/已寄送/);
  assert.equal(saves.claimMail(draft.id),undefined);
  assert.deepEqual(standing(),{level:5,rep:120,turnover:3_000_000});
  assert.equal(saves.deliverMail({...draft,id:'test-rep-extra'},{vendorId:'edgar',rep:2}),undefined);
  assert.equal(standing().rep,122);
});

test('merchant offer conditions combine and loyalty stock applies at the next restock',()=>{
  const profile=newProfile();
  const unlock={loyalty:2,playerLevel:10,quest:'survey'};
  assert.deepEqual(merchantUnlockReasons(profile,'lin',unlock),['商人忠诚等级 LL2','回收员 Lv.10','完成主线「后勤区盘点」']);
  assert.match(merchantOfferBlock(profile,'edgar','fal'),/后勤区盘点/);
  profile.quests={tutorial:'complete',recovery:'relays'};
  assert.equal(merchantOfferBlock(profile,'edgar','fal'),undefined);
  profile.recycler.totalExp=recyclerLevelThresholds[9];
  profile.merchantLoyalty.lin.level=2;
  assert.deepEqual(merchantUnlockReasons(profile,'lin',unlock),[]);
  const stock=profile.merchantStock;
  assert.ok(reserveMerchantStock(stock,[{vendorId:'lin',id:'medkit_blue',qty:1}]).ok);
  assert.equal(refreshMerchantStock(stock,1199,profile.merchantLoyalty),false);
  assert.deepEqual(stockLimit(stock,'lin','medkit_blue'),{maximum:1,remaining:0});
  assert.ok(refreshMerchantStock(stock,1200,profile.merchantLoyalty));
  assert.ok(reserveMerchantStock(stock,[{vendorId:'lin',id:'medkit_blue',qty:1}]).ok);
  assert.deepEqual(stockLimit(readMerchantStock(JSON.parse(JSON.stringify(stock)),1200),'lin','medkit_blue'),{maximum:2,remaining:1});
});
