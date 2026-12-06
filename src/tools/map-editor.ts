import './map-editor.css';
import { mapModules,moduleById } from '../map-modules.ts';
import { mapReferences,marketLayout,maxCopies,newLayout,placement,readLayout,repeatedPositions,stationLayout,withEditableSector,withReferenceContainers } from '../map-layout.ts';
import type { Coordinates,MapLayout,MapPlacement,MapReference } from '../map-layout.ts';
import { MapViewport } from './map-viewport.ts';

const draftKey='dead-frequency.map-editor.v1';
const stationPlacementIds=new Set(stationLayout().placements.map(item=>item.id));
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const button=(text:string)=>{const node=document.createElement('button');node.textContent=text;return node;};
const tidy=(number:number)=>Number(number.toFixed(3));
const status=el('status');
const report=(text:string,error=false)=>{status.textContent=text;status.dataset.error=String(error);};
let layout=newLayout();
try {
  const draft=localStorage.getItem(draftKey);
  if (draft) layout=readLayout(JSON.parse(draft));
} catch {report('草稿无法读取，已打开空白布局。',true);}
try {
  const upgraded=withEditableSector(layout);
  if (upgraded!==layout) {
    layout=readLayout(upgraded);
    localStorage.setItem(draftKey,JSON.stringify(layout));
  }
} catch (error) {report('转播站草稿未能自动升级 · '+(error as Error).message,true);}

let selected:string|undefined,asset=mapModules[0].id,category='全部',placementMode=false,sequence=0;
const layerInput=el<HTMLInputElement>('layer'),search=el<HTMLInputElement>('search');
const placedSearch=el<HTMLInputElement>('placed-search');
const reference=el<HTMLSelectElement>('reference'),projectName=el<HTMLInputElement>('project-name');
const history:MapLayout[]=[],future:MapLayout[]=[];
const viewport=new MapViewport(el('viewport'),id=>{selected=id;render();},placeAt,(id,position,yaw)=>{
  const item=layout.placements.find(entry=>entry.id===id);
  if (!item) return;
  change(item,{position:position.map(tidy) as Coordinates,yaw:tidy(((yaw+180)%360+360)%360-180)});
},message=>{el('camera-mode').textContent=message;});

for (const [id,name] of Object.entries(mapReferences)) reference.add(new Option(name,id));
for (const name of ['全部',...new Set(mapModules.map(module=>module.category))]) {
  const node=button(name);
  node.dataset.category=name;
  node.onclick=()=>{category=name;renderLibrary();};
  el('categories').append(node);
}

function floor() {return layerInput.valueAsNumber||0;}
function nextId(reserved:MapPlacement[]=[]) {
  let id:string;
  do id='module-'+(++sequence);
  while ([...layout.placements,...reserved].some(item=>item.id===id));
  return id;
}

function store(message:string) {
  try {localStorage.setItem(draftKey,JSON.stringify(layout));report(message);}
  catch {report('本地草稿无法保存，可以导出布局。',true);}
}

function commit(next:MapLayout,message='草稿已保存',selection=selected) {
  try {readLayout(next);}
  catch (error) {render();report((error as Error).message,true);return false;}
  history.push(layout);
  if (history.length>60) history.shift();
  future.length=0;
  layout=next;selected=selection;
  store(message);render();
  return true;
}

function step(undo:boolean) {
  const source=undo?history:future,destination=undo?future:history;
  const next=source.pop();
  if (!next) return;
  destination.push(layout);
  layout=next;
  store(undo?'已撤销':'已重做');render();
}

function change(item:MapPlacement,patch:Partial<MapPlacement>) {
  commit({...layout,placements:layout.placements.map(entry=>entry===item?{...entry,...patch}:entry)});
}

function placeAt(position:Coordinates) {
  const recipe=placement(nextId(),asset,position);
  placementMode=false;
  commit({...layout,placements:[...layout.placements,recipe]},'已添加 '+moduleById.get(asset)!.name,recipe.id);
}

function renderLibrary() {
  const container=el('library');
  const term=search.value.trim().toLowerCase();
  container.replaceChildren();
  for (const node of el('categories').querySelectorAll('button'))
    node.setAttribute('aria-pressed',String(node.dataset.category===category));
  for (const module of mapModules) {
    if (module.source==='sector') continue;
    if (category!=='全部'&&module.category!==category) continue;
    if (term&&!module.name.includes(term)&&!module.id.includes(term)) continue;
    const node=button(module.name),tag=document.createElement('small');
    tag.textContent=module.category;node.append(tag);
    node.setAttribute('aria-pressed',String(asset===module.id));
    node.dataset.module=module.id;
    node.onclick=()=>{asset=module.id;renderLibrary();};
    container.append(node);
  }
  if (!container.childElementCount) {
    const empty=document.createElement('small');empty.textContent='没有匹配的模块';container.append(empty);
  }
}

function numeric(label:string,number:number,step:number,min:number,max:number,onChange:(value:number)=>void) {
  const field=document.createElement('label'),input=document.createElement('input');
  field.textContent=label;
  input.type='number';input.value=String(tidy(number));input.step=String(step);input.min=String(min);input.max=String(max);
  input.onchange=()=>{
    if (!Number.isFinite(input.valueAsNumber)||input.valueAsNumber<min||input.valueAsNumber>max) {
      input.value=String(tidy(number));report(label+'超出有效范围。',true);return;
    }
    onChange(input.valueAsNumber);
  };
  field.append(input);
  return field;
}

function group(container:HTMLElement,label:string,fields:HTMLElement[]) {
  const caption=document.createElement('small'),row=document.createElement('div');
  caption.textContent=label;row.className='triple';row.append(...fields);
  container.append(caption,row);
}

function split(item:MapPlacement) {
  const parts:MapPlacement[]=[];
  for (const [index,position] of repeatedPositions(item,viewport.library.size(item.module)).entries()) {
    const id=index===0?item.id:nextId(parts);
    parts.push({...item,id,position:position.map(tidy) as Coordinates,extension:{...item.extension,count:1}});
  }
  commit({...layout,placements:layout.placements.flatMap(entry=>entry===item?parts:[entry])},
    '延伸已拆为 '+parts.length+' 个独立模块');
}

function inspector(item?:MapPlacement) {
  const panel=el('inspector');
  const heading=document.createElement('h2');
  heading.textContent=item?(item.label??moduleById.get(item.module)!.name):'模块属性';
  panel.replaceChildren(heading);
  if (!item) {
    const hint=document.createElement('small');hint.textContent='在视口或列表中选择模块。';panel.append(hint);return;
  }
  const size=viewport.library.size(item.module);
  group(panel,'位置（米）',['X','Y','Z'].map((axis,index)=>
    numeric(axis,item.position[index],.1,-5000,5000,value=>{
      const position=[...item.position] as Coordinates;
      position[index]=value;change(item,{position});
    })));
  group(panel,'尺寸（米）',['宽 X','高 Y','深 Z'].map((axis,index)=>
    numeric(axis,item.scale[index]*size[index],.05,size[index]*.05,size[index]*50,value=>{
      const scale=[...item.scale] as Coordinates;
      scale[index]=value/size[index];change(item,{scale});
    })));
  panel.append(numeric('方向（°）',item.yaw,1,-360,360,yaw=>change(item,{yaw})));
  const extension=document.createElement('label'),axis=document.createElement('select');
  extension.textContent='延伸轴';
  axis.add(new Option('局部 X','x'));axis.add(new Option('局部 Z','z'));
  axis.value=item.extension.axis;
  axis.onchange=()=>change(item,{extension:{...item.extension,axis:axis.value as 'x'|'z'}});
  extension.append(axis);
  panel.append(extension,
    numeric('数量（含原件）',item.extension.count,1,1,maxCopies,count=>change(item,{extension:{...item.extension,count:Math.round(count)}})),
    numeric('模块间隙（米）',item.extension.gap,.1,0,200,gap=>change(item,{extension:{...item.extension,gap}})));
  const actions=document.createElement('div');actions.className='actions';
  const duplicate=button('复制'),separate=button('拆开延伸'),remove=button('删除');
  duplicate.onclick=()=>copy(item);separate.onclick=()=>split(item);remove.onclick=()=>erase(item);
  separate.disabled=item.extension.count===1;
  actions.append(duplicate,separate,remove);
  panel.append(actions);
}

function copy(item:MapPlacement) {
  const newItem={...item,id:nextId(),position:[item.position[0]+1,item.position[1],item.position[2]+1] as Coordinates};
  commit({...layout,placements:[...layout.placements,newItem]},'已复制模块',newItem.id);
}

function erase(item:MapPlacement) {
  commit({...layout,placements:layout.placements.filter(entry=>entry!==item)},'已删除模块',undefined);
}

function render() {
  const placements=layout.placements.filter(entry=>{
    if (entry.id.startsWith('reference-container-')) return entry.id.startsWith(`reference-container-${layout.reference}-`);
    if (/^(station-(building|object)-|sector-\d+$)/.test(entry.id)) return layout.reference==='sector07';
    if (layout.editableSector&&stationPlacementIds.has(entry.id)) return layout.reference==='sector07';
    return true;
  });
  const item=placements.find(entry=>entry.id===selected);
  selected=item?.id;
  projectName.value=layout.name;reference.value=layout.reference;
  el<HTMLButtonElement>('undo').disabled=!history.length;
  el<HTMLButtonElement>('redo').disabled=!future.length;
  const placeButton=el('place');
  placeButton.setAttribute('aria-pressed',String(placementMode));
  placeButton.textContent=placementMode?'取消摆放':'点击地图摆放';
  const editingContainers=layout.reference!=='blank' && (layout.editableContainers?.includes(layout.reference)??false);
  el<HTMLButtonElement>('container-template').disabled=layout.reference==='blank'||editingContainers;
  el<HTMLButtonElement>('sector-template').disabled=layout.reference==='sector07'&&Boolean(layout.editableSector);
  viewport.setReference(layout.reference,layout.replaces,editingContainers,Boolean(layout.editableSector));
  viewport.setPlacement(placementMode,floor());
  viewport.sync(placements,selected);
  inspector(item);
  const list=el('objects'),scroll=list.scrollTop;
  list.replaceChildren();
  const term=placedSearch.value.trim().toLowerCase();
  for (const [index,entry] of placements.entries()) {
    const name=entry.label??moduleById.get(entry.module)!.name;
    if (term&&!name.toLowerCase().includes(term)&&!entry.module.includes(term)) continue;
    const node=button((index+1)+'  '+name);
    node.dataset.placed=entry.id;
    node.setAttribute('aria-pressed',String(entry.id===selected));
    if (entry.extension.count>1) {
      const count=document.createElement('small');count.textContent='×'+entry.extension.count;node.append(count);
    }
    node.onclick=()=>{placementMode=false;selected=entry.id;render();};
    list.append(node);
  }
  list.scrollTop=scroll;
  el('count').textContent=placements.length+' 项 / '+placements.reduce((n,entry)=>n+entry.extension.count,0)+' 件';
}

search.oninput=renderLibrary;
placedSearch.oninput=render;
projectName.onchange=()=>commit({...layout,name:projectName.value.trim()||'未命名布局'});
reference.onchange=()=>{
  const next=reference.value as MapReference;
  if (commit(next==='sector07'?stationLayout(layout):{...layout,reference:next})) {
    selected=undefined;render();viewport.focus();
  }
};
layerInput.onchange=()=>{
  if (!Number.isFinite(layerInput.valueAsNumber)||Math.abs(layerInput.valueAsNumber)>5000) {
    layerInput.value='0';report('摆放平面高度无效，已设为 0 米。',true);
  }
  viewport.setPlacement(placementMode,floor());
};
el('place').onclick=()=>{placementMode=!placementMode;render();report(placementMode?'在网格平面上单击以摆放模块。':'已取消摆放');};
el('add-center').onclick=()=>placeAt([0,floor(),0]);
el<HTMLSelectElement>('snap').onchange=event=>viewport.setSnap(Number((event.target as HTMLSelectElement).value));
el('focus').onclick=()=>viewport.focus();
el('undo').onclick=()=>step(true);el('redo').onclick=()=>step(false);
el('new-layout').onclick=()=>{
  placementMode=false;
  if (commit(newLayout(),'已新建空白布局，可撤销恢复原布局。')) viewport.focus();
};
el('sector-template').onclick=()=>{
  if (commit(stationLayout(layout),
    '已载入转播站建筑、家具、室外摆件及容器，可撤销。',undefined)) viewport.focus();
};
el('market-template').onclick=()=>{
  const next=marketLayout();
  if (commit(next,'已载入丰裕超市模块摆件及容器，可撤销恢复原布局。')) viewport.focus();
};
el('container-template').onclick=()=>{
  if (layout.reference==='blank') return;
  const next=withReferenceContainers(layout,layout.reference);
  if (next!==layout) commit(next,'已载入 '+(next.placements.length-layout.placements.length)+' 个底图容器。');
};
const section=el<HTMLInputElement>('section');
section.onchange=()=>viewport.setSection(section.checked);
for (const node of document.querySelectorAll<HTMLButtonElement>('[data-view]')) node.onclick=()=>{
  for (const view of document.querySelectorAll('[data-view]')) view.setAttribute('aria-pressed',String(view===node));
  viewport.focus(node.dataset.view as 'top'|'perspective');
};
for (const node of document.querySelectorAll<HTMLButtonElement>('[data-tool]')) node.onclick=()=>{
  for (const tool of document.querySelectorAll('[data-tool]')) tool.setAttribute('aria-pressed',String(tool===node));
  viewport.setTool(node.dataset.tool as 'select'|'translate'|'rotate');
  if (placementMode) {placementMode=false;render();}
};

const file=el<HTMLInputElement>('file');
el('import').onclick=()=>file.click();
file.onchange=async()=>{
  const source=file.files?.[0];
  file.value='';
  if (!source) return;
  try {
    const next=withEditableSector(readLayout(JSON.parse(await source.text())));
    if (commit(next,'布局已导入')) viewport.focus();
  } catch (error) {report('导入失败 · '+(error as Error).message,true);}
};
el('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(layout,null,2)+'\n'],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;link.download='dead-frequency-map-layout.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  report('已导出布局 JSON');
};
document.addEventListener('keydown',event=>{
  if (viewport.cameraMoving||(event.target as HTMLElement).closest('input,select,textarea')) return;
  if ((event.ctrlKey||event.metaKey)&&['z','y'].includes(event.key.toLowerCase())) {
    event.preventDefault();step(event.key.toLowerCase()==='z'&&!event.shiftKey);return;
  }
  if (event.key==='Escape'&&placementMode) {placementMode=false;render();}
  const item=layout.placements.find(entry=>entry.id===selected);
  if (!item) return;
  if (event.key==='Delete') erase(item);
  if (event.key.toLowerCase()==='f') viewport.focus();
});
if (import.meta.hot) import.meta.hot.dispose(()=>viewport.dispose());
renderLibrary();render();viewport.focus();
