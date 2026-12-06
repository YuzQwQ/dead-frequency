import type { PropBuild } from '../props.ts';

const gasket=0x222d30;
const bumper=0x344244;
const steel=0x929e98;
const latch=0xb89c66;

function buildCase(add:PropBuild,width:number,depth:number,bodyHeight:number,columns:1|2,shell:number,lid:number) {
  const brick=columns===2;
  const side=width/2, edge=depth/2;
  const seam=bodyHeight+.012;
  const lidHeight=brick ? .044 : .038;
  const top=seam+.004+lidHeight;
  const skidWidth=brick ? .050 : .035;

  add('bevel',bumper,0,.019,0,width,.030,depth);
  add('bevel',shell,0,(.024+bodyHeight)/2,0,width-.008,bodyHeight-.024,depth-.008);
  add('bevel',lid,0,seam+.004+lidHeight/2,0,width-.003,lidHeight,depth-.003);
  add('bevel',gasket,0,seam,0,width+.004,.012,depth+.004);
  add('bevel',bumper,0,bodyHeight-.001,0,width-.001,.012,depth-.002);

  for (const x of [-side+.028,side-.028]) {
    for (const z of [-edge+.032,edge-.032]) {
      add('bevel',bumper,x,.009,z,skidWidth,.018,.060);
      if (brick) {
        add('bevel',bumper,x,bodyHeight*.49,z,.060,.076,.071);
        add('bevel',steel,x,top-.014,z,.061,.040,.072);
        add('hex',bumper,x,top+.006,z,.014,.005,.014);
      }
    }
  }

  // 共用盖面筋条以箱体中线为基准。加宽版多一条分隔筋。
  const ribs=brick ? [-side+.063,0,side-.063] : [-side+.043,side-.043];
  for (const x of ribs) {
    add('bevel',shell,x,top+.005,.025,brick ? .026 : .022,.017,depth-.116);
    add('bevel',bumper,x,top+.011,.025,brick ? .011 : .008,.008,depth-.142);
  }
  const panelDepth=.065;
  const panelZ=-edge+.044;
  const cell=.018, pitch=.023;
  add('bevel',gasket,0,top+.005,panelZ,brick ? .081 : .060,.011,panelDepth);
  for (let col=0;col<columns;col++) for (const z of [-pitch/2,pitch/2]) {
    const x=(col-(columns-1)/2)*pitch;
    add('bevel',latch,x,top+.012,panelZ+z,cell,.004,cell);
  }

  const claspWidth=brick ? .047 : .034;
  for (const x of [-width*.31,width*.31]) {
    add('bevel',gasket,x,seam,-edge-.001,claspWidth+.015,brick ? .080 : .064,.025);
    add('bevel',steel,x,seam-.006,-edge-.015,claspWidth,.050,.013);
    add('bevel',latch,x,seam+.005,-edge-.023,claspWidth-.007,.026,.010);
    add('box',gasket,x,seam-.015,-edge-.022,claspWidth-.011,.004,.004);
  }

  const grip=brick ? .127 : .093;
  const gripY=brick ? .062 : .049;
  add('bevel',gasket,0,gripY+.006,-edge+.003,grip+.029,.051,.023);
  for (const x of [-grip*.43,grip*.43]) add('bevel',bumper,x,gripY,-edge-.011,.018,.030,.036);
  add('bevel',bumper,0,gripY-.009,-edge-.026,grip,.017,.021);
  add('bevel',lid,0,gripY-.009,-edge-.035,grip*.64,.011,.009);
  if (brick) {
    add('bevel',bumper,0,seam-.003,-edge-.007,.055,.046,.025);
    add('bevel',steel,0,seam+.002,-edge-.020,.028,.026,.008);
    add('box',gasket,0,seam+.001,-edge-.025,.013,.004,.003);
  }

  for (const x of [-side,side]) {
    const widthOfRib=brick ? .025 : .015;
    for (const z of [-depth*.20,depth*.19]) {
      add('bevel',lid,x,bodyHeight*.53,z,.017,bodyHeight*.57,widthOfRib);
    }
    if (brick) add('bevel',bumper,x,bodyHeight*.41,0,.024,.030,depth-.112);
  }

  const hingeWidth=brick ? .039 : .030;
  const hinges=brick ? [-side*.66,0,side*.66] : [-side*.58,side*.58];
  for (const x of hinges) {
    add('bevel',bumper,x,seam,edge-.003,hingeWidth+.008,.048,.022);
    add('barrel',steel,x,seam+.006,edge+.010,.015,hingeWidth,.015,0,0,Math.PI/2);
  }
}

export const secureCaseProps:Record<string,(add:PropBuild)=>void>={
  secureAtom:add=>buildCase(add,.213,.331,.104,1,0x506461,0x667b75),
  secureBrick:add=>buildCase(add,.364,.361,.137,2,0x59685d,0x738175),
};

export const secureCaseViews:Partial<Record<string,readonly [elevation:number,azimuth:number]>>={
  secureAtom:[35,28], secureBrick:[35,28],
};
