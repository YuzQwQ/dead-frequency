import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('.browser');
const {chromium}=await import('playwright');
const vite=await createServer({server:{host:'127.0.0.1',port:0,watch:null,hmr:false}});
await vite.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});

try {
  const page=await browser.newPage({viewport:{width:1200,height:760}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('http://127.0.0.1:'+vite.httpServer.address().port+'/');
  await page.getByRole('button',{name:'行动简报',exact:true}).waitFor();
  await page.evaluate(async()=>{
    const {View}=await import('/src/view.ts');
    const host=document.createElement('div');
    document.body.replaceChildren(host);
    window.environmentView=new View(host);
  });

  const result=await page.evaluate(()=>{
    const view=window.environmentView,{world,camera,renderer}=view;
    const originalCollision=view.solids;
    const outdoor=world.getObjectByName('outdoor-environment');
    const sky=outdoor.getObjectByName('daylight-sky');
    const background=sky.material.uniforms.sky.value;
    const image=background.image;
    const ctx=image.getContext('2d');
    const first=ctx.getImageData(0,0,1,image.height).data;
    const last=ctx.getImageData(image.width-1,0,1,image.height).data;
    const seam=Math.max(...first.map((value,i)=>Math.abs(value-last[i])));
    camera.position.set(186,2,78);
    camera.lookAt(290,6,54);
    const measure=()=>{
      const samples=[];
      for (let i=0;i<8;i++) {
        const time=performance.now();
        view.draw(false);
        renderer.getContext().finish();
        if (i>=2) samples.push(performance.now()-time);
      }
      return {ms:samples.sort((a,b)=>a-b)[3],calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
    };
    const current=measure();
    outdoor.visible=false;
    const baseline=measure();
    outdoor.visible=true;
    const reuse=[];
    for (let i=0;i<3;i++) {
      view.setMap('supermarket','rain');
      const isolated=!world.getObjectByName('outdoor-environment') && !world.fog && !world.background.isTexture && camera.far===340;
      view.draw(true);
      const indoorDry=!world.getObjectByName('weather-rain').visible;
      view.setMap('sector07');
      view.draw(false);
      reuse.push({isolated,indoorDry,same:world.getObjectByName('outdoor-environment')===outdoor
        && sky.material.uniforms.sky.value===background && view.solids===originalCollision,
        geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures});
    }
    return {seam,size:[image.width,image.height],far:camera.far,baseline,current,reuse};
  });
  assert.deepEqual(result.size,[4096,2048]);
  assert.ok(result.seam<=1,result.seam);
  assert.ok(result.far>=2200);
  assert.ok(result.current.calls-result.baseline.calls<=6,JSON.stringify(result));
  assert.ok(result.reuse.every(sample=>sample.isolated&&sample.indoorDry&&sample.same));
  assert.deepEqual(result.reuse[1],result.reuse[2]);

  const output='test-output/environment';
  await mkdir(output,{recursive:true});
  const viewpoints=[
    ['north',156,2,-191,140,11,-292],
    ['east',182,2,70,282,10,45],
    ['south',0,2,185,5,9,294],
    ['west',-181,2,-103,-290,12,-119],
    ['elevated',100,14,-48,198,15,-170],
  ];
  for (const [name,...pose] of viewpoints) {
    const screenshot=await page.evaluate(([x,y,z,tx,ty,tz])=>{
      const view=window.environmentView;
      view.camera.position.set(x,y,z);
      view.camera.lookAt(tx,ty,tz);
      view.draw(false);
      return view.canvas.toDataURL('image/png').split(',')[1];
    },pose);
    await writeFile(output+'/'+name+'.png',Buffer.from(screenshot,'base64'));
  }
  await page.evaluate(()=>window.environmentView.dispose());
  assert.deepEqual(errors,[]);
  console.log('Sector environment:',JSON.stringify(result));
} finally {
  await browser.close();
  await vite.close();
}
