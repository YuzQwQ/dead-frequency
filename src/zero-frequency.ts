import { Color, Vector3 } from 'three';
import type { BufferGeometry, MeshStandardMaterial } from 'three';
import { zeroFrequencyPalette } from './skins.ts';

// Painted markings use normalized part coordinates on the imported AKM mesh.
const markings:Record<string,string>={
  stock:'if (p.z > .95) diffuseColor.rgb = frostGraphite;',
  magazine:'if (p.y < .06 + .19 * (1.0 - p.z)) diffuseColor.rgb = frostGraphite;',
  receiver:`
    if (side && p.y > .12 && p.y < .25 && ((p.z > .15 && p.z < .29) || (p.z > .81 && p.z < .90)))
      diffuseColor.rgb = frostCyan;
  `,
  handguard:`
    if (side && p.y > .28 && p.y < .33 && p.z > .28 && p.z < .70)
      diffuseColor.rgb = frostCyan;
  `,
  'dust-cover':`
    if (p.y > .83 && p.z > .72 && p.z < .745) diffuseColor.rgb = frostHighlight;
  `,
};

export function addZeroFrequencyDetails(material:MeshStandardMaterial,part:string,geometry:BufferGeometry) {
  const marking=markings[part];
  if (!marking) return;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const bounds=geometry.boundingBox!;
  const extent=bounds.getSize(new Vector3());
  material.onBeforeCompile=shader=>{
    shader.uniforms.frostOrigin={value:bounds.min};
    shader.uniforms.frostExtent={value:extent};
    shader.uniforms.frostGraphite={value:new Color(zeroFrequencyPalette.graphite)};
    shader.uniforms.frostCyan={value:new Color(zeroFrequencyPalette.cyan)};
    shader.uniforms.frostHighlight={value:new Color(zeroFrequencyPalette.highlight)};
    shader.vertexShader=`varying vec3 vFrostPart;\n${shader.vertexShader}`.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvFrostPart = position;');
    shader.fragmentShader=`
      varying vec3 vFrostPart;
      uniform vec3 frostOrigin, frostExtent, frostGraphite, frostCyan, frostHighlight;
      ${shader.fragmentShader}`.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p = (vFrostPart - frostOrigin) / frostExtent;
      bool side = abs(p.x - .5) > .21;
      ${marking}`);
  };
  material.customProgramCacheKey=()=>`zero-frequency:${part}`;
}
