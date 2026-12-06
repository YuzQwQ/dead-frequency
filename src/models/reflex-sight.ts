import * as T from 'three';

export const reflexSightHeight=.107;

function outline(points:readonly (readonly [number,number])[]) {
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  shape.closePath();
  return shape;
}

function sideProfile(points:readonly (readonly [number,number])[],width:number) {
  const geometry=new T.ExtrudeGeometry(outline(points),{depth:width,bevelEnabled:false});
  // The profile is drawn in Z/Y and extruded across the sight.
  geometry.translate(0,0,-width/2);
  geometry.rotateY(-Math.PI/2);
  return geometry;
}

export class ReflexSightModel {
  private readonly base=sideProfile([[-.090,0],[.087,0],[.087,.016],[.075,.027],[-.078,.027],[-.090,.015]],.127);
  private readonly housing=sideProfile([[-.076,.023],[.073,.023],[.075,.041],[.061,.055],[.017,.060],
    [-.021,.071],[-.064,.082],[-.075,.066]],.102);
  private readonly shoulder=sideProfile([[-.063,.047],[-.068,.101],[-.049,.107],[-.020,.074],[.043,.046]],.015);
  private readonly windowShape=outline([[-.053,-.032],[.053,-.032],[.055,.021],[.041,.035],
    [-.041,.035],[-.055,.021]]);
  private readonly glass=new T.ShapeGeometry(this.windowShape);
  private readonly frame=this.makeFrame();
  private readonly lensMaterial=new T.MeshBasicMaterial({color:0x4f7572,transparent:true,opacity:.26,
    side:T.DoubleSide,depthWrite:false});
  private readonly dotMaterial=new T.MeshBasicMaterial({color:0xf85c45,side:T.DoubleSide});
  private readonly dot=new T.CircleGeometry(.0028,8);

  private makeFrame() {
    const shell=outline([[-.063,-.047],[.063,-.047],[.073,-.025],[.072,.026],[.051,.049],
      [-.051,.049],[-.072,.026],[-.073,-.025]]);
    shell.holes.push(this.windowShape);
    return new T.ExtrudeGeometry(shell,{depth:.015,bevelEnabled:true,bevelSize:.0025,bevelThickness:.0025,bevelSegments:1});
  }

  build(material:(color:number)=>T.Material,mountScrew:T.BufferGeometry) {
    const root=new T.Group(),window=new T.Group();
    const body=material(0x343a3b),base=material(0x24292b);
    const housing=new T.Mesh(this.housing,body);
    housing.name='reflex-housing';
    root.add(new T.Mesh(this.base,base),housing);
    for (const side of [-1,1]) {
      const shoulder=new T.Mesh(this.shoulder,body);
      shoulder.position.x=side*.055;
      const screw=new T.Mesh(mountScrew,material(0x535958));
      screw.scale.set(.020,.005,.020);screw.rotation.z=Math.PI/2;
      screw.position.set(side*.064,.013,.041);
      root.add(shoulder,screw);
    }
    window.name='reflex-window';
    window.position.set(0,reflexSightHeight,-.069);window.rotation.x=-.12;
    const lens=new T.Mesh(this.glass,this.lensMaterial);
    lens.position.z=.007;
    const dot=new T.Mesh(this.dot,this.dotMaterial);
    dot.position.z=.020;
    dot.position.y=Math.tan(window.rotation.x)*dot.position.z;
    dot.name='reflex-dot';
    window.add(new T.Mesh(this.frame,body),lens,dot);
    root.add(window);
    return root;
  }

  dispose() {
    for (const resource of [this.base,this.housing,this.shoulder,this.frame,this.glass,this.dot,this.lensMaterial,this.dotMaterial])
      resource.dispose();
  }
}
