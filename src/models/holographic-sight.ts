import * as T from 'three';
import type { XY } from '../model-parts.ts';

export const holographicSightHeight=.122;

const shape=(points:readonly XY[])=>new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
const extrude=(profile:T.Shape,depth:number,bevel:number)=>new T.ExtrudeGeometry(profile,{
  depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,steps:1,
});

export class HolographicSightModel {
  private readonly window=shape([[-.054,-.035],[.054,-.035],[.062,-.028],[.062,.031],
    [.049,.047],[-.049,.047],[-.062,.031],[-.062,-.028]]);
  private readonly shroud=this.makeShroud();
  private readonly base=extrude(shape([[-.135,.010],[-.115,.026],[.083,.026],[.125,.043],
    [.139,.031],[.139,.005],[-.135,.005]]),.129,.004).translate(0,0,-.129/2).rotateY(-Math.PI/2);
  private readonly housing=extrude(shape([[-.118,.025],[.116,.025],[.140,.046],[.132,.075],
    [.066,.086],[-.107,.081],[-.122,.060]]),.135,.006).translate(0,0,-.135/2).rotateY(-Math.PI/2);
  private readonly glass=new T.ShapeGeometry(this.window);
  private readonly ring=new T.RingGeometry(.0150,.0163,24);
  private readonly dot=new T.CircleGeometry(.00185,10);
  private readonly glassMaterial=new T.MeshBasicMaterial({color:0x456c65,side:T.DoubleSide,
    transparent:true,opacity:.16,depthWrite:false});
  private readonly reticleMaterial=new T.MeshBasicMaterial({color:0xff593d,side:T.DoubleSide,
    toneMapped:false,depthWrite:false,transparent:true});

  private makeShroud() {
    const frame=shape([[-.071,-.043],[.071,-.043],[.082,-.030],[.082,.043],
      [.060,.070],[-.060,.070],[-.082,.043],[-.082,-.030]]);
    frame.holes.push(this.window);
    return extrude(frame,.156,.007);
  }

  build(material:(color:number)=>T.Material) {
    const root=new T.Group();
    const shroud=new T.Mesh(this.shroud,material(0x474e51));
    shroud.name='holographic-shroud';shroud.position.set(0,holographicSightHeight,-.099);
    const glass=new T.Mesh(this.glass,this.glassMaterial);
    glass.name='holographic-glass';glass.position.set(0,holographicSightHeight,-.081);
    const ring=new T.Mesh(this.ring,this.reticleMaterial),dot=new T.Mesh(this.dot,this.reticleMaterial);
    ring.name='holographic-ring';dot.name='holographic-dot';
    // Both markings share the viewmodel's sightline. The hood occludes them when viewed from the side.
    for (const reticle of [ring,dot]) {
      reticle.position.set(0,holographicSightHeight,-.079);
      reticle.renderOrder=1;
    }
    root.add(new T.Mesh(this.base,material(0x24292b)),new T.Mesh(this.housing,material(0x303739)),shroud,glass,ring,dot);
    return root;
  }

  dispose() {
    for (const resource of [this.base,this.housing,this.shroud,this.glass,this.ring,this.dot,this.glassMaterial,this.reticleMaterial])
      resource.dispose();
  }
}
