import * as T from 'three';
import type { ModelPart, ModelRecipe, XY } from '../model-parts.ts';

export type ScopeStyle = {diameter:number; reticle:0|1|2|3|4};
type TubeSection = readonly [z:number,radius:number,opening?:number];
type Optic = {
  height:number; rear:number; aperture:number; color:number; parts:readonly ModelPart[];
  tube?:readonly TubeSection[]; sides?:number; frontRake?:number; objective?:{z:number;radius:number};
  mark:'dot'|'circle'|'chevron'|'cross'|'three-post'; scope?:ScopeStyle;
};

const materials={mount:0x292e30,metal:0x4b5356,knob:0x343b3d,stripe:0x7d6751,
  scopeBase:0x252b2d,scopeTrim:0x525c61,index:0xc2b59a};
const box=(name:string,material:string,x:number,y:number,z:number,w:number,h:number,d:number):ModelPart=>
  ({kind:'box',name,material,at:[x,y,z],size:[w,h,d]});
const knob=(name:string,x:number,y:number,z:number,d:number,h:number,side=false):ModelPart=>
  ({kind:'barrel',name,material:'knob',at:[x,y,z],size:[d,h,d],rotation:side?[0,0,Math.PI/2]:undefined});
const shoe=(length:number,width=.103):ModelPart=>box('optic-base','mount',0,.014,-.014,width,.028,length);

export const fieldOptics:Record<string,Optic|undefined>={
  optic_micro:{height:.092,rear:.033,aperture:.041,color:0x454d50,mark:'dot',parts:[
    shoe(.138,.103),box('micro-platform','metal',0,.032,-.012,.101,.019,.129),
    box('micro-window-seat','metal',0,.046,.014,.108,.024,.041),
    knob('micro-side-button',.048,.035,-.013,.026,.011,true),
  ]},
  optic_tube:{height:.100,rear:.089,aperture:.049,color:0x40494c,mark:'circle',
    tube:[[-.118,.060],[-.101,.060],[-.092,.053],[.063,.053],[.072,.060],[.089,.060]],
    parts:[shoe(.119),box('tube-cradle','metal',0,.043,-.018,.089,.041,.108),
      knob('tube-side-dial',.055,.100,.018,.061,.022,true),
      box('front-cover-hinge','knob',0,.162,-.109,.052,.017,.022),
      {kind:'barrel',name:'open-front-cover',material:'knob',at:[0,.183,-.149],
        size:[.100,.012,.104],rotation:[-.43,0,0]},
    ]},
  optic_prism:{height:.107,rear:.114,aperture:.049,color:0x4b5457,mark:'chevron',
    tube:[[-.154,.061],[-.113,.061],[-.105,.055],[-.073,.061],[.071,.061],[.086,.054],[.114,.058]],
    parts:[shoe(.124),box('prism-saddle','metal',0,.049,-.013,.101,.050,.113),
      knob('prism-top-dial',0,.174,-.022,.042,.015),knob('prism-side-dial',.060,.105,-.019,.049,.021,true)]},
  optic_3x:{height:.134,rear:.112,aperture:.069,color:0x4b555c,mark:'cross',scope:{diameter:.62,reticle:0},
    tube:[[-.160,.080],[-.136,.081],[-.106,.073],[.068,.073],[.090,.082],[.112,.081]],
    parts:[shoe(.168,.111),box('compact-riser-front','metal',0,.053,-.074,.088,.057,.035),
      box('compact-riser-rear','metal',0,.053,.042,.088,.057,.032),
      knob('compact-illumination-dial',.072,.139,.016,.085,.023,true)]},
  optic_mosin_3x:{height:.144,rear:.146,aperture:.037,color:0x282e30,sides:10,mark:'three-post',
    scope:{diameter:.55,reticle:3},objective:{z:-.201,radius:.039},
    tube:[[-.215,.048],[-.206,.053],[-.133,.053],[-.114,.047],[-.043,.047],[-.039,.054],[-.011,.054],
      [-.007,.047],[.077,.047],[.082,.053],[.105,.053],[.109,.046],[.135,.046],[.146,.042]],
    parts:[
      {kind:'profile',name:'mosin-side-plate',material:'scopeBase',at:[-.069,0,0],depth:.022,bevel:.003,
        outline:[[.114,-.047],[.106,-.024],[-.109,-.026],[-.130,-.043],[-.126,-.060],[.103,-.061]]},
      {kind:'profile',name:'mosin-side-bracket',material:'metal',at:[-.076,0,0],depth:.021,bevel:.003,
        outline:[[.085,.095],[-.101,.095],[-.116,.075],[-.103,-.033],[.099,-.032],[.104,.011],[.097,.069]],
        holes:[[[.021,.027],[.009,.043],[-.012,.050],[-.036,.043],[-.052,.026],[-.046,.005],
          [-.029,-.005],[-.005,-.004],[.013,.008]]]},
      box('mosin-saddle','mount',-.032,.088,.023,.102,.025,.176),
      knob('mosin-rear-lug',-.084,-.042,.090,.021,.010,true),
      knob('mosin-front-lug',-.084,-.042,-.079,.019,.010,true),
      box('mosin-elevation-neck','scopeTrim',0,.194,-.028,.038,.014,.033),
      knob('mosin-elevation-dial',0,.208,-.028,.052,.019),
      knob('mosin-side-dial',-.052,.145,-.024,.040,.020,true),
      box('mosin-dial-index','index',0,.217,-.010,.003,.002,.008),
    ]},
  optic_svd_35x:{height:.173,rear:.237,aperture:.041,color:0x455050,sides:12,mark:'chevron',
    scope:{diameter:.67,reticle:4},objective:{z:-.247,radius:.042},
    tube:[[-.267,.052],[-.255,.057],[-.229,.058],[-.221,.051],[-.148,.051],[-.115,.057],
      [-.083,.068],[-.022,.068],[-.011,.054],[.009,.046],[.072,.044],[.111,.056],[.138,.065],
      [.167,.064],[.173,.059],[.189,.066],[.198,.058],[.211,.067],[.220,.062],[.231,.069],[.237,.06]],
    parts:[
      {kind:'profile',name:'svd-side-shoe',material:'scopeBase',at:[-.068,0,0],depth:.023,bevel:.003,
        outline:[[.152,-.066],[.143,-.015],[-.124,-.015],[-.142,-.039],[-.131,-.080],[.129,-.080]]},
      {kind:'profile',name:'svd-side-bracket',material:'scopeTrim',at:[-.078,0,0],depth:.022,bevel:.004,
        outline:[[.138,.125],[.118,.137],[-.090,.125],[-.108,.105],[-.112,-.049],[-.092,-.069],
          [.107,-.065],[.123,-.047]],
        holes:[[[.081,.088],[.067,.106],[-.057,.100],[-.072,.081],[-.075,-.009],[-.054,-.026],
          [.055,-.029],[.075,-.010]]]},
      box('svd-optic-saddle','mount',-.033,.107,-.038,.098,.028,.226),
      box('svd-locking-tab','scopeBase',-.088,-.036,.040,.034,.041,.067),
      knob('svd-front-lug',-.091,-.044,-.087,.022,.012,true),
      knob('svd-rear-lug',-.092,-.044,.108,.021,.013,true),
      knob('svd-elevation-base',0,.240,-.065,.058,.017),
      knob('svd-elevation-dial',0,.254,-.065,.062,.020),
      knob('svd-side-dial',-.066,.176,-.066,.053,.022,true),
      box('svd-dial-index','index',0,.264,-.046,.004,.002,.012),
      ...[.150,.170,.190].map((z,i)=>box(`svd-eyecup-grip-${i+1}`,'scopeBase',-.056,.173,z,.012,.039,.010)),
    ]},
  optic_4x:{height:.142,rear:.130,aperture:.055,color:0x394347,frontRake:.31,mark:'cross',scope:{diameter:.74,reticle:1},
    tube:[[-.264,.095],[-.226,.091],[-.129,.069],[-.107,.055],[.064,.059],[.082,.067],[.130,.066]],
    parts:[shoe(.237,.112),{kind:'profile',name:'angular-saddle',material:'metal',depth:.091,
      outline:[[.125,.028],[.168,.048],[.132,.072],[-.061,.098],[-.096,.050],[-.089,.027]]},
      {kind:'box',name:'optic-fibre-strip',material:'stripe',at:[0,.227,-.180],size:[.020,.012,.119],rotation:[.24,0,0]},
      knob('midrange-top-dial',0,.203,.007,.051,.022),knob('midrange-side-dial',.057,.141,.018,.052,.020,true)]},
  optic_6x:{height:.154,rear:.201,aperture:.055,color:0x363e43,sides:12,mark:'cross',
    scope:{diameter:.88,reticle:2},objective:{z:-.315,radius:.085},
    tube:[[-.331,.098,.086],[-.322,.108,.089],[-.295,.108,.081],[-.279,.099,.073],[-.172,.070],
      [-.120,.053],[.111,.053],[.138,.068],[.177,.070],[.188,.075],[.201,.071]],
    parts:[
      box('optic-base','scopeBase',0,.011,-.018,.109,.022,.262),
      box('mount-crossbar','scopeTrim',0,.025,-.018,.100,.008,.238),
      {kind:'profile',name:'long-mount-front',material:'metal',depth:.080,bevel:.003,
        outline:[[.082,.026],[.136,.026],[.132,.056],[.118,.074],[.117,.112],[.094,.111],[.092,.069],[.079,.046]]},
      {kind:'profile',name:'long-mount-rear',material:'metal',depth:.080,bevel:.003,
        outline:[[-.094,.026],[-.040,.026],[-.042,.050],[-.055,.071],[-.055,.111],[-.078,.111],[-.079,.073],[-.096,.050]]},
      box('front-clamp', 'scopeBase',0,.111,-.109,.089,.017,.033),
      box('rear-clamp', 'scopeBase',0,.111,.067,.089,.017,.032),
      knob('top-dial-collar',0,.207,-.016,.056,.025),
      knob('longrange-top-dial',0,.233,-.016,.069,.030),
      box('top-dial-index','index',0,.248,.003,.004,.003,.015),
      knob('side-dial-collar',.052,.154,-.016,.040,.022,true),
      knob('longrange-side-dial',.070,.154,-.016,.051,.021,true),
      box('side-dial-index','index',.081,.166,-.016,.003,.009,.004),
      box('mount-latch','scopeTrim',.053,.025,-.066,.014,.015,.036),
    ]},
};

const outline=(points:readonly XY[])=>new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));

export class FieldOpticModels {
  private readonly glass=new T.MeshBasicMaterial({color:0x719d93,side:T.DoubleSide,transparent:true,opacity:.16,depthWrite:false});
  private readonly coating=new T.MeshStandardMaterial({
    color:0x3e7477,roughness:.29,metalness:.24,side:T.DoubleSide,transparent:true,opacity:.64,depthWrite:false,
  });
  private readonly marking=new T.MeshBasicMaterial({color:0xff6047,side:T.DoubleSide,toneMapped:false,depthWrite:false});
  private readonly etchedMark=new T.MeshBasicMaterial({color:0x242623,side:T.DoubleSide,toneMapped:false,depthWrite:false});
  private readonly cache=new Map<Optic,{recipe:ModelRecipe;shell:T.BufferGeometry;lens:T.BufferGeometry;
    objective?:T.BufferGeometry;mark:T.BufferGeometry[]}>();

  build(spec:Optic,parts:(recipe:ModelRecipe)=>T.Group,material:(color:number)=>T.Material) {
    let item=this.cache.get(spec);
    if (!item) {
      const opening=outline([[-.043,-.028],[.043,-.028],[.050,-.020],[.047,.026],[.035,.036],[-.035,.036],[-.047,.026],[-.050,-.020]]);
      const sides=spec.sides??8;
      const lens=spec.tube ? new T.CircleGeometry(spec.aperture,sides) : new T.ShapeGeometry(opening);
      const objective=spec.objective && new T.CircleGeometry(spec.objective.radius,sides);
      const recipe={materials,parts:spec.parts};
      const shell=spec.tube ? this.tube(spec.tube,spec.aperture,sides,spec.frontRake) : this.hood(opening,spec.rear);
      item={recipe,shell,lens,objective,mark:this.mark(spec.mark)};
      this.cache.set(spec,item);
    }
    const result=parts(item.recipe);
    const shell=new T.Mesh(item.shell,material(spec.color));
    shell.name='optic-shell';
    shell.position.y=spec.height;
    const lens=new T.Mesh(item.lens,this.glass);
    lens.name='optic-lens';
    lens.position.set(0,spec.height,spec.rear-.005);
    result.add(shell,lens);
    if (spec.objective && item.objective) {
      const objective=new T.Mesh(item.objective,this.coating);
      objective.name='optic-objective';
      objective.position.set(0,spec.height,spec.objective.z);
      result.add(objective);
    }
    for (const geometry of item.mark) {
      const mark=new T.Mesh(geometry,spec.mark==='three-post'?this.etchedMark:this.marking);
      mark.name='optic-reticle';
      mark.position.set(0,spec.height,spec.rear+.002);
      mark.renderOrder=1;
      result.add(mark);
    }
    return result;
  }

  private tube(sections:readonly TubeSection[],aperture:number,sides:number,rake=0) {
    const path=sections.map(([z,radius])=>new T.Vector2(radius,z));
    for (const [z,radius,opening] of [...sections].reverse()) path.push(new T.Vector2(Math.min(opening??aperture,radius-.007),z));
    path.push(path[0].clone());
    const geometry=new T.LatheGeometry(path,sides).rotateX(Math.PI/2);
    if (rake) {
      const positions=geometry.getAttribute('position');
      const front=sections[0][0],transition=sections[2][0];
      for (let i=0;i<positions.count;i++) {
        const z=positions.getZ(i), taper=1-T.MathUtils.smoothstep(z,front,transition);
        positions.setZ(i,z-positions.getY(i)*rake*taper);
      }
      geometry.computeVertexNormals();
    }
    return geometry;
  }

  private hood(opening:T.Shape,rear:number) {
    const frame=outline([[-.061,-.039],[.061,-.039],[.065,-.022],[.060,.034],[.042,.049],
      [-.042,.049],[-.060,.034],[-.065,-.022]]);
    frame.holes.push(opening);
    return new T.ExtrudeGeometry(frame,{depth:.038,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:1})
      .translate(0,0,rear-.038);
  }

  private mark(kind:Optic['mark']) {
    if (kind==='chevron')
      return [new T.ShapeGeometry(outline([[-.010,-.011],[0,0],[.010,-.011],[.007,-.014],[0,-.004],[-.007,-.014]]))];
    if (kind==='cross') return [new T.PlaneGeometry(.050,.0012),new T.PlaneGeometry(.0012,.050)];
    if (kind==='three-post') return [new T.PlaneGeometry(.020,.0026).translate(-.022,0,0),
      new T.PlaneGeometry(.020,.0026).translate(.022,0,0),
      new T.ShapeGeometry(outline([[-.002,-.032],[.002,-.032],[.002,-.010],[0,0],[-.002,-.010]]))];
    const dot=new T.CircleGeometry(kind==='dot'?.0019:.0025,10);
    return kind==='dot' ? [dot] : [dot,new T.RingGeometry(.016,.0171,20)];
  }

  dispose() {
    for (const {shell,lens,objective,mark} of this.cache.values()) {
      shell.dispose();lens.dispose();objective?.dispose();mark.forEach(geometry=>geometry.dispose());
    }
    this.cache.clear();
    this.glass.dispose();this.coating.dispose();this.marking.dispose();this.etchedMark.dispose();
  }
}
