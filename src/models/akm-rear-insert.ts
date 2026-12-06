import { ExtrudeGeometry, Mesh, Shape, Vector2 } from 'three';
import type { Object3D } from 'three';

/** Close the Tripo shell behind the removable stock using the GLB's baked coordinates. */
export function addAkmRearInsert(scene:Object3D) {
  const receiver=scene.getObjectByName('receiver');
  if (!(receiver instanceof Mesh)) return;
  const outline=[
    [-.029,.226],[.029,.226],[.035,.239],[.036,.279],[.031,.294],
    [.021,.310],[.011,.316],[-.011,.316],[-.021,.310],[-.031,.294],[-.036,.279],[-.035,.239],
  ];
  const shape=new Shape(outline.map(([x,y])=>new Vector2(x,y)));
  const geometry=new ExtrudeGeometry(shape,{depth:.023,bevelEnabled:false});
  const position=geometry.getAttribute('position');
  for (let i=0;i<position.count;i++) {
    // Recess the upper face farther into the cover as the shell curves forward.
    position.setZ(i,position.getZ(i)+.194-Math.max(0,position.getY(i)-.278)*.63);
  }
  geometry.computeVertexNormals();
  const material=Array.isArray(receiver.material)?receiver.material[0]:receiver.material;
  const insert=new Mesh(geometry,material);
  insert.name='receiver-rear-insert';
  receiver.add(insert);
}
