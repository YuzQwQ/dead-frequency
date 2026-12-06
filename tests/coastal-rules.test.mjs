import assert from 'node:assert/strict';
import test from 'node:test';
import { coastPoint, coastalAirdrops, coastalAvailableExitIds, coastalBounds, coastalBuildings, coastalContainers,
  coastalDistricts, coastalEnemies, coastalExits, coastalLooseLoot, coastalRoads, coastalSolids, coastalStarts, coastalTransfers } from '../src/coastal-layout.ts';
import { coastalWeather, fillWeather, newWeather, readWeather, weatherAt, weatherConfig, weatherForecast } from '../src/coastal-weather.ts';
import { Collision, Navigator } from '../src/collision.ts';
import { Player } from '../src/player.ts';
import { characterKit, rollLoot } from '../src/inventory.ts';
import { flightFor } from '../src/sector-interiors.ts';
import { floorHeight } from '../src/sector-layout.ts';
import { coastalShoreZ } from '../src/coastal-layout.ts';

const solids=coastalSolids();
const collision=new Collision(solids,coastalBounds);
const nav=new Navigator(collision,coastalBounds);
const route={down:new Set(['KeyW']),pop:()=>false};

test('coastal highway uses a 600 by 200 footprint and distinct district routes',()=>{
  assert.equal(coastalBounds.maxX-coastalBounds.minX,600);
  assert.equal(coastalBounds.maxZ-coastalBounds.minZ,200);
  assert.equal(coastalBuildings.length,22);
  assert.equal(coastalBuildings.filter(b=>!b.sealed).length,18);
  assert.equal(coastalDistricts.length,5);
  const roads=coastalRoads.filter(r=>r.kind==='main');
  assert.equal(roads.length,1);
  assert.equal(roads[0].width,11);
  assert.ok(Math.max(...roads[0].points.map(p=>p.z))-Math.min(...roads[0].points.map(p=>p.z))>=30);
  for(const kind of ['spur','walk','coast']) assert.ok(coastalRoads.filter(road=>road.kind===kind).length>=2);
});

test('all coastal entries reach both eligible exits without immediately spawning beside enemies',()=>{
  assert.equal(coastalStarts.length,6);
  const eligibleFor=(i)=>i<3 ? ['EX02','EX03'] : ['EX01','EX04'];
  for(const [i,start] of coastalStarts.entries()) {
    assert.equal(collision.blocked(start.x,start.z,.48),false,start.id);
    assert.deepEqual(coastalAvailableExitIds(start.id),eligibleFor(i));
    assert.ok(coastalEnemies.every(e=>Math.hypot(start.x-e.x,start.z-e.z)>22),start.id);
    for(const exit of coastalExits.filter(exit=>eligibleFor(i).includes(exit.id))) {
      assert.equal(collision.blocked(exit.x,exit.z,.48),false,exit.id);
      assert.ok(nav.path(start,exit).length>0,start.id+' → '+exit.id);
    }
  }
  for(const e of coastalEnemies) assert.equal(collision.blocked(e.x,e.z,.35),false,`${e.kind} ${e.x}, ${e.z}`);
  assert.deepEqual(coastalTransfers.map(site=>[site.id,site.targetMapId]),[['TR01','supermarket'],['TR02','sector07']]);
  for(const transfer of coastalTransfers) {
    assert.ok(nav.path(coastalStarts[0],transfer).length>0,transfer.id);
    assert.ok(coastalExits.every(exit=>Math.hypot(exit.x-transfer.x,exit.z-transfer.z)>exit.radius+transfer.radius));
  }
});

test('coastal doors are clear and all multilevel stairs support ascending and descending',()=>{
  for(const b of coastalBuildings.filter(b=>!b.sealed)) {
    const [x]=b.doors.s[0],z=b.z+b.d/2;
    assert.ok(collision.clearPath(x,z+1.2,x,z-1.2,.32),b.id+' south door');
    assert.ok(nav.path(coastalStarts[0],{x,z:z-1.2}).length>0,b.id+' entry route');
    for(let level=0;level<(b.floors?.length??1)-1;level++) {
      const f=flightFor(b,level);
      const p=new Player({x:f.x,z:f.low-f.direction*1.1,heading:f.direction<0?0:Math.PI},characterKit('coastal-flight'));
      p.feet=f.y;
      for(let step=0;step<500&&f.direction*(p.z-f.high)<1;step++) p.update(1/120,route,collision);
      assert.ok(Math.abs(p.feet-f.y-floorHeight)<.001,b.id+' ascending '+level);
      p.yaw+=Math.PI;
      for(let step=0;step<500&&f.direction*(p.z-f.low)>-.6;step++) p.update(1/120,route,collision);
      assert.ok(Math.abs(p.feet-f.y)<.001,b.id+' descending '+level);
    }
  }
});

test('the shoreline seals off water and the pier remains reachable',()=>{
  for(const x of [-275,-180,-70,0,65,122,200,275]) {
    const shore=coastalShoreZ(x);
    assert.ok(collision.blocked(x,Math.min(99,shore+1.25),.35),`shoreline at ${x}`);
  }
  const dock=coastPoint(390,195);
  assert.equal(collision.blocked(dock.x,dock.z,.38),false);
  assert.ok(nav.path(coastalStarts[3],dock).length>0);
  assert.ok(collision.blocked(dock.x,101,.35));
  for(const point of coastalAirdrops) {
    assert.equal(collision.blocked(point.x,point.z,.4),false,point.id);
    assert.equal(collision.cast(point.x,1,point.z,0,1,0,40).hit,null,point.id+' sky clearance');
    assert.ok(coastalExits.concat(coastalTransfers).every(site=>Math.hypot(site.x-point.x,site.z-point.z)>site.radius+point.radius));
  }
});

test('coastal loot and threat counts match district budgets and loot is placed on clear surfaces',()=>{
  assert.deepEqual(coastalDistricts.map(zone=>coastalContainers.filter(site=>site.district===zone.id).length),[8,11,11,11,9]);
  assert.deepEqual(coastalDistricts.map(zone=>coastalEnemies.filter(site=>site.district===zone.id).length),[4,4,5,4,3]);
  const terrain=solids.slice(0,-coastalContainers.length);
  const terrainCollision=new Collision(terrain,coastalBounds);
  const boxes=solids.slice(-coastalContainers.length);
  const overlaps=(a,b)=>a.y+a.h>b.y+.001 && b.y+b.h>a.y+.001 &&
    Math.abs(a.x-b.x)<(a.w+b.w)/2-.001 && Math.abs(a.z-b.z)<(a.d+b.d)/2-.001;
  for(const [i,site] of coastalContainers.entries()) {
    const box=boxes[i],label=`${site.building??site.district} ${site.name} ${site.x},${site.z}`;
    assert.ok(!terrain.some(other=>overlaps(box,other)),label+' overlapping scenery');
    assert.ok(!boxes.slice(0,i).some(other=>overlaps(box,other)),label+' overlapping containers');
    assert.ok(Math.abs(terrainCollision.floor(box.x,box.z,.16,box.y)-box.y)<.01,label+' unsupported');
    assert.ok(rollLoot(site.kind,()=>.37,undefined,site.lootTable).length>0,label+' loot pool fits');
    assert.ok([[1.5,0],[-1.5,0],[0,1.5],[0,-1.5],[1,1],[-1,-1]].some(([dx,dz])=>{
      const x=site.x+dx,z=site.z+dz;
      return !collision.blocked(x,z,.34,box.y) && Math.abs(collision.floor(x,z,.31,box.y)-box.y)<.01 &&
        terrainCollision.visible(x,box.y+1.64,z,site.x,box.y+site.h*.76,site.z);
    }),label+' no approach');
  }
  for(const site of coastalLooseLoot) {
    const y=site.y??0;
    assert.ok(Math.abs(terrainCollision.floor(site.x,site.z,.14,y+.01)-y)<.03,site.id+' unsupported');
  }
});

test('the regional weather sequence is continuous, seeded and stable across previews, waits and reloads',()=>{
  const start=6*3600,jump=24*3600;
  const original=newWeather(start,37);
  fillWeather(original,start);
  const preview=structuredClone(weatherAt(original,start+jump));
  assert.equal(weatherAt(original,start).type,'clear');
  assert.ok(original.segments.at(-1).endAt>start+jump);
  assert.ok(weatherForecast(original,start).every(segment=>segment.startAt<start+jump));
  const restored=readWeather(JSON.parse(JSON.stringify(original)),start);
  const stepwise=structuredClone(original);
  for (let now=start+3600;now<=start+jump;now+=3600) fillWeather(stepwise,now);
  fillWeather(restored,start+jump);
  assert.deepEqual(restored,stepwise);
  assert.deepEqual(weatherAt(restored,start+jump),preview);
  for (const [i,segment] of restored.segments.entries()) {
    assert.ok(segment.endAt-segment.startAt>=weatherConfig.minDuration);
    assert.ok(segment.endAt-segment.startAt<=weatherConfig.maxDuration);
    if (i) assert.equal(segment.startAt,restored.segments[i-1].endAt);
  }
  assert.equal(coastalWeather.clear.vision,1);
  assert.equal(coastalWeather.overcast.vision,1);
  assert.equal(coastalWeather.rain.vision,.84);
  assert.equal(coastalWeather.fog.vision,.65);
});
