import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

if (existsSync('.browser')) process.env.PLAYWRIGHT_BROWSERS_PATH ??=resolve('.browser');
const {chromium}=await import('playwright');
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null},plugins:[{
  name:'cartoon-face-review',
  configureServer(vite) {
    vite.middlewares.use('/__face-review',(_,res)=>{
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.end('<!doctype html><html lang="zh-CN"><title>极简卡通面部候选</title><body></body></html>');
    });
  },
}]});
await server.listen();
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const output='art/previews/cartoon-faces';
await mkdir(output,{recursive:true});
try {
  const page=await browser.newPage({viewport:{width:1488,height:938}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/__face-review`);
  await page.evaluate(async()=>{
    const T=await import('/node_modules/three/build/three.module.js');
    const {AssetFactory}=await import('/src/assets.ts');
    const {cartoonFaceConcepts,facePreset}=await import('/src/cartoon-face.ts');
    const style=document.createElement('style');
    style.textContent=`*{box-sizing:border-box}body{margin:0;padding:24px;background:#181e1d;color:#f1eee4;
      font:16px system-ui,"Microsoft YaHei",sans-serif}h1{font-size:24px;margin:0 0 18px}
      main{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
      figure{min-width:0;margin:0;border:1px solid #464d46;background:#252c29}
      canvas{display:block;width:100%;height:auto}figcaption{padding:11px 12px 12px;display:flex;gap:12px;align-items:baseline}
      strong{font-size:18px}figcaption span{color:#c0c5b8}`;
    document.head.append(style);
    const title=document.createElement('h1');title.textContent='极简卡通面部候选';
    const board=document.createElement('main');document.body.append(title,board);
    const assets=new AssetFactory();
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(350,365);
    const camera=new T.OrthographicCamera(-.175,.175,.1825,-.1825,.01,10);
    camera.position.set(0,.108,-1.8);camera.lookAt(0,.108,0);
    const scene=new T.Scene();scene.background=new T.Color(0x2d3530);
    const soft=new T.HemisphereLight(0xf5eddd,0x6d6b61,1.4);
    const key=new T.DirectionalLight(0xffecd6,1.6);key.position.set(-2,3,-4);
    const fill=new T.DirectionalLight(0xe0edf5,.5);fill.position.set(3,.8,-1);
    scene.add(soft,key,fill);

    cartoonFaceConcepts.forEach((concept,index)=>{
      const {root:sample,dispose}=assets.humanHead(facePreset(index));
      scene.add(sample);renderer.render(scene,camera);
      const image=document.createElement('canvas');image.width=350;image.height=365;
      image.getContext('2d').drawImage(renderer.domElement,0,0);
      assertRendered(image);
      const card=document.createElement('figure'),caption=document.createElement('figcaption');
      const number=document.createElement('strong'),name=document.createElement('span');
      number.textContent=`脸${index+1}`;name.textContent=concept.name;
      caption.append(number,name);card.append(image,caption);board.append(card);
      sample.removeFromParent();dispose();
    });
    assets.dispose();renderer.dispose();

    function assertRendered(canvas) {
      const ctx=canvas.getContext('2d');
      const area=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const center=(Math.floor(canvas.height/2)*canvas.width+Math.floor(canvas.width/2))*4;
      if (area[center]===area[0] && area[center+1]===area[1] && area[center+2]===area[2])
        throw new Error('Face render matches its background');
    }
  });
  await page.evaluate(()=>document.fonts.ready);
  const cards=page.locator('figure');
  assert.equal(await cards.count(),8);
  for (let i=0;i<8;i++) await cards.nth(i).screenshot({path:`${output}/face-${i+1}.png`});
  await page.screenshot({path:`${output}/comparison.png`,fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('Rendered eight labeled face concepts and a shared-camera comparison sheet.');
} finally {await browser.close();await server.close();}
