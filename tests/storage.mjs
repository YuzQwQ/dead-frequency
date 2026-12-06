import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

/* 储物网格验收：母网格步长、分区边缘内缩、物品视觉尺寸一致性、跨分区不可合并。
   全部通过真实界面测量，避免把 CSS 里的补偿值当成正确答案。 */

if (existsSync('.browser') && !process.env.PLAYWRIGHT_BROWSERS_PATH) {
  process.env.PLAYWRIGHT_BROWSERS_PATH=resolve('.browser');
}
const {chromium}=await import('playwright');

/* 基础格子尺寸不在测试里写死：只要求「所有装备共用同一个值」且等于 CSS 变量。
   尺寸本身由全局变量定义，放大缩小时界面与测试一起走。 */
const GAP=4;
const cellsSeen=new Set();

let seq=0;
const entry=(id,qty=1,x,y,rotation)=>({key:`storage-${++seq}`,id,qty,...(x===undefined?{}:{x,y}),...(rotation?{rotation}:{})});
const gear=id=>({key:`gear-${id}`,id,qty:1});

const patrol=[
  [entry('bandage')],
  [entry('ammo_919_rip',18)],
  [entry('elec02')],
  [entry('medkit',1,0,0),entry('intel',1,0,2)],
  [entry('mil02')],
  [entry('med06')],
];
const expedition=[
  [entry('intel')],
  [entry('bandage')],
  [entry('surveyReport')],
  [entry('elec02',1,0,0),entry('bandage',1,0,2)],
  [entry('medkit',1,0,0),entry('bandage',1,2,0),entry('waxSeal',1,2,1),
    entry('board',1,0,2),entry('bandage',1,0,3),entry('ammo_919_rip',12,1,3),entry('lux02',1,2,3)],
  [entry('mil02',1,0,0),entry('bandage',1,0,2)],
  [entry('heartSpecimen')],
  [entry('mask')],
  [entry('ballscrew')],
];
const tactical=[
  [entry('ammo_919_rip',30)],[entry('bandage')],
  [entry('elec02')],[entry('mil02')],[entry('occ14')],[entry('crystal')],
  [entry('waxSeal')],[entry('lux02')],
  [entry('intel')],[entry('med06')],
];

const cases=[
  {id:'packPatrol',slot:'backpack',parts:6,columns:4,rows:5,capacity:14,filled:patrol},
  {id:'packExpedition',slot:'backpack',parts:9,columns:5,rows:6,capacity:30,filled:expedition},
  {id:'rigTactical',slot:'rig',parts:10,columns:6,rows:3,capacity:16,filled:tactical},
  /* 旧装备回归：单分区背包与既有弹挂必须保持同一套格子尺寸 */
  {id:'packLegacy',slot:'backpack',parts:1,columns:6,rows:6,capacity:36,filled:[]},
  {id:'rigUtility',slot:'rig',parts:8,columns:4,rows:5,capacity:16,filled:[]},
];

const profile=(slot,id,contents)=>({
  version:5,credits:45000,stash:[],overflow:[],
  kit:{gear:{[slot]:{...gear(id),contents}},pockets:[[],[],[],[]],quick:{},secure:[]},
  settings:{volume:.55,sensitivity:1,resolution:1,bob:true,subtitles:true},
  stats:{raids:0,escapes:0,kills:0,earnings:0},active:false,
});

const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
let server;
try {
  server=await createServer({server:{host:'127.0.0.1',port:0,watch:null}});
  await server.listen();
  const url=`http://127.0.0.1:${server.httpServer.address().port}`;
  const context=await browser.newContext({viewport:{width:1400,height:960}});

  const open=async (slot,id,contents)=>{
    const page=await context.newPage();
    await page.addInitScript(value=>localStorage.setItem('dead-frequency.profile',JSON.stringify(value)),profile(slot,id,contents));
    await page.goto(url);
    await page.getByRole('button',{name:'仓库与整备',exact:true}).click();
    const section=page.locator(`[data-carried="${slot}"]`);
    await section.locator('.storage-part').first().waitFor();
    return {page,section};
  };

  const measure=section=>section.evaluate(node=>{
    const board=node.querySelector('.storage-board');
    const box=board.getBoundingClientRect();
    const grid=node.querySelector('.inventory-grid');
    const style=getComputedStyle(node);
    return {
      cell:parseFloat(getComputedStyle(grid).getPropertyValue('--inventory-cell')),
      gap:parseFloat(style.getPropertyValue('--inventory-part-gap')),
      board:{width:+box.width.toFixed(2),height:+box.height.toFixed(2)},
      capacityText:node.querySelector('.capacity')?.textContent ?? '',
      parts:[...node.querySelectorAll('.storage-part')].map(el=>{
        const rect=el.getBoundingClientRect();
        return {
          x:Number(el.dataset.partX),y:Number(el.dataset.partY),
          columns:Number(el.dataset.partColumns),rows:Number(el.dataset.partRows),
          left:+(rect.left-box.left).toFixed(2),top:+(rect.top-box.top).toFixed(2),
          width:+rect.width.toFixed(2),height:+rect.height.toFixed(2),
          faces:[...el.querySelectorAll('.inventory-item .cell')].map(face=>{
            const r=face.getBoundingClientRect();
            return {width:+r.width.toFixed(1),height:+r.height.toFixed(1)};
          }),
        };
      }),
    };
  });

  for (const item of cases) {
    const {page,section}=await open(item.slot,item.id,item.filled);
    const data=await measure(section);
    const CELL=data.cell;
    cellsSeen.add(CELL);
    assert.ok(CELL>=32,`${item.id} 的基础格子过小：${CELL}px`);
    assert.equal(data.gap,GAP,`${item.id} 分区间距必须是 ${GAP}px`);
    assert.equal(data.parts.length,item.parts,`${item.id} 分区数量`);
    assert.equal(Math.round(data.board.width),item.columns*CELL,`${item.id} 母网格宽度`);
    assert.equal(Math.round(data.board.height),item.rows*CELL,`${item.id} 母网格高度`);
    assert.equal(data.capacityText.trim().startsWith(item.filled.length ? '' : '0 /'),true,`${item.id} 容量文案`);
    assert.ok(data.capacityText.includes(`/ ${item.capacity} 格`),`${item.id} 容量应为 ${item.capacity} 格，实际 ${data.capacityText}`);

    for (const part of data.parts) {
      const tolerance=0.6;
      assert.ok(Math.abs(part.left-part.x*CELL)<tolerance,`${item.id} 分区 (${part.x},${part.y}) 左边界必须落在整格`);
      assert.ok(Math.abs(part.top-part.y*CELL)<tolerance,`${item.id} 分区 (${part.x},${part.y}) 上边界必须落在整格`);
      assert.ok(Math.abs(part.width-part.columns*CELL)<tolerance,`${item.id} 分区尺寸不得因间隙膨胀`);
      assert.ok(Math.abs(part.height-part.rows*CELL)<tolerance,`${item.id} 分区尺寸不得因间隙膨胀`);
    }

    /* 1×1 物品在任何分区中的视觉矩形必须相同：格宽减去两侧内缩 */
    const singles=data.parts.flatMap(part=>part.faces).filter(face=>face.width<CELL&&face.height<CELL);
    for (const face of singles) {
      assert.ok(Math.abs(face.width-(CELL-GAP))<0.6,`${item.id} 1×1 物品宽度应为 ${CELL-GAP}，实际 ${face.width}`);
      assert.ok(Math.abs(face.height-(CELL-GAP))<0.6,`${item.id} 1×1 物品高度应为 ${CELL-GAP}，实际 ${face.height}`);
    }
    /* 多格物品同样按逻辑格数计算，不随所在分区大小缩放 */
    for (const part of data.parts) {
      for (const face of part.faces) {
        const cellsW=(face.width+GAP)/CELL,cellsH=(face.height+GAP)/CELL;
        assert.ok(Math.abs(cellsW-Math.round(cellsW))<0.03,`${item.id} 物品宽度不是整格倍数：${face.width}`);
        assert.ok(Math.abs(cellsH-Math.round(cellsH))<0.03,`${item.id} 物品高度不是整格倍数：${face.height}`);
      }
    }
    await page.close();
  }

  /* 格子简称：旋转后只剩一格宽，名称必须完整可读，且不被图标或数量角标压住 */
  {
    const rotated=[[],[],[entry('med06',1,0,0,90)],[],[],[],[],[],[],[]];
    const {page,section}=await open('rig','rigTactical',rotated);
    const cell=section.locator('.storage-part[data-part-x="1"][data-part-y="0"] .cell').first();
    await cell.waitFor();
    const cellSize=await section.evaluate(node=>
      parseFloat(getComputedStyle(node.querySelector('.inventory-grid')).getPropertyValue('--inventory-cell')));
    const info=await cell.evaluate(node=>{
      const name=node.querySelector('.cell-name'),icon=node.querySelector('.cell-img');
      const n=name.getBoundingClientRect(),i=icon.getBoundingClientRect();
      return {text:name.textContent,narrow:node.classList.contains('narrow'),
        clipped:name.scrollWidth>name.clientWidth+1,
        overlap:!(i.bottom<=n.top||i.top>=n.bottom||i.right<=n.left||i.left>=n.right)};
    });
    assert.equal(info.narrow,true,'旋转后只有一格宽的格子应标记 narrow');
    assert.equal(info.clipped,false,`简称「${info.text}」被截断`);
    assert.equal(info.overlap,false,'图标不得压住格子名称');
    assert.ok([...info.text].length<=3,`简称「${info.text}」超过 3 字`);
    await page.close();
  }

  /* 物品底色半透明：格线要从物品背后透出来（看得出占了几格），
     但图标本身必须保持不透明，不能跟着一起变淡。 */
  {
    const {page,section}=await open('backpack','packExpedition',expedition);
    const cell=section.locator('.storage-part .inventory-item .cell').first();
    await cell.waitFor();
    const cellSize=await section.evaluate(node=>
      parseFloat(getComputedStyle(node.querySelector('.inventory-grid')).getPropertyValue('--inventory-cell')));
    const info=await cell.evaluate(node=>{
      const style=getComputedStyle(node);
      const alphaOf=value=>{
        const m=value.match(/\/\s*([\d.]+)\s*\)/);
        if (m) return Number(m[1]);
        const rgb=value.match(/rgba?\(([^)]+)\)/);
        if (!rgb) return 1;
        const parts=rgb[1].split(',').map(part=>part.trim());
        return parts.length>3 ? Number(parts[3]) : 1;
      };
      const icon=node.querySelector('.cell-img');
      const part=node.closest('.storage-part');
      const surface=getComputedStyle(part,'::before');
      return {
        alpha:alphaOf(style.backgroundColor),
        iconOpacity:icon ? Number(getComputedStyle(icon).opacity) : null,
        surfaceLines:surface.backgroundImage.includes('linear-gradient'),
        surfaceStep:surface.backgroundSize,
        gridBackground:getComputedStyle(part.querySelector('.inventory-grid')).backgroundColor,
      };
    });
    assert.ok(info.alpha>0.1 && info.alpha<0.9,`物品底色应半透明（当前 alpha=${info.alpha}），格线才透得出来`);
    assert.equal(info.iconOpacity,1,'物品贴图必须不透明');
    assert.equal(info.surfaceLines,true,'分区底面必须画格线，半透明底色才有东西可透');
    assert.ok(info.surfaceStep.includes(`${cellSize}px`),`格线步长必须是 ${cellSize}px，实际 ${info.surfaceStep}`);
    assert.equal(info.gridBackground,'rgba(0, 0, 0, 0)','格线由分区底面提供，网格自身不得再叠一层不透明底');
    await page.close();
  }

  /* 名称条适配当前格宽：格子尺寸变化后，任何带名称的格子都不得截断文字、
     也不得让图标压到名称上（这是纯 CSS 常数，最容易在改格宽时失配）。 */
  {
    const {page,section}=await open('backpack','packExpedition',expedition);
    await section.locator('.inventory-item .cell.with-name').first().waitFor();
    const report=await section.evaluate(node=>[...node.querySelectorAll('.inventory-item .cell.with-name')].map(cell=>{
      const name=cell.querySelector('.cell-name'),icon=cell.querySelector('.cell-img');
      const c=cell.getBoundingClientRect(),n=name.getBoundingClientRect();
      const i=icon?.getBoundingClientRect();
      return {
        text:name.textContent,
        clipped:name.scrollWidth>name.clientWidth+1,
        inside:n.top>=c.top-1&&n.bottom<=c.bottom+1&&n.left>=c.left-1&&n.right<=c.right+1,
        overlap:i ? !(i.bottom<=n.top||i.top>=n.bottom||i.right<=n.left||i.left>=n.right) : false,
      };
    }));
    assert.ok(report.length>=8,`带名称的格子太少（${report.length}），用例没有覆盖到多格物品`);
    for (const row of report) {
      assert.equal(row.clipped,false,`名称「${row.text}」在当前格宽下被截断`);
      assert.equal(row.inside,true,`名称「${row.text}」超出了物品格子`);
      assert.equal(row.overlap,false,`图标压住了名称「${row.text}」`);
    }
    await page.close();

    /* 格宽可调：把 --inventory-cell 调到小格，名称字号自适应后仍要放得下，
       否则「换个格子尺寸」就等于把简称截断这个 bug 重新引回来。 */
    const small=await context.newPage();
    await small.addInitScript(value=>localStorage.setItem('dead-frequency.profile',JSON.stringify(value)),
      profile('backpack','packExpedition',expedition));
    await small.goto(url);
    await small.addStyleTag({content:':root{--inventory-cell:42px!important}'});
    await small.getByRole('button',{name:'仓库与整备',exact:true}).click();
    const smallSection=small.locator('[data-carried="backpack"]');
    await smallSection.locator('.inventory-item .cell.with-name').first().waitFor();
    const shrunk=await smallSection.evaluate(node=>[...node.querySelectorAll('.inventory-item .cell.with-name')].map(cell=>{
      const name=cell.querySelector('.cell-name'),icon=cell.querySelector('.cell-img');
      const n=name.getBoundingClientRect(),i=icon?.getBoundingClientRect();
      return {text:name.textContent,clipped:name.scrollWidth>name.clientWidth+1,
        overlap:i ? !(i.bottom<=n.top||i.top>=n.bottom||i.right<=n.left||i.left>=n.right) : false};
    }));
    for (const row of shrunk) {
      assert.equal(row.clipped,false,`小格下名称「${row.text}」被截断`);
      assert.equal(row.overlap,false,`小格下图标压住了名称「${row.text}」`);
    }
    await small.close();
  }

  /* 窄视口：整块界面只能出现滚动条，不得为了塞下而对单个装备缩放格子 */
  {
    const page=await context.newPage();
    await page.setViewportSize({width:900,height:700});
    await page.addInitScript(value=>localStorage.setItem('dead-frequency.profile',JSON.stringify(value)),
      profile('backpack','packExpedition',expedition));
    await page.goto(url);
    await page.getByRole('button',{name:'仓库与整备',exact:true}).click();
    const section=page.locator('[data-carried="backpack"]');
    await section.locator('.storage-part').first().waitFor();
    const data=await measure(section);
    const CELL=data.cell;
    assert.equal(CELL,[...cellsSeen][0],`窄视口下基础格子被压缩：${CELL}px`);
    for (const part of data.parts)
      assert.ok(Math.abs(part.width-part.columns*CELL)<0.6,`窄视口下 ${part.x},${part.y} 分区被拉伸或压缩`);
    await page.close();
  }

  /* 跨分区合并：战术胸挂的 A(0,0) 与 B(0,1) 是两个上下相邻的 1×1，
     视觉上拼起来像 1×2，但逻辑上互不相通；右侧 C(1,0) 才是真正的 1×2 分区。 */
  {
    const sparse=[[],[],[entry('elec02')],[],[],[],[],[],[],[]];
    const {page,section}=await open('rig','rigTactical',sparse);
    const board=page.locator('[data-carried="rig"] .storage-board');
    await board.scrollIntoViewIfNeeded();
    const box=await board.boundingBox();
    const cell=box.width/6;
    const item=section.locator('.storage-part[data-part-x="1"][data-part-y="0"] .inventory-item').first();
    const source=await item.boundingBox();
    const drag=async (toX,toY,grabY=.5)=>{
      const fromY=source.y+source.height*grabY;
      await page.mouse.move(source.x+source.width/2,fromY);
      await page.mouse.down();
      await page.mouse.move(source.x+source.width/2+12,fromY+12,{steps:3});
      await page.locator('.inventory-ghost').waitFor();
      await page.mouse.move(toX,toY,{steps:8});
      /* waitForFunction 只认真值：返回 'valid' / 'invalid' 字符串，别返回布尔 */
      const state=await page.waitForFunction(()=>{
        const node=document.querySelector('.inventory-highlight');
        if (!node || node.hidden) return null;
        return node.classList.contains('valid') ? 'valid' : 'invalid';
      }).then(handle=>handle.jsonValue());
      const valid=state==='valid';
      await page.mouse.up();
      await page.locator('.inventory-ghost').waitFor({state:'detached'}).catch(()=>{});
      return valid;
    };
    /* 指针落在 A/B 交界：1×2 物品会同时压到两个独立分区，必须判非法 */
    const straddle=await drag(box.x+cell*.5,box.y+cell*1);
    assert.equal(straddle,false,'相邻两个 1×1 分区不得合并容纳 1×2 物品');
    /* 真正的 1×2 分区（第三列）：从物品下端抓起，指向分区上端也能放置。 */
    const intoWide=await drag(box.x+cell*2.5,box.y+cell*.24,.85);
    assert.equal(intoWide,true,'1×2 物品必须能放进 1×2 分区');
    assert.equal(await section.locator('.storage-part[data-part-x="2"][data-part-y="0"] .inventory-item').count(),1);
    await page.close();
  }

  assert.equal(cellsSeen.size,1,`不同装备出现了不同格子尺寸：${[...cellsSeen].join(' / ')}`);
  console.log(`Storage grid: 母网格步长、分区内缩（${[...cellsSeen][0]}px 格子）、跨装备格子统一、物品视觉一致与跨分区禁止合并 verified.`);
} finally {
  await browser.close();
  await server?.close();
}
