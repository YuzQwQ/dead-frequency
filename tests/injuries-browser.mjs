import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false},plugins:[{
  name:'injuries-test-fixture',enforce:'pre',
  transform(source,id) {
    if (id.replaceAll('\\','/').endsWith('/src/raid.ts'))
      return source.replace('    this.render();','    Object.assign(window,{injuryTestRaid:this});\n    this.render();');
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try {
  const page=await browser.newPage({viewport:{width:1280,height:820}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+server.httpServer.address().port+'/?qa');
  await page.evaluate(async()=>{
    const {newProfile,SAVE_KEY}=await import('/src/save.ts');
    const {insert,stack}=await import('/src/inventory.ts');
    const profile=newProfile();
    profile.kit.pockets.forEach(grid=>grid.splice(0));
    insert(profile.kit.pockets[0],stack('med_tourniquet'));
    insert(profile.kit.pockets[1],stack('bandage'));
    profile.kit.quick={'4':profile.kit.pockets[1][0].key};
    profile.kit.gear.backpack=stack('packSmall');
    const bag=profile.kit.gear.backpack.contents[0];
    insert(bag,stack('med_combat_analgesic'));
    insert(bag,stack('med_trauma_kit'));
    localStorage.setItem(SAVE_KEY,JSON.stringify(profile));
  });
  await page.reload();
  await page.getByRole('button',{name:'商人',exact:true}).click();
  await page.getByRole('button',{name:/林岑/}).click();
  for (const id of ['med_bandage','med_tourniquet','med_splint','med_polymer_splint','med_surgery_kit',
    'med_trauma_kit','med_painkillers','med_combat_analgesic','medkit_blue','medkit_purple']) {
    const image=page.locator(`.merchant-shelves [data-id="${id}"] img`);
    await image.evaluate(node=>node.decode());
  }
  for (const [id,capacity,startup,rate,price] of [
    ['medkit_blue',90,'1.15','每 0.6 秒回复 12 HP','8,500'],
    ['medkit_purple',120,'0.75','每 0.5 秒回复 15 HP','16,000'],
  ]) {
    await page.locator(`.merchant-shelves [data-id="${id}"]`).click();
    const detail=page.locator('.merchant-details');
    const text=await detail.innerText();
    assert.ok(text.includes(`${capacity} / ${capacity} HP`));
    assert.ok(text.includes(startup+' 秒'));
    assert.ok(text.includes(rate));
    await detail.getByRole('button',{name:`买入 · ${price} CR`,exact:true}).waitFor();
  }
  await page.getByRole('button',{name:'行动简报',exact:true}).click();
  await page.locator('[data-action="deploy"]').click();
  await page.waitForFunction(()=>window.injuryTestRaid && (document.pointerLockElement || !document.querySelector('.pointer-prompt')?.hidden));
  const resume=page.locator('[data-action="restore-pointer"]');
  if (await resume.isVisible()) await resume.click({timeout:1500}).catch(()=>{});
  await page.waitForFunction(()=>document.pointerLockElement);
  const hud=page.locator('.hud');
  assert.equal(await hud.locator('[data-injury-strip]').isHidden(),true);
  await page.evaluate(async()=>{
    const raid=window.injuryTestRaid;
    raid.enemies.update=()=>{};
    const {resolveBallistic}=await import('/src/ballistics.ts');
    const shot=resolveBallistic('ammo_919_rip','chest',raid.player.hp);
    const random=Math.random;
    let rolls=0;
    try {
      Math.random=()=>rolls++===0?0:.95;
      raid.hurt(shot.healthDamage,'测试','body',shot);
    } finally {
      Math.random=random;
    }
    raid.player.injuries.add('bleeding');
    raid.player.injuries.add('fracture');
  });
  await hud.locator('[data-injury="severe"]').waitFor();
  assert.match(await hud.locator('.health-line strong').innerText(),/\/ 80$/);
  if (process.env.INJURY_SCREENSHOT) {
    await mkdir('.tmp/injury-preview',{recursive:true});
    await page.screenshot({path:'.tmp/injury-preview/hud.png'});
  }
  await page.keyboard.press('Tab');
  const equipment=page.locator('[data-equipment-medical]');
  const active=(id)=>equipment.locator(`button[data-injury="${id}"]`);
  await active('bleeding').waitFor();
  assert.match(await active('fracture').getAttribute('title'),/移动速度 −25%/);
  const use=async(kind,name)=>{
    await active(kind).click({button:'right'});
    const row=page.locator('.ctx-row').filter({hasText:name});
    await row.click();
    await equipment.locator('[data-treatment-status]').waitFor();
  };
  await use('bleeding','快速止血带');
  await equipment.getByRole('button',{name:'取消（X）'}).click();
  assert.equal(await equipment.locator('[data-treatment-status]').isHidden(),true);
  assert.equal(await active('bleeding').isVisible(),true);
  const uses=()=>page.evaluate(()=>window.injuryTestRaid.player.kit.pockets[0].find(e=>e.id==='med_tourniquet').integrity);
  assert.equal(await uses(),2);
  await use('bleeding','快速止血带');
  await active('bleeding').waitFor({state:'hidden'});
  assert.equal(await uses(),1);
  await use('fracture','战斗镇痛注射剂');
  await page.waitForFunction(()=>document.querySelector('button[data-injury="severe"]')?.classList.contains('injury-suppressed'));
  assert.match(await active('fracture').innerText(),/镇痛/);
  assert.match(await equipment.locator('[data-medical-hp]').innerText(),/\/ 80$/);
  await page.evaluate(()=>window.injuryTestRaid.player.injuries.add('bleeding'));
  await use('severe','综合创伤处理套件');
  await active('severe').waitFor({state:'hidden',timeout:20000});
  assert.equal(await active('bleeding').isHidden(),true);
  assert.equal(await active('fracture').isVisible(),true);
  assert.match(await equipment.locator('[data-medical-hp]').innerText(),/\/ 100$/);
  await page.evaluate(()=>{
    const raid=window.injuryTestRaid,p=raid.player,bandage=p.kit.pockets[1][0];
    p.hp=75;
    p.injuries.add('severe');
    if (!raid.heal()) throw Error('Quick treatment failed');
    raid.updateTreatment(1);
    if (p.hp!==75||!p.kit.pockets[1].includes(bandage)) throw Error('Preparation applied healing');
    raid.cancelTreatment();
    if (!raid.heal()) throw Error('Could not reuse unopened dressing');
    raid.updateTreatment(1.8);
    if (p.hp!==80||p.kit.pockets[1].includes(bandage)||!p.injuries.has('severe'))
      throw Error('Dressing did not respect the injured health cap or consume once');
  });
  const tourniquet=page.locator('#raid-panel .cell[title="快速止血带"]');
  await tourniquet.click({button:'right'});
  await page.locator('.ctx-row').filter({hasText:/^查看详情$/}).click();
  const details=page.locator('dialog.gear-detail');
  await details.locator('.inspection-preview canvas').waitFor();
  await details.locator('[data-close]').click();
  await tourniquet.click({button:'right'});
  await page.locator('.ctx-row').filter({hasText:/^丢弃$/}).click();
  await page.waitForFunction(()=>window.injuryTestRaid.caches.some(cache=>{
    const entry=cache.entries.find(row=>row.id==='med_tourniquet');
    return cache.kind==='drop'&&entry&&cache.model.children.some(child=>child.userData.dropKey===entry.key&&child.children.length>0);
  }));
  if (process.env.INJURY_SCREENSHOT) await page.screenshot({path:'.tmp/injury-preview/inventory.png'});
  assert.deepEqual(errors,[]);
  console.log('Injuries browser: treatment, medical shop icons, 3D inspection, and world drop model passed.');
} finally {
  await browser.close();
  await server.close();
}
