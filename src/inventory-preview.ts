import { AmbientLight, Box3, DirectionalLight, Group, Scene, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import { AssetFactory } from './assets.ts';
import { humanVariant } from './human-model.ts';
import { appearanceKey, defaultAppearance } from './appearance.ts';
import { isWearable } from './wearables.ts';
import { hasProp, propViews } from './props.ts';
import { items } from './data.ts';
import type { WeaponId } from './data.ts';
import type { Kit, Stack } from './inventory.ts';
import { attachmentIds, gunAppearanceKey } from './weapon-stats.ts';
import type { AttachmentId } from './weapon-stats.ts';
import { isSkin } from './skins.ts';

export class InventoryPreview {
  private renderer?:WebGLRenderer;
  private assets?:AssetFactory;
  private scene=new Scene();
  private camera=new PerspectiveCamera(31,.8,.01,25);
  private mount?:HTMLElement;
  private model?:Group;
  private disposeSleeves?:()=>void;
  private signature='';
  private itemKey?:string;
  private angle=.22;
  private zoom=1;
  private homeAngle=.22;
  private pointer?:number;
  private resize=new ResizeObserver(()=>this.draw());
  private unavailable=false;
  private weaponSize?:Vector3;

  constructor(private readonly framing:'inventory'|'workbench'|'face'|'weapon-window'='inventory') {
    const key=new DirectionalLight(0xf4ead2,2.55);
    key.position.set(-2,4,-3);
    this.scene.add(key,new AmbientLight(0xb4c7c8,1.65));
    if (framing!=='inventory') {
      const fill=new DirectionalLight(0xdce9f0,2);
      fill.position.set(-3,2,1);
      this.scene.add(fill);
    }
  }

  show(mount?:HTMLElement,kit?:Kit,item?:Stack|'knife') {
    const itemKey=this.framing==='face' ? kit?.characterId : typeof item==='object' && !kit ? item.key : undefined;
    const keepView=Boolean(itemKey && itemKey===this.itemKey && mount===this.mount);
    this.itemKey=itemKey;
    if (this.mount!==mount) {
      this.resize.disconnect();
      this.mount=mount;this.pointer=undefined;
      if (mount) this.resize.observe(mount);
    }
    if (!mount || this.unavailable) return;
    if (!this.renderer) {
      try {
        this.renderer=new WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
        this.renderer.setClearColor(0,0);
        this.assets=new AssetFactory();
      } catch {
        this.unavailable=true;
        if (this.framing!=='weapon-window') mount.textContent='3D 预览不可用';
        return;
      }
      const canvas=this.renderer.domElement;
      canvas.addEventListener('pointerdown',event=>{
        if (event.button!==0) return;
        canvas.setPointerCapture(event.pointerId);this.pointer=event.pointerId;
      });
      canvas.addEventListener('pointermove',event=>{
        if (event.pointerId!==this.pointer) return;
        this.angle+=event.movementX*.016;this.draw();
      });
      canvas.addEventListener('lostpointercapture',()=>{this.pointer=undefined;});
      canvas.addEventListener('wheel',event=>{
        event.preventDefault();
        this.zoom=Math.min(2.1,Math.max(.65,this.zoom*Math.exp(-event.deltaY*.002)));
        this.draw();
      },{passive:false});
    }
    const style=kit?.characterId?.startsWith('scav-') ? 'scav'
      : kit?.characterId?.startsWith('salvager-') ? 'salvager' : 'uniform';
    const variant=style==='salvager' ? humanVariant(kit?.characterId) : 0;
    const face=appearanceKey(kit?.appearance??defaultAppearance);
    const signature=kit ? style+':'+variant+':'+face+':'+['armor','helmet','headset','rig','backpack'].map(slot=>kit.gear[slot as keyof Kit['gear']]?.id).join(',')
      : typeof item==='string' ? item : item ? gunAppearanceKey(item.id,item.attachments,item.finish) : '';
    if (signature!==this.signature) {
      this.signature=signature;
      this.model?.removeFromParent();
      this.disposeSleeves?.();
      const assets=this.assets!;
      const portrait=this.framing==='face' && kit ? assets.humanHead(kit.appearance) : undefined;
      const actor=kit && !portrait ? assets.humanPrototype(kit,style,variant) : undefined;
      this.disposeSleeves=portrait?.dispose??actor?.disposeSleeves;
      this.model=portrait ? portrait.root : actor ? actor.root
        : item==='knife' ? assets.knife(false)
        : item && items[item.id].kind==='weapon' ? assets.gun(item.id as WeaponId,false,item).root
        : item && attachmentIds.includes(item.id as AttachmentId) ? assets.attachment(item.id as AttachmentId)
        : item && hasProp(item.id) ? assets.prop(item.id) : undefined;
      if (this.model) {
        const box=new Box3().setFromObject(this.model), center=box.getCenter(new Vector3());
        const size=box.getSize(new Vector3()),radius=size.length()/2;
        if (this.framing==='weapon-window') this.weaponSize=size;
        const prop=item && item!=='knife' && hasProp(item.id) && !isWearable(item.id);
        const root=this.model;
        root.position.sub(center);
        this.model=new Group();
        this.model.add(root);
        this.scene.add(this.model);
        if (typeof item==='object' && isSkin(item.finish) && !assets.skinReady(item.finish)) {
          const model=this.model;
          void assets.whenSkinReady(item.finish).then(ready=>{
            if (ready && this.model===model) this.draw();
          });
        }
        /* 角色预览拉近相机，让模型占满纵向空间；物品检视保持原来的距离 */
        const propView=typeof item==='object' ? propViews[item.id] : undefined;
        const distance=radius*(kit ? 3.3 : this.framing==='workbench' ? 2.85 : 3.35);
        const elevation=propView ? propView[0]*Math.PI/180 : 0;
        const cosine=Math.cos(elevation);
        /* 平放的设备从高处检视时，按相机到物件的实际距离控制画面占比。 */
        const definition=typeof item==='object' ? items[item.id] : undefined;
        const category=definition?.cat;
        const depth=category==='elec'||category==='ind'||category==='mil'||category==='intel'||category==='life'||category==='collect'||
          category==='med'||category==='odd'||(category==='occult'&&definition?.kind==='salvage')
          ? distance*Math.min(1,cosine/.83) : distance;
        this.camera.position.set(0,propView ? depth*Math.tan(elevation) : radius*(prop ? 1.65 : .12),-depth);
        this.camera.lookAt(0,0,0);
        this.homeAngle=this.framing==='weapon-window' ? -Math.PI/2 : kit ? (portrait ? 0 : .22) : item && item!=='knife' && isWearable(item.id)
          ? item.id.startsWith('pack') ? Math.PI-.42 : .34
          : propView ? propView[1]*Math.PI/180 : prop ? Math.PI/4 : 1.05;
        if (!keepView) {this.angle=this.homeAngle;this.zoom=1;}
      }
    } else if (itemKey && !keepView) {
      this.angle=this.homeAngle;this.zoom=1;
    }
    if (this.renderer.domElement.parentElement!==mount) mount.append(this.renderer.domElement);
    this.draw();
  }

  resetView() {this.angle=this.homeAngle;this.zoom=1;this.draw();}

  private draw() {
    if (!this.mount?.isConnected || !this.renderer || !this.model) return;
    const {clientWidth:width,clientHeight:height}=this.mount;
    if (!width || !height) return;
    this.renderer.setSize(width,height,false);
    this.camera.aspect=width/height;
    if (this.weaponSize) {
      const {y,z}=this.weaponSize,fov=Math.tan(this.camera.fov*Math.PI/360);
      const distance=Math.max(z/(1.68*this.camera.aspect*fov),y/(1.52*fov));
      this.camera.position.set(0,distance*.06,-distance);
      this.camera.lookAt(0,0,0);
    }
    this.camera.zoom=this.zoom;
    this.camera.updateProjectionMatrix();
    this.model.rotation.y=this.angle;
    this.renderer.render(this.scene,this.camera);
  }

  dispose() {
    this.mount=undefined;
    this.resize.disconnect();
    this.renderer?.dispose();
    this.assets?.dispose();
    this.renderer?.forceContextLoss();
  }
}
