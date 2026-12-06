import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Point=[number,number,number];
type Ring=[number,number,number,number];
type Section=[y:number,x:number,z:number,halfWidth:number,halfDepth:number];
type Palette=Record<string,T.MeshStandardMaterialParameters>;

const cm=.01;
const tau=Math.PI*2;
const matte=(color:number,roughness=.91):T.MeshStandardMaterialParameters=>({color,roughness});
const metal=(color:number):T.MeshStandardMaterialParameters=>({color,roughness:.58,metalness:.22});
const glass:T.MeshStandardMaterialParameters={color:0xb4dfd4,roughness:.21,transparent:true,opacity:.19,depthWrite:false};
const glassEdge:T.MeshStandardMaterialParameters={color:0xa8cec4,roughness:.25,transparent:true,opacity:.56,depthWrite:false};

/* Recipes use centimeters, with the item upright and its main face towards −Z. */
class Sculpture {
  private batches=new Map<string,T.BufferGeometry[]>();

  constructor(private palette:Palette) {}

  private add(surface:string,geometry:T.BufferGeometry) {
    if (!this.batches.has(surface)) this.batches.set(surface,[]);
    this.batches.get(surface)!.push(geometry.index ? geometry.toNonIndexed() : geometry);
    if (geometry.index) geometry.dispose();
  }

  ellipsoid(surface:string,at:Point,size:Point,tilt=0,irregularity=0,sides=8) {
    this.orientedEllipsoid(surface,new T.Vector3(...at),size,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),tilt),irregularity,sides);
  }

  orientedEllipsoid(surface:string,at:T.Vector3,size:Point,orientation:T.Quaternion,irregularity=0,sides=8) {
    const geometry=new T.SphereGeometry(1,sides,Math.max(3,sides>>1));
    if (irregularity) {
      const point=geometry.getAttribute('position');
      for (let i=0;i<point.count;i++) {
        const x=point.getX(i),y=point.getY(i),z=point.getZ(i);
        const amount=1+irregularity*Math.sin(5*x+4*y)*Math.cos(4*y-3*z);
        point.setXYZ(i,x*amount,y*amount,z*amount);
      }
      geometry.computeVertexNormals();
    }
    geometry.scale(...size).applyQuaternion(orientation).translate(at.x,at.y,at.z);
    this.add(surface,geometry);
  }

  // Matching polygonal sections keep the silhouette and its major facets under direct control.
  hull(surface:string,sections:Section[],sides=8,rotationX=0) {
    const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
    for (const [row,[height,cx,cz,rx,rz]] of sections.entries()) {
      for (let col=0;col<sides;col++) {
        const angle=(col+.5)*tau/sides;
        positions.push(cx+Math.sin(angle)*rx,height,cz-Math.cos(angle)*rz);
        uvs.push(col/sides,row/(sections.length-1));
        if (!row) continue;
        const lo=(row-1)*sides+col,hi=row*sides+col;
        const next=(col+1)%sides-col;
        indices.push(lo,hi,lo+next,lo+next,hi,hi+next);
      }
    }
    const end=(sections.length-1)*sides;
    for (let col=1;col<sides-1;col++) indices.push(0,col,col+1,end,end+col+1,end+col);
    this.indexed(surface,positions,uvs,indices,rotationX);
  }

  cylinder(surface:string,at:Point,rTop:number,rBottom:number,height:number,sides=8,open=false) {
    this.add(surface,new T.CylinderGeometry(rTop,rBottom,height,sides,1,open).translate(...at));
  }

  box(surface:string,at:Point,size:Point,tilt=0,yaw=0) {
    this.add(surface,new T.BoxGeometry(...size).rotateY(yaw).rotateZ(tilt).translate(...at));
  }

  relief(surface:string,outline:Point[],depth:number,bevel:number) {
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1});
    geometry.translate(0,0,outline[0][2]);
    this.add(surface,geometry);
  }

  frontPanel(surface:string,center:Point,border:Point[],project:(x:number,y:number)=>Point) {
    const inner=border.map(([x,y])=>project(T.MathUtils.lerp(center[0],x,.54),T.MathUtils.lerp(center[1],y,.54)));
    const positions=[...center,...inner.flat(),...border.flat()];
    const uvs=new Array(positions.length/3*2).fill(0);
    const indices=border.flatMap((_,i)=>{
      const a=i+1,b=(i+1)%border.length+1,c=a+border.length,d=b+border.length;
      return [0,b,a,a,b,c,b,d,c];
    });
    this.indexed(surface,positions,uvs,indices);
  }

  /* Cross sections sample the centerline at the authored bends and leave straight facets between them. */
  tube(surface:string,rings:Ring[],sides=5,steps=rings.length-1,cap=true) {
    const curve=new T.CatmullRomCurve3(rings.map(([x,y,z])=>new T.Vector3(x,y,z)));
    const positions:number[]=[],uvs:number[]=[],indices:number[]=[];
    const point=new T.Vector3();
    let previous=curve.getTangent(0);
    const reference=Math.abs(previous.y)>.8 ? new T.Vector3(1,0,0) : new T.Vector3(0,1,0);
    const normal=reference.addScaledVector(previous,-reference.dot(previous)).normalize();
    const rotation=new T.Quaternion(),binormal=new T.Vector3();
    for (let row=0;row<=steps;row++) {
      const u=row/steps;
      const t=u*(rings.length-1);
      const knot=Math.min(rings.length-2,Math.floor(t));
      const radius=T.MathUtils.lerp(rings[knot][3],rings[knot+1][3],t-knot);
      const center=curve.getPoint(u),tangent=curve.getTangent(u);
      normal.applyQuaternion(rotation.setFromUnitVectors(previous,tangent));
      binormal.crossVectors(tangent,normal);
      previous=tangent;
      for (let col=0;col<sides;col++) {
        const a=col*tau/sides;
        point.copy(center).addScaledVector(normal,radius*Math.cos(a)).addScaledVector(binormal,radius*Math.sin(a));
        positions.push(point.x,point.y,point.z);
        uvs.push(col/sides,u);
        if (row===steps) continue;
        const first=row*sides+col;
        const next=row*sides+(col+1)%sides;
        indices.push(first,next,first+sides,next,next+sides,first+sides);
      }
    }
    if (cap) for (let col=1;col<sides-1;col++) {
      indices.push(0,col+1,col);
      indices.push(steps*sides,steps*sides+col,steps*sides+col+1);
    }
    this.indexed(surface,positions,uvs,indices);
  }

  private indexed(surface:string,positions:number[],uvs:number[],indices:number[],rotationX=0) {
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    if (rotationX) geometry.rotateX(rotationX);
    this.add(surface,geometry);
  }

  line(surface:string,points:Point[],radius:number,sides=4) {
    this.tube(surface,points.map(([x,y,z])=>[x,y,z,radius]),sides);
  }

  loop(surface:string,at:Point,rx:number,rz:number,radius:number,sides=8) {
    this.add(surface,new T.TorusGeometry(1,radius/rx,4,sides).scale(rx,rz,rx).rotateX(Math.PI/2).translate(...at));
  }

  finish(name:string) {
    const model=new T.Group();
    model.name=name;
    for (const [surface,parts] of this.batches) {
      const geometry=parts.length===1 ? parts[0] : mergeGeometries(parts);
      if (parts.length>1) parts.forEach(part=>part.dispose());
      geometry.scale(cm,cm,cm);
      const material=new T.MeshStandardMaterial({...this.palette[surface],flatShading:true});
      const mesh=new T.Mesh(geometry,material);
      mesh.name=surface;
      model.add(mesh);
    }
    model.position.y=-new T.Box3().setFromObject(model).min.y;
    const root=new T.Group();
    root.name=name;
    root.add(model);
    return root;
  }
}

function restlessHeart() {
  const m=new Sculpture({muscle:matte(0x74252b),fold:matte(0x64212a),artery:matte(0x973f43,.78),
    rim:matte(0xa45652),lumen:matte(0x36151a),vein:matte(0x4e2234),tendon:matte(0x9d5449)});
  m.hull('muscle',[[.05,1.37,-.20,.36,.51],[1.78,1.40,-.1,2.22,1.83],[4.75,.42,.12,4.20,3.45],
    [8.21,-.05,.24,4.58,3.83],[10.27,-.27,.52,3.78,2.94],[11.11,-.61,.81,2.07,1.82]]);
  m.ellipsoid('fold',[-2.58,7.72,-.35],[2.55,3.39,3.04],-.24,.07,7);
  m.ellipsoid('muscle',[2.04,9.23,.37],[2.43,2.28,2.71],-.29,.045,7);
  const aorta:Ring[]=[[-1,9.4,1.12,1.46],[-1.42,11.85,.59,1.41],[-.8,13.35,-.2,1.34],[.8,13.73,-.25,1.21],[1.78,13.14,.14,1.11]];
  m.tube('artery',aorta,7,5,false);
  m.tube('rim',[[1.59,13.27,.05,1.14],[1.82,13.11,.16,1.14]],7,1,false);
  m.tube('lumen',[[1.08,13.57,.04,.91],[1.64,13.24,.17,.97]],7);
  m.tube('artery',[[.75,8.77,-2,1.04],[.7,10.64,-2.48,.92],[2.15,11.65,-2.65,.79],[3.45,11.87,-2.34,.65]],6,3,false);
  m.tube('lumen',[[2.96,11.8,-2.46,.55],[3.35,11.85,-2.37,.55]],6);
  m.tube('fold',[[-2.42,9.25,.62,.98],[-3.75,10.33,.42,.76],[-4.27,11.42,.68,.73]],6);
  m.tube('vein',[[-1.66,9.82,-2.94,.29],[-.72,8.21,-3.38,.29],[-.12,6.18,-3.30,.20],[.79,4.72,-3.12,.14],[1.03,2.83,-2.43,.055]]);
  m.tube('tendon',[[-.51,7.35,-3.44,.20],[.83,7.16,-3.42,.15],[2.35,6.12,-2.78,.10],[3.17,5.44,-2.36,.06]]);
  m.tube('vein',[[.18,5.81,-3.26,.17],[-1.05,5.38,-3.11,.14],[-2.23,4.77,-2.72,.09]]);
  return m.finish('restless-heart');
}

function glutSac() {
  const m=new Sculpture({plush:matte(0x604478),binding:matte(0x392648),pile:matte(0x745785),shade:matte(0x4d365f),
    patch:matte(0x493354),thread:matte(0x9d879f),mouth:matte(0x1c111f),gums:matte(0x4b2640),
    tooth:matte(0xcebe9a,.69),zip:metal(0x978276),pull:metal(0xbda58b)});
  m.hull('plush',[[.38,.22,.38,5.92,3.90],[2.31,.12,.41,7.72,5.14],[4.86,-.09,.40,8.42,5.82],
    [8.92,-.13,.43,8.21,5.79],[11.37,-.38,.57,6.93,5.02],[13.04,-.50,.55,4.55,3.45],[13.42,-.49,.50,3.30,2.78]],10);
  m.hull('shade',[[.10,.22,.38,5.91,3.89],[.52,.21,.38,6.16,4.10],[1.29,.23,.40,6.87,4.57]],10);
  m.line('binding',[[-1.9,12.7,.55],[-2.0,14.25,.79],[-.95,15.24,.89],[.88,15.32,.74],[2.01,14.44,.48],[1.96,12.8,.32]],.55,5);
  m.line('pile',[[-1.95,13.52,.28],[-1.77,14.67,.29],[-.68,15.22,.37],[.87,15.30,.29],[1.77,14.70,.07]],.17);
  const jaw=(x:number,y:number):Point=>[x,y,-5.58-.095*Math.max(0,y-8.9)+.029*x*x];
  const lip=(a:number):Point=>jaw(6.36*Math.cos(a),7.64+2.54*Math.sin(a)+.54*Math.cos(a));
  m.frontPanel('mouth',jaw(0,7.64),Array.from({length:20},(_,i)=>lip(i*tau/20)),jaw);
  for (const side of [0,1]) {
    const start=side*Math.PI;
    const points=Array.from({length:11},(_,i)=>lip(start+i*Math.PI/10));
    m.line('binding',points,.46,5);
    m.line('gums',points.map(([x,y,z])=>[x*.965,y+(side ? .27 : -.28),z-.16]),.3,4);
    for (let i=1;i<13;i++) {
      const a=start+i*Math.PI/13;
      const [x,y,z]=lip(a);
      const [dx,dy]=lip(a+.024).map((v,j)=>v-[x,y,z][j]);
      const tilt=Math.atan2(dy,dx)+Math.PI/2;
      m.box('zip',[x,y,z-.21],[.49,.27,.33],tilt);
    }
  }
  for (const [x,y,width,height,tilt] of [[-4.05,9.08,.61,.74,.25],[-2.48,9.43,.66,.93,.17],[-.58,9.57,.76,1.06,-.09],
    [1.56,9.62,.65,.86,-.14],[3.62,9.37,.63,.72,-.20],[-2.92,6.12,.52,.64,-.28],[.46,5.69,.63,.71,.15],[2.65,6.04,.52,.66,.22]]) {
    const [tx,ty,tz]=jaw(x,y);
    m.ellipsoid('tooth',[tx,ty,tz-.29],[width,height,.39],tilt,.04,6);
  }
  m.box('pull',[6.28,8.06,-3.95],[.86,.68,.72],-.22);
  m.line('pull',[[6.33,7.93,-4.03],[6.71,7.27,-4.23],[7.12,6.43,-4.25],[7.73,6.66,-4.06],[7.19,7.5,-4.06],[6.33,7.93,-4.03]],.19);
  m.line('binding',[[7.11,3.21,-1.89],[8.12,5.95,-.71],[8.12,8.36,.47],[7.12,10.4,1.86],[5.79,11.11,3.14]],.115);
  m.ellipsoid('patch',[5.84,3.11,-3.27],[1.25,.84,.32],.51);
  m.line('thread',[[5.17,3.19,-3.52],[5.67,2.97,-3.64],[6.44,2.99,-3.53]],.085);
  m.line('thread',[[5.57,2.66,-3.50],[5.86,3.09,-3.61],[6.13,3.52,-3.53]],.085);
  for (const x of [-4.8,-3.58,-2.36,-1.13,.12,1.36,2.60,3.83,4.99]) {
    const z=-4.34+.032*x*x;
    m.box('pile',[x,2.15,z],[.44,.15,.11],-.14);
  }
  return m.finish('glut-sac');
}

function thiefHand() {
  const m=new Sculpture({skin:matte(0x917761),joint:matte(0xac9577),tendon:matte(0x665143),nail:matte(0xbbb196,.74),
    cut:matte(0x604238),binding:metal(0x886046),crease:matte(0x584139)});
  m.hull('skin',[[.69,.32,2.42,2.88,3.43],[1.29,.31,2.29,4.41,5.06],[2.89,.20,1.71,4.28,4.85],
    [3.62,.05,1.83,3.14,3.89],[3.96,.27,1.96,1.94,2.46]]);
  m.ellipsoid('skin',[.52,2.14,6.0],[2.89,1.6,2.64],-.09,.068,7);
  m.ellipsoid('cut',[.53,1.92,8.22],[2.48,1.36,.38],-.13,.08,7);
  m.ellipsoid('joint',[.1,1.92,8.55],[.82,.71,.36],-.1,.1,6);
  const fingers:Ring[][]=[
    [[-2.71,2.6,-.72,1.08],[-3.18,4.2,-4.19,.89],[-3.87,4.65,-6.99,.69],[-4.19,3.92,-8.61,.62],[-4.11,2.94,-9.43,.39]],
    [[-.68,2.6,-1.72,1.03],[-.96,4.52,-5.1,.84],[-.72,5.12,-8.38,.68],[-.44,4.18,-10.33,.56],[-.12,3.13,-11.12,.33]],
    [[1.45,2.7,-1.44,.95],[1.65,4.31,-4.66,.78],[2.16,4.56,-7.53,.63],[2.63,3.58,-9.12,.54],[2.54,2.53,-9.47,.32]],
    [[3.25,2.45,-.34,.88],[4.09,3.54,-2.84,.72],[4.82,3.72,-5.32,.58],[4.94,2.92,-6.33,.47],[4.61,2.04,-6.69,.28]],
    [[-2.62,2.22,3.55,1.37],[-4.29,2.12,2.72,1.19],[-5.94,2.47,1.02,.92],[-6.62,2.72,-1.04,.75],[-6.13,2.55,-2.31,.49]],
  ];
  for (const [index,finger] of fingers.entries()) {
    m.tube('skin',finger,6);
    for (const order of [1,2]) {
      const [x,y,z,r]=finger[order];
      m.ellipsoid('joint',[x,y+.07,z],[r*1.04,r,r*1.22],.04,.08,6);
    }
    const [x,y,z,r]=finger[4];
    m.ellipsoid('nail',[x,y+.14,z-.13],[r*.85,r*.39,r*1.5],.23,.05,5);
    if (index<4) {
      const [tx,ty,tz]=finger[1];
      m.line('tendon',[[.45+index*.37,3.43,5.26],[tx*.72,4.13,1.12],[tx,ty+.64,tz]],.138);
    }
  }
  m.line('crease',[[-3.53,3.11,2.11],[-2.52,3.65,1.25],[-1.82,3.93,.04]],.095);
  for (let i=0;i<3;i++) {
    m.line('binding',Array.from({length:9},(_,j):Point=>{
      const a=j*tau/8;
      return [.49+2.57*Math.cos(a),2.06+1.60*Math.sin(a),6.30+i*.37+.28*j/8];
    }),.16);
  }
  return m.finish('thief-hand');
}

function burdenStone() {
  const m=new Sculpture({stone:matte(0x707671),face:matte(0x818378),chip:matte(0x676d67),
    recess:matte(0x4c4e46),edge:matte(0x9c9e90),dust:matte(0x9a9888)});
  m.relief('stone',[[-5.9,1,-2.52],[-6.48,5.18,-2.52],[-5.53,10.2,-2.52],[-2.22,12.75,-2.52],
    [3.94,12.1,-2.52],[5.97,9.29,-2.52],[5.3,2.62,-2.52],[3.09,.64,-2.52],[-3.11,.43,-2.52]],4.75,.51);
  m.relief('face',[[-5.46,2.05,-2.99],[-5.94,5.2,-2.99],[-4.9,9.93,-2.99],[-2.25,11.93,-2.99],
    [3.43,11.63,-2.99],[5.37,9.04,-2.99],[4.83,2.9,-2.99],[2.86,1.15,-2.99],[-2.92,1.09,-2.99]],.39,.09);
  m.relief('chip',[[2.94,1.28,-3.06],[4.81,2.78,-3.06],[4.35,4.21,-3.06],[2.43,2.01,-3.06]],.24,.08);
  const cuts:[Point[],number][]=[
    [[[-3.25,8.60,-3.09],[-2.89,10.31,-3.09],[-1.18,10.91,-3.09],[.85,10.35,-3.09],[1.47,9.32,-3.09],[.91,8.11,-3.09],[-1.29,8.05,-3.09],[-3.25,8.60,-3.09]],.19],
    [[[-2.41,5.10,-3.10],[-1.73,6.28,-3.10],[-.53,7.44,-3.10],[1.48,7.86,-3.10]],.34],
    [[[.67,7.54,-3.10],[1.13,6.31,-3.10],[2.47,6.28,-3.10],[3.19,7.11,-3.10]],.22],
    [[[-2.29,5.28,-3.10],[-.45,4.28,-3.10],[-.75,2.51,-3.10],[.41,2.22,-3.10]],.25],
    [[[-2.29,5.20,-3.10],[-3.81,3.61,-3.10],[-2.98,2.54,-3.10]],.22],
  ];
  for (const [path,radius] of cuts) {
    m.line('edge',path.map(([x,y,z])=>[x-.075,y-.09,z+.13]),radius+.06);
    m.line('recess',path.map(([x,y,z])=>[x,y,z+.10]),radius);
  }
  m.ellipsoid('edge',[2.67,8.12,-3.12],[.85,.77,.12],.29);
  m.ellipsoid('recess',[2.61,8.21,-3.18],[.69,.62,.135],.29);
  for (const [i,x,y] of [[0,-4.64,7.25],[1,4.31,10.42],[2,-4.76,4.07],[3,3.61,3.47],[4,-1.3,1.7],[5,3.72,9.56],[6,4.58,8.03],[7,-4.1,9.25]])
    m.ellipsoid(i%2 ? 'dust' : 'chip',[x,y,-3.06],[.13+(i%3)*.08,.10+(i%2)*.07,.14],i*.72,.17,5);
  m.tube('recess',[[5.24,5.39,-2.97,.13],[4.77,5.29,-3.08,.11],[4.48,5.01,-3.10,.07],[3.67,4.88,-3.10,.028]],5);
  return m.finish('burden-stone');
}

function bloodLeech() {
  const m=new Sculpture({glass,glint:glassEdge,lip:matte(0x7eaba3,.31),stopper:matte(0xab8861),
    seal:metal(0x5d5543),liquid:{color:0x983932,roughness:.28,transparent:true,opacity:.4,depthWrite:false},
    hide:matte(0x3c2226,.51),ridge:matte(0x69413b,.56),sucker:matte(0x9b5e4e,.52),paper:matte(0xac9b77),ink:matte(0x702d31)});
  m.cylinder('glass',[0,6.1,0],2.18,2.18,11.5,8,true);
  m.cylinder('glass',[0,.58,0],2.18,1.91,.86);
  m.loop('lip',[0,11.88,0],2.15,2.15,.15);
  m.loop('glint',[0,1.0,0],2.09,2.09,.135);
  m.cylinder('liquid',[0,2.22,0],2.0,2.02,3.26);
  m.cylinder('stopper',[0,12.11,0],2.12,1.81,1.71);
  m.loop('seal',[0,12.12,0],2.07,2.07,.16);
  const body:Ring[]=[[-.9,1.65,.63,.52],[-1.24,3.32,.13,.61],[-.72,4.95,-.5,.66],
    [.69,6.15,-.33,.63],[1.13,7.54,.32,.55],[.20,9.04,-.18,.47],[-.66,9.53,-.59,.55]];
  m.tube('hide',body,6,9);
  m.tube('ridge',body.slice(1).map(([x,y,z,r])=>[x,y,z-r*.88,.14]),4);
  m.ellipsoid('sucker',[-.73,9.56,-.65],[.59,.47,.49],.72,.05,7);
  m.ellipsoid('hide',[-.8,9.61,-1.02],[.26,.20,.12],.72,0,6);
  for (let i=0;i<7;i++) {
    const y=5.75+i*.39, x=.18+Math.sin(i*.4)*.66;
    m.line('ridge',[[x-.25,y,-.81],[x,y+.09,-.92],[x+.26,y+.10,-.79]],.064);
  }
  m.line('glint',[[-1.50,1.75,-1.61],[-1.50,4.2,-1.61],[-1.50,7.30,-1.61],[-1.50,10.77,-1.61]],.09);
  m.line('glint',[[1.58,7.62,-1.51],[1.58,9.2,-1.51],[1.58,10.85,-1.51]],.06);
  m.box('paper',[1.50,2.63,-1.47],[1.62,1.39,.15],.03,-.82);
  m.line('ink',[[1.01,2.67,-2.0],[1.47,2.63,-1.60],[1.83,2.6,-1.19]],.077);
  return m.finish('blood-leech');
}

function borrowedLung() {
  const m=new Sculpture({glass:{...glass,opacity:.135},glint:glassEdge,lip:matte(0x77a19b,.37),lid:metal(0x656f65),
    rim:metal(0x969488),rubber:matte(0x37342c),lung:matte(0x925a56,.81),shade:matte(0x6f434c,.8),
    crease:matte(0x55333c),trachea:matte(0xb28776,.74),ring:matte(0x805a51),label:matte(0xbaa887),ink:matte(0x585044)});
  m.cylinder('glass',[0,6.58,0],5.13,5.2,11.55,8,true);
  m.cylinder('lip',[0,.55,0],5.12,4.82,1.10);
  m.loop('glint',[0,1.31,0],5.15,5.15,.14);
  m.loop('glint',[0,11.95,0],5.05,5.05,.14);
  m.cylinder('rubber',[0,12.26,0],4.76,4.93,.41);
  m.cylinder('lid',[0,12.88,0],4.95,5.20,1.21);
  m.loop('rim',[0,12.41,0],5.12,5.12,.13);
  m.loop('rim',[0,13.45,0],4.7,4.7,.14);
  for (let i=0;i<8;i++) {
    const a=(i+.5)*tau/8;
    m.box('rim',[4.72*Math.sin(a),12.87,4.72*Math.cos(a)],[.32,.57,.16],0,a);
  }
  m.line('rim',[[-1.5,13.39,0],[-1.35,14.01,0],[0,14.16,-.04],[1.28,14.03,-.03],[1.42,13.40,0]],.19,8);
  for (const [side,y,z] of [[-1,5.11,-.23],[1,5.29,.22]]) {
    m.hull(side<0 ? 'lung' : 'shade',[[y-3.84,side*2.46,z,.46,.62],[y-2.55,side*2.38,z-.08,1.55,1.51],
      [y-.55,side*2.45,z+.02,1.72,1.63],[y+1.85,side*2.17,z+.13,1.36,1.46],[y+3.50,side*1.73,z+.26,.64,.73]],7);
    for (let i=0;i<3;i++) {
      const height=3.87+i*1.07;
      m.line('crease',[[side*1.15,height+.55,z-1.22],[side*2.11,height+.22,z-1.78],[side*2.82,height-.15,z-1.47],[side*3.40,height-.32,z-.83]],.115-i*.017);
    }
    m.tube('trachea',[[0,8.36,-.4,.49],[side*.88,7.91,-.46,.41],[side*1.68,7.31,-.84,.29]],6);
  }
  m.tube('trachea',[[0,8.0,-.42,.59],[-.21,9.28,-.35,.55],[-.32,10.59,-.16,.51]],6);
  for (let i=0;i<5;i++) m.loop('ring',[-.07-i*.055,8.5+i*.43,-.41+i*.05],.58-i*.016,.54-i*.016,.075,6);
  for (const [x,z,y0,y1] of [[-3.06,-4.20,2.0,11.45],[3.89,-3.35,5.66,11.38],[-3.64,-3.66,7.53,10.46]])
    m.line('glint',[[x,y0,z],[x,(y0+y1)*.5,z],[x,y1,z]],.10);
  m.box('label',[3.14,2.03,-4.00],[2.89,1.73,.13],.085,-.67);
  m.line('ink',[[2.38,2.31,-4.72],[3.22,2.38,-4.14],[3.82,2.43,-3.57]],.083);
  m.line('ink',[[2.39,1.86,-4.69],[3.25,1.94,-4.10]],.058);
  return m.finish('borrowed-lung');
}

function sleeplessEye() {
  const m=new Sculpture({flesh:matte(0x602730),fold:matte(0x82404a),socket:matte(0x3c2028),
    sclera:matte(0xb6a78c,.69),iris:matte(0xc29652,.73),irisRim:matte(0x755538),pupil:matte(0x221b1c,.62),
    glint:matte(0xe2d8be),vessel:matte(0x502639)});
  m.hull('flesh',[[.17,.14,.78,2.19,1.88],[1.92,.18,.54,4.26,3.90],[4.32,-.19,.14,5.42,4.84],
    [6.80,-.08,.25,5.58,4.90],[8.66,-.20,.38,4.31,3.94],[10.06,.43,.59,2.75,2.53],[10.77,.96,.69,1.04,1.38]],10);
  m.ellipsoid('fold',[-2.23,3.28,-1.05],[3.36,2.57,3.06],.18,.1,7);
  m.ellipsoid('flesh',[2.75,6.89,.39],[3.26,3.41,3.0],-.13,.1,7);
  const eyes=[
    [0,5.90,-4.52,1.94,1.43,-.14],[-3.19,6.88,-3.56,1.31,.94,.23],[3.33,7.06,-3.35,1.31,1.05,-.48],
    [-2.28,3.36,-4.13,1.29,.89,-.34],[2.73,3.49,-3.53,1.28,.97,.59],[-.96,8.57,-3.23,1.33,.95,.2],
    [2.26,9.15,-1.94,1.06,.88,-.61],[5.45,5.37,-.33,1.08,.84,.45],[-4.72,4.81,1.98,1.15,.94,-.30],
    [.87,6.9,4.50,1.68,1.11,.34],[-2.8,7.53,3.2,1.25,.88,-.42],[2.9,3.43,3.73,1.13,.83,.52],
  ];
  for (const [index,[x,y,z,w,h,tilt]] of eyes.entries()) {
    const normal=new T.Vector3(x*.77,(y-5.2)*.95,z).normalize();
    const orientation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),normal)
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),tilt));
    const center=new T.Vector3(x,y,z);
    const eyeAt=(u:number,v:number,depth:number)=>new T.Vector3(u,v,depth).applyQuaternion(orientation).add(center);
    m.orientedEllipsoid('socket',eyeAt(0,0,-.17),[w*1.19,h*1.26,h*.65],orientation,.06,8);
    m.orientedEllipsoid('sclera',eyeAt(0,0,.18),[w,h,h*.49],orientation,0,8);
    const look=w*((index%3)-1)*.16;
    m.orientedEllipsoid('irisRim',eyeAt(look,0,h*.42+.20),[h*.69,h*.66,.15],orientation,0,8);
    m.orientedEllipsoid('iris',eyeAt(look,0,h*.42+.29),[h*.57,h*.56,.14],orientation,0,8);
    m.orientedEllipsoid('pupil',eyeAt(look,0,h*.42+.39),[h*.32,h*.38,.11],orientation,0,7);
    m.orientedEllipsoid('glint',eyeAt(look-h*.15,h*.15,h*.42+.48),[h*.096,h*.076,.046],orientation,0,5);
    for (const side of [-1,1]) {
      const points=Array.from({length:5},(_,i)=>eyeAt(w*Math.cos(i*Math.PI/4),side*h*Math.sin(i*Math.PI/4),.34).toArray());
      m.line('fold',points,.17);
    }
  }
  m.tube('vessel',[[-2.38,8.92,-2.40,.13],[-3.35,8.35,-2.61,.20],[-4.32,7.7,-2.4,.15],[-4.9,6.12,-2.63,.22],[-5.16,4.76,-2.05,.10]],7);
  m.tube('vessel',[[.35,2.61,-4.06,.16],[.62,2.13,-3.52,.22],[1.44,1.52,-3.0,.13],[2.15,1.63,-2.28,.04]],7);
  return m.finish('sleepless-eye');
}

function cravenTail() {
  const m=new Sculpture({hide:matte(0x887160),crease:matte(0x716054),fur:matte(0x857560),tuft:matte(0x615446),
    cut:matte(0x713c38,.67),edge:matte(0x9b6253,.63),core:matte(0xc6a283,.78)});
  const path:Ring[]=[[-6.6,2.52,2.31,2.46],[-3.60,2.18,3.61,2.03],[-.22,1.78,4.42,1.62],
    [3.31,1.65,3.57,1.28],[5.93,2.03,1.20,.99],[6.34,2.78,-1.54,.74],[4.97,3.96,-3.99,.54],
    [2.82,5.14,-5.27,.37],[.78,5.75,-4.92,.23],[-.43,5.61,-3.83,.10]];
  m.tube('hide',path,8);
  const stump=new T.Vector3(-6.63,2.53,2.30);
  const direction=new T.Vector3(-3.0,.34,-1.3).normalize();
  const orientation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),direction);
  const face=(x:number,y:number,d:number)=>new T.Vector3(x,y,d).applyQuaternion(orientation).add(stump);
  m.orientedEllipsoid('edge',face(0,0,.06),[2.40,2.34,.28],orientation,.055,8);
  m.orientedEllipsoid('cut',face(0,0,.25),[1.92,1.88,.17],orientation,.11,8);
  m.orientedEllipsoid('core',face(.23,-.27,.43),[.56,.56,.16],orientation,.15,6);
  for (const [i,x,y,z] of [[0,-5.91,4.48,2.26],[1,-4.49,3.54,4.81],[2,-2.54,3.94,3.35],[3,-1.71,3.1,5.37],[4,1.70,2.91,4.19]]) {
    m.tube(i%2 ? 'crease' : 'tuft',[[x,y,z,.23],[x+.58,y+.21,z+.19,.27],[x+1.41,y-.06,z+.37,.04]],5);
  }
  return m.finish('craven-tail');
}

function scapegoat() {
  const m=new Sculpture({stem:matte(0xa88955),straw:matte(0xc7a266),tip:matte(0xd5b879),root:matte(0x7a583c),
    sack:matte(0xb8aa89),patch:matte(0x9f8f72),twine:matte(0x8c4138),thread:matte(0x563d37),paper:matte(0xc0b08c)});
  const bundle=(a:Point,b:Point,width:number,count:number,phase:number)=>{
    const start=new T.Vector3(...a),end=new T.Vector3(...b);
    const axis=end.clone().sub(start).normalize();
    const normal=new T.Vector3(0,0,1).cross(axis).normalize(),binormal=axis.clone().cross(normal);
    for (let i=0;i<count;i++) {
      const phi=i*2.399963+phase,r=width*Math.sqrt((i+1)/count);
      const offset=normal.clone().multiplyScalar(Math.cos(phi)*r).addScaledVector(binormal,Math.sin(phi)*r);
      const base=start.clone().addScaledVector(offset,.76);
      const mid=start.clone().lerp(end,.58).add(offset);
      const tip=end.clone().addScaledVector(offset,1.14).addScaledVector(axis,.78*Math.sin(i*8.1+phase));
      m.tube(i%5===0 ? 'root' : i%3===0 ? 'tip' : 'straw',[[...base.toArray(),.26],[...mid.toArray(),.28],[...tip.toArray(),.065]],4);
    }
  };
  m.tube('stem',[[.32,4,.07,1.17],[.06,8.31,0,1.62],[-.14,12.02,.05,1.22]],10);
  bundle([.1,11.88,.08],[.04,4.42,.13],1.62,16,.25);
  m.tube('stem',[[-.68,5.95,.03,.59],[-1.39,3.15,.18,.63],[-2.13,.82,-.13,.60]],8);
  m.tube('stem',[[.75,5.62,.1,.61],[1.37,3.08,.22,.62],[2.01,.93,.30,.57]],8);
  bundle([-.68,5.81,.01],[-2.19,.82,-.22],.71,9,.7);
  bundle([.74,5.62,.10],[2.04,.94,.28],.74,9,2.03);
  m.tube('stem',[[-5.92,11.22,.11,1.07],[-2.62,11.79,-.12,.63],[.03,11.51,-.01,.76],[2.9,11.48,.09,.66],[5.93,10.03,.25,.88]],9);
  bundle([.02,11.58,0],[-6.47,11.24,-.1],.81,10,1.0);
  bundle([.12,11.60,0],[6.41,9.84,.27],.79,10,2.7);
  m.hull('sack',[[11.82,.02,.22,1.09,1.09],[12.62,-.15,.18,1.92,1.57],[14.19,-.19,.19,2.36,1.94],
    [15.51,-.41,.20,1.89,1.56],[16.28,-.49,.26,.99,.87]],7);
  m.ellipsoid('patch',[-.50,16.24,.27],[1.07,.68,.96],.16,.1);
  m.loop('twine',[-.50,16.10,.27],.93,.90,.14);
  m.loop('thread',[-.04,11.86,.04],1.41,1.23,.16);
  for (let i=0;i<4;i++) m.loop('twine',[.07,6.85+i*.24,.06],1.60,1.61,.15);
  m.line('twine',[[.77,7.23,-1.52],[1.35,7.92,-1.8],[1.78,7.43,-1.83],[1.22,7.05,-1.76],[1.94,5.75,-.93]],.13);
  m.line('twine',[[-5.38,11.2,-.87],[-5.16,10.5,.10],[-4.91,11.25,.93],[-5.06,11.93,.12],[-5.31,11.30,-.87]],.16);
  m.line('thread',[[-1.44,14.96,-1.27],[-1.11,14.79,-1.57],[-.75,14.54,-1.66]],.14);
  m.line('thread',[[-.74,15.02,-1.58],[-1.10,14.77,-1.63],[-1.36,14.46,-1.50]],.14);
  m.line('thread',[[.51,14.82,-1.61],[.78,14.55,-1.59],[1.11,14.68,-1.41]],.15);
  m.line('thread',[[-.91,13.67,-1.61],[-.36,13.49,-1.82],[.20,13.60,-1.75],[.68,13.42,-1.52]],.11);
  m.box('paper',[-.10,9.57,-1.57],[2.29,2.51,.22],-.14);
  m.line('thread',[[-.70,9.95,-1.72],[.52,10.11,-1.72]],.088);
  m.line('thread',[[-.66,9.42,-1.71],[.22,9.55,-1.70]],.068);
  return m.finish('scapegoat');
}

function moltShell() {
  const m=new Sculpture({shell:matte(0xc29a59,.62),amber:matte(0xae8046,.65),edge:matte(0xddbb7e,.6),
    cavity:matte(0x654321),rib:matte(0xa47843),legs:matte(0xb58c51,.65),claw:matte(0x815b3b),eye:matte(0xbf9d63,.73)});
  const ribs:Section[]=[[.92,0,.06,.71,.78],[1.72,.01,.19,1.04,1.11],[2.59,.02,.31,1.43,1.45],
    [3.53,.03,.41,1.74,1.72],[4.43,.04,.47,1.94,1.85],[5.35,.05,.48,2.08,2.01]];
  let previous:Section=[.2,0,0,.37,.49];
  for (const [y,x,z,w,d] of ribs) {
    const ridge:Section=[y,x,z,w,d],rim:Section=[y+.14,x,z,w*.92,d*.90];
    m.hull('amber',[previous,ridge]);
    m.hull('shell',[ridge,rim]);
    previous=rim;
  }
  m.hull('amber',[previous,[6.87,0,.23,2.10,2.05]]);
  m.ellipsoid('cavity',[0,7.15,.19],[2.03,2.14,1.56],.06,.058);
  for (const side of [-1,1]) {
    m.hull('shell',[[5.61,side*1.34,-.14,.49,.62],[6.94,side*1.59,-.34,1.16,1.17],
      [7.87,side*1.51,-.46,1.31,1.36],[8.89,side*1.16,-.18,.94,1.12],[9.27,side*.95,-.02,.49,.54]],7);
    m.line('edge',[[side*.58,5.94,-1.16],[side*.63,6.35,-1.62],[side*.74,7.18,-1.71],[side*.57,7.91,-1.55],[side*.38,8.71,-1.33]],.14);
    m.line('rib',[[side*2.08,6.19,-1.04],[side*2.45,6.85,-1.13],[side*2.48,7.64,-.94],[side*2.19,8.26,-.81]],.14);
    m.ellipsoid('eye',[side*1.79,9.43,-.48],[.93,.89,.91],side*.35,.1,7);
    m.tube('claw',[[side*.99,9.98,-.91,.16],[side*1.44,10.52,-1.32,.12],[side*1.72,11.09,-1.08,.055]],6);
    const legs:Ring[][]=[
      [[side*1.73,8.45,.62,.42],[side*3.59,8.75,-.07,.43],[side*4.52,7.68,-1.19,.34],[side*4.35,6.96,-1.85,.20],[side*3.80,6.69,-1.99,.10]],
      [[side*1.98,7.37,1.02,.31],[side*3.48,6.65,.24,.25],[side*4.20,5.48,-.64,.15],[side*4.35,4.84,-1.34,.10]],
      [[side*1.85,6.25,1.30,.29],[side*2.96,4.8,.65,.22],[side*3.47,3.70,-.13,.13],[side*3.1,2.99,-.76,.076]],
    ];
    for (const leg of legs) {
      m.tube('legs',leg,5);
      const [x,y,z,r]=leg.at(-1)!;
      m.tube('claw',[[x,y+.17,z+.20,r],[x+side*.17,y-.08,z-.12,r*.92],[x+side*.12,y-.35,z-.39,.036]],5);
    }
  }
  m.ellipsoid('shell',[0,9.32,.14],[1.71,1.14,1.25],0,.045,7);
  m.tube('rib',[[0,8.98,-1.02,.23],[0,8.42,-1.27,.25],[.08,7.81,-1.20,.10]],8);
  return m.finish('molt-shell');
}

function silentTongue() {
  const m=new Sculpture({flesh:matte(0x934f50),root:matte(0x68333b),furrow:matte(0x542d32),
    silver:metal(0xc5c4ba),knot:metal(0x8d8580)});
  const sections:Section[]=[[-9.16,.58,-1.35,.62,.42],[-8.11,.40,-1.48,1.70,.96],[-5.18,.24,-1.49,2.61,1.55],
    [-1.54,.01,-1.58,3.16,1.93],[2.36,.26,-1.63,3.36,2.11],[5.57,.42,-1.77,3.42,2.09],[7.07,.55,-1.61,2.81,1.61]];
  m.hull('flesh',sections,8,Math.PI/2);
  m.hull('root',[[6.89,.55,-1.62,2.85,1.62],[7.37,.57,-1.66,2.67,1.51],[7.76,.61,-1.70,2.23,1.25]],8,Math.PI/2);
  const inner=Math.sin(Math.PI/8),outer=Math.cos(Math.PI/8);
  const top=(x:number,z:number)=>{
    const hi=sections.findIndex(([depth])=>depth>=z);
    const a=sections[hi-1],b=sections[hi];
    const k=(z-a[0])/(b[0]-a[0]),lerp=(j:number)=>T.MathUtils.lerp(a[j],b[j],k);
    const edge=T.MathUtils.clamp((Math.abs(x-lerp(1))/lerp(3)-inner)/(outer-inner),0,1);
    return -lerp(2)+lerp(4)*T.MathUtils.lerp(outer,inner,edge);
  };
  m.line('furrow',sections.slice(1,-1).map(([z,x])=>[x,top(x,z)+.01,z]),.105);
  for (let i=0;i<8;i++) {
    const z=5.09-i*1.69,w=2.18-.084*Math.abs(z-1),skew=.31*Math.sin(i*2.5)+.13;
    const stitch=Array.from({length:5},(_,j):Point=>{
      const u=j/2-1,x=.22+u*w,depth=z+u*skew+u*u*.16;
      return [x,top(x,depth)+.16*(1-u*u)+.06,depth];
    });
    m.line('silver',stitch,.11);
    for (const side of [-1,1]) {
      const [x,y,depth]=stitch[side<0 ? 0 : stitch.length-1];
      m.ellipsoid('knot',[x,y,depth],[.22,.13,.24],side*.4,0,5);
      m.line('silver',[[x-.19,y-.02,depth-.20],[x+.01,y+.09,depth],[x+.16,y-.04,depth+.21]],.067);
    }
  }
  m.line('silver',[[1.96,3.24,5.15],[3.12,2.81,5.37],[3.76,2.45,6.09],[3.64,2.14,6.98],[3.23,2.16,7.25]],.092);
  m.line('silver',[[1.97,3.25,5.28],[2.73,2.97,5.98],[3.28,2.15,7.0],[3.96,1.65,7.78]],.074);
  return m.finish('silent-tongue');
}

const recipes:Record<string,()=>T.Group>={
  charm_restless_heart:restlessHeart,charm_glut_sac:glutSac,charm_thief_hand:thiefHand,charm_burden_stone:burdenStone,
  charm_blood_leech:bloodLeech,charm_sleepless_eye:sleeplessEye,charm_craven_tail:cravenTail,charm_borrowed_lung:borrowedLung,
  charm_scapegoat:scapegoat,charm_molt:moltShell,charm_silent_tongue:silentTongue,
};

export const charmViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  charm_restless_heart:[22,25],charm_glut_sac:[15,17],charm_thief_hand:[55,27],charm_burden_stone:[17,20],
  charm_blood_leech:[12,14],charm_sleepless_eye:[21,16],charm_craven_tail:[48,-28],charm_borrowed_lung:[13,16],
  charm_scapegoat:[15,12],charm_molt:[16,22],charm_silent_tongue:[58,23],
};

export function isCharmModel(id:string) {
  return Object.hasOwn(recipes,id);
}

/* Inventory, icons and raid drops get independent transforms over shared geometry and materials. */
export class CharmModels {
  private models=new Map<string,T.Group>();

  build(id:string) {
    let model=this.models.get(id);
    if (!model) {
      model=recipes[id]();
      this.models.set(id,model);
    }
    return model.clone(true);
  }

  dispose() {
    for (const model of this.models.values()) {
      for (const mesh of model.children[0].children as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    }
    this.models.clear();
  }
}
