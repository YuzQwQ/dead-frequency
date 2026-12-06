import { Color, Vector4 } from 'three';
import type { MeshStandardMaterial } from 'three';
import { violetProtocolPalette as palette } from './skins.ts';

// Painted profiles already share SCAR-L's side plane. Rectangles address the
// individual panels in the atlas, with separate framing for each assembly.
const panels={
  upper:{bounds:[-1.236,-.379,-.002,.140],rect:[4,4,1016,152],edge:palette.graphite},
  lower:{bounds:[-.887,-.382,-.071,.022],rect:[1028,4,568,106],edge:palette.graphite},
  stock:{bounds:[-.37,.036,-.194,.137],rect:[8,168,408,330],edge:palette.ivory},
  magazine:{bounds:[-.937,-.712,-.336,-.061],rect:[428,168,258,326],edge:palette.graphite},
  grip:{bounds:[-.548,-.339,-.289,-.023],rect:[698,168,254,328],edge:palette.graphite},
} as const;
export type VioletPanel=keyof typeof panels;

export function violetPanel(part:string):VioletPanel|undefined {
  if (part==='receiver') return 'upper';
  if (part==='receiver-lower') return 'lower';
  if (/^stock-(body|cheek|hook)$/.test(part)) return 'stock';
  if (/^magazine($|-rib-\d+$)/.test(part)) return 'magazine';
  if (/^grip($|-heel$|-palm-panel$)/.test(part)) return 'grip';
}

export function addVioletProjection(material:MeshStandardMaterial,panel:VioletPanel) {
  const {bounds,rect,edge}=panels[panel];
  const atlasRect=([x,y,w,h]:readonly [number,number,number,number])=>
    new Vector4((x+.5)/2048,(y+.5)/512,(w-1)/2048,(h-1)/512);
  const left=atlasRect(rect);
  const right=panel==='upper' ? atlasRect([1028,168,1016,152]) : left;
  material.onBeforeCompile=shader=>{
    shader.uniforms.violetBounds={value:new Vector4(...bounds)};
    shader.uniforms.violetLeft={value:left};
    shader.uniforms.violetRight={value:right};
    shader.uniforms.violetEdge={value:new Color(edge)};
    shader.vertexShader=`varying vec3 vVioletPosition;
varying float vVioletSide;
${shader.vertexShader}`.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvVioletPosition = position;\nvVioletSide = abs(normal.x);');
    shader.fragmentShader=`
varying vec3 vVioletPosition;
varying float vVioletSide;
uniform vec4 violetBounds;
uniform vec4 violetLeft;
uniform vec4 violetRight;
uniform vec3 violetEdge;
${shader.fragmentShader}`.replace('#include <map_fragment>',`
      float u = clamp((vVioletPosition.z - violetBounds.x) / (violetBounds.y - violetBounds.x), 0.0, 1.0);
      float v = clamp((violetBounds.w - vVioletPosition.y) / (violetBounds.w - violetBounds.z), 0.0, 1.0);
      // Preserve reading order when the opposite flank faces the camera.
      bool opposite = vVioletPosition.x > 0.0;
      vec4 rect = opposite ? violetRight : violetLeft;
      if (opposite) u = 1.0 - u;
      vec2 paintUv = vec2(rect.x + rect.z * u, 1.0 - rect.y - rect.w * v);
      vec3 paint = vVioletSide > 0.34 ? texture2D(map,paintUv).rgb : violetEdge;
      diffuseColor.rgb *= paint;
    `);
  };
  material.customProgramCacheKey=()=> 'violet-protocol';
}
