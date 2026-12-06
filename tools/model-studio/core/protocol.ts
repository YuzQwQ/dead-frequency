import Ajv from 'ajv';
import schema from './model.schema.json' with {type:'json'};

export type Vec=[number,number,number];
export type Axis='x'|'y'|'z';
export type Face='top'|'bottom'|'front'|'back'|'left'|'right';
export type Issue={code:string;path:string;message:string;suggestion:string;part?:string};
export class ModelError extends Error {
  constructor(readonly issues:Issue[]) {super(issues[0]?.message??'模型校验失败');}
}
export const problem=(code:string,path:string,message:string,suggestion:string,part?:string):Issue=>
  ({code,path,message,suggestion,...(part ? {part} : {})});

export const primitives={
  box:{required:['size'],optional:[],example:{size:[.5,.2,.3]}},
  rounded_box:{required:['size','radius'],optional:[],example:{size:[.5,.2,.3],radius:.025}},
  cylinder:{required:['radius','height'],optional:['segments'],example:{radius:.12,height:.24,segments:8}},
  cone:{required:['radiusBottom','height'],optional:['radiusTop','segments'],example:{radiusBottom:.14,radiusTop:.06,height:.3,segments:8}},
  sphere:{required:['size'],optional:['segments','rings'],example:{size:[.3,.4,.3],segments:8,rings:5}},
  wedge:{required:['size'],optional:['direction'],example:{size:[.45,.16,.32],direction:'front'}},
  torus:{required:['radius','tubeRadius'],optional:['segments','rings'],example:{radius:.13,tubeRadius:.026,segments:12,rings:5}},
  capsule:{required:['radius','length'],optional:['segments','rings'],example:{radius:.07,length:.2,segments:8,rings:3}},
} as const;
export type Primitive=keyof typeof primitives;
export type Part={id:string;type:Primitive|'group';name?:string;parent?:string;visible?:boolean;position?:Vec;rotation?:Vec;
  size?:Vec;material?:string;radius?:number;height?:number;length?:number;radiusTop?:number;radiusBottom?:number;
  tubeRadius?:number;direction?:Exclude<Face,'top'|'bottom'>;segments?:number;rings?:number;
  attach?:{target:string;face:Face;placement?:string;offset?:Vec;gap?:number;inset?:number;axis?:'u'|'v';uv?:[number,number]};
  repeat?:{axis:Axis;count:number;spacing?:number;span?:number};mirror?:{axis:Axis;pivot?:'model_origin';keepOriginal?:boolean};
};
export type ModelSource={schemaVersion:1;id:string;name:string;category:'prop'|'furniture'|'collectible'|'equipment'|'industrial'|'scene';
  origin?:'center'|'bottom_center'|{mode:'custom';position:Vec};materials?:Record<string,{color:string}>;
  icon?:{resolution?:number|[number,number];yaw?:number;pitch?:number;padding?:number};parts:Part[];
};

const check=new Ajv({allErrors:true,strict:false,strictNumbers:true,ownProperties:true}).compile<ModelSource>(schema);
const shapeKeys=['size','radius','height','length','radiusTop','radiusBottom','tubeRadius','segments','rings','direction'] as const;

export function parseModel(raw:unknown):ModelSource {
  if (!check(raw)) {
    const issues=(check.errors??[]).filter(error=>error.keyword!=='if').map(error=>{
      const field=error.params.missingProperty??error.params.additionalProperty;
      const pointer=error.instancePath+(field ? `/${field}` : '');
      const path=pointer.replace(/\/(\d+)(?=\/|$)/g,'[$1]').replaceAll('/','.').replace(/^\./,'');
      const index=/^parts\[(\d+)\]/.exec(path)?.[1];
      const part=index!==undefined && Array.isArray((raw as ModelSource)?.parts) ? (raw as ModelSource).parts[Number(index)]?.id : undefined;
      const expected=error.params.allowedValues?.join('、')??error.params.type??error.params.limit;
      const message=error.keyword==='required' ? '缺少必填字段' : error.keyword==='additionalProperties' ? '此字段不受支持'
        : `字段值不符合协议${expected!==undefined ? `（要求 ${expected}）` : ''}`;
      return problem(`SCHEMA_${error.keyword.toUpperCase()}`,path||'$',message,'按 MODEL_SCHEMA.md 修改此字段。',typeof part==='string' ? part : undefined);
    });
    throw new ModelError(issues);
  }
  const issues:Issue[]=[],seen=new Set<string>();
  const reject=(part:Part,index:number,code:string,field:string,message:string,suggestion:string)=>
    issues.push(problem(code,`parts[${index}].${field}`,message,suggestion,part.id));
  raw.parts.forEach((part,index)=>{
    const shape=part.type==='group' ? undefined : primitives[part.type];
    const allowed:string[]=shape ? [...shape.required,...shape.optional] : [];
    if (seen.has(part.id)) reject(part,index,'DUPLICATE_PART','id','部件 ID 重复','为重复部件换一个唯一 ID 并更新引用。');
    seen.add(part.id);
    for (const key of shapeKeys) if (part[key]!==undefined && !allowed.includes(key))
      reject(part,index,'UNSUPPORTED_PARAMETER',key,`${part.type} 不支持 ${key}`,'用 describe primitive 查询该几何体。');
    if (shape && !part.material) reject(part,index,'MISSING_MATERIAL','material','几何部件缺少材质','从 list materials 选一个材质。');
    if (!shape && part.material) reject(part,index,'GROUP_MATERIAL','material','分组没有几何体','将材质指定给分组里的几何部件。');
    if (part.attach && part.position) reject(part,index,'CONFLICTING_POSITION','position','position 与 attach 同时控制位置','删除 position，改用 attach.offset。');
    if (part.attach && (part.attach.placement==='custom')!==Boolean(part.attach.uv))
      reject(part,index,'ATTACH_UV','attach.uv','只有 custom 定位使用 uv，且必须提供两个分量','例如使用 placement: "custom", uv: [0.3, 0.7]。');
    if (part.attach?.axis && part.attach.placement!=='two_edges')
      reject(part,index,'ATTACH_AXIS','attach.axis','只有 two_edges 定位使用 axis','移除此字段，或改用 two_edges。');
    if (part.repeat && (part.repeat.spacing??part.repeat.span)===0) reject(part,index,'REPEAT_ZERO','repeat','阵列间距为零','设置非零 spacing 或 span。');
    if (part.type==='rounded_box' && part.radius!>=Math.min(...part.size!)/2)
      reject(part,index,'RADIUS_TOO_LARGE','radius','圆角半径必须小于最短边的一半','减小 radius。');
    if (part.type==='torus' && part.tubeRadius!>=part.radius!)
      reject(part,index,'RADIUS_TOO_LARGE','tubeRadius','管半径必须小于圆环主半径','减小 tubeRadius。');
  });
  if (issues.length) throw new ModelError(issues);
  return raw;
}
