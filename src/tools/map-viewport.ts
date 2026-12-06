import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { MapModuleLibrary, moduleById } from '../map-modules.ts';
import { extensionStep } from '../map-layout.ts';
import type { Coordinates, MapPlacement, MapReference } from '../map-layout.ts';
import { containerSites, isSectorEditableSolid, outdoors, sectorSolids } from '../sector.ts';
import type { Solid } from '../sector.ts';
import { AssetFactory } from '../assets.ts';
import { assembleOutdoors } from '../outdoor-models.ts';
import { buildMarket } from '../supermarket-view.ts';
import { marketBounds, marketFixtures } from '../supermarket.ts';
import { buildCoastal } from '../coastal-view.ts';
import { coastalBounds, coastalContainers } from '../coastal-layout.ts';
import { OutdoorEnvironment } from '../environment.ts';
import { environments } from '../environment-config.ts';
import { Collision } from '../collision.ts';
import type { NavigationBounds } from '../collision.ts';
import { Player } from '../player.ts';
import { characterKit } from '../inventory.ts';
import { raidMaps } from '../raid-maps.ts';

type Tool='translate'|'rotate'|'select';
type CameraMode='fly'|'walk';

export class MapViewport {
  private readonly assets=new AssetFactory();
  readonly library=new MapModuleLibrary(this.assets);
  private readonly renderer=new T.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true});
  private readonly scene=new T.Scene();
  private readonly camera=new T.PerspectiveCamera(48,1,.15,1800);
  private readonly walkCamera=new T.PerspectiveCamera(71,1,.045,1800);
  private readonly top=new T.OrthographicCamera(-20,20,20,-20,.15,1800);
  private activeCamera:T.PerspectiveCamera|T.OrthographicCamera=this.camera;
  private readonly orbit:OrbitControls;
  private readonly gizmo:TransformControls;
  private readonly grid=new T.GridHelper(400,400,0x66796e,0x354a42);
  private readonly outline=new T.BoxHelper(new T.Group(),0xf4c891);
  private readonly scenery=new T.Group();
  private readonly sectors=new Map<boolean,T.Group>();
  private editableSector=false;
  private market?:ReturnType<typeof buildMarket>;
  private coastal?:ReturnType<typeof buildCoastal>;
  private outdoor?:OutdoorEnvironment;
  private readonly sectionPlane=new T.Plane(new T.Vector3(0,-1,0));
  private section=false;
  private readonly instances=new Map<string,{item:MapPlacement;root:T.Group}>();
  private readonly pointer=new T.Vector2();
  private readonly start=new T.Vector2();
  private readonly ray=new T.Raycaster();
  private readonly plane=new T.Plane(new T.Vector3(0,1,0));
  private readonly observer:ResizeObserver;
  private selected?:string;
  private tool:Tool='translate';
  private reference?:MapReference;
  private replacedReference?:'sector07'|'supermarket';
  private editingContainers=false;
  private layer=0;
  private snap=.5;
  private placing=false;
  private dragged=false;
  private frame=0;
  private lastFrame=0;
  private cameraPointer?:number;
  private requestedMode?:CameraMode;
  private cameraMode?:CameraMode;
  private walking?:{player:Player;collision:Collision;previous:T.PerspectiveCamera|T.OrthographicCamera};
  private walkEntry?:{x:number;z:number;heading:number;bounds:NavigationBounds};
  private readonly movement=new Set<string>();
  private readonly walkInput={down:this.movement,aim:false,pop:()=>false,dx:0,dy:0};
  private readonly controls=new AbortController();
  private readonly forward=new T.Vector3();
  private readonly right=new T.Vector3();
  private readonly displacement=new T.Vector3();

  constructor(host:HTMLElement,pick:(id?:string)=>void,place:(position:Coordinates)=>void,
    transform:(id:string,position:Coordinates,yaw:number)=>void,private readonly flightStatus:(message:string)=>void) {
    const canvas=this.renderer.domElement;
    canvas.setAttribute('aria-label','地图三维视口');
    host.prepend(canvas);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    this.scene.background=new T.Color(0x1b2824);
    const sun=new T.DirectionalLight(0xf2dfc5,2.1);
    sun.position.set(-14,25,11);
    this.grid.position.y=-.025;
    this.scene.add(sun,new T.HemisphereLight(0xdfe8e4,0x8b8a70,1.8),this.grid,this.scenery,this.outline);
    this.outline.visible=false;
    this.orbit=new OrbitControls(this.camera,canvas);
    this.orbit.maxDistance=850;
    this.orbit.minDistance=1.1;
    this.orbit.mouseButtons.LEFT=null;
    this.orbit.addEventListener('change',this.draw);
    this.gizmo=new TransformControls(this.camera,canvas);
    this.gizmo.setSize(.72);
    this.gizmo.showX=true;this.gizmo.showY=true;this.gizmo.showZ=true;
    this.scene.add(this.gizmo.getHelper());
    this.gizmo.addEventListener('change',this.draw);
    this.gizmo.addEventListener('objectChange',()=>this.refreshOutline());
    this.gizmo.addEventListener('mouseDown',()=>{this.dragged=true;});
    this.gizmo.addEventListener('dragging-changed',event=>{this.orbit.enabled=!this.cameraMode&&!event.value;});
    this.gizmo.addEventListener('mouseUp',()=>{
      const root=this.gizmo.object;
      if (root) queueMicrotask(()=>transform(root.name,root.position.toArray(),T.MathUtils.radToDeg(root.rotation.y)));
    });
    const {signal}=this.controls;
    document.addEventListener('pointerlockerror',this.lockFailed,{signal});
    document.addEventListener('pointerlockchange',()=>{
      const locked=document.pointerLockElement===canvas;
      if (locked&&!this.requestedMode) {document.exitPointerLock();return;}
      if (!locked) this.requestedMode=undefined;
      this.setCameraMode(this.requestedMode);
    },{signal});
    document.addEventListener('mousemove',event=>{
      if (!this.cameraMode||(!event.movementX&&!event.movementY)) return;
      if (this.walking) {
        this.walkInput.dx=event.movementX;this.walkInput.dy=event.movementY;
        this.walking.player.look(this.walkInput,1);
        this.draw();
      } else this.dragCamera(event.movementX,event.movementY);
    },{signal});
    canvas.addEventListener('pointerdown',event=>{
      if (this.cameraMoving) {event.preventDefault();event.stopImmediatePropagation();return;}
      if (event.button===0&&event.ctrlKey) {
        this.cameraPointer=event.pointerId;
        this.start.set(event.clientX,event.clientY);
        canvas.setPointerCapture(event.pointerId);
        event.preventDefault();event.stopImmediatePropagation();
        return;
      }
      this.start.set(event.clientX,event.clientY);this.dragged=false;
    },{capture:true,signal});
    canvas.addEventListener('pointermove',event=>{
      if (event.pointerId!==this.cameraPointer) return;
      this.dragCamera(event.clientX-this.start.x,event.clientY-this.start.y);
      this.start.set(event.clientX,event.clientY);
      event.stopImmediatePropagation();
    },{capture:true,signal});
    const endCameraDrag=(event:PointerEvent)=>{
      if (event.pointerId!==this.cameraPointer) return;
      this.cameraPointer=undefined;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      event.stopImmediatePropagation();
    };
    canvas.addEventListener('pointerup',endCameraDrag,{capture:true,signal});
    canvas.addEventListener('pointercancel',endCameraDrag,{capture:true,signal});
    canvas.addEventListener('lostpointercapture',event=>{
      if (event.pointerId===this.cameraPointer) this.cameraPointer=undefined;
    },{signal});
    canvas.addEventListener('pointerup',event=>{
      if (this.cameraMoving||event.button!==0||this.dragged||this.start.distanceTo(this.pointer.set(event.clientX,event.clientY))>4) return;
      const rect=canvas.getBoundingClientRect();
      this.pointer.set((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2);
      this.scene.updateMatrixWorld(true);
      this.ray.setFromCamera(this.pointer,this.activeCamera);
      if (this.placing) {
        this.plane.constant=-this.layer;
        const point=this.ray.ray.intersectPlane(this.plane,new T.Vector3());
        if (point) place([this.round(point.x),this.layer,this.round(point.z)]);
        return;
      }
      const roots=[...this.instances.values()].map(entry=>entry.root);
      let hit:T.Object3D|undefined=this.ray.intersectObjects(roots,true)
        .find(result=>!this.section||this.sectionPlane.distanceToPoint(result.point)>=0)?.object;
      while (hit&&hit.parent!==this.scene) hit=hit.parent??undefined;
      pick(hit?.name);
    },{signal});
    window.addEventListener('keydown',event=>{
      if (event.altKey||event.metaKey||event.ctrlKey||
        (event.target instanceof HTMLElement&&event.target.closest('input,select,textarea,[contenteditable]'))) return;
      if (event.code==='KeyN'||event.code==='KeyM') {
        if (event.repeat||this.gizmo.dragging||this.cameraPointer!==undefined) return;
        if (this.walkEntry&&event.code==='KeyN') return;
        event.preventDefault();
        const mode=event.code==='KeyM'?'walk':'fly';
        if (this.requestedMode===mode) this.endCameraMode();
        else this.requestCameraMode(mode);
        return;
      }
      if (event.code==='Escape'&&this.cameraMoving) {this.endCameraMode();return;}
      if (this.walkEntry&&!this.walking) return;
      if (!['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'].includes(event.code)&&
        !(this.cameraMode==='walk'&&event.code==='KeyC')) return;
      this.movement.add(event.code);
      this.draw();
    },{signal});
    window.addEventListener('keyup',event=>this.movement.delete(event.code),{signal});
    window.addEventListener('blur',()=>{this.endCameraMode();this.cameraPointer=undefined;},{signal});
    this.observer=new ResizeObserver(()=>this.resize());
    this.observer.observe(host);
    this.setSnap(.5);
    this.focus();
  }

  private round(value:number) {return this.snap ? Math.round(value/this.snap)*this.snap : value;}

  get cameraMoving() {return Boolean(this.requestedMode||this.cameraMode||document.pointerLockElement===this.renderer.domElement);}
  get walkingPosition() {return this.walking?.player;}

  private readonly lockFailed=()=>{
    if (!this.requestedMode||this.cameraMode) return;
    const key=this.requestedMode==='walk'?'M':'N';
    this.requestedMode=undefined;
    this.flightStatus(`鼠标锁定失败 · 按 ${key} 重试`);
  };

  private requestCameraMode(mode:CameraMode) {
    const pending=Boolean(this.requestedMode);
    this.requestedMode=mode;
    const canvas=this.renderer.domElement;
    if (document.pointerLockElement===canvas) this.setCameraMode(mode);
    else if (!pending) {
      try {canvas.requestPointerLock()?.catch(this.lockFailed);} catch {this.lockFailed();}
    }
  }

  startWalking() {this.requestCameraMode('walk');}

  setWalkEntry(entry:NonNullable<MapViewport['walkEntry']>) {
    this.walkEntry=entry;
    this.camera.position.set(entry.x,1.64,entry.z);
    this.camera.rotation.set(0,entry.heading,0,'YXZ');
    this.orbit.enabled=false;
    this.grid.visible=false;
    this.draw();
  }

  private endCameraMode() {
    this.requestedMode=undefined;
    if (document.pointerLockElement===this.renderer.domElement) document.exitPointerLock();
    this.setCameraMode(undefined);
    this.movement.clear();
  }

  private setCameraMode(mode:CameraMode|undefined) {
    if (this.cameraMode===mode) return;
    if (this.walking) {
      this.activeCamera=this.walking.previous;
      this.walking=undefined;
    }
    const failed=mode==='walk'&&!this.beginWalk();
    if (failed) {
      this.requestedMode=undefined;
      if (document.pointerLockElement===this.renderer.domElement) document.exitPointerLock();
      mode=undefined;
    }
    this.cameraMode=mode;
    this.dragged=true;
    this.movement.clear();
    if (mode==='fly'&&this.activeCamera===this.top) this.focus('perspective');
    this.orbit.enabled=!mode&&!this.walkEntry;
    this.gizmo.enabled=!mode;
    this.updateGizmo();
    this.flightStatus(failed?'附近没有可站立的位置 · 调整视角后按 M 重试':mode==='fly'?
      '摄像机移动模式 · N / Esc 退出':mode==='walk'?'玩家步行模式 · M / Esc 退出':'');
    this.setSection(this.section);
    this.resize();
  }

  private beginWalk() {
    const reference=this.reference;
    const map=reference&&reference!=='blank'?raidMaps[reference]:undefined;
    let solids:Solid[]=[];
    if (reference==='sector07') {
      solids=sectorSolids();
      if (this.editingContainers) solids=solids.slice(0,-containerSites.length);
      if (this.editableSector) solids=solids.filter(solid=>!isSectorEditableSolid(solid));
      if (this.editableSector||this.replacedReference==='sector07') {
        const hidden=new Set(outdoors.solids);
        solids=solids.filter(solid=>!hidden.has(solid));
      }
    } else if(reference==='supermarket'&&this.market) {
      const hidden=new Set<Solid>(this.replacedReference==='supermarket'?
        marketFixtures.filter(fixture=>fixture.placement||fixture.outdoor):[]);
      if (this.editingContainers) for (const solid of this.market.containerSolids) hidden.add(solid);
      solids=this.market.solids.filter(solid=>!hidden.has(solid));
    } else if(reference==='coastal_highway'&&this.coastal) {
      solids=this.editingContainers?this.coastal.solids.slice(0,-coastalContainers.length):[...this.coastal.solids];
    }
    // Edited modules replace the hidden reference geometry and use their current transforms.
    this.scene.updateMatrixWorld(true);
    const box=new T.Box3(),size=new T.Vector3(),center=new T.Vector3();
    for (const {item,root} of this.instances.values()) {
      const module=moduleById.get(item.module);
      const parts=module?.source==='sector'?module.asset.solids:module?.source==='outdoor'?
        assembleOutdoors([{kind:module.asset,x:0,z:0,quarter:0,scale:1}]).solids:[];
      const [x,y,z]=module?.source==='sector'?module.asset.position:[0,0,0];
      if (module?.source==='outdoor'&&!parts.length) continue;
      for (const child of root.children) {
        if (!parts.length) {
          box.setFromObject(child);
          if (box.isEmpty()) continue;
          box.getSize(size);box.getCenter(center);
          solids.push({x:center.x,z:center.z,y:box.min.y,w:size.x,h:size.y,d:size.z,surface:'concrete'});
          continue;
        }
        for (const solid of parts) {
          box.min.set(solid.x-x-solid.w/2,solid.y-y,solid.z-z-solid.d/2);
          box.max.set(solid.x-x+solid.w/2,solid.y-y+solid.h,solid.z-z+solid.d/2);
          box.applyMatrix4(child.matrixWorld).getSize(size);
          box.getCenter(center);
          solids.push({...solid,x:center.x,z:center.z,y:box.min.y,w:size.x,h:size.y,d:size.z});
        }
      }
    }
    const collision=new Collision(solids,this.walkEntry?.bounds??map?.nav);
    const camera=this.activeCamera;
    const attitude=new T.Euler().setFromQuaternion(this.camera.quaternion,'YXZ');
    const anchor=this.cameraMode==='fly'?camera.position:this.orbit.target;
    const selectedLevel=this.selected?this.instances.get(this.selected)?.item.position[1]:undefined;
    const limit=Math.max(0,this.cameraMode==='fly'?anchor.y-1.64:Math.min(anchor.y,(selectedLevel??this.layer)+.21));
    const candidates=[{x:anchor.x,z:anchor.z,limit,heading:attitude.y}];
    if (this.walkEntry) candidates.unshift({...this.walkEntry,limit:0});
    for (const radius of [.75,1.5,3,6,12]) for (let i=0;i<8;i++) {
      const angle=i*Math.PI/4;
      candidates.push({x:anchor.x+radius*Math.cos(angle),z:anchor.z+radius*Math.sin(angle),limit,heading:attitude.y});
    }
    for (const start of map?.starts??[]) candidates.push({...start,limit:0});
    for (const start of candidates) {
      const feet=collision.floor(start.x,start.z,.31,start.limit+.08);
      if (collision.blocked(start.x,start.z,.34,feet,1.76)) continue;
      const player=new Player(start,characterKit('map-preview'));
      player.feet=feet;
      this.walking={player,collision,previous:camera};
      this.activeCamera=this.walkCamera;
      return true;
    }
    return false;
  }

  setSnap(snap:number) {
    this.snap=snap;
    this.gizmo.setTranslationSnap(snap||null);
    this.gizmo.setRotationSnap(snap?Math.PI/12:null);
  }

  setPlacement(active:boolean,layer:number) {
    this.placing=active;
    this.layer=layer;
    this.grid.position.y=layer-.025;
    this.grid.visible=active||this.reference==='blank';
    this.renderer.domElement.style.cursor=active?'crosshair':'';
    this.updateGizmo();
    this.setSection(this.section);
    this.draw();
  }

  setReference(reference:MapReference,replaces?:'sector07'|'supermarket',editingContainers=false,editableSector=false) {
    if (reference!==this.reference||(reference==='sector07'&&this.editableSector!==editableSector)) {
      if (this.reference==='sector07') this.outdoor?.detach(this.scene);
      this.coastal?.dispose();
      this.coastal=undefined;
      this.scenery.clear();
      this.reference=reference;
      this.scene.background=new T.Color(0x1b2824);
      if (reference==='sector07') {
        let sector=this.sectors.get(editableSector);
        if (!sector) {
          sector=this.assets.sector(sectorSolids(),true,editableSector);
          this.sectors.set(editableSector,sector);
        }
        this.scenery.add(sector);
        const config=environments.sector07!;
        this.outdoor??=new OutdoorEnvironment(config);
        this.outdoor.attach(this.scene);
        this.scene.fog=null;
      }
      if (reference==='supermarket') {
        this.market??=buildMarket(this.assets);
        this.scenery.add(this.market.root);
      }
      if (reference==='coastal_highway') {
        this.coastal=buildCoastal(this.assets,'overcast',false);
        this.scenery.add(this.coastal.root);
      }
    }
    this.editableSector=editableSector;
    this.replacedReference=replaces;
    this.editingContainers=editingContainers;
    const props=this.scenery.getObjectByName('sector-editable-outdoors');
    if (props) props.visible=!editableSector&&replaces!=='sector07';
    this.market?.setFixtureVisibility(replaces!=='supermarket');
    const containers=this.scenery.getObjectByName('reference-containers');
    if (containers) containers.visible=!editingContainers;
    this.draw();
  }

  setSection(active:boolean) {
    this.section=active;
    this.sectionPlane.constant=this.layer+2.65;
    this.renderer.clippingPlanes=active&&!this.walking?[this.sectionPlane]:[];
    this.draw();
  }

  private dragCamera(dx:number,dy:number) {
    const camera=this.activeCamera;
    camera.updateMatrixWorld();
    if (camera===this.top) {
      const metersPerPixel=(this.top.top-this.top.bottom)/this.top.zoom/this.renderer.domElement.clientHeight;
      this.right.setFromMatrixColumn(camera.matrixWorld,0);
      this.forward.setFromMatrixColumn(camera.matrixWorld,1);
      this.displacement.copy(this.right).multiplyScalar(-dx*metersPerPixel).addScaledVector(this.forward,dy*metersPerPixel);
      camera.position.add(this.displacement);
      this.orbit.target.add(this.displacement);
    } else {
      const orientation=new T.Euler().setFromQuaternion(camera.quaternion,'YXZ');
      orientation.y-=dx*.004;
      orientation.x=T.MathUtils.clamp(orientation.x-dy*.004,-1.52,1.52);
      camera.quaternion.setFromEuler(orientation);
      const distance=camera.position.distanceTo(this.orbit.target);
      camera.getWorldDirection(this.forward);
      this.orbit.target.copy(camera.position).addScaledVector(this.forward,distance);
    }
    this.orbit.update();
    this.draw();
  }

  private moveCamera(dt:number) {
    if (this.walking) {
      const {player,collision}=this.walking;
      player.update(dt,this.walkInput,collision);
      this.walkCamera.position.set(player.x,player.eyeY+player.viewBob({bob:true}),player.z);
      this.walkCamera.rotation.set(player.pitch,player.yaw,0,'YXZ');
      return;
    }
    const x=Number(this.movement.has('KeyD'))-Number(this.movement.has('KeyA'));
    const z=Number(this.movement.has('KeyW'))-Number(this.movement.has('KeyS'));
    if (!x&&!z) return;
    const camera=this.activeCamera;
    camera.updateMatrixWorld();
    this.right.setFromMatrixColumn(camera.matrixWorld,0);
    if (camera===this.top) this.forward.setFromMatrixColumn(camera.matrixWorld,1);
    else camera.getWorldDirection(this.forward);
    const speed=this.movement.has('ShiftLeft')||this.movement.has('ShiftRight')?36:12;
    this.displacement.copy(this.right).multiplyScalar(x).addScaledVector(this.forward,z).normalize().multiplyScalar(speed*dt);
    camera.position.add(this.displacement);
    this.orbit.target.add(this.displacement);
    this.orbit.update();
  }

  sync(items:MapPlacement[],selection?:string) {
    const ids=new Set(items.map(item=>item.id));
    for (const [id,entry] of this.instances) if (!ids.has(id)) {
      entry.root.removeFromParent();this.instances.delete(id);
    }
    items.forEach(item=>{
      let entry=this.instances.get(item.id);
      if (entry?.item===item) return;
      if (!entry) {
        const root=new T.Group();
        root.name=item.id;
        this.scene.add(root);
        entry={item,root};
        this.instances.set(item.id,entry);
      }
      entry.item=item;
      const root=entry.root;
      root.clear();
      root.position.set(...item.position);
      root.rotation.y=T.MathUtils.degToRad(item.yaw);
      const size=this.library.size(item.module);
      const index=item.extension.axis==='x'?0:2;
      const step=extensionStep(item,size);
      for (let i=0;i<item.extension.count;i++) {
        const module=this.library.model(item.module,item.tint);
        module.scale.set(...item.scale);
        module.position.setComponent(index,step*i);
        root.add(module);
      }
    });
    this.selected=selection;
    this.updateGizmo();
    this.refreshOutline();
  }

  setTool(tool:Tool) {this.tool=tool;this.updateGizmo();}

  private updateGizmo() {
    this.gizmo.detach();
    const root=this.selected ? this.instances.get(this.selected)?.root : undefined;
    if (!root||this.placing||this.cameraMode||this.tool==='select') return;
    this.gizmo.setMode(this.tool);
    this.gizmo.showX=this.gizmo.showZ=this.tool!=='rotate';
    this.gizmo.attach(root);
  }

  private refreshOutline() {
    const root=this.selected ? this.instances.get(this.selected)?.root : undefined;
    this.outline.visible=Boolean(root);
    if (root) this.outline.setFromObject(root);
    this.draw();
  }

  focus(view:'perspective'|'top'=this.activeCamera===this.top?'top':'perspective') {
    if (this.walking) return;
    const root=this.selected ? this.instances.get(this.selected)?.root : undefined;
    const bounds=root ? new T.Box3().setFromObject(root) : undefined;
    const coastal=this.reference==='coastal_highway';
    const referenceBounds=coastal?coastalBounds:this.reference==='supermarket'?marketBounds:undefined;
    const referenceDepth=referenceBounds ? referenceBounds.maxZ-referenceBounds.minZ : 0;
    const referenceWidth=referenceBounds ? referenceBounds.maxX-referenceBounds.minX : 0;
    const target=bounds ? bounds.getCenter(new T.Vector3()) :
      new T.Vector3(0,this.layer,referenceBounds?(referenceBounds.minZ+referenceBounds.maxZ)/2:0);
    const span=bounds ? Math.max(3,bounds.getSize(new T.Vector3()).length()*1.22) :
      this.reference==='sector07'?245:coastal?Math.max(248,referenceWidth*.45/Math.min(1,this.camera.aspect)):
        referenceBounds?referenceDepth*.88:16;
    this.activeCamera=view==='top'?this.top:this.camera;
    this.orbit.object=this.gizmo.camera=this.activeCamera;
    this.orbit.enableRotate=view!=='top';
    this.orbit.target.copy(target);
    this.activeCamera.zoom=1;
    if (view==='top') {
      const aspect=this.camera.aspect;
      this.top.userData.span=bounds ? span : this.reference==='sector07' ? 428*Math.max(1,1/aspect)
        : referenceBounds ? 1.1*Math.max(referenceDepth,referenceWidth/aspect) : span;
      this.top.position.copy(target).add(new T.Vector3(0,Math.max(80,span),.001));
    } else this.camera.position.copy(target).add(new T.Vector3(.79,1.02,1.05).multiplyScalar(span));
    this.orbit.update();
    this.resize();
  }

  private resize() {
    const host=this.renderer.domElement.parentElement!;
    const width=host.clientWidth,height=host.clientHeight;
    if (!width||!height) return;
    this.renderer.setSize(width,height,false);
    const ratio=width/height, span=this.top.userData.span??16;
    this.camera.aspect=ratio;
    this.walkCamera.aspect=ratio;
    this.top.left=-span*ratio/2;this.top.right=span*ratio/2;
    this.top.top=span/2;this.top.bottom=-span/2;
    this.activeCamera.updateProjectionMatrix();
    this.draw();
  }

  private readonly draw=()=>{
    if (this.frame) return;
    this.frame=requestAnimationFrame(now=>{
      const elapsed=this.lastFrame ? Math.min(.05,(now-this.lastFrame)/1000) : 1/60;
      this.lastFrame=now;
      this.moveCamera(elapsed);
      this.renderer.render(this.scene,this.activeCamera);
      this.frame=0;
      if (this.walking||this.movement.has('KeyW')||this.movement.has('KeyA')||this.movement.has('KeyS')||this.movement.has('KeyD')) this.draw();
      else this.lastFrame=0;
    });
  };

  dispose() {
    this.endCameraMode();
    this.setReference('blank');
    cancelAnimationFrame(this.frame);
    this.controls.abort();
    this.observer.disconnect();this.gizmo.dispose();this.orbit.dispose();
    this.grid.dispose();this.outline.dispose();
    for (const sector of this.sectors.values())
      sector.traverse(object=>{if (object instanceof T.InstancedMesh) object.dispose();});
    this.market?.dispose();this.outdoor?.dispose();this.assets.dispose();
    this.library.dispose();this.renderer.dispose();
  }
}
