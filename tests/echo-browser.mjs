import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH ??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null}});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const output='art/previews';
await mkdir(output,{recursive:true});
const url=`http://127.0.0.1:${server.httpServer.address().port}`;
try {
  const page=await browser.newPage({viewport:{width:1400,height:820}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const capture=name=>page.screenshot({path:`${output}/echo-${name}.png`});

  // Use the same meshes as the raid in a clean four-view inspection panel.
  await page.goto(url+'/art/icon.html?id=k9');
  await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js');
    const {EchoModels,EchoRig}=await import('/src/models/echo.ts');
    const models=new EchoModels(),rig=new EchoRig(models),core=models.core();
    const scene=new T.Scene();
    scene.background=new T.Color(0x282632);
    const key=new T.DirectionalLight(0xe8d9ff,2.4);
    key.position.set(3,5,-4);
    const ambient=new T.HemisphereLight(0xe5dcfa,0x6e567f,1.65);
    scene.add(key,ambient);
    const grid=new T.GridHelper(9,32,0x51445b,0x413847);
    scene.add(grid,rig.root,core.root);
    document.body.replaceChildren();
    document.body.style.cssText='display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:12px;box-sizing:border-box;background:#1d1b25;color:#ede8f3;font:18px system-ui';
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    function render(label,x,y,z,half,isCore=false) {
      const width=isCore?640:336,height=isCore?500:448, horizontal=half*width/height;
      const camera=new T.OrthographicCamera(-horizontal,horizontal,half,-half,.01,25);
      camera.position.set(x,y,z);camera.lookAt(0,isCore?.32:.86,0);
      rig.root.visible=!isCore;core.root.visible=isCore;
      renderer.setSize(width,height);renderer.render(scene,camera);
      const figure=document.createElement('figure');figure.style.cssText='margin:0;text-align:center';
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      canvas.getContext('2d').drawImage(renderer.domElement,0,0);
      const caption=document.createElement('figcaption');caption.textContent=label;
      figure.append(canvas,caption);document.body.append(figure);
    }
    rig.pose(0,1,{});
    render('正面',0,1.10,-4,1.01);render('侧面',4,1.10,0,1.01);
    render('背面',0,1.10,4,1.01);render('斜侧面',3,1.68,-4,1.01);
    core.pose(1,true);
    window.renderEchoCore=()=>{document.body.replaceChildren();render('残响核心',2,1.24,-3,.51,true);};
    window.renderEchoDim=()=>{
      document.body.replaceChildren();key.intensity=.35;ambient.intensity=.43;
      scene.background.setHex(0x16151b);render('低照度',2,1.42,-4,.99);
    };
  });
  await page.screenshot({path:`${output}/echo-four-views.png`,clip:{x:0,y:0,width:1400,height:496}});
  await page.evaluate(()=>window.renderEchoCore());
  await page.screenshot({path:`${output}/echo-core.png`,clip:{x:9,y:8,width:648,height:533}});
  await page.evaluate(()=>window.renderEchoDim());
  await page.screenshot({path:`${output}/echo-low-light.png`,clip:{x:8,y:8,width:345,height:482}});

  await page.goto(url+'/?qa');
  await page.evaluate(async()=>{
    const {Raid}=await import('/src/raid.ts');
    const {items}=await import('/src/data.ts');
    const update=Raid.prototype.update;
    Raid.prototype.update=function(dt) {window.echoRaid=this;if (!window.echoFreeze) return update.call(this,dt);};
    window.echoItems=items;
  });
  await page.getByRole('button',{name:'行动简报',exact:true}).click();
  await page.getByRole('button',{name:'开始出击',exact:true}).click();
  await page.waitForFunction(()=>window.echoRaid && document.pointerLockElement);
  await page.evaluate(()=>{
    window.echoFreeze=true;
    const raid=window.echoRaid,unit=raid.enemies.units.find(unit=>unit.kind==='echo');
    for (const other of raid.enemies.units) if (other!==unit) other.model.root.removeFromParent();
    raid.enemies.units.splice(0,raid.enemies.units.length,unit);
    raid.player.kit.gear.armor=undefined;
    Object.assign(raid.player,{x:20,z:80.8,yaw:0,pitch:-.18,feet:0,hp:100});
    Object.assign(unit,{x:20,z:78,yaw:Math.PI,hp:63,state:'patrol',swing:undefined,cooldown:0,alert:0});
    window.echoUnit=unit;
    window.stepEcho=(n)=>{for (let i=0;i<n;i++) raid.enemies.update(1/100,raid.elapsed+i/100,raid.player);};
    raid.enemies.pose(unit,1/60);
  });
  await capture('idle-in-game');
  await page.evaluate(()=>window.stepEcho(17));
  assert.ok(await page.evaluate(()=>window.echoUnit.moved>0));
  await capture('moving-in-game');
  await page.evaluate(()=>{
    const unit=window.echoUnit,raid=window.echoRaid;
    Object.assign(unit,{x:20,z:77.7,yaw:Math.PI,swing:undefined,cooldown:0});
    Object.assign(raid.player,{x:20,z:79,pitch:-.21});
    window.stepEcho(24);
  });
  assert.equal(await page.evaluate(()=>window.echoRaid.player.hp),100);
  await page.evaluate(()=>window.stepEcho(2));
  assert.equal(await page.evaluate(()=>window.echoRaid.player.hp),80);
  await page.evaluate(()=>{
    const player=window.echoRaid.player,unit=window.echoUnit;
    Object.assign(player,{x:22.5,z:78.9,pitch:-.24,yaw:Math.atan2(2.5,78.9-unit.z)});
  });
  await capture('attack-in-game');
  await page.evaluate(()=>{
    const raid=window.echoRaid;
    Object.assign(raid.player,{x:20,z:79,pitch:-.21,yaw:0});
    raid.enemies.damage(window.echoUnit,100,raid.player);
    window.stepEcho(34);
  });
  assert.equal(await page.evaluate(()=>window.echoRaid.caches.filter(cache=>cache.kind==='echo_core').length),0);
  await capture('dissolve-in-game');
  const loot=await page.evaluate(async()=>{
    window.stepEcho(60);
    const raid=window.echoRaid,cores=raid.caches.filter(cache=>cache.kind==='echo_core');
    const [core]=cores;
    const entries=core.entries.map(({key,id})=>[key,id]);
    const grid=(await import('/src/grid-inventory.ts')).gridOf(core.entries);
    const p=raid.player;
    p.pitch=Math.atan2(core.y+Math.max(.23,core.h*.76)-p.eyeY,Math.hypot(core.x-p.x,core.z-p.z));
    p.yaw=Math.atan2(p.x-core.x,p.z-core.z);
    window.echoFreeze=false;
    return {count:cores.length,removed:window.echoUnit.model.root.parent===null,
      entries,dimensions:[grid.columns,grid.rows],valid:entries.every(([,id])=>['odd','occult'].includes(window.echoItems[id].cat))};
  });
  assert.equal(loot.count,1);assert.ok(loot.removed && loot.valid && loot.entries.length);
  assert.deepEqual(loot.dimensions,[3,3]);
  const pressE=()=>page.keyboard.press('e',{delay:100});
  const heading=page.getByRole('heading',{name:'残响核心',exact:true});
  await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('残响核心'));
  await pressE();await heading.waitFor();
  assert.match(await page.locator('[data-search-status]').innerText(),/搜索/);
  await capture('search-in-game');
  await page.waitForFunction(()=>document.querySelector('[data-search-status]')?.textContent==='搜索完毕');
  await page.getByRole('button',{name:'返回现场'}).click();
  await page.waitForFunction(()=>document.pointerLockElement);
  await pressE();await heading.waitFor();
  const contents=()=>page.evaluate(()=>window.echoRaid.caches.find(cache=>cache.kind==='echo_core').entries.map(({key,id})=>[key,id]));
  assert.deepEqual(await contents(),loot.entries);
  await page.getByRole('button',{name:'拾取已识别',exact:true}).click();
  assert.deepEqual(await contents(),[]);
  assert.equal(await page.evaluate(()=>{
    const core=window.echoRaid.caches.find(cache=>cache.kind==='echo_core');
    return Boolean(core?.model.parent) && !core.model.getObjectByName('core-glow').visible;
  }),true);
  assert.deepEqual(errors,[]);
  console.log('Echo: stock render views, hover/chase, contact-timed hit, dissolve, persistent 3×3 core, search and no reroll passed.');
} finally {await browser.close();await server.close();}
