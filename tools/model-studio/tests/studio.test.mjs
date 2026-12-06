import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { test } from 'node:test';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildModel } from '../core/model.ts';
import { ModelError, primitives } from '../core/protocol.ts';

const examples=new URL('../examples/',import.meta.url);
const app=fileURLToPath(new URL('../cli/model.mjs',import.meta.url));
const run=promisify(execFile);
const cli=async (...args)=>{
  const result=await run(process.execPath,['--experimental-transform-types','--disable-warning=ExperimentalWarning',app,...args])
    .catch(error=>{if (typeof error.code==='number') return error;throw error;});
  return {code:result.code??0,result:JSON.parse(result.stdout)};
};
const config=(parts)=>({schemaVersion:1,id:'test_model',name:'Test model',category:'prop',origin:{mode:'custom',position:[0,0,0]},parts});
const box=(id,other={})=>({id,type:'box',size:[1,1,1],material:'steel',...other});
const sample=async file=>JSON.parse(await readFile(new URL(file,examples),'utf8'));

test('all eight primitives produce finite, centered geometry',()=>{
  for (const [type,{example}] of Object.entries(primitives)) {
    const model=buildModel(config([{id:'shape',type,material:'steel',...example}]));
    assert.equal(model.info.instances,1);
    assert.ok(model.info.triangles>=8);
    assert.ok(model.info.bounds.size.every(value=>Number.isFinite(value) && value>0));
    if ('size' in example) assert.deepEqual(model.info.bounds.size,example.size);
    assert.ok(model.bounds.getCenter(new Vector3()).length()<.000001);
    model.dispose();
  }
});

test('a rotated and repeated target carries its dependent local attachments',()=>{
  const input=config([
    box('clip',{size:[.2,.2,.2],attach:{target:'rail',face:'front',offset:[.25,0,0]}}),
    box('rail',{size:[1,.5,.4],rotation:[0,90,0],repeat:{axis:'x',count:3,spacing:2}}),
  ]);
  const model=buildModel(input);
  const clips=model.info.placements.filter(row=>row.part==='clip').map(row=>row.position);
  assert.deepEqual(clips,[[.3,0,-.25],[2.3,0,-.25],[4.3,0,-.25]]);
  const rebuilt=buildModel(input);
  assert.deepEqual(model.info,rebuilt.info);
  rebuilt.dispose();model.dispose();
});

test('table legs are attached at four corners and the bottom is rebased',async()=>{
  const model=buildModel(await sample('wooden_table.model.json'));
  assert.deepEqual(model.info.bounds.size,[1.2,.76,.7]);
  assert.equal(model.info.bounds.min[1],0);
  const legs=model.info.placements.filter(row=>row.part==='legs').map(row=>row.position);
  assert.deepEqual(legs,[[-.51,.35,.26],[.51,.35,.26],[-.51,.35,-.26],[.51,.35,-.26]]);
  assert.equal(model.info.instances,9);
  assert.equal(model.info.warnings.length,0);
  model.dispose();
});

test('mirrored meshes preserve face winding and use positive render transforms',()=>{
  const model=buildModel(config([{id:'sloping',type:'wedge',size:[.3,.5,.2],position:[.55,.5,0],material:'steel',
    direction:'right',rotation:[0,20,0],mirror:{axis:'x'}}]));
  const [left,right]=model.root.children;
  assert.ok(right.matrix.determinant()>0);
  const a=new Box3().setFromObject(left,true),b=new Box3().setFromObject(right,true);
  assert.ok(Math.abs(a.max.x+b.min.x)<1e-8 && Math.abs(a.min.x+b.max.x)<1e-8);
  const position=right.geometry.getAttribute('position'),normal=right.geometry.getAttribute('normal');
  const p=(attr,n)=>new Vector3().fromBufferAttribute(attr,n);
  for (let i=0;i<position.count;i+=3) {
    const cross=p(position,i+1).sub(p(position,i)).cross(p(position,i+2).sub(p(position,i))).normalize();
    assert.ok(cross.dot(p(normal,i))>.999);
  }
  model.dispose();
});

test('bad references, failed schema, cycles and exploded copy counts have structured errors',()=>{
  const cases=[
    ['SCHEMA_ADDITIONALPROPERTIES',[box('item',{script:'console.log(1)'})]],
    ['DUPLICATE_PART',[box('same'),box('same')]],
    ['UNKNOWN_MATERIAL',[box('item',{material:'missing'})]],
    ['ATTACH_TARGET_NOT_FOUND',[box('item',{attach:{target:'missing',face:'top'}})]],
    ['ATTACH_CYCLE',[box('first',{attach:{target:'second',face:'top'}}),box('second',{attach:{target:'first',face:'top'}})]],
    ['GROUP_CYCLE',[{id:'a',type:'group',parent:'b'},{id:'b',type:'group',parent:'a'}]],
    ['CONFLICTING_POSITION',[box('base'),box('item',{position:[0,0,0],attach:{target:'base',face:'top'}})]],
    ['ATTACH_SCOPE',[box('base'),{id:'outer',type:'group'},box('item',{parent:'outer',attach:{target:'base',face:'top'}})]],
    ['INSTANCE_LIMIT',[{id:'outer',type:'group',repeat:{axis:'y',count:64,spacing:1}},
      box('slat',{parent:'outer',repeat:{axis:'z',count:64,spacing:1}})]],
  ];
  for (const [code,parts] of cases) {
    assert.throws(()=>buildModel(config(parts)),error=>error instanceof ModelError &&
      error.issues.some(issue=>issue.code===code && issue.path && issue.message && issue.suggestion),code);
  }
});

test('CLI creates and inspects models and batch export continues past a malformed file',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'model-studio-test-'));
  try {
    const drafts=join(folder,'drafts'),exports=join(folder,'exports');
    const created=await cli('create','case_review','--out',drafts);
    assert.equal(created.code,0);assert.equal(created.result.success,true);
    assert.equal((await cli('create','case_review','--out',drafts)).result.errors[0].code,'SOURCE_EXISTS');
    await mkdir(join(drafts,'nested'));
    await writeFile(join(drafts,'000-bad.model.json'),'{');
    await writeFile(join(drafts,'nested','table.model.json'),JSON.stringify(await sample('wooden_table.model.json')));
    const report=await cli('batch','export',drafts,'--out',exports,'--json');
    assert.equal(report.code,1);
    assert.deepEqual([report.result.passed,report.result.failed],[2,1]);
    assert.equal(report.result.results[0].errors[0].code,'INVALID_JSON');
    assert.deepEqual((await readdir(exports)).sort(),['case_review.glb','wooden_table.glb']);
    const glb=await readFile(join(exports,'wooden_table.glb'));
    assert.equal(glb.toString('ascii',0,4),'glTF');
    assert.equal(glb.readUInt32LE(4),2);
    const asset=await new GLTFLoader().parseAsync(Uint8Array.from(glb).buffer,'');
    const size=new Box3().setFromObject(asset.scene,true).getSize(new Vector3());
    assert.ok(size.distanceTo(new Vector3(1.2,.76,.7))<1e-6);
    const inspected=await cli('inspect',created.result.file,'--json');
    assert.deepEqual(inspected.result.bounds.size,[.45,.24,.32]);
  } finally {await rm(folder,{recursive:true});}
});
