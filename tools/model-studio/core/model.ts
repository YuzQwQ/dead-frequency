import * as T from 'three';
import { geometryKey, materials, mirroredGeometry, primitiveGeometry } from './geometry.ts';
import { attachments, reflection, repeats, rotation } from './placement.ts';
import { ModelError, parseModel, problem } from './protocol.ts';
import type { Issue, Part } from './protocol.ts';

type SourcePart={part:Part;index:number};
type Instance={entry:SourcePart;matrix:T.Matrix4;geometry:T.BufferGeometry;visible:boolean};
type Resolved={bounds:T.Box3;poses:T.Matrix4[];pieces:Instance[]};
const MAX_INSTANCES=2048,MAX_TRIANGLES=500_000;
const at=(entry:SourcePart,key:string)=>`parts[${entry.index}].${key}`;
const issue=(entry:SourcePart,code:string,key:string,message:string,suggestion:string)=>
  problem(code,at(entry,key),message,suggestion,entry.part.id);
const fail=(value:Issue):never=>{throw new ModelError([value]);};
const measure=(instances:Instance[])=>{
  const bounds=new T.Box3(),scratch=new T.Box3();
  for (const instance of instances) bounds.union(scratch.copy(instance.geometry.boundingBox!).applyMatrix4(instance.matrix));
  return bounds;
};
const rounded=(p:T.Vector3)=>p.toArray().map(value=>Number(value.toFixed(6))||0);

export function buildModel(raw:unknown) {
  const source=parseModel(raw),warnings:Issue[]=[];
  const byId=new Map<string,SourcePart>(),byParent=new Map<string|undefined,SourcePart[]>();
  const geo=new Map<string,T.BufferGeometry>(),surfaces=new Map<string,T.MeshStandardMaterial>();
  for (const [index,part] of source.parts.entries()) {
    const entry={part,index};
    byId.set(part.id,entry);
    if (!byParent.has(part.parent)) byParent.set(part.parent,[]);
    byParent.get(part.parent)!.push(entry);
  }
  const dispose=()=>{geo.forEach(resource=>resource.dispose());surfaces.forEach(resource=>resource.dispose());};
  const errors:Issue[]=[];
  for (const entry of byId.values()) {
    const {part}=entry;
    if (part.parent && byId.get(part.parent)?.part.type!=='group')
      errors.push(issue(entry,'INVALID_PARENT','parent',`父组 ${part.parent} 不存在或不是 group`,'指定一个已定义的 group，或移除 parent。'));
    const attach=part.attach;
    if (attach) {
      const target=byId.get(attach.target);
      if (!target) errors.push(issue(entry,'ATTACH_TARGET_NOT_FOUND','attach.target',`吸附目标 ${attach.target} 不存在`,'检查目标部件 ID。'));
      else if (target.part.parent!==part.parent) errors.push(issue(entry,'ATTACH_SCOPE','attach.target','吸附目标不在同一父组','把两者放在同一组，或吸附整个分组。'));
    }
    if (part.material && !Object.hasOwn(materials,part.material) && !Object.hasOwn(source.materials??{},part.material))
      errors.push(issue(entry,'UNKNOWN_MATERIAL','material',`材质 ${part.material} 未定义`,'运行 list materials，或在 materials 中提供颜色。'));
    if (part.type==='group' && !byParent.has(part.id))
      errors.push(issue(entry,'EMPTY_GROUP','id','分组没有子部件','给至少一个部件设置 parent，或移除该组。'));
    const ancestors=new Set([part.id]);
    let parent=part.parent;
    while (parent) {
      if (ancestors.has(parent)) {
        errors.push(issue(entry,'GROUP_CYCLE','parent','分组层级形成循环','让分组的父链终止于根级。'));break;
      }
      ancestors.add(parent);parent=byId.get(parent)?.part.parent;
    }
  }
  if (errors.length) throw new ModelError(errors);

  const checkCount=(count:number,entry:SourcePart)=>{
    if (count>MAX_INSTANCES) fail(issue(entry,'INSTANCE_LIMIT','repeat',`展开实例超过 ${MAX_INSTANCES}`,'减少阵列、镜像或四角复制的数量。'));
  };

  function resolveScope(parent?:string):Instance[] {
    const ready=new Map<string,Resolved>(),visiting=new Set<string>(),pieces:Instance[]=[];
    function resolve(entry:SourcePart):Resolved {
      const {part}=entry,key=part.id,rot=rotation(part);
      const cached=ready.get(key);
      if (cached) return cached;
      if (visiting.has(key)) fail(issue(entry,'ATTACH_CYCLE','attach.target',`部件 ${key} 的吸附链形成循环`,'至少保留一个使用 position 的部件作为链起点。'));
      visiting.add(key);

      let instances:Instance[];
      if (part.type==='group') instances=resolveScope(part.id);
      else {
        const k=geometryKey(part);
        let geometry=geo.get(k);
        if (!geometry) {geometry=primitiveGeometry(part);geo.set(k,geometry);}
        instances=[{entry,matrix:new T.Matrix4(),geometry,visible:true}];
      }
      const bounds=measure(instances),repeat=repeats(part.repeat);
      const target=part.attach ? resolve(byId.get(part.attach.target)!) : undefined;
      let positions:T.Vector3[];
      if (part.attach && target) {
        const offsets=attachments(part.attach,target.bounds,bounds.clone().applyMatrix4(rot));
        positions=offsets.positions;
        if (offsets.overhang) warnings.push(issue(entry,'ATTACH_FOOTPRINT','attach.inset','部件或留边超出目标表面，沿该轴收至中心','检查侧视预览，必要时缩小部件或 inset。'));
        if (positions.length>1 && new Set(positions.map(point=>rounded(point).join(','))).size!==positions.length)
          fail(issue(entry,'ATTACH_POINTS_COLLAPSE','attach.placement','多个吸附定位点重合','扩大目标表面，或缩小部件及 inset。'));
      } else positions=[new T.Vector3(...(part.position??[0,0,0]))];

      const targetPoses=target?.poses??[new T.Matrix4()];
      const copies=part.mirror && part.mirror.keepOriginal!==false ? 2 : 1;
      checkCount(targetPoses.length*positions.length*repeat.length*copies*Math.max(1,instances.length),entry);
      const mirror=part.mirror && reflection(part.mirror.axis),poses:T.Matrix4[]=[];
      for (const basis of targetPoses) for (const position of positions) for (const shift of repeat) {
        const matrix=basis.clone().multiply(rot.clone().setPosition(position.clone().add(shift)));
        if (!mirror || part.mirror!.keepOriginal!==false) poses.push(matrix);
        if (mirror) poses.push(matrix.clone().premultiply(mirror));
      }
      const assembled:Resolved={bounds,poses,pieces:poses.flatMap(pose=>instances.map(value=>({...value,
        matrix:pose.clone().multiply(value.matrix),visible:part.visible!==false && value.visible})))};
      visiting.delete(key);ready.set(key,assembled);return assembled;
    }

    for (const entry of byParent.get(parent)??[]) {
      const part=resolve(entry);
      checkCount(pieces.length+part.pieces.length,entry);
      pieces.push(...part.pieces);
    }
    return pieces;
  }

  try {
    const instances=resolveScope().filter(part=>part.visible);
    if (!instances.length) fail(problem('NO_VISIBLE_GEOMETRY','parts','模型没有可见几何体','至少保留一个 visible 不为 false 的几何部件。'));
    const vertices=instances.reduce((sum,instance)=>sum+instance.geometry.getAttribute('position').count,0);
    if (vertices/3>MAX_TRIANGLES) fail(problem('TRIANGLE_LIMIT','parts',`模型超过 ${MAX_TRIANGLES} 个三角面`,'减少复制次数或降低分段。'));
    const root=new T.Group(),xReflection=reflection('x'),meshEntries:SourcePart[]=[];
    const indices=new Map<string,number>();
    root.name=source.id;
    for (const {entry,geometry:original,matrix:pose} of instances) {
      const {part}=entry,id=part.material!;
      let material=surfaces.get(id);
      if (!material) {
        const base:T.MeshStandardMaterialParameters=Object.hasOwn(materials,id)?materials[id as keyof typeof materials]:{roughness:.92};
        const override=Object.hasOwn(source.materials??{},id) ? source.materials![id].color : undefined;
        material=new T.MeshStandardMaterial({...base,...(override ? {color:override} : {}),name:id,
          transparent:(base.opacity??1)<1,depthWrite:(base.opacity??1)>=1});
        surfaces.set(id,material);
      }
      let geometry=original,matrix=pose;
      if (pose.determinant()<0) {
        const key=`mirror:${geometryKey(part)}`;
        if (!geo.has(key)) geo.set(key,mirroredGeometry(original));
        geometry=geo.get(key)!;matrix=pose.clone().multiply(xReflection);
      }
      const index=(indices.get(part.id)??0)+1;indices.set(part.id,index);
      const mesh=new T.Mesh(geometry,material);
      mesh.name=`${part.id}.${index}`;mesh.castShadow=mesh.receiveShadow=true;
      mesh.userData={partId:part.id,label:part.name??part.id,...(part.parent ? {group:part.parent} : {})};
      matrix.decompose(mesh.position,mesh.quaternion,mesh.scale);
      root.add(mesh);meshEntries.push(entry);
    }
    const authorBounds=new T.Box3().setFromObject(root,true);
    const origin=typeof source.origin==='object' ? new T.Vector3(...source.origin.position) : authorBounds.getCenter(new T.Vector3());
    if (!source.origin || source.origin==='bottom_center') origin.y=authorBounds.min.y;
    root.children.forEach(mesh=>mesh.position.sub(origin));
    const bounds=new T.Box3().setFromObject(root,true);
    const size=bounds.getSize(new T.Vector3());
    const budget={prop:2000,furniture:5000,collectible:2000,equipment:5000,industrial:10000,scene:20000}[source.category];
    if (vertices/3>budget) warnings.push(problem('TRIANGLE_BUDGET','parts',`三角面超过该类别建议值 ${budget}`,'减少不可见细节、分段或阵列数量。'));
    if (surfaces.size>12) warnings.push(problem('MATERIAL_BUDGET','materials','可见模型使用超过 12 种材质','合并用途相近的颜色。'));
    if (Math.max(size.x,size.y,size.z)>(source.category==='collectible'?2:40) || Math.max(size.x,size.y,size.z)<.015)
      warnings.push(problem('UNUSUAL_SIZE','parts','整体尺寸超出该类别常见范围','检查尺寸是否以米填写。'));
    if (!authorBounds.clone().expandByScalar(size.length()*.1).containsPoint(origin))
      warnings.push(problem('ORIGIN_OUTSIDE','origin','自定义原点离开模型包围盒','检查原点是否为预期挂载点。'));
    checkAssembly(root,meshEntries,warnings);
    return {root,bounds,source,dispose,info:{id:source.id,name:source.name,category:source.category,
      bounds:{min:rounded(bounds.min),max:rounded(bounds.max),size:rounded(size)},origin:rounded(origin),parts:source.parts.length,
      instances:root.children.length,vertices,triangles:vertices/3,materials:[...surfaces.keys()].sort(),
      complexity:vertices/3>budget?'above_budget':'within_budget',warnings,
      placements:root.children.map(mesh=>({part:mesh.userData.partId,instance:mesh.name,position:rounded(mesh.position),
        quaternion:mesh.quaternion.toArray().map(x=>Number(x.toFixed(6)))}))}};
  } catch (error) {dispose();throw error;}
}

function checkAssembly(root:T.Group,entries:SourcePart[],warnings:Issue[]) {
  const bounds=root.children.map(mesh=>new T.Box3().setFromObject(mesh,true));
  const padded=bounds.map(box=>box.clone().expandByScalar(.006));
  const areas=bounds.map(box=>{const {x,y,z}=box.getSize(new T.Vector3());return x*y*z;});
  const reported=new Set<string>(),overlap=new T.Box3(),extent=new T.Vector3();
  const report=(entry:SourcePart,code:string,message:string,suggestion:string)=>{
    const key=`${code}:${entry.part.id}`;
    if (reported.has(key) || warnings.length>=48) return;
    reported.add(key);warnings.push(issue(entry,code,'id',message,suggestion));
  };
  bounds.forEach((box,i)=>{
    let adjacent=false,contained=false,heavy=false;
    for (const [j,neighbor] of bounds.entries()) {
      if (i===j || !padded[i].intersectsBox(neighbor)) continue;
      adjacent=true;
      if (areas[j]>areas[i]*1.06 && neighbor.containsBox(box)) contained=true;
      overlap.copy(box).intersect(neighbor).getSize(extent);
      if (extent.x*extent.y*extent.z>Math.min(areas[i],areas[j])*.68) heavy=true;
    }
    if (bounds.length>1 && !adjacent) report(entries[i],'ISOLATED_PART','包围盒与其他部件分离','检查部件是否悬浮，预期分离可以保留。');
    if (contained) report(entries[i],'ENCLOSED_PART','部件包围盒被另一部件完全包裹','确认内部件是否仍有用途。');
    else if (heavy) report(entries[i],'HEAVY_OVERLAP','部件与相邻包围盒存在较大重叠','在正交视图确认是否为合理穿插。');
  });
}
