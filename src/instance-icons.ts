import { Box3, DirectionalLight, HemisphereLight, Scene, Vector3, WebGLRenderer } from 'three';
import { AssetFactory } from './assets.ts';
import { itemIcon } from './icons.ts';
import type { WeaponId } from './data.ts';
import type { Stack } from './inventory.ts';
import { gunAppearanceKey } from './weapon-stats.ts';
import { isSkin, skins } from './skins.ts';
import type { SkinId } from './skins.ts';
import { sideIconCamera } from './weapon-icon-frame.ts';

export class InstanceIcons {
  private cache=new Map<string,string>();
  private renderer?:WebGLRenderer;
  /* 材质工厂一开始就建好，启动时把涂装贴图预热：贴图解码是异步的，
     等第一次绘制涂装枪再加载，那一帧会拿到黑枪或退回原厂图。 */
  private assets=new AssetFactory();
  private failed=false;

  constructor() {
    for (const id of Object.keys(skins) as SkinId[]) this.assets.skinTexture(id);
  }

  get(entry:Stack) {
    /* 带配件或带涂装的枪都要单独渲染一张，原厂图不能代表外观。 */
    const custom=Boolean(entry.attachments&&Object.keys(entry.attachments).length)||Boolean(entry.finish);
    if (!custom||this.failed) return itemIcon(entry.id);
    const skin=entry.finish&&isSkin(entry.finish) ? entry.finish : undefined;
    const key=gunAppearanceKey(entry.id,entry.attachments,entry.finish);
    const cached=this.cache.get(key);
    if (cached) return cached;
    try {
      if (!this.renderer) {
        this.renderer=new WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
        this.renderer.setSize(320,320,false);this.renderer.setClearAlpha(0);
      }
      /* 贴图还没解码完就先退回原厂图（不写缓存），下次重绘补上。 */
      if (skin&&!this.assets.skinReady(skin)) return itemIcon(entry.id);
      const scene=new Scene();
      const gun=this.assets.gun(entry.id as WeaponId,false,entry);
      gun.flash.removeFromParent();
      scene.add(gun.root,new HemisphereLight(0xe4ece6,0x6a6356,1.45));
      const bounds=new Box3().setFromObject(gun.root);
      const size=bounds.getSize(new Vector3()),center=bounds.getCenter(new Vector3());
      const {camera}=sideIconCamera(center,size);
      for (const [color,intensity,x,y,z] of [[0xffe8c8,3,1.7,2.3,-2.6],[0xc4dae2,1.15,-2.6,.9,-1.2],[0xd9f0e2,2.2,-.9,1.7,3]]) {
        const light=new DirectionalLight(color,intensity);light.position.set(x,y,z);camera.add(light);
      }
      scene.add(camera);
      const {renderer}=this;
      renderer.render(scene,camera);
      const canvas=document.createElement('canvas');
      canvas.width=320;canvas.height=Math.max(1,Math.ceil(320*(size.y/Math.max(size.y,size.z)+.14)/1.08));
      canvas.getContext('2d')!.drawImage(renderer.domElement,0,(canvas.height-320)/2);
      const url=canvas.toDataURL();
      if (this.cache.size>=64) this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(key,url);
      return url;
    } catch {
      this.failed=true;
      return itemIcon(entry.id);
    }
  }

  dispose() {this.assets.dispose();this.renderer?.dispose();this.renderer?.forceContextLoss();this.cache.clear();}
}
