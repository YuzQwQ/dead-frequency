import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { primitives } from './protocol.ts';
import type { Part, Primitive } from './protocol.ts';

export const materials={
  wood_light:{color:'#9a815e',roughness:.93}, wood_dark:{color:'#64513e',roughness:.96},
  steel:{color:'#697371',roughness:.65,metalness:.35},painted_metal:{color:'#606e56',roughness:.84,metalness:.12},
  aluminum:{color:'#a0a5a3',roughness:.55,metalness:.45},plastic_dark:{color:'#343e3d',roughness:.92},
  plastic_light:{color:'#b9b5a2',roughness:.90},rubber:{color:'#262b28',roughness:1},
  glass:{color:'#628885',roughness:.46,opacity:.42},fabric:{color:'#74745c',roughness:1},
  cardboard:{color:'#a08b69',roughness:1},concrete:{color:'#858981',roughness:1},
  ceramic:{color:'#c2c1ab',roughness:.76},brass:{color:'#9d8757',roughness:.65,metalness:.38},
} satisfies Record<string,T.MeshStandardMaterialParameters>;

export function geometryKey(part:Part) {
  const shape=primitives[part.type as Primitive];
  return JSON.stringify([part.type,...[...shape.required,...shape.optional].map(key=>part[key])]);
}

export function primitiveGeometry(part:Part) {
  const size=part.size??[1,1,1],segments=part.segments;
  let geometry:T.BufferGeometry;
  switch (part.type) {
    case 'box':geometry=new T.BoxGeometry(...size);break;
    case 'rounded_box':geometry=new RoundedBoxGeometry(...size,1,part.radius!);break;
    case 'cylinder':geometry=new T.CylinderGeometry(part.radius!,part.radius!,part.height!,segments??8);break;
    case 'cone':geometry=new T.CylinderGeometry(part.radiusTop??0,part.radiusBottom!,part.height!,segments??8);break;
    case 'sphere': {
      geometry=new T.SphereGeometry(.5,segments??8,part.rings??5);
      geometry.computeBoundingBox();
      const measured=geometry.boundingBox!.getSize(new T.Vector3());
      geometry.center().scale(size[0]/measured.x,size[1]/measured.y,size[2]/measured.z);
      break;
    }
    case 'wedge': {
      const profile=new T.Shape([new T.Vector2(-.5,-.5),new T.Vector2(.5,-.5),new T.Vector2(.5,.5)]);
      const turn={front:-Math.PI/2,back:Math.PI/2,right:0,left:Math.PI};
      geometry=new T.ExtrudeGeometry(profile,{depth:1,bevelEnabled:false})
        .translate(0,0,-.5).rotateY(turn[part.direction??'front']).scale(...size);
      break;
    }
    case 'torus':geometry=new T.TorusGeometry(part.radius!,part.tubeRadius!,part.rings??5,segments??12).rotateX(Math.PI/2);break;
    case 'capsule':geometry=new T.CapsuleGeometry(part.radius!,part.length!,part.rings??3,segments??8);break;
    default: throw new Error('Group geometry cannot be constructed as a primitive');
  }
  if (geometry.index) {
    const flat=geometry.toNonIndexed();geometry.dispose();geometry=flat;
  }
  // These assets use solid colors. Baking face normals keeps the same faceting in GLB.
  geometry.deleteAttribute('uv');geometry.deleteAttribute('normal');geometry.clearGroups();
  geometry.computeVertexNormals();geometry.computeBoundingBox();
  return geometry;
}

export function mirroredGeometry(geometry:T.BufferGeometry) {
  const reflected=geometry.clone().scale(-1,1,1);
  const positions=reflected.getAttribute('position');
  for (let i=0;i<positions.count;i+=3) {
    const x=positions.getX(i+1),y=positions.getY(i+1),z=positions.getZ(i+1);
    positions.setXYZ(i+1,positions.getX(i+2),positions.getY(i+2),positions.getZ(i+2));
    positions.setXYZ(i+2,x,y,z);
  }
  reflected.computeVertexNormals();reflected.computeBoundingBox();return reflected;
}
