import * as T from 'three';
import type { AssetFactory } from './assets.ts';
import { departments, marketBounds, marketContainers, marketDistance, marketExits, marketFixtures, marketRoomDoors, marketSolids, rooms,
  warehouse, warehouseDoor, warehouseZones } from './supermarket.ts';
import type { MarketExitId } from './supermarket.ts';
import { createMarketFinishes, finishedWalls } from './market-finishes.ts';
import { MapModuleLibrary } from './map-modules.ts';
import type { StudioPlacement } from './studio-placement.ts';
import { RoomDoor } from './room-doors.ts';

export function buildMarket(assets:AssetFactory) {
  const root=new T.Group(),modules=new MapModuleLibrary(assets);
  const authoredOutdoors=new T.Group();
  root.add(authoredOutdoors);
  const decor=new T.Group(), labels: T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>[]=[];
  root.add(decor);
  const finishes=createMarketFinishes();
  root.add(...finishes.meshes);
  const solids=marketSolids();
  const placements:StudioPlacement[]=[];
  type Box={x:number;y:number;z:number;w:number;h:number;d:number;color:number};
  const boxes:Box[]=[],rackStock:Box[]=[];
  const add=(color:number,x:number,y:number,z:number,w:number,h:number,d:number)=>boxes.push({color,x,y,z,w,h,d});
  for (const solid of solids) {
    if (!marketFixtures.includes(solid as typeof marketFixtures[number]) && !finishedWalls.includes(solid))
      add(solid.tone??0x747a71,solid.x,solid.y+solid.h/2,solid.z,solid.w,solid.h,solid.d);
  }
  const {minX,maxX,minZ,maxZ}=marketBounds;
  add(0x595e53,(minX+maxX)/2,-.13,(minZ+maxZ)/2,maxX-minX,.25,maxZ-minZ);
  const floor=({x1,x2,z1,z2,color}:typeof warehouse,y:number)=>
    add(color,(x1+x2)/2,y,(z1+z2)/2,x2-x1,.024,z2-z1);
  for (const area of [...rooms,warehouse]) floor(area,0);
  for (const zone of warehouseZones) floor(zone,.015);
  const stock=(placement:StudioPlacement,modelX:number,y:number,modelZ:number,color:number)=>{
    const [sx,sy,sz]=placement.scale??[1,1,1];
    const cos=Math.cos(placement.yaw??0),sin=Math.sin(placement.yaw??0);
    rackStock.push({x:placement.x+modelX*sx*cos+modelZ*sz*sin,y:placement.y+y*sy,
      z:placement.z-modelX*sx*sin+modelZ*sz*cos,w:.28,h:.23,d:.27,color});
  };
  let rackCount=0,retailCount=0;
  for (const f of marketFixtures) {
    if (f.placement) {
      placements.push(f.placement);
      if (f.style==='rack' && rackCount++%3===0) {
        stock(f.placement,-.35,1.86,0,0x9e875a);
        stock(f.placement,.34,.83,0,0x72635e);
      } else if (f.style==='retail' && retailCount++%2===0) {
        stock(f.placement,0,.47,0,0x9e875a);
        stock(f.placement,.26,.94,0,0x717c71);
      }
      continue;
    }
    if (f.outdoor) {
      const item=f.outdoor,model=modules.model(item.module,item.tint);
      model.position.set(...item.position);model.rotation.y=item.yaw*Math.PI/180;model.scale.set(...item.scale);
      authoredOutdoors.add(model);
      continue;
    }
    const {x,z,w,d,h,y,style}=f,c=f.tone!;
    if (style==='prepWing') {
      add(c,x,y+h-.025,z,w-.018,.05,d);
      for (const side of [-1,1]) for (const end of [-1,1])
        add(0x697470,x+side*(w/2-.1),y+.478,z+end*(d/2-.1),.07,.955,.07);
    } else if (style==='crate') {
      add(c,x,y+h*.52,z,w,h*.91,d);
      for (const side of [-1,1]) {
        add(0x5f5847,x+side*w*.32,y+.08,z,w*.13,.16,d);
        add(0x6c614e,x+side*w*.39,y+h*.5,z,w*.055,h*.86,d+.012);
      }
      add(0xa99a79,x,y+h*.97,z,w,.06,d);
    } else {
      if (style==='glass') {
        const pane=new T.Mesh(assets.geometry.box,new T.MeshStandardMaterial({color:c,transparent:true,opacity:.33}));
        pane.scale.set(w,h,d);pane.position.set(x,y+h/2,z);decor.add(pane);
      } else add(c,x,y+h/2,z,w,h,d);
      if (style==='counter') add(0xb4b8aa,x,y+h-.02,z,w*.98,.085,d*.98);
      if (style==='cabinet') add(0x555c50,x,y+h*.66,z+d/2+.009,w*.78,h*.38,.022);
    }
  }
  for (let z=-5;z<15;z+=5) for (const x of [-11,0,11])
    add(0xe6ddbb,marketDistance(x),4.84,marketDistance(z),2.5,.08,.30);
  for (const [x,y,z] of [[-11,4.36,-4],[8,4.36,5],[-4,4.36,14],[-19,4.36,-10],[18,4.36,-10]]) {
    const light=new T.PointLight(0xf0e4c8,14,12,1.6);
    light.position.set(marketDistance(x),y,marketDistance(z));root.add(light);
  }
  const {z:doorZ,width:doorWidth,height:doorHeight}=warehouseDoor;
  const doorTrim=0xa99254;
  for (const side of [-1,1]) {
    add(doorTrim,side*(doorWidth/2+.065),doorHeight/2,doorZ,.13,doorHeight,.38);
    for (const z of [-36,-29,-23]) add(doorTrim,marketDistance(side*2.03),.024,marketDistance(z),.08,.01,marketDistance(3.4));
  }
  add(0x545c56,0,doorHeight+.075,doorZ,doorWidth+.26,.15,.38);
  for (const z of [-36,-28,-22]) for (const x of [-18,0,18])
    add(0xddd4b5,marketDistance(x),4.81,marketDistance(z),2.85,.1,.27);
  for (const [x,z] of [[-15,-31],[15,-31]]) {
    const light=new T.PointLight(0xe9dfbe,13,17,1.55);
    light.position.set(marketDistance(x),3.65,marketDistance(z));root.add(light);
  }
  for (const site of marketExits) {
    const {x,z,w,h}=site.gate;
    const sign=site.id==='A' ? -1 : 1;
    add(0x333b36,x,h/2,z+sign*marketDistance(.18),w,h,.012);
    for (const side of [-1,1]) add(0x59615c,x+side*(w/2+.06),h/2,z-sign*.08,.14,h,.23);
  }
  const boxBatch=(entries:Box[])=>{
    const batch=new T.InstancedMesh(assets.geometry.box,assets.material(0xffffff),entries.length);
    const transform=new T.Matrix4(),tint=new T.Color();
    entries.forEach(({x,y,z,w,h,d,color},index)=>{
      transform.makeScale(w,h,d).setPosition(x,y,z);
      batch.setMatrixAt(index,transform);
      batch.setColorAt(index,tint.setHex(color));
    });
    batch.receiveShadow=true;
    root.add(batch);
    return batch;
  };
  const batch=boxBatch(boxes),stockBatch=boxBatch(rackStock);
  const studioBatches=assets.studio.addBatches(root,placements);
  const registerOutlines:T.LineSegments[]=[];
  const containers=new T.Group();
  containers.name='reference-containers';
  root.add(containers);
  const containerSolids=marketContainers.filter(site=>!site.register).map(site=>({
    x:site.x,z:site.z,y:site.y??0,w:site.w,d:site.d,h:site.h,surface:'steel' as const,
  }));
  solids.push(...containerSolids);
  const outlines=marketContainers.map(site=>{
    const model=site.register
      ? assets.studio.model('market_cash_register')
      : assets.placedContainer(site.kind);
    model.position.set(site.x,site.y??0,site.z);model.rotation.y=site.yaw;model.scale.set(...site.scale);containers.add(model);
    if (!(site.register)) return model.userData.outline as T.LineSegments;
    const outline=assets.studioOutline('market_cash_register');
    registerOutlines.push(outline);
    model.add(outline);
    return outline;
  });
  function sign(name:string,x:number,y:number,z:number) {
    const canvas=document.createElement('canvas');
    canvas.width=384;canvas.height=72;
    const ctx=canvas.getContext('2d')!;
    ctx.fillStyle='#313b35';ctx.fillRect(0,0,384,72);
    ctx.fillStyle='#ded9b8';ctx.font='bold 30px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(name,192,36);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(2.9,.54),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
    mesh.position.set(x,y,z);labels.push(mesh);decor.add(mesh);
  }
  for (const zone of departments) sign(zone.name,(zone.x1+zone.x2)/2,3.75,(zone.z1+zone.z2)/2);
  sign(warehouse.name,0,3.72,doorZ+.16);
  sign('南北连接通道',0,3.72,doorZ-.16);
  sign('货运出口',0,2.93,marketExits[0].gate.z+.22);
  for (const zone of warehouseZones) sign(zone.name,(zone.x1+zone.x2)/2,3.25,(zone.z1+zone.z2)/2);
  const gates=new Map(marketExits.map(site=>{
    const collider={...site.gate};
    solids.push(collider);
    const {x,z,w,h,d}=collider;
    const material=new T.MeshStandardMaterial({color:site.id==='A'?0x59615e:0x657d7c,
      transparent:site.id==='B',opacity:site.id==='B'?.72:1});
    const group=new T.Group();
    group.position.set(x,0,z);
    const panel=new T.Mesh(assets.geometry.box,material);panel.scale.set(w,h,d);panel.position.y=h/2;group.add(panel);
    if (site.id==='A') {
      for (let y=.15;y<h;y+=.17) group.add(assets.mesh('box',0x434b49,0,y,0,w,.023,d+.025));
    } else {
      for (const offset of [-w/2+.08,0,w/2-.08])
        group.add(assets.mesh('box',0x3d4442,offset,h/2,0,.14,h,d+.03));
    }
    root.add(group);
    const control=assets.mesh('box',0x5d6156,site.control.x,1.22,site.control.z,.44,.55,.50);
    const indicator=new T.MeshStandardMaterial({color:0x7c4734,emissive:0x7c4734,emissiveIntensity:.45});
    const button=new T.Mesh(assets.geometry.box,indicator);
    button.position.set(site.control.x+(site.id==='A'?.23:-.23),1.29,site.control.z);
    button.scale.set(.05,.15,.21);root.add(control,button);
    sign(site.id==='A'?'货运门控制':'正门控制',site.control.x,1.94,site.control.z);
    return [site.id,{group,collider,material,indicator}] as const;
  }));
  const boundary={set(id:MarketExitId,fraction:number,ready:boolean) {
    const gate=gates.get(id)!;
    gate.collider.y=gate.group.position.y=fraction*gate.collider.h;
    gate.indicator.color.setHex(ready ? 0x8bd78d : fraction>0 ? 0xc9ae67 : 0x7c4734);
    gate.indicator.emissive.copy(gate.indicator.color);
    if (fraction===1) gate.group.visible=false;
  }};
  const roomDoors=marketRoomDoors.map(site=>{
    const door=new RoomDoor(site),frame=new T.Group();
    frame.name='room-door:'+site.id;
    frame.position.set(site.x,0,site.z);
    if (!site.alongX) frame.rotation.y=Math.PI/2;
    root.add(frame);
    solids.push(...door.colliders);
    const {height:h,width:w}=site;
    frame.add(assets.mesh('box',0x555b52,0,h-.04,0,w,.08,.39));
    for (const side of [-1,1])
      frame.add(assets.mesh('box',0x555b52,side*(w/2-.038),h/2,0,.076,h,.39));
    const leaves=door.leafSides.map(side=>{
      const leaf=new T.Group(),span=door.leafWidth,center=-side*span/2;
      const color=site.mode.kind==='normal'?0x73796d:site.mode.kind==='locked'?0x6e6656:0x6e7769;
      leaf.name='door-leaf';
      leaf.position.x=door.hinge(side);
      frame.add(leaf);
      leaf.add(assets.mesh('box',color,center,h/2-.028,0,span-.013,h-.116,.095));
      leaf.add(assets.mesh('box',0x4d554d,center,.38,0,span-.02,.21,.108));
      const latch=-side*(span-.15);
      for (const face of [-1,1]) {
        leaf.add(assets.mesh('box',0x444b46,latch,1.02,face*.056,.11,.23,.025));
        leaf.add(assets.mesh('box',0xb0ac91,latch+side*.06,1.08,face*.087,.19,.04,.05));
      }
      return {leaf,side};
    });
    const latch=site.mode.kind==='normal'?undefined:assets.mesh('box',site.mode.kind==='locked'?0xb4a06b:0x976052,
      -leaves[0].side*(door.leafWidth-.14),1.03,.068,.15,.13,.09);
    if (latch) leaves[0].leaf.add(latch);
    return {door,pose() {
      for (const {leaf,side} of leaves) leaf.rotation.y=side*door.direction*door.angle;
      if (latch) latch.visible=door.mode.kind!=='normal';
    }};
  });
  return {root,solids,outlines,gates,boundary,roomDoors,containerSolids,setFixtureVisibility(visible:boolean) {
    authoredOutdoors.visible=visible;
    stockBatch.visible=visible;
    studioBatches.forEach(batch=>{batch.visible=visible;});
  },dispose() {
    root.removeFromParent();
    finishes.dispose();
    modules.dispose();
    batch.dispose();
    stockBatch.dispose();
    studioBatches.forEach(instance=>instance.dispose());
    registerOutlines.forEach(line=>(line.material as T.Material).dispose());
    for (const label of labels) {label.material.map?.dispose();label.material.dispose();label.geometry.dispose();}
    for (const child of decor.children) if (child instanceof T.Mesh && !labels.includes(child)) child.material.dispose();
    for (const gate of gates.values()) {gate.material.dispose();gate.indicator.dispose();}
    for (const child of [...containers.children]) {
      if (child.userData.outline) assets.disposeCache(child);
    }
  }};
}
