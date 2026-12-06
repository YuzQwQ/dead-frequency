import { AmbientLight, DirectionalLight, GridHelper, HemisphereLight, Mesh, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { AssetFactory } from '../assets.ts';
import { items, slotNames } from '../data.ts';
import type { Slot } from '../data.ts';
import { characterKit, stack } from '../inventory.ts';
import { armorIds, ballisticArmor } from '../ballistics-data.ts';
import type { WearableId } from '../wearables.ts';
import type { HumanPose } from '../human-motion.ts';
import type { HumanRevision, HumanStyle } from '../human-model.ts';
import type { ShoulderProfile } from '../human-outfits.ts';
import { appearanceLabels, appearanceOptions, appearanceParts, defaultAppearance, facePresets, matchingFacePreset, npcAppearance, randomAppearance } from '../appearance.ts';
import type { Appearance, AppearancePart } from '../appearance.ts';
import type { EyeTreatment } from '../cartoon-face.ts';
import { directorAppearance } from '../director.ts';
import './character-preview.css';

const choices={
  helmet:['knitCap','workCap',...armorIds.filter(id=>ballisticArmor[id].slot==='helmet')],
  headset:['headsetScout','headsetQuiet'],
  armor:armorIds.filter(id=>ballisticArmor[id].slot==='armor'),
  rig:['rigLight','rigStandard','rigUtility','rigTactical'],
  backpack:['packSmall','packTactical','packLegacy','packPatrol','packExpedition'],
} as const;
type Look=Partial<Record<keyof typeof choices,WearableId>>;
const presets:Record<string,Look>={
  '无装备':{},
  '毛线帽':{helmet:'knitCap'},
  '鸭舌帽':{helmet:'workCap'},
  '头盔':{helmet:'helmetLight'},
  '耳机':{headset:'headsetScout'},
  '头盔＋耳机':{helmet:'helmet_highcut',headset:'headsetQuiet'},
  '护甲':{armor:'vest'},
  '弹挂':{rig:'rigStandard'},
  '护甲＋弹挂':{armor:'plate',rig:'rigUtility'},
  '背包':{backpack:'packSmall'},
  '完整装备':{helmet:'helmet_composite',headset:'headsetQuiet',armor:'plate',rig:'rigUtility',backpack:'packTactical'},
  '重型突击装备':{helmet:'helmet_heavy_assault',armor:'armor_heavy_assault',rig:'rigUtility',backpack:'packTactical'},
  '台长装备':{armor:'plate',rig:'rigStandard',backpack:'packSmall'},
};

const views={'正面':0,'侧面':Math.PI/2,'背面':Math.PI,'斜侧':Math.PI*.23,'后斜侧':Math.PI*.78};
const poses:Record<string,HumanPose>={
  '站立':'stand','持枪':'armed','瞄准':'ready','下蹲':'crouch','抬臂 45°':'raised45','抬臂 90°':'raised90','行走':'walk','持枪奔跑':'run',
};
const outfits={'玩家制服':'uniform','受雇回收员':'salvager','拾荒者':'scav','台长':'director'} as const;
const stage=document.querySelector<HTMLElement>('#canvas')!;
const equipment=document.querySelector<HTMLElement>('#equipment')!;
const appearancePanel=document.querySelector<HTMLElement>('#appearance')!;
const stats=document.querySelector<HTMLOutputElement>('#stats')!;
const shoulderSelect=document.querySelector<HTMLSelectElement>('#shoulder-profile')!;
const look:Look={};
const kit=characterKit('character-preview');
kit.appearance={...defaultAppearance};

function buttonPanel(selector:string,labels:string[],initial:string,change:(value:string)=>void) {
  const panel=document.querySelector<HTMLElement>(selector)!;
  const buttons=labels.map(label=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.addEventListener('click',()=>change(label));
    panel.append(button);
    return button;
  });
  const select=(label:string)=>{
    for (const button of buttons) button.setAttribute('aria-pressed',String(button.textContent===label));
  };
  select(initial);
  return select;
}

function addOptions(panel:HTMLElement,name:string,label:string,options:readonly (readonly [string,string])[]) {
  const row=document.createElement('label');
  row.textContent=label;
  const select=document.createElement('select');
  select.name=name;
  for (const [value,text] of options) select.add(new Option(text,value));
  row.append(select);
  panel.append(row);
}
for (const part of appearanceParts) addOptions(appearancePanel,part,appearanceLabels[part],
  appearanceOptions[part].map((name,index)=>[String(index),name]));
for (const [slot,ids] of Object.entries(choices)) addOptions(equipment,slot,slotNames[slot as Slot],
  [['','无'],...ids.map(id=>[id,items[id].name] as const)]);

const assets=new AssetFactory();
const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.01,25);
const renderer=new WebGLRenderer({alpha:true,antialias:true});
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));
renderer.setClearAlpha(0);
stage.append(renderer.domElement);
const key=new DirectionalLight(0xf5ead2,2.1);
const rim=new DirectionalLight(0xc0d3d7,1.5);
key.position.set(-3,5,-4);rim.position.set(3,3,3);
const lights=[key,rim,new AmbientLight(0xd4dcd6,.5),new HemisphereLight(0xe7e9cd,0x6e7063,1.5)];
scene.add(...lights);
const floor=new GridHelper(4,16,0x556354,0x343e38);
floor.position.y=-.004;scene.add(floor);
let actor:ReturnType<AssetFactory['humanMotionPreview']>|undefined;
let mode:HumanPose='stand',raf=0,phase=0,style:HumanStyle='uniform',revision:HumanRevision='v2';
let angle=views['斜侧'],headOnly=false;
let drag:{pointer:number;x:number}|undefined;
const focus=new Vector3();

function draw() {
  const {clientWidth:width,clientHeight:height}=stage;
  if (!width||!height) return;
  const aspect=width/height;
  const vertical=headOnly?Math.max(.25,.21/aspect):Math.max(1.03,.56/aspect);
  camera.left=-vertical*aspect;camera.right=vertical*aspect;camera.top=vertical;camera.bottom=-vertical;
  focus.set(0,.89,0);
  if (headOnly&&actor) {
    actor.head.getObjectByName('head visuals')!.getWorldPosition(focus);
    focus.y+=.105;
  }
  camera.position.set(focus.x+Math.sin(angle)*4,focus.y+(headOnly?.15:.39),focus.z-Math.cos(angle)*4);
  camera.lookAt(focus);
  camera.updateProjectionMatrix();
  renderer.setSize(width,height,false);
  renderer.render(scene,camera);
}

function updateStats() {
  let triangles=0,meshes=0;
  actor?.root.traverseVisible(part=>{
    if (!(part instanceof Mesh)) return;
    triangles+=(part.geometry.index?.count??part.geometry.getAttribute('position').count)/3;
    meshes++;
  });
  stats.value=revision.toUpperCase()+' · '+triangles+' 个三角面 · '+meshes+' 个网格';
}

function refresh() {
  if (!actor) return;
  const appearance=kit.appearance!;
  for (const select of appearancePanel.querySelectorAll('select')) select.value=String(appearance[select.name as AppearancePart]);
  selectFace(matchingFacePreset(appearance)?.label??'');
  actor.updateAppearance();
  actor.pose(mode,phase);
  updateStats();
  draw();
}

function updateGear(preset='') {
  for (const slot of Object.keys(choices) as (keyof Look)[]) {
    const id=look[slot];
    if (id) kit.gear[slot]=stack(id);
    else delete kit.gear[slot];
  }
  for (const select of equipment.querySelectorAll('select')) select.value=look[select.name as keyof Look]??'';
  actor?.updateGear();
  selectPreset(preset);
  updateStats();
  draw();
}

function build() {
  actor?.root.removeFromParent();
  actor?.disposeSleeves();
  if (style==='director') kit.gear.primary=stack('akm');
  else delete kit.gear.primary;
  const profile=(shoulderSelect.value||undefined) as ShoulderProfile|undefined;
  actor=assets.humanMotionPreview(kit,style,0,revision,profile);
  scene.add(actor.root);
  refresh();
}

const selectPreset=buttonPanel('#presets',Object.keys(presets),'无装备',value=>{
  for (const key of Object.keys(choices) as (keyof Look)[]) delete look[key];
  Object.assign(look,presets[value]);
  updateGear(value);
});
const selectOutfit=buttonPanel('#outfits',Object.keys(outfits),'玩家制服',value=>{
  style=outfits[value as keyof typeof outfits];
  kit.appearance=style==='director'?{...directorAppearance}:style==='uniform'?{...defaultAppearance}:npcAppearance(style,()=>.36);
  selectOutfit(value);
  build();
});
const selectFace=buttonPanel('#faces',facePresets.map(preset=>preset.label),'标准',value=>{
  const {brows,eyes,mouth,beard}=facePresets.find(entry=>entry.label===value)!;
  Object.assign(kit.appearance!,{brows,eyes,mouth,beard});
  refresh();
});
const selectRevision=buttonPanel('#revision',['V1','V2'],'V2',value=>{
  const next=value.toLowerCase() as HumanRevision;
  if (next===revision) return;
  revision=next;
  shoulderSelect.disabled=revision==='v1';
  selectRevision(value);
  build();
});
shoulderSelect.addEventListener('change',build);
const selectFraming=buttonPanel('#framing',['全身','头部'],'全身',value=>{
  headOnly=value==='头部';
  selectFraming(value);
  draw();
});

const comparison=document.querySelector<HTMLDialogElement>('#eye-comparison')!;
const jawComparison=document.querySelector<HTMLDialogElement>('#jaw-comparison')!;
const shoulderComparison=document.querySelector<HTMLDialogElement>('#shoulder-comparison')!;
const comparisonKit=characterKit('shoulder-preview');
const {brows,eyes,mouth,beard}=facePresets.find(preset=>preset.id==='serious')!;
const seriousLook={...defaultAppearance,brows,eyes,mouth,beard};
const comparisonScene=new Scene();
comparisonScene.add(...lights.map(light=>light.clone()));
const comparisonCamera=new OrthographicCamera(-1,1,1,-1,.01,25);
function renderComparison(dialog:HTMLDialogElement,appearance:Appearance,defaultAngle=0) {
  try {
    for (const canvas of dialog.querySelectorAll('canvas')) {
      const angle=canvas.dataset.angle==='oblique'?Math.PI/6:defaultAngle;
      const look=canvas.dataset.head===undefined?appearance:{...appearance,head:Number(canvas.dataset.head)};
      const profile=canvas.dataset.shoulder as ShoulderProfile|undefined;
      const trial=profile?assets.humanMotionPreview({...comparisonKit,appearance:look},'uniform',0,'v2',profile):undefined;
      trial?.pose('stand',0);
      const model=trial?{root:trial.root,dispose:trial.disposeSleeves}:assets.humanHead(look,canvas.dataset.eyes as EyeTreatment|undefined);
      const focusY=profile?1.39:.116;
      comparisonCamera.position.set(Math.sin(angle)*4,focusY+(profile?.23:.044),-Math.cos(angle)*4);
      comparisonCamera.lookAt(0,focusY,0);
      const vertical=profile?.367:.166,horizontal=vertical*canvas.width/canvas.height;
      comparisonCamera.top=vertical;comparisonCamera.bottom=-vertical;
      comparisonCamera.left=-horizontal;comparisonCamera.right=horizontal;
      comparisonCamera.updateProjectionMatrix();
      renderer.setSize(canvas.width,canvas.height,false);
      comparisonScene.add(model.root);
      try {
        renderer.render(comparisonScene,comparisonCamera);
        const ctx=canvas.getContext('2d')!;
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(renderer.domElement,0,0,canvas.width,canvas.height);
      } finally {
        model.root.removeFromParent();
        model.dispose();
      }
    }
  } finally {draw();}
}
const selectComparisonAngle=buttonPanel('#comparison-angle',['正面','斜侧'],'正面',value=>{
  selectComparisonAngle(value);
  renderComparison(comparison,defaultAppearance,value==='正面'?0:Math.PI/6);
});
document.querySelector('#compare-eyes')!.addEventListener('click',()=>{
  comparison.showModal();
  selectComparisonAngle('正面');
  renderComparison(comparison,defaultAppearance);
});
document.querySelector('#compare-jaw')!.addEventListener('click',()=>{
  jawComparison.showModal();
  renderComparison(jawComparison,seriousLook);
});
document.querySelector('#compare-shoulders')!.addEventListener('click',()=>{
  shoulderComparison.showModal();
  renderComparison(shoulderComparison,seriousLook);
});

const selectView=buttonPanel('[aria-label="观察角度"]',Object.keys(views),'斜侧',value=>{
  angle=views[value as keyof typeof views];
  selectView(value);
  draw();
});
const selectMotion=buttonPanel('#motion',Object.keys(poses),'站立',value=>{
  mode=poses[value];phase=0;
  selectMotion(value);
  cancelAnimationFrame(raf);
  refresh();
  if (mode==='walk'||mode==='run') {
    const start=performance.now();
    const tick=(now:number)=>{
      phase=(now-start)*(mode==='run'?.008:.0046);
      actor?.pose(mode,phase);
      draw();
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
  }
});
for (const action of ['随机外观','恢复默认','导出 JSON']) {
  const button=document.createElement('button');
  button.type='button';button.textContent=action;
  document.querySelector('#actions')!.append(button);
  button.addEventListener('click',()=>{
    if (action==='导出 JSON') {
      const url=URL.createObjectURL(new Blob([JSON.stringify(kit.appearance,null,2)],{type:'application/json'}));
      const link=document.createElement('a');
      link.href=url;link.download='dead-frequency-appearance.json';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      return;
    }
    const appearance=action==='恢复默认' ? {...defaultAppearance} : randomAppearance();
    if (action==='随机外观') for (const part of ['upper','lower','gloves','boots'] as const)
      appearance[part]=Math.floor(Math.random()*appearanceOptions[part].length);
    kit.appearance=appearance;
    refresh();
  });
}
appearancePanel.addEventListener('change',event=>{
  const select=event.target as HTMLSelectElement;
  kit.appearance![select.name as AppearancePart]=Number(select.value);
  refresh();
});
equipment.addEventListener('change',event=>{
  const select=event.target as HTMLSelectElement,slot=select.name as keyof Look;
  if (select.value) look[slot]=select.value as WearableId;
  else delete look[slot];
  updateGear();
});
const canvas=renderer.domElement;
canvas.addEventListener('pointerdown',event=>{
  if (event.button!==0) return;
  canvas.setPointerCapture(event.pointerId);drag={pointer:event.pointerId,x:event.clientX};
});
canvas.addEventListener('pointermove',event=>{
  if (drag?.pointer!==event.pointerId) return;
  angle-=(event.clientX-drag.x)*.011;drag.x=event.clientX;
  selectView('');draw();
});
canvas.addEventListener('lostpointercapture',()=>{drag=undefined;});
const resize=new ResizeObserver(draw);
resize.observe(stage);
build();
if (import.meta.hot) import.meta.hot.dispose(()=>{
  cancelAnimationFrame(raf);resize.disconnect();floor.geometry.dispose();
  (Array.isArray(floor.material)?floor.material:[floor.material]).forEach(material=>material.dispose());
  actor?.disposeSleeves();assets.dispose();renderer.dispose();
});
