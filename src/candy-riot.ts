import { Mesh, MeshStandardMaterial, Vector3, Vector4 } from 'three';
import type { BufferGeometry, Group, Matrix4, Texture } from 'three';
import { attachmentDefinitions } from './weapon-stats.ts';
import type { AttachmentId } from './weapon-stats.ts';

const charcoal=0x24242c;
const panels={
  receiver:0, guard:1, bear:2, stock:3, grip:4, muzzle:5, optic:6, foregrip:7,
  sweet:8, spray:9, checker:10, syrup:11, bearShort:12, webStock:13, star:14, soda:15,
} as const;
type Panel=keyof typeof panels;
type Plane='side'|'tube'|'ring'|'optic';
type SideBounds=readonly [number,number,number,number];
type Coat={panel:Panel;plane?:Plane;bounds?:SideBounds};

const body:Coat={panel:'receiver',bounds:[-.714,-.197,-.155,.131]};
const stock:Coat={panel:'stock',bounds:[-.13,.28,-.262,.101]};
const magazine:Coat={panel:'bear',bounds:[-.744,-.485,-.443,-.070]};
const grip:Coat={panel:'grip',bounds:[-.400,-.221,-.367,-.072]};
const factory:Record<string,Coat|undefined>={
  receiver:body,'receiver-lower':body,'receiver-side-line':body,'receiver-left-panel':body,'receiver-magwell-face':body,
  handguard:{panel:'guard',bounds:[-1.122,-.679,-.053,.129]},
  'stock-top':stock,'stock-brace':stock,'stock-cheek-facet':stock,
  magazine,'magazine-rib-front':magazine,'magazine-rib-center':magazine,'magazine-rib-rear':magazine,
  grip,'grip-heel':grip,'muzzle-device':{panel:'muzzle',plane:'tube'},
  'carry-bridge':{panel:'soda'},
};

// Lightweight frames get low-density sprays. Wider shells have room for a motif.
// The panel choice is made before assembly, so a part keeps its design after a swap.
const accessoryPanels={
  optic_test_01:'soda',optic_test_02:'optic',optic_micro:'syrup',optic_tube:'checker',
  optic_prism:'star',optic_3x:'spray',optic_4x:'soda',optic_6x:'muzzle',
  muzzle_test_01:'spray',muzzle_test_02:'soda',muzzle_dual_chamber:'checker',
  muzzle_square_compensator:'star',muzzle_trident:'soda',muzzle_short_suppressor:'muzzle',
  muzzle_heavy_brake:'syrup',muzzle_enclosed_flash_hider:'soda',muzzle_hybrid_suppressor:'spray',
  magazine_test_01:'bear',magazine_test_02:'bearShort',
  stock_test_01:'stock',stock_test_02:'webStock',stock_reinforced:'star',stock_compact:'checker',
  stock_heavy:'sweet',stock_race:'spray',stock_hybrid:'syrup',
  handguard_ar56_modular:'sweet',
  foregrip_test_01:'foregrip',foregrip_test_02:'soda',foregrip_skeleton:'spray',
  foregrip_reinforced:'star',foregrip_compact:'checker',foregrip_heavy:'grip',
  foregrip_canted:'syrup',foregrip_ergonomic:'sweet',
  reargrip_polymer:'grip',reargrip_light:'spray',reargrip_textured:'checker',reargrip_palm_rest:'star',
} as const satisfies Partial<Record<AttachmentId,Panel>>;
const muzzleShells:Partial<Record<AttachmentId,string>>={
  muzzle_test_01:'short-shell',muzzle_test_02:'cage-rear',muzzle_dual_chamber:'middle-wall',
  muzzle_square_compensator:'square-rear',muzzle_trident:'prong-shoulder',muzzle_short_suppressor:'matte-body',
  muzzle_heavy_brake:'second-divider',muzzle_enclosed_flash_hider:'rear-band',muzzle_hybrid_suppressor:'octagonal-collar',
};

const partNames={
  stock:/^stock-(shell|frame|cheek)$/,
  reargrip:/^rear-grip-(body|side-panel|endcap|palm-shelf)$/,
  foregrip:/^foregrip-(handle|rear-triangle|skeleton-frame|frame|side-plate|heel|palm-pad)$/,
  magazine:/^magazine-(body|rib)$/,
  handguard:/^handguard-shell$/,
  optic:/^(optic-shell|reflex-housing|holographic-shroud)$/,
} as const;

function accessoryCoat(id:keyof typeof accessoryPanels,name:string):Coat|undefined {
  const panel=accessoryPanels[id],slot=attachmentDefinitions[id].slot;
  if (slot==='muzzle') return name===muzzleShells[id] ? {panel,plane:'ring'} : undefined;
  if (!partNames[slot].test(name)) return undefined;
  if (slot==='handguard') return {panel,plane:'tube'};
  if (slot==='optic' && name!=='reflex-housing') return {panel,plane:'optic'};
  return {panel};
}

const projection:Record<Plane,string>={
  side:'bool exterior = abs(candyNormal.x) > 0.36; vec2 uv = vec2(p.z, 1.0-p.y);',
  tube:'bool exterior = abs(candyNormal.y) < 0.58; vec2 uv = vec2(1.0-p.y, p.z);',
  ring:'bool exterior = abs(candyNormal.x) < 0.43 && dot(p.yz-0.5, candyNormal.yz)>0.33; vec2 uv = vec2(p.x, 1.0-p.y);',
  optic:'bool exterior = abs(candyNormal.z) < 0.69 && dot(p.xy-0.5, candyNormal.xy)>0.08; vec2 uv = vec2(p.z, 1.0-p.y);',
};

function project(material:MeshStandardMaterial,geometry:BufferGeometry,coat:Coat,frame?:Matrix4) {
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const {min,max}=geometry.boundingBox!;
  const [zMin,zMax,yMin,yMax]=coat.bounds??[min.z,max.z,min.y,max.y];
  const lower=new Vector3(min.x,yMin,zMin);
  const span=new Vector3(max.x-min.x,yMax-yMin,zMax-zMin).max(new Vector3(.001,.001,.001));
  const index=panels[coat.panel];
  // Leave a pixel of padding at each edge so adjacent panels never bleed into a decal.
  const rect=new Vector4((index%4*256+2)/1024,(Math.floor(index/4)*256+2)/1024,252/1024,252/1024);
  const plane=coat.plane??'side';
  material.customProgramCacheKey=()=> 'candy-riot:'+plane+(frame ? ':fitted' : '');
  material.onBeforeCompile=shader=>{
    shader.uniforms.candyMin={value:lower};
    shader.uniforms.candySpan={value:span};
    shader.uniforms.candyRect={value:rect};
    shader.vertexShader='varying vec3 candyPosition;\nvarying vec3 candyNormal;\n'+shader.vertexShader;
    if (frame) {
      shader.uniforms.candyFrame={value:frame};
      shader.vertexShader='uniform mat4 candyFrame;\n'+shader.vertexShader;
    }
    const point=frame ? '(candyFrame * vec4(position,1.0)).xyz' : 'position';
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ncandyPosition = '+point+';\ncandyNormal = normal;');
    shader.fragmentShader='varying vec3 candyPosition;\nvarying vec3 candyNormal;\nuniform vec3 candyMin;\nuniform vec3 candySpan;\nuniform vec4 candyRect;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',[
      'vec3 p=clamp((candyPosition-candyMin)/candySpan,0.0,1.0);',
      projection[plane],
      plane==='side'||plane==='optic' ? 'if (candyNormal.x>0.0) uv.x=1.0-uv.x;' : '',
      'vec2 atlas=vec2(candyRect.x+uv.x*candyRect.z,1.0-candyRect.y-uv.y*candyRect.w);',
      'if(exterior) diffuseColor.rgb=texture2D(map,atlas).rgb;',
    ].join('\n'));
  };
}

export function applyCandyFinish(root:Group,texture:Texture|undefined,cache:Map<string,MeshStandardMaterial>,attachment?:AttachmentId) {
  const magazineBody=attachment && attachmentDefinitions[attachment].slot==='magazine'
    ? root.getObjectByName('magazine-body') : undefined;
  root.traverse(node=>{
    if (!(node instanceof Mesh)) return;
    const coat=attachment ? (Object.hasOwn(accessoryPanels,attachment)
      ? accessoryCoat(attachment as keyof typeof accessoryPanels,node.name) : undefined)
      : factory[node.name];
    if (!coat) return;
    const original=Array.isArray(node.material) ? node.material[0] : node.material;
    if (!(original instanceof MeshStandardMaterial) || original.transparent) return;
    const rib=node.name==='magazine-rib' && magazineBody instanceof Mesh;
    const key=['candy-riot',attachment??'factory',coat.panel,coat.plane,node.name,node.geometry.id,original.uuid,texture?.uuid].join(':');
    let finish=cache.get(key);
    if (!finish) {
      finish=original.clone();
      finish.name='candy-riot:'+coat.panel;
      finish.roughness=.73;
      finish.metalness=.08;
      if (texture) {
        finish.map=texture;
        if (rib) {
          // Sample the magazine's art in its own space so the raised seam carries the same design.
          magazineBody.updateMatrix();
          node.updateMatrix();
          project(finish,magazineBody.geometry,coat,magazineBody.matrix.clone().invert().multiply(node.matrix));
        } else project(finish,node.geometry,coat);
      } else finish.color.setHex(charcoal);
      cache.set(key,finish);
    }
    node.material=Array.isArray(node.material) ? [finish,...node.material.slice(1)] : finish;
  });
}
