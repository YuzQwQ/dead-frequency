import { moduleById } from './map-modules.ts';
import { connectorProps, perimeterProps } from './sector-connectors.ts';
import { containerSites } from './sector-layout.ts';
import { marketAuthoredLayout, marketContainers } from './supermarket.ts';
import { coastalContainers } from './coastal-layout.ts';
import { sectorEditables } from './sector-editables.ts';
import stationAuthoredLayout from '../assets/maps/sector07-layout.json' with {type:'json'};

export type Coordinates=[number,number,number];
export type MapReference='blank'|'sector07'|'supermarket'|'coastal_highway';
export type ContainerReference=Exclude<MapReference,'blank'>;
export type MapPlacement={
  id:string; module:string; position:Coordinates; yaw:number; scale:Coordinates; tint?:number; label?:string;
  extension:{axis:'x'|'z'; count:number; gap:number};
};
export type MapLayout={version:1; name:string; reference:MapReference; placements:MapPlacement[];
  replaces?:'sector07'|'supermarket'; editableContainers?:ContainerReference[]; editableSector?:true};
export const mapReferences:Record<MapReference,string>={
  blank:'空白场地',sector07:'07 号转播站',supermarket:'丰裕超市',coastal_highway:'临海公路街区',
};
export const maxPlacements=1000;
export const maxCopies=64;
export const maxInstances=1600;

export const newLayout=():MapLayout=>({version:1,name:'未命名布局',reference:'blank',placements:[]});
export function placement(id:string,module:string,position:Coordinates):MapPlacement {
  return {id,module,position,yaw:0,scale:[1,1,1],extension:{axis:'x',count:1,gap:0}};
}

export function withEditableSector(layout:MapLayout):MapLayout {
  if (layout.reference!=='sector07'||layout.editableSector) return layout;
  const outdoors=layout.replaces==='sector07' ? [] : [...connectorProps,...perimeterProps].map((prop,index):MapPlacement=>({
      ...placement('sector-'+(index+1),prop.kind,[prop.x,0,prop.z]),
      yaw:prop.quarter*90,scale:[prop.scale,prop.scale,prop.scale],tint:prop.color,
  }));
  const structures=sectorEditables.map(asset=>placement(asset.id,asset.id,[...asset.position]));
  return withReferenceContainers({...layout,editableSector:true,
    placements:[...layout.placements,...outdoors,...structures]},'sector07');
}

export function marketLayout():MapLayout {
  return readLayout(marketAuthoredLayout);
}

export function stationLayout(draft=newLayout()):MapLayout {
  const station=readLayout(stationAuthoredLayout);
  if (draft.editableSector) return {...draft,reference:'sector07'};
  const ids=new Set(station.placements.map(item=>item.id));
  const used=new Set([...ids,...draft.placements.map(item=>item.id)]);
  let sequence=0;
  const extra=draft.placements.map(item=>{
    if (!ids.has(item.id)) return item;
    let id:string;
    do id='module-'+(++sequence); while (used.has(id));
    used.add(id);
    return {...item,id};
  });
  return {...station,name:draft.name==='未命名布局'?'07 号转播站':draft.name,
    editableContainers:[...new Set([...(station.editableContainers??[]),...(draft.editableContainers??[])])],
    placements:[...extra,...station.placements]};
}

export function withReferenceContainers(layout:MapLayout,reference:ContainerReference):MapLayout {
  const enabled=layout.editableContainers??[];
  if (enabled.includes(reference)) return layout;
  const sites=reference==='sector07'?containerSites:reference==='supermarket'?marketContainers:coastalContainers;
  return {...layout,editableContainers:[...enabled,reference],placements:[
    ...layout.placements,
    ...sites.map((site,index)=>({
      ...placement(`reference-container-${reference}-${index+1}`,
        'register' in site&&site.register?'container-register':'container-'+site.kind,[site.x,site.y??0,site.z]),
      label:site.name,
    })),
  ]};
}

export function extensionStep(item:MapPlacement,size:Coordinates) {
  const index=item.extension.axis==='x'?0:2;
  return size[index]*item.scale[index]+item.extension.gap;
}

export function repeatedPositions(item:MapPlacement,size:Coordinates):Coordinates[] {
  const {axis,count}=item.extension;
  const step=extensionStep(item,size);
  const yaw=item.yaw*Math.PI/180;
  const dx=(axis==='x'?Math.cos(yaw):Math.sin(yaw))*step;
  const dz=(axis==='x'?-Math.sin(yaw):Math.cos(yaw))*step;
  return Array.from({length:count},(_,index)=>[item.position[0]+dx*index,item.position[1],item.position[2]+dz*index]);
}

const record=(value:unknown):value is Record<string,unknown> =>
  typeof value==='object'&&value!==null&&!Array.isArray(value);
const range=(value:unknown,min:number,max:number):value is number =>
  typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
const triple=(value:unknown,min:number,max:number):value is Coordinates =>
  Array.isArray(value)&&value.length===3&&value.every(number=>range(number,min,max));

export function readLayout(value:unknown):MapLayout {
  if (!record(value)||value.version!==1||typeof value.name!=='string'||value.name.length>80||
    typeof value.reference!=='string'||!Object.hasOwn(mapReferences,value.reference)||
    !Array.isArray(value.placements)||value.placements.length>maxPlacements)
    throw Error('布局格式或版本无效');
  const ids=new Set<string>();
  let total=0;
  const placements=value.placements.map((item:unknown,index:number):MapPlacement=>{
    if (!record(item)||typeof item.id!=='string'||!item.id||item.id.length>80||ids.has(item.id)||
      typeof item.module!=='string'||!moduleById.has(item.module)||
      !triple(item.position,-5000,5000)||!triple(item.scale,.05,50)||!range(item.yaw,-360,360)||
      (item.label!==undefined&&(typeof item.label!=='string'||item.label.length>80))||
      (item.tint!==undefined&&(!range(item.tint,0,0xffffff)||!Number.isInteger(item.tint)))||
      !record(item.extension)||(item.extension.axis!=='x'&&item.extension.axis!=='z')||
      !range(item.extension.count,1,maxCopies)||!Number.isInteger(item.extension.count)||!range(item.extension.gap,0,200))
      throw Error('第 '+(index+1)+' 个模块的尺寸、坐标或引用无效');
    ids.add(item.id);
    total+=item.extension.count;
    return {id:item.id,module:item.module,position:[...item.position],yaw:item.yaw,scale:[...item.scale],tint:item.tint,
      ...(item.label!==undefined?{label:item.label}:{}),
      extension:{axis:item.extension.axis,count:item.extension.count,gap:item.extension.gap}};
  });
  if (total>maxInstances) throw Error('摆放总量超过 '+maxInstances+' 个模块');
  if (value.replaces!==undefined&&value.replaces!=='sector07'&&value.replaces!=='supermarket')
    throw Error('布局中的原场景引用无效');
  if (value.editableSector!==undefined&&value.editableSector!==true) throw Error('转播站编辑状态无效');
  const editableContainers=value.editableContainers;
  if (editableContainers!==undefined&&(!Array.isArray(editableContainers)||editableContainers.some(reference=>
    reference!=='sector07'&&reference!=='supermarket'&&reference!=='coastal_highway')))
    throw Error('布局中的容器底图引用无效');
  const replaces=value.replaces??(!value.editableSector&&value.reference==='sector07'&&
    placements.some(item=>/^sector-\d+$/.test(item.id))?'sector07':undefined);
  return {version:1,name:value.name,reference:value.reference as MapReference,placements,...(replaces?{replaces}:{}),
    ...(value.editableSector?{editableSector:true}:{}),
    ...(editableContainers?{editableContainers}:{})};
}
