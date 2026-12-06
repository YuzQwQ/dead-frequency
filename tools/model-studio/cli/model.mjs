import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildModel } from '../core/model.ts';
import { materials } from '../core/geometry.ts';
import { ModelError, primitives, problem } from '../core/protocol.ts';
import { StudioRenderer, views, writeGlb } from './output.mjs';

const workspace=fileURLToPath(new URL('../workspace/',import.meta.url));
const plan=['validate','inspect','preview','export','icon'];
const help=`Silent Model Studio · V1
pnpm model create ID [--out DIRECTORY]
pnpm model list primitives|materials|presets
pnpm model describe primitive|material NAME
pnpm model validate FILE [--json]
pnpm model inspect FILE [--json]
pnpm model preview FILE [--view iso|front|back|left|right|top|bottom|all] [--out DIRECTORY]
pnpm model export FILE [--format glb] [--out DIRECTORY]
pnpm model icon FILE [--out DIRECTORY]
pnpm model batch validate|inspect|preview|export|icon DIRECTORY [options]
`;
const renderer=new StudioRenderer();

function reject(code,path,message,suggestion) {throw new ModelError([problem(code,path,message,suggestion)]);}

function argumentsFor(args) {
  const values=[],flags=new Map();
  for (let i=0;i<args.length;i++) {
    const arg=args[i];
    if (!arg.startsWith('--')) {values.push(arg);continue;}
    if (flags.has(arg)) reject('REPEATED_OPTION',arg,'命令选项出现两次','每个选项只传一次。');
    if (arg==='--json' || arg==='--help') {flags.set(arg,true);continue;}
    if (!['--out','--view','--format'].includes(arg)) reject('UNKNOWN_OPTION',arg,'未知命令选项','运行 pnpm model --help。');
    const value=args[++i];
    if (!value || value.startsWith('--')) reject('MISSING_VALUE',arg,'选项缺少值','提供该选项所需的值。');
    flags.set(arg,value);
  }
  return {values,flags};
}

async function readSource(file) {
  let text;
  try {
    const info=await stat(file);
    if (!info.isFile()) reject('NOT_A_MODEL_FILE',file,'路径指向目录或非普通文件','传入 .model.json 文件。');
    if (info.size>2*1024*1024) reject('SOURCE_TOO_LARGE',file,'配置超过 2 MiB','移除无关数据，或拆分模型。');
    text=await readFile(file,'utf8');
  } catch (error) {
    if (error instanceof ModelError) throw error;
    reject('READ_FAILED',file,`无法读取模型文件（${error.code??error.message}）`,'检查路径和文件读取权限。');
  }
  try {return JSON.parse(text.replace(/^\uFEFF/,''));}
  catch (error) {reject('INVALID_JSON',file,error.message,'检查引号、逗号、括号和数字格式。');}
}

async function runTask(action,file,flags,seen) {
  const model=buildModel(await readSource(file));
  try {
    const {id}=model.source;
    if (seen?.has(id)) reject('DUPLICATE_MODEL_ID','id',`目录中已有 ID 为 ${id} 的模型`,'为模型换一个唯一 ID，再运行批处理。');
    seen?.add(id);
    if (action==='validate') return {success:true,file,id,warnings:model.info.warnings};
    if (action==='inspect') return {success:true,file,...model.info};
    const directory=resolve(flags.get('--out')??join(workspace,action==='export'?'exports':'previews'));
    const outputs=[];
    try {
      await mkdir(directory,{recursive:true});
      if (action==='export') {
        const out=join(directory,`${id}.glb`);
        await writeGlb(model.root,out);outputs.push(out);
      } else {
        const choice=flags.get('--view')??'iso';
        const selected=choice==='all' ? views : [choice];
        for (const angle of selected) {
          const icon=action==='icon',out=join(directory,`${id}.${icon?'icon':angle}.png`);
          await renderer.capture(model.source,out,angle,icon);outputs.push(out);
        }
      }
    } catch (error) {
      reject(action==='export'?'EXPORT_FAILED':'RENDER_FAILED',file,error.message,
        action==='export' ? '检查输出目录权限和磁盘空间。' : '检查输出目录权限，以及 Playwright Chromium 是否已安装。');
    }
    return {success:true,file,id,outputs,warnings:model.info.warnings};
  } finally {model.dispose();}
}

async function filesIn(directory) {
  const children=await readdir(directory,{withFileTypes:true});
  const files=[];
  for (const item of children.sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    const path=join(directory,item.name);
    if (item.isDirectory()) files.push(...await filesIn(path));
    else if (item.isFile() && item.name.endsWith('.model.json')) files.push(path);
  }
  return files;
}

function errorDetails(error) {
  return error instanceof ModelError ? error.issues : [problem('STUDIO_FAILED','$',error.message,'检查输入、输出路径和工具安装。')];
}

async function main({values,flags}) {
  const [command,value,item]=values;
  if (!command || command==='help' || flags.has('--help')) return help;
  const action=command==='batch' ? value : command;
  if (flags.has('--view') && (action!=='preview' || ![...views,'all'].includes(flags.get('--view'))))
    reject('INVALID_VIEW','--view','预览机位无效','preview 支持 iso、front、back、left、right、top、bottom 或 all。');
  if (flags.has('--format') && (action!=='export'||flags.get('--format')!=='glb'))
    reject('INVALID_FORMAT','--format','仅 export 支持 glb 格式','使用 export FILE --format glb。');
  if (flags.has('--out') && !['create','preview','export','icon'].includes(action))
    reject('INVALID_OUTPUT','--out','该命令不写入资产','在 create、preview、export 或 icon 中指定输出目录。');

  if (command==='list' && values.length===2) {
    const lists={primitives:Object.keys(primitives),materials:Object.keys(materials),presets:[]};
    if (Object.hasOwn(lists,value)) return {success:true,kind:value,items:lists[value],
      ...(value==='presets' ? {note:'预制部件在后续阶段。可从 examples 复制 JSON 结构。'} : {})};
  }
  if (command==='describe' && values.length===3) {
    if (value==='primitive' && Object.hasOwn(primitives,item)) {
      const {required,optional,example}=primitives[item];
      return {success:true,kind:value,type:item,required,optional,example:{id:item,type:item,material:'steel',...example}};
    }
    if (value==='material' && Object.hasOwn(materials,item)) return {success:true,kind:value,id:item,...materials[item]};
    reject('UNKNOWN_DEFINITION',item,'没有这个几何体或材质','通过 list primitives 或 list materials 查询。');
  }
  if (command==='create' && values.length===2) {
    if (!/^[a-z][a-z0-9_-]{0,63}$/.test(value)) reject('INVALID_ID','id','模型 ID 格式无效','使用小写字母开头，只包含小写字母、数字、下划线和连字符。');
    const directory=resolve(flags.get('--out')??join(workspace,'drafts')),file=join(directory,`${value}.model.json`);
    const source={schemaVersion:1,id:value,name:value,category:'prop',origin:'bottom_center',
      parts:[{id:'body',type:'box',size:[.45,.24,.32],material:'painted_metal'}]};
    await mkdir(dirname(file),{recursive:true});
    try {await writeFile(file,JSON.stringify(source,null,2)+'\n',{flag:'wx'});}
    catch (error) {
      if (error.code==='EEXIST') reject('SOURCE_EXISTS',file,'模型源文件已存在','编辑该文件，或选择其他模型 ID。');
      throw error;
    }
    return {success:true,file,id:value};
  }
  if (command==='batch' && plan.includes(action) && values.length===3) {
    const directory=resolve(item),files=await filesIn(directory),seen=new Set(),results=[];
    if (!files.length) reject('EMPTY_BATCH',directory,'目录下没有 .model.json 文件','生成模型配置后再次运行。');
    for (const file of files) {
      try {results.push(await runTask(action,file,flags,seen));}
      catch (error) {results.push({success:false,file,errors:errorDetails(error)});}
    }
    const failed=results.filter(row=>!row.success).length;
    return {success:failed===0,passed:results.length-failed,failed,results};
  }
  if (plan.includes(command) && values.length===2) return runTask(command,resolve(value),flags);
  reject('INVALID_COMMAND',command,'命令或参数不完整','运行 pnpm model --help 查看用法。');
}

let result;
try {result=await main(argumentsFor(process.argv.slice(2)));}
catch (error) {result={success:false,errors:errorDetails(error)};}
finally {await renderer.close();}
if (typeof result==='string') process.stdout.write(result);
else {
  // A single JSON document on stdout is convenient for both agents and scripts.
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
  process.exitCode=result.success ? 0 : 1;
}
