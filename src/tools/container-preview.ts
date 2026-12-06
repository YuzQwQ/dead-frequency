import * as T from 'three';
import { AssetFactory } from '../assets.ts';
import { containerSpecs } from '../sector-layout.ts';
import type { ContainerKind } from '../sector-layout.ts';

/* 容器造型预览：并排渲染几种容器，用来看轮廓差异。
   参数：?kinds=file,sealed,vault&view=perspective|side
   待实装的两件（电子保险柜 / 机密封存箱）也在这里，走 tentativeContainer。 */

const params = new URLSearchParams(location.search);
const specs: Record<string, { name: string; w: number; d: number; h: number }> = { ...containerSpecs };
const kinds = (params.get('kinds') ?? 'file,sealed,vault').split(',')
  .filter(kind => Object.hasOwn(specs, kind));
const view = params.get('view') === 'side' ? 'side' : 'perspective';

const stage = document.querySelector<HTMLElement>('#stage')!;
const labels = document.querySelector<HTMLElement>('#labels')!;

const renderer = new T.WebGLRenderer({ antialias: true });
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
stage.append(renderer.domElement);

const scene = new T.Scene();
scene.background = new T.Color(0x2b332e);
scene.add(new T.HemisphereLight(0xe4efe6, 0x6f675c, 1.55));
const key = new T.DirectionalLight(0xffdfbf, 2.5);
key.position.set(2.4, 4.2, 3.2);
scene.add(key);
const fill = new T.DirectionalLight(0xbcd3db, 1.15);
fill.position.set(-3.2, 2.1, -2.4);
scene.add(fill);
const rim = new T.DirectionalLight(0xd8e6d8, .6);
rim.position.set(1.2, 1.4, -3.4);
scene.add(rim);

const ground = new T.Mesh(
  new T.PlaneGeometry(40, 40),
  new T.MeshStandardMaterial({ color: 0x3a443d, roughness: .96, metalness: 0 }),
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const assets = new AssetFactory();
const widest = Math.max(...kinds.map(kind => specs[kind].w));
const cell = widest + .92;
const tallest = Math.max(...kinds.map(kind => specs[kind].h));

kinds.forEach((kind, index) => {
  const spec = specs[kind];
  const group = assets.placedContainer(kind as ContainerKind, false);
  group.position.x = index * cell + cell / 2;
  group.position.z = 0;
  scene.add(group);

  const label = document.createElement('span');
  label.textContent = spec.name;
  const meta = document.createElement('b');
  meta.textContent = `${spec.w.toFixed(2)} × ${spec.d.toFixed(2)} × ${spec.h.toFixed(2)}`;
  label.append(meta);
  labels.append(label);
});

const total = cell * kinds.length;
const target = new T.Vector3(total / 2, tallest * .46, 0);

const camera = view === 'side'
  ? new T.OrthographicCamera(-total / 2, total / 2, tallest * .72, -tallest * .12, .01, 80)
  : new T.PerspectiveCamera(30, 1, .01, 80);

function resize() {
  const width = stage.clientWidth, height = stage.clientHeight;
  const aspect = width / height;
  renderer.setSize(width, height);
  if (camera instanceof T.PerspectiveCamera) {
    /* 按容器总宽反推距离：多用几个容器时相机自动后退，别把两头的箱子裁掉 */
    camera.aspect = aspect;
    const halfFov = Math.atan(Math.tan(T.MathUtils.degToRad(15)) * aspect);
    const distance = (total / 2 + .35) / Math.tan(halfFov) * 1.06;
    camera.position.set(total / 2 + total * .05, tallest * 1.1, distance);
    camera.lookAt(target);
  } else {
    const halfHeight = Math.max(tallest * .60, (total / 2 + .3) / aspect);
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.position.set(total / 2, target.y, 40);
    camera.lookAt(target);
  }
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

addEventListener('resize', resize);
resize();
stage.dataset.ready = 'true';
