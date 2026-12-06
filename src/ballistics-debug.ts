import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { ammunition, armorDefinition, armorIds, armorMaterials, ballisticArmor, calibers, humanHealth, isAmmo, regionLabels, regions } from './ballistics-data.ts';
import type { AmmoId, HitRegion } from './ballistics-data.ts';
import { resolveBallistic } from './ballistics.ts';
import { actorVolumes, playerVolumes } from './human-hit.ts';
import { stack } from './inventory.ts';
import type { Stack } from './inventory.ts';
import type { ItemId } from './data.ts';
import { ammoIds, isAnomaly, items, weapons } from './data.ts';
import type { ActorModel } from './assets.ts';
import type { Raid } from './raid.ts';
import type { CombatLog } from './combat-log.ts';

const option=(id:string,label:string)=>`<option value="${id}">${label}</option>`;
const format=(value:number)=>value.toFixed(2);

export class BallisticsDebug {
  readonly root=document.createElement('details');
  private readonly hitboxes=new Group();
  private readonly box=new BoxGeometry();
  private readonly materials=Object.fromEntries(Object.keys(regions).map((zone,index)=>[
    zone,new MeshBasicMaterial({color:[0xff7768,0x85bcff,0xa0c8ca,0x7ce8b0,0x46b887,0xffdd81,0xda9d57][index],
      wireframe:true,depthTest:false,transparent:true,opacity:.56}),
  ])) as Record<HitRegion,MeshBasicMaterial>;
  private readonly meshes:Mesh[]=[];
  private readonly live=document.createElement('div');
  private readonly death=document.createElement('section');
  private lastRecord?:CombatLog['records'][number];

  constructor(private draw:()=>void,grant:(entry:Stack)=>string) {
    this.root.className='ballistics-debug';
    this.root.innerHTML=`<summary>战斗测试 · DEV</summary><form>
      <label>筛选口径 <select name="caliber"><option value="">全部</option>${Object.entries(calibers).map(([id,{name}])=>option(id,name)).join('')}</select></label>
      <label>筛选等级 <select name="ammoTier"><option value="">全部</option>${[1,2,3,4,5].map(tier=>option(String(tier),String(tier))).join('')}</select></label>
      <label>型号或 ID <input name="ammoQuery" type="search"></label>
      <label>弹种 <select name="ammo"></select></label>
      <label>生成数量 <input name="qty" type="number" min="1" max="600" value="12"></label>
      <button type="button" data-grant>生成到调试仓库</button>
      <label>装备类型 <select name="armorSlot"><option value="">全部防护装备</option><option value="armor">身体护甲</option><option value="helmet">头盔</option></select></label>
      <label>筛选防护等级 <select name="armorTier"><option value="">全部</option>${[1,2,3,4].map(tier=>option(String(tier),String(tier))).join('')}</select></label>
      <label>筛选护甲材质 <select name="armorMaterial"><option value="">全部</option>${Object.entries(armorMaterials).map(([id,{name}])=>option(id,name)).join('')}</select></label>
      <label>装备名称或 ID <input name="armorQuery" type="search"></label>
      <label>目标护甲 <select name="armor"></select></label>
      <label>部位 <select name="region">${Object.keys(regions).map(id=>option(id,regionLabels[id as HitRegion])).join('')}</select></label>
      <label>防护等级 <input name="tier" type="number" min="1" max="6" placeholder="按装备"></label>
      <label>材质 <select name="material"><option value="">按装备</option>${Object.keys(armorMaterials).map(id=>option(id,armorMaterials[id as keyof typeof armorMaterials].name)).join('')}</select></label>
      <label>耐久 <input name="durability" type="number" min="0" step="any"></label>
      <label>当前最大耐久 <input name="armorMaximum" type="number" min="0" step="any"></label>
      <button type="button" data-damage-armor>设为损坏</button><button type="button" data-wear-armor>模拟永久损耗</button>
      <button type="button" data-grant-armor>生成护甲到调试仓库</button>
      <label>生命值 <input name="hp" type="number" min="0" max="${humanHealth}" value="${humanHealth}" step="any"></label>
      <label><input name="hitboxes" type="checkbox">显示局内命中体</label>
      <button type="submit">测试一发</button><button type="button" data-reset>重置生命值和耐久</button>
      <pre role="status"></pre></form>`;
    this.live.className='combat-last-hit';
    this.death.hidden=true;
    this.root.append(this.live,this.death);
    const form=this.root.querySelector('form')!,field=(id:string)=>form.elements.namedItem(id) as HTMLInputElement;
    const output=form.querySelector('pre')!;
    const filter=()=>{
      const selected=field('ammo').value,query=field('ammoQuery').value.trim().toLowerCase();
      const matches=ammoIds.filter(id=>{
        const info=ammunition[id];
        return (!field('caliber').value||info.caliber===field('caliber').value)&&
          (!field('ammoTier').value||String(info.tier)===field('ammoTier').value)&&
          (!query||info.model.toLowerCase().includes(query)||id.includes(query));
      });
      field('ammo').innerHTML=matches.map(id=>option(id,items[id].name)).join('');
      if (matches.some(id=>id===selected)) field('ammo').value=selected;
      form.querySelectorAll<HTMLButtonElement>('[data-grant],button[type=submit]').forEach(button=>button.disabled=!matches.length);
    };
    for (const id of ['caliber','ammoTier','ammoQuery']) field(id).oninput=filter;
    filter();
    form.querySelector<HTMLButtonElement>('[data-grant]')!.onclick=()=>{
      const id=field('ammo').value,qty=field('qty').valueAsNumber;
      if (!isAmmo(id)||!Number.isInteger(qty)||qty<1||qty>600) {output.textContent='请输入 1–600 的整数';return;}
      output.textContent=grant(stack(id,qty));
    };
    const reset=()=>{
      const def=armorDefinition(field('armor').value);
      field('durability').value=String(def?.max??0);
      field('durability').max=String(def?.max??0);
      field('armorMaximum').value=field('armorMaximum').max=String(def?.max??0);
      field('tier').value=def?String(def.level):'';
      field('material').value=def?.material??'';
      field('hp').value=String(humanHealth);
      output.textContent='';
    };
    const filterArmor=()=>{
      const selected=field('armor').value,query=field('armorQuery').value.trim().toLowerCase();
      const matches=armorIds.filter(id=>{
        const armor=ballisticArmor[id];
        return (!field('armorSlot').value||armor.slot===field('armorSlot').value)&&
          (!field('armorTier').value||String(armor.level)===field('armorTier').value)&&
          (!field('armorMaterial').value||armor.material===field('armorMaterial').value)&&
          (!query||armor.name.toLowerCase().includes(query)||id.toLowerCase().includes(query));
      });
      field('armor').innerHTML=option('','无护甲')+matches.map(id=>option(id,items[id].name)).join('');
      const filtering=['armorSlot','armorTier','armorMaterial','armorQuery'].some(id=>Boolean(field(id).value));
      field('armor').value=matches.some(id=>id===selected)?selected:(filtering?matches[0]??'':'');
      reset();
    };
    for (const id of ['armorSlot','armorTier','armorMaterial','armorQuery']) field(id).oninput=filterArmor;
    const configuredArmor=()=>{
      const id=field('armor').value,def=armorDefinition(id);
      if (!def) return;
      const entry=stack(id as ItemId);
      entry.maxDurability=Math.max(0,Math.min(def.max,field('armorMaximum').valueAsNumber||0));
      entry.integrity=Math.max(0,Math.min(entry.maxDurability,field('durability').valueAsNumber||0));
      return entry;
    };
    form.querySelector<HTMLButtonElement>('[data-damage-armor]')!.onclick=()=>{field('durability').value='0';};
    form.querySelector<HTMLButtonElement>('[data-wear-armor]')!.onclick=()=>{
      const def=armorDefinition(field('armor').value);
      if (!def) return;
      field('armorMaximum').value=field('durability').value=String(Math.floor(def.max*.7));
    };
    form.querySelector<HTMLButtonElement>('[data-grant-armor]')!.onclick=()=>{
      const entry=configuredArmor();
      output.textContent=entry?grant(entry):'请选择一种防护装备';
    };
    field('armor').onchange=reset;
    field('hitboxes').onchange=()=>this.draw();
    form.querySelector<HTMLButtonElement>('[data-reset]')!.onclick=reset;
    form.onsubmit=event=>{
      event.preventDefault();
      const armor=configuredArmor();
      let hp=field('hp').valueAsNumber;
      const shot=field('ammo').value as AmmoId,region=field('region').value as HitRegion;
      const override={level:field('tier').valueAsNumber||undefined,
        material:(field('material').value||undefined) as keyof typeof armorMaterials|undefined};
      const lines:string[]=[];
      for (let i=0;i<ammunition[shot].projectileCount&&hp>0;i++) {
        const result=resolveBallistic(shot,region,hp,armor,1,override);
        hp=Math.max(0,hp-result.healthDamage);
        if (armor) armor.integrity=Math.max(0,armor.integrity!-result.durabilityLoss);
        const outcome=result.protection===0?'普通命中':result.penetrated?'穿透':'阻挡';
        lines.push(`第 ${i+1} 颗 ${outcome} · 伤害 ${result.healthDamage.toFixed(2)} · 防护 ${result.protection.toFixed(2)} · 磨损 ${result.durabilityLoss.toFixed(2)}`);
      }
      output.textContent=lines.join('\n');
      field('hp').value=String(hp);
      field('durability').value=String(armor?.integrity??0);
    };
    filterArmor();
    document.body.append(this.root);
  }

  update(group:Group|undefined,raid:Raid|undefined) {
    const latest=raid?.combatLog?.records.at(-1);
    if (latest&&latest!==this.lastRecord) {
      this.lastRecord=latest;
      const zone=latest.hitZone?regionLabels[latest.hitZone]:'未记录部位';
      this.live.textContent=`最近命中 · ${latest.label} → ${latest.targetId} · ${zone} · ${format(latest.finalDamage)} HP`;
    }
    if (!group||!raid||!this.root.querySelector<HTMLInputElement>('input[name="hitboxes"]')?.checked) {
      this.hitboxes.removeFromParent();
      return;
    }
    if (this.hitboxes.parent!==group) group.add(this.hitboxes);
    const volumes=[...playerVolumes(raid.player),...raid.enemies.units
      .filter(unit=>!unit.gone&&unit.state!=='dead'&&!isAnomaly(unit.kind))
      .flatMap(unit=>actorVolumes(unit.model as ActorModel))];
    const size=new Vector3(),center=new Vector3();
    for (const [i,{box,matrix,region}] of volumes.entries()) {
      let mesh=this.meshes[i];
      if (!mesh) {
        mesh=new Mesh(this.box,this.materials[region]);
        mesh.matrixAutoUpdate=false;
        this.hitboxes.add(mesh);this.meshes.push(mesh);
      }
      mesh.material=this.materials[region];
      box.getSize(size);box.getCenter(center);
      mesh.visible=true;
      mesh.matrix.makeScale(size.x,size.y,size.z).setPosition(center).premultiply(matrix);
      mesh.matrixWorldNeedsUpdate=true;
    }
    for (let i=volumes.length;i<this.meshes.length;i++) this.meshes[i].visible=false;
  }

  reset() {
    this.lastRecord=undefined;
    this.live.textContent='';
    this.death.replaceChildren();
    this.death.hidden=true;
  }

  showDeath(log:CombatLog|undefined) {
    const analysis=log?.death();
    if (!analysis) return;
    this.root.open=true;
    this.death.hidden=false;
    const heading=document.createElement('h3');
    heading.textContent='死亡分析 · DEV';
    const metrics=document.createElement('p');
    metrics.textContent=`交战生存时间 ${analysis.survival===undefined?'无感知记录':format(analysis.survival)+' s'} · 实际 TTK ${format(analysis.ttk)} s · 敌人 ${analysis.attackers} · 累计有效伤害 ${format(analysis.total)} HP`;
    const table=document.createElement('table');
    const columns=table.createTHead().insertRow();
    for (const label of ['时间','来源','部位','伤害','剩余 HP']) {
      const cell=document.createElement('th');cell.scope='col';cell.textContent=label;columns.append(cell);
    }
    const body=table.createTBody(),start=analysis.hits[0].timestamp;
    for (const hit of analysis.hits) {
      const row=body.insertRow();
      for (const value of [format(hit.timestamp-start)+' s',`${hit.label} (${hit.attackerId})`,
        hit.hitZone?regionLabels[hit.hitZone]:'—',format(hit.finalDamage),format(hit.healthAfter)]) {
        row.insertCell().textContent=value;
      }
    }
    this.death.replaceChildren(heading,metrics,table);
    this.death.scrollIntoView({block:'nearest'});
  }

  dispose() {
    this.root.remove();
    this.hitboxes.removeFromParent();
    this.box.dispose();
    for (const material of Object.values(this.materials)) material.dispose();
  }
}

export const debugCombatItems=():ItemId[]=>[
  ...Object.keys(ammunition) as AmmoId[],
  ...Object.keys(weapons) as (keyof typeof weapons)[],
];
