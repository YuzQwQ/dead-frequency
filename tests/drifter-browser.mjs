import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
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
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const capture=name=>page.screenshot({path:`${output}/drifter-${name}.png`});
  await page.goto(url+'/art/icon.html?id=k9');
  await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js');
    const {DrifterModels,DrifterRig}=await import('/src/models/drifter.ts');
    const models=new DrifterModels(),rig=new DrifterRig(models),scene=new T.Scene();
    scene.background=new T.Color(0x2b2733);
    const key=new T.DirectionalLight(0xe7d8ff,2.2);key.position.set(4,4,-3);
    scene.add(key,new T.HemisphereLight(0xe2dcf5,0x675677,1.6),rig.root,new T.GridHelper(8,26,0x4c4156,0x413746));
    rig.pose(.45,0,{});
    document.body.replaceChildren();
    document.body.style.cssText='display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:12px;box-sizing:border-box;background:#1d1923;color:#eee9f2;font:18px system-ui';
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(336,420);
    for (const [label,x,y,z] of [['正面',0,1.39,-4],['侧面',4,1.39,0],['背面',0,1.39,4],['斜侧面',3,2.19,-4]]) {
      const camera=new T.OrthographicCamera(-.86,.86,1.075,-1.075,.01,20);
      camera.position.set(x,y,z);camera.lookAt(0,1.02,0);renderer.render(scene,camera);
      const figure=document.createElement('figure');figure.style.cssText='margin:0;text-align:center';
      const canvas=document.createElement('canvas');canvas.width=336;canvas.height=420;canvas.getContext('2d').drawImage(renderer.domElement,0,0);
      const caption=document.createElement('figcaption');caption.textContent=label;figure.append(canvas,caption);document.body.append(figure);
    }
    rig.dispose();models.dispose();renderer.dispose();
  });
  await page.screenshot({path:`${output}/drifter-four-views.png`,clip:{x:0,y:0,width:1400,height:464}});
  if (process.argv.includes('--motion')) {
    const clip=await page.evaluate(async()=>{
      const T=await import('/node_modules/three/build/three.module.js');
      const {DrifterModels,DrifterRig}=await import('/src/models/drifter.ts');
      const {DrifterBolts}=await import('/src/drifter-bolts.ts');
      const {Collision}=await import('/src/collision.ts');
      const {EchoModels}=await import('/src/models/echo.ts');
      const models=new DrifterModels(),rig=new DrifterRig(models),echo=new EchoModels(),remains=echo.core();
      const scene=new T.Scene(),shotGroup=new T.Group();scene.background=new T.Color(0x282431);
      const light=new T.DirectionalLight(0xe8d9ff,2.1);light.position.set(-3,4,-5);
      scene.add(light,new T.HemisphereLight(0xe6dff7,0x675977,1.55),new T.GridHelper(8,22,0x51435b,0x3c3347),rig.root,shotGroup,remains.root);
      const wall={x:1.85,y:0,z:0,w:.16,d:1.35,h:1.65,surface:'concrete'};
      const plate=new T.Mesh(new T.BoxGeometry(wall.w,wall.h,wall.d),new T.MeshStandardMaterial({color:0x524b5c}));
      plate.position.set(wall.x,wall.h/2,wall.z);scene.add(plate);
      const spark=new T.Mesh(models.core,models.energy);scene.add(spark);spark.visible=false;
      let impact=0;
      const bolts=new DrifterBolts(shotGroup,new Collision([wall]),p=>{spark.position.copy(p);impact=.23;});
      const camera=new T.OrthographicCamera(-2.55,2.55,1.43,-1.43,.01,30);
      camera.position.set(3.3,2.5,-6.7);camera.lookAt(.20,.9,0);
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(800,450);
      document.body.replaceChildren(renderer.domElement);
      const stream=renderer.domElement.captureStream(30);
      const mime=MediaRecorder.isTypeSupported('video/webm;codecs=vp9')?'video/webm;codecs=vp9':'video/webm';
      const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:1_750_000});
      const chunks=[];recorder.ondataavailable=e=>chunks.push(e.data);
      const result=new Promise(resolve=>recorder.onstop=()=>{
        const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);
        reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));
      });
      rig.root.rotation.y=-Math.PI/2;remains.root.visible=false;
      recorder.start();
      for (let frame=0;frame<198;frame++) {
        const t=frame/30,moving=t>1.1&&t<2.15?.8:0,charge=T.MathUtils.clamp((t-2.20)/.70,0,1);
        const dead=t>4.65?t-4.65:undefined;
        rig.root.position.x=-1.45+1.40*T.MathUtils.clamp((t-1.1)/1.05,0,1);
        rig.pose(t,1/30,{moving,alert:t>2.18,charge:t<2.9?charge:0,recovery:t>=2.9?Math.max(0,1-(t-2.9)/.43):0,
          hit:t>4.08&&t<4.29?1-(t-4.08)/.21:0,dead});
        if (frame===87) bolts.launch(.16,rig.coreY,0,{x:1.85,y:1.27,z:0});
        bolts.update(1/30,[]);impact=Math.max(0,impact-1/30);
        spark.visible=impact>0;spark.scale.setScalar(impact*.75);
        if (t>5.47) {rig.root.visible=false;remains.root.visible=true;remains.pose(t,true);}
        renderer.render(scene,camera);
        await new Promise(resolve=>setTimeout(resolve,33));
      }
      recorder.stop();const base64=await result;
      stream.getTracks().forEach(track=>track.stop());bolts.dispose();rig.dispose();models.dispose();echo.dispose();renderer.dispose();
      return base64;
    });
    await writeFile(`${output}/drifter-motion.webm`,Buffer.from(clip,'base64'));
  }

  await page.goto(url+'/?qa');
  await page.evaluate(async()=>{
    const {Raid}=await import('/src/raid.ts'),{enemySites}=await import('/src/sector.ts');
    enemySites[1]={...enemySites[1],kind:'drifter',x:20,z:77.7,heading:Math.PI};
    const update=Raid.prototype.update;
    Raid.prototype.update=function(dt){window.drifterRaid=this;if (!window.freezeDrifter) return update.call(this,dt);};
  });
  await page.getByRole('button',{name:'行动简报',exact:true}).click();
  await page.getByRole('button',{name:'开始出击',exact:true}).click();
  await page.waitForFunction(()=>window.drifterRaid && document.pointerLockElement);
  await page.evaluate(()=>{
    window.freezeDrifter=true;
    const raid=window.drifterRaid;
    const drifter=raid.enemies.units.find(unit=>unit.kind==='drifter'),echo=raid.enemies.units.find(unit=>unit.kind==='echo');
    for (const unit of raid.enemies.units) if (unit!==drifter && unit!==echo) unit.model.root.removeFromParent();
    raid.enemies.units.splice(0,raid.enemies.units.length,drifter,echo);
    Object.assign(drifter,{x:20,z:77.7,yaw:Math.PI,hp:80,alert:0,recoil:0,charge:0,chargeTarget:undefined,cooldown:0});
    Object.assign(echo,{x:22.2,z:77.9,yaw:Math.PI});
    Object.assign(raid.player,{x:20.9,z:81.2,yaw:0,pitch:-.17,hp:100,feet:0});
    raid.player.kit.gear.armor=undefined;
    drifter.model.root.visible=echo.model.root.visible=true;
    raid.enemies.pose(drifter,.01);raid.enemies.pose(echo,.01);
    let clock=raid.elapsed;
    window.drifterActor=drifter;window.companionEcho=echo;
    window.runDrifter=(steps)=>{for(let i=0;i<steps;i++) raid.enemies.update(.01,clock+=.01,raid.player);};
  });
  await capture('idle-and-echo');
  assert.equal(await page.evaluate(()=>{
    const raid=window.drifterRaid,echo=window.companionEcho,p=raid.player;
    const previous=p.hp;p.hp=0;
    const result=raid.enemies.acquire(window.drifterActor,p);p.hp=previous;
    return !result && echo.hp>0;
  }),true);
  await page.evaluate(()=>{
    const raid=window.drifterRaid,unit=window.drifterActor;
    window.companionEcho.gone=true;window.companionEcho.model.root.removeFromParent();
    Object.assign(raid.player,{x:20,z:83.3,yaw:0,pitch:-.10});
    unit.cooldown=1;window.runDrifter(28);
  });
  assert.ok(await page.evaluate(()=>window.drifterActor.moved>1));
  await capture('glide');
  await page.evaluate(()=>{
    const raid=window.drifterRaid;
    Object.assign(raid.player,{x:20,z:85.7,yaw:0,pitch:-.06});
    Object.assign(window.drifterActor,{x:20,z:77.7,yaw:Math.PI,cooldown:0,charge:0,chargeTarget:undefined});
    window.runDrifter(62);
  });
  assert.ok(await page.evaluate(()=>window.drifterActor.charge>.55));
  await capture('charge');
  await page.evaluate(()=>window.runDrifter(78));
  assert.equal(await page.evaluate(()=>window.drifterRaid.player.hp),100);
  assert.ok(await page.evaluate(()=>window.drifterRaid.view.dynamic.getObjectByName('drifter-bolt')));
  await capture('projectile');
  await page.evaluate(()=>window.runDrifter(36));
  assert.equal(await page.evaluate(()=>window.drifterRaid.player.hp),82);
  await capture('projectile-impact');

  const wound=await page.evaluate(async()=>{
    const raid=window.drifterRaid,unit=window.drifterActor,p=raid.player;
    const {weapons}=await import('/src/data.ts');
    p.z=81.7;p.pitch=Math.atan2(unit.model.coreY-p.eyeY,p.z-unit.z);
    const random=Math.random;Math.random=()=>.5;
    try {raid.combat.shoot('k9');} finally {Math.random=random;}
    window.runDrifter(1);
    return {hp:unit.hp,expected:80-weapons.k9.damage*1.5,headshot:raid.combat.headshot};
  });
  assert.equal(wound.hp,wound.expected);assert.equal(wound.headshot,false);
  await capture('core-hit');
  await page.evaluate(()=>{
    const raid=window.drifterRaid;raid.enemies.damage(window.drifterActor,100,raid.player);window.runDrifter(40);
  });
  assert.ok(await page.evaluate(()=>!window.drifterRaid.caches.some(cache=>cache.kind==='echo_core')));
  await capture('dissolve');
  const loot=await page.evaluate(async()=>{
    window.runDrifter(50);
    const raid=window.drifterRaid,cores=raid.caches.filter(cache=>cache.kind==='echo_core'),core=cores[0],p=raid.player;
    const grid=(await import('/src/grid-inventory.ts')).gridOf(core.entries);
    Object.assign(p,{x:core.x,z:core.z+1.37,yaw:0,pitch:Math.atan2(core.y+.266-p.eyeY,1.37)});
    window.freezeDrifter=false;
    return {count:cores.length,removed:window.drifterActor.gone,size:[grid.columns,grid.rows],items:core.entries.map(item=>item.key)};
  });
  assert.equal(loot.count,1);assert.ok(loot.removed&&loot.items.length>0);assert.deepEqual(loot.size,[3,3]);
  await page.waitForFunction(()=>window.deadFrequencyState().hud.prompt.includes('残响核心'));
  await page.keyboard.press('e',{delay:100});
  await page.getByRole('heading',{name:'残响核心',exact:true}).waitFor();
  await capture('search');
  await page.waitForFunction(()=>document.querySelector('[data-search-status]')?.textContent==='搜索完毕');
  await page.getByRole('button',{name:'拾取已识别'}).click();
  assert.equal(await page.evaluate(()=>window.drifterRaid.caches.find(cache=>cache.kind==='echo_core').entries.length),0);
  assert.deepEqual(errors,[]);
  console.log('Drifter: visual states, coexistence, bolts, exact weak-point damage, dissolve and 3×3 core search passed.');
} finally {await browser.close();await server.close();}
