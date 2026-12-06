import { Color, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import type { Group } from 'three';
import { skins, violetProtocolPalette as palette } from './skins.ts';
import type { SkinId } from './skins.ts';
import { attachmentDefinitions } from './weapon-stats.ts';
import type { AttachmentId } from './weapon-stats.ts';

// Pick an exterior piece on each muzzle device. Rings are extruded on local X,
// then turned onto the bore axis by the existing attachment recipe.
const muzzleBands:Partial<Record<AttachmentId,string>>={
  muzzle_test_01:'short-shell',
  muzzle_test_02:'cage-rear',
  muzzle_dual_chamber:'middle-wall',
  muzzle_square_compensator:'square-rear',
  muzzle_trident:'prong-shoulder',
  muzzle_short_suppressor:'matte-body',
  muzzle_heavy_brake:'second-divider',
  muzzle_enclosed_flash_hider:'rear-band',
  muzzle_hybrid_suppressor:'octagonal-collar',
};

const opticExterior=`
  vec2 outward = shape.xy - vec2(0.5);
  bool exterior = abs(vpNormal.z) < 0.70 && dot(outward, vpNormal.xy) > 0.08;
`;
const muzzleExterior=`
  vec2 radial = shape.yz - vec2(0.5);
  bool exterior = abs(vpNormal.x) < 0.40 && dot(radial, vpNormal.yz) > 0.33;
`;
const exteriorMasks={optic:opticExterior,muzzle:muzzleExterior};

const violetCoats={
  stock:`
    float cut = vpPosition.z - 0.85 * (vpPosition.y - 0.065);
    diffuseColor.rgb = cut > vpStockCut + 0.064 ? vpGraphite :
      cut > vpStockCut ? vpPurple : cut > vpStockCut - 0.014 ? vpMetal : vpIvory;
  `,
  rear:`
    diffuseColor.rgb = vpPosition.y < -0.197 ? vpPurple : vpGraphite;
  `,
  insert:`
    diffuseColor.rgb = vpMetal * 0.74;
  `,
  heel:`
    diffuseColor.rgb = vpPurple;
  `,
  vertical:`
    diffuseColor.rgb = shape.y < 0.20 + (shape.z - 0.5) * 0.14 ? vpPurple : vpGraphite;
  `,
  brace:`
    float cut = abs(vpPosition.z - 0.85 * vpPosition.y - 0.073);
    diffuseColor.rgb = cut < 0.023 ? vpPurple : cut < 0.033 ? vpMetal : vpGraphite;
  `,
  optic:`
    ${opticExterior}
    float cut = shape.z - (shape.y - 0.5) * 0.27;
    if (exterior) {
      diffuseColor.rgb = cut > 0.30 && cut < 0.43 ? vpPurple * 0.79 :
        cut < 0.28 ? vpMetal * 0.58 : vpGraphite;
    }
  `,
  muzzle:`
    ${muzzleExterior}
    if (exterior && shape.x > 0.57 && shape.x < 0.78) diffuseColor.rgb = vpPurple * 0.71;
  `,
} as const;

type Coat=keyof typeof violetCoats;

function coatFor(id:AttachmentId,name:string):Coat|undefined {
  switch (attachmentDefinitions[id].slot) {
    case 'stock':
      if (/^stock-(shell|frame|cheek)$/.test(name)) return 'stock';
      break;
    case 'reargrip':
      if (name==='rear-grip-body') return 'rear';
      if (name==='rear-grip-side-panel') return 'insert';
      if (name==='rear-grip-endcap'||name==='rear-grip-palm-shelf') return 'heel';
      break;
    case 'foregrip':
      if (name==='foregrip-handle') return 'vertical';
      if (/^foregrip-(rear-triangle|skeleton-frame|frame)$/.test(name)) return 'brace';
      if (name==='foregrip-heel') return 'heel';
      break;
    case 'optic':
      if (/^(optic-shell|reflex-housing|holographic-shroud)$/.test(name)) return 'optic';
      break;
    case 'muzzle':
      if (name===muzzleBands[id]) return 'muzzle';
      break;
    case 'magazine':
      if (name==='magazine-body') return 'vertical';
      break;
  }
}

export function applyAttachmentFinish(root:Group,id:AttachmentId,skin:SkinId,cache:Map<string,MeshStandardMaterial>) {
  const spec=skins[skin];
  if (spec.tier==='refined' && spec.attachmentArtwork!=='violet-protocol') return;
  const solid=spec.tier==='refined' ? undefined : spec.attachmentColors[attachmentDefinitions[id].slot];
  // Optic rims and muzzle bores share geometry with the exterior on some models.
  // Reuse the same masks for solid coats so their inner faces keep the original material.
  root.traverse(node=>{
    if (!(node instanceof Mesh)) return;
    const coat=coatFor(id,node.name);
    const original=Array.isArray(node.material) ? node.material[0] : node.material;
    if (!coat || !(original instanceof MeshStandardMaterial)) return;
    if (solid!==undefined && (coat==='insert'||coat==='heel')) return;

    const geometry=node.geometry;
    const mask=coat==='optic'||coat==='muzzle' ? exteriorMasks[coat] : undefined;
    const pattern=spec.tier==='refined' ? violetCoats[coat]
      : mask && `${mask} if (exterior) diffuseColor.rgb = vpTheme;`;
    const key=`attachment:${skin}:${coat}:${pattern ? `${id}:${geometry.id}` : ''}:${original.uuid}`;
    let material=cache.get(key);
    if (!material) {
      material=original.clone();
      if (pattern) {
        if (!geometry.boundingBox) geometry.computeBoundingBox();
        const bounds=geometry.boundingBox!;
        const extent=bounds.getSize(new Vector3()).max(new Vector3(.001,.001,.001));
        material.onBeforeCompile=shader=>{
          shader.uniforms.vpMin={value:bounds.min};
          shader.uniforms.vpSize={value:extent};
          shader.uniforms.vpStockCut={value:id==='stock_compact' ? .200 : .263};
          shader.uniforms.vpGraphite={value:new Color(palette.graphite).multiplyScalar(.88)};
          shader.uniforms.vpPurple={value:new Color(palette.violet).multiplyScalar(.88)};
          shader.uniforms.vpIvory={value:new Color(palette.ivory).multiplyScalar(.88)};
          shader.uniforms.vpMetal={value:new Color(palette.metal).multiplyScalar(.88)};
          shader.uniforms.vpTheme={value:new Color(solid??0)};
          shader.vertexShader=`varying vec3 vpPosition;
varying vec3 vpNormal;
${shader.vertexShader}`.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nvpPosition = position;\nvpNormal = normal;');
          shader.fragmentShader=`varying vec3 vpPosition;
varying vec3 vpNormal;
uniform vec3 vpMin;
uniform vec3 vpSize;
uniform vec3 vpGraphite;
uniform vec3 vpPurple;
uniform vec3 vpIvory;
uniform vec3 vpMetal;
uniform vec3 vpTheme;
uniform float vpStockCut;
${shader.fragmentShader}`.replace('#include <color_fragment>',`
            #include <color_fragment>
            vec3 shape = (vpPosition - vpMin) / vpSize;
            ${pattern}
          `);
        };
        material.customProgramCacheKey=()=>`attachment:${spec.tier==='refined' ? spec.attachmentArtwork : 'solid'}:${coat}`;
      } else if (solid!==undefined) {
        material.color.setHex(solid);
      }
      cache.set(key,material);
    }
    node.material=Array.isArray(node.material) ? [material,...node.material.slice(1)] : material;
  });
}
