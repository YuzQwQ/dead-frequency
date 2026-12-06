import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root=new URL('../',import.meta.url);
const cache=new URL('.browser/',root);
if (existsSync(cache)) process.env.PLAYWRIGHT_BROWSERS_PATH??=fileURLToPath(cache);
const {chromium}=await import('playwright');

const materials=[
  {id:'floor-asphalt',name:'旧沥青',span:4,kind:'asphalt',base:[83,87,84],use:'主路、停车场'},
  {id:'floor-concrete',name:'水泥地坪',span:4,kind:'slab',base:[146,147,136],use:'车间、仓库'},
  {id:'floor-ceramic',name:'商用地砖',span:2.4,kind:'tile',base:[175,172,153],use:'超市、门厅'},
  {id:'floor-pavers',name:'人行道铺砖',span:2.4,kind:'paver',base:[142,139,124],use:'步道、广场'},
  {id:'wall-plaster',name:'旧乳胶漆',span:2,kind:'plaster',base:[190,188,171],use:'住宅、办公室'},
  {id:'wall-concrete',name:'清水混凝土',span:4,kind:'panel',base:[156,158,147],use:'厂房、外墙'},
  {id:'wall-brick',name:'旧红砖',span:2,kind:'brick',base:[137,99,78],use:'商铺、后巷'},
  {id:'wall-ceramic',name:'浅灰釉面砖',span:1.2,kind:'glaze',base:[172,186,181],use:'诊所、厨房'},
  {id:'floor-grass-soil',name:'草土混合地',span:4,kind:'grass',base:[102,112,82],use:'研究区绿地、林缘',batch:'research'},
  {id:'floor-compacted-gravel',name:'压实碎石',span:2,kind:'gravel',base:[123,117,102],use:'水泵房外缘、路肩',batch:'research'},
  {id:'floor-matte-epoxy',name:'哑光环氧地坪',span:3,kind:'epoxy',base:[140,153,147],use:'实验室、封闭测试室',batch:'research'},
  {id:'floor-slip-resistant-tile',name:'湿区防滑砖',span:1.2,kind:'antiSlip',base:[118,131,127],use:'水泵房湿区、公共浴室',batch:'research'},
  {id:'floor-commercial-vinyl',name:'商用 PVC 地材',span:2,kind:'vinyl',base:[145,148,140],use:'档案室、控制室、宿舍',batch:'additional'},
  {id:'wall-corrugated-metal',name:'压型金属板',span:2,kind:'corrugated',base:[117,130,125],use:'仓库、维修车间外墙',batch:'additional'},
  {id:'floor-entry-mat',name:'商用除尘地垫',span:1.2,kind:'mat',base:[61,65,62],use:'超市正门、公共建筑入口',batch:'market'},
  {id:'ceiling-steel-deck',name:'工业钢承板顶面',span:2,kind:'deck',base:[136,147,147],use:'仓储大厅、工业厂房顶面',batch:'market'},
  {id:'wall-washable-panel',name:'易清洁墙板',span:2,kind:'washable',base:[195,193,179],use:'食品加工厨房、清洁操作区',batch:'market'},
];

const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1440,height:1020},deviceScaleFactor:1});
  const textures=await page.evaluate(materials=>{
    const size=512;
    const grid={slab:[2,2],tile:[4,4],paver:[4,8],panel:[2,2],brick:[8,24],glaze:[4,6],antiSlip:[8,8],washable:[2,1]};
    const mortars={slab:[100,102,93],tile:[118,115,103],paver:[102,100,89],panel:[112,115,105],brick:[115,108,95],
      glaze:[132,147,142],antiSlip:[98,110,106],washable:[175,174,161]};
    const color=(base,shift=0)=>`rgb(${base.map(value=>Math.round(value+shift)).join(',')})`;
    const wrap=(n,period)=>((n%period)+period)%period;
    const sheet=document.createElement('main');
    document.body.append(sheet);
    return materials.map(({id,name,span,kind,base,use,batch='core'},index)=>{
      let seed=12349+1879*index;
      const random=()=>{
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        return seed/4294967296;
      };
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=size;
      const ctx=canvas.getContext('2d');
      const image=ctx.createImageData(size,size);
      const [columns,rows]=grid[kind]??[1,1];
      const cellW=size/columns,cellH=size/rows;
      const offsets=Array.from({length:rows*columns},()=>(random()-.5)*(kind==='brick'?30:kind==='washable'?5:15));
      const staggered=kind==='brick'||kind==='paver';
      const jointWidth=kind==='brick'?2.25:kind==='paver'?1.7:kind==='slab'?1:kind==='washable'?1.25:1.5;
      const field=period=>{
        const values=Array.from({length:period*period},random);
        return (x,y)=>{
          const px=x*period/size,py=y*period/size,ix=Math.floor(px),iy=Math.floor(py);
          const dx=px-ix,dy=py-iy,u=dx*dx*(3-2*dx),v=dy*dy*(3-2*dy);
          const at=(a,b)=>values[wrap(b,period)*period+wrap(a,period)];
          const top=at(ix,iy)*(1-u)+at(ix+1,iy)*u,bottom=at(ix,iy+1)*(1-u)+at(ix+1,iy+1)*u;
          return top*(1-v)+bottom*v;
        };
      };
      const low=kind==='grass'?field(7):()=>.5;
      const high=kind==='grass'?field(19):()=>.5;
      const soilAt=(x,y)=>low(x,y)*.73+high(x,y)*.27;
      for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
        const row=Math.floor(y/cellH);
        const xx=wrap(x+(staggered&&row%2?cellW/2:0),size);
        const dx=xx%cellW,dy=y%cellH;
        const edge=Math.min(dx,cellW-dx,dy,cellH-dy);
        const broad=2.2*Math.sin(x*Math.PI/256+Math.sin(y*Math.PI/256))*Math.cos(y*Math.PI/128)
          +1.3*Math.cos((x+y)*Math.PI/128);
        const grain=(random()-.5)*(kind==='asphalt'?14:kind==='washable'?2:kind==='glaze'?3:6);
        const joint=grid[kind]&&edge<jointWidth;
        const soil=kind==='grass' && soilAt(x,y)>.62;
        const palette=joint?mortars[kind]:soil?[113,106,85]:base;
        const relief=grid[kind]&&!joint&&edge<jointWidth+1.4 ? (dx<jointWidth+1.4||dy<jointWidth+1.4?6:-4) : 0;
        const stipple=kind==='antiSlip'&&!joint&&(dx+2*dy)%11<2 ? -3 : 0;
        // Four low ribs per metre. The front and both shoulders stay distinct under scene lighting.
        const rib=wrap(x+8,64);
        const metalProfile=kind==='corrugated' ? rib<5?-12:rib<12?10:rib<18?-6:0 : 0;
        // Fine, closely spaced ribs make the rubber read differently from the surrounding tile.
        const matRow=Math.floor(y/8),groove=y%8,segment=wrap(x+(matRow%3)*31,128);
        const matProfile=kind==='mat' ? groove<2?-9:groove===2?6:segment<2?-4:2 : 0;
        // Broad, shallow trapezoidal channels repeat along the full length of the deck.
        const deckRib=wrap(x+32,128);
        const deckProfile=kind==='deck' ? deckRib<7?-16:deckRib<16?-8:deckRib<49?2:deckRib<57?9:0 : 0;
        const shade=(kind==='washable'?.32:1)*(broad+relief)+grain
          +(grid[kind]&&!joint?offsets[row*columns+Math.floor(xx/cellW)]:0)+stipple+metalProfile+matProfile+deckProfile;
        const offset=(y*size+x)*4;
        for(let channel=0;channel<3;channel++) image.data[offset+channel]=palette[channel]+shade;
        image.data[offset+3]=255;
      }
      ctx.putImageData(image,0,0);

      // Wrap paint and aggregate across the texture edges, including marks centered on the border.
      const marks={asphalt:1650,plaster:130,slab:290,brick:160,grass:1450,gravel:2300,epoxy:370,
        antiSlip:700,vinyl:2350,corrugated:180,mat:2850,deck:140,washable:42}[kind]??75;
      for(let i=0;i<marks;i++) {
        const x=random()*size,y=random()*size;
        const width=kind==='grass'?1+random()*5:kind==='gravel'?2+random()*8:
          kind==='vinyl'||kind==='mat'?1+random()*4:
          kind==='epoxy'||kind==='antiSlip'||kind==='asphalt'?1+random()*3:2+random()*13;
        const height=width*(.2+random()*.5)*(kind==='grass'?1.7:1);
        const markBase=kind==='grass'&&soilAt(x,y)>.62?[113,106,85]:base;
        ctx.fillStyle=color(markBase,random()<.6?-29:30);
        ctx.globalAlpha={asphalt:.30,glaze:.055,grass:.24,gravel:.42,epoxy:.18,antiSlip:.18,vinyl:.31,
          corrugated:.12,mat:.24,deck:.085,washable:.055}[kind]??.10;
        for(const dx of [-size,0,size]) for(const dy of [-size,0,size]) {
          ctx.beginPath();
          ctx.moveTo(x+dx-width*.4,y+dy);
          ctx.lineTo(x+dx+width*.23,y+dy-height);
          ctx.lineTo(x+dx+width*.6,y+dy+height*.6);
          ctx.lineTo(x+dx-width*.1,y+dy+height);
          ctx.fill();
        }
      }
      ctx.globalAlpha=1;
      if(kind==='panel') {
        for(const x of [29,227,285,483]) for(const y of [29,227,285,483]) {
          ctx.fillStyle=color(base,9);
          ctx.fillRect(x-2,y-2,5,5);
          ctx.fillStyle=color(base,-29);
          ctx.fillRect(x-2,y-2,4,3);
        }
      }
      if(kind==='corrugated') {
        // Fastener rows repeat vertically at one metre, without a horizontal baked-in panel joint.
        for(let x=33;x<size;x+=128) for(const y of [42,298]) {
          ctx.fillStyle=color(base,-22);
          ctx.fillRect(x-3,y-2,6,4);
          ctx.fillStyle=color(base,15);
          ctx.fillRect(x-2,y-2,4,1);
        }
      }
      const uri=canvas.toDataURL();
      const card=document.createElement('article');
      card.dataset.batch=batch;
      card.hidden=batch!=='core';
      const swatch=document.createElement('div');
      swatch.style.backgroundImage=`url(${uri})`;
      const title=document.createElement('h2');title.textContent=name;
      const caption=document.createElement('p');caption.textContent=`${span} × ${span} m / 张 · ${use}`;
      card.append(swatch,title,caption);sheet.append(card);
      return {id,data:uri.split(',')[1]};
    });
  },materials);
  await page.addStyleTag({content:`
    *{box-sizing:border-box}body{margin:0;background:#1c2523;color:#e8e6d8;font:16px 'Microsoft YaHei',sans-serif;padding:36px}
    header{margin-bottom:24px}h1{font-size:30px;margin:0 0 8px}header p{margin:0;color:#bcc4b8}
    main{display:grid;grid-template-columns:repeat(4,1fr);gap:22px}
    article{padding:10px 10px 16px;background:#293330;border:1px solid #535f54}
    article div{aspect-ratio:1;background-size:50% 50%}h2{margin:12px 6px 2px;font-size:21px}article p{margin:0 6px;color:#c1c7bc;font-size:14px}
  `});
  await page.evaluate(()=>{
    const header=document.createElement('header');
    header.innerHTML='<h1>死寂频段 · 建筑表面素材 V1</h1><p>上排地面 / 下排墙体 · 每个样片平铺 2 × 2</p>';
    document.body.prepend(header);
  });
  const directory=new URL('assets/surfaces/',root);
  await mkdir(directory,{recursive:true});
  for(const {id,data} of textures) await writeFile(new URL(`${id}.png`,directory),Buffer.from(data,'base64'));
  const entries=materials.map(({id,name,span,use})=>({id,name,file:`${id}.png`,repeatMeters:span,
    surface:id.split('-')[0],use}));
  await writeFile(new URL('index.json',directory),JSON.stringify({size:512,colorSpace:'sRGB',entries},null,2)+'\n');
  await page.locator('body').screenshot({path:fileURLToPath(new URL('art/previews/surface-materials-v1.png',root))});
  await page.setViewportSize({width:1440,height:586});
  await page.evaluate(()=>{
    for(const card of document.querySelectorAll('[data-batch]')) card.hidden=card.dataset.batch!=='research';
    document.querySelector('h1').textContent='07 号转播站 · 西北技术研究区';
    document.querySelector('header p').textContent='地面贴图样片 · 每款平铺 2 × 2';
  });
  await page.locator('body').screenshot({path:fileURLToPath(new URL('art/previews/sector-research-surfaces.png',root))});
  await page.setViewportSize({width:1024,height:688});
  await page.evaluate(()=>{
    for(const card of document.querySelectorAll('[data-batch]')) card.hidden=card.dataset.batch!=='additional';
    document.querySelector('main').style.gridTemplateColumns='repeat(2,1fr)';
    document.querySelector('h1').textContent='07 号转播站 · 室内地材与工业外墙';
    document.querySelector('header p').textContent='商用 PVC 地材与压型金属板 · 每款平铺 2 × 2';
  });
  await page.locator('body').screenshot({path:fileURLToPath(new URL('art/previews/sector-vinyl-metal-surfaces.png',root))});
  await page.setViewportSize({width:1440,height:688});
  await page.evaluate(()=>{
    for(const card of document.querySelectorAll('[data-batch]')) card.hidden=card.dataset.batch!=='market';
    document.querySelector('main').style.gridTemplateColumns='repeat(3,1fr)';
    document.querySelector('h1').textContent='丰裕超市 · 入口、仓储与厨房';
    document.querySelector('header p').textContent='地面、顶面和墙体素材 · 每款平铺 2 × 2';
  });
  await page.locator('body').screenshot({path:fileURLToPath(new URL('art/previews/supermarket-new-surfaces.png',root))});
  console.log(`Wrote ${textures.length} seamless surface textures and four tiled contact sheets.`);
} finally {
  await browser.close();
}
