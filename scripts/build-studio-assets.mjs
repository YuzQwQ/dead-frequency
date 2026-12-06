import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildModel } from '../tools/model-studio/core/model.ts';

const sources = new URL('../assets/studio/sources/', import.meta.url);
const models = {};
const round = value => Number(value.toFixed(6));

for (const file of readdirSync(sources).filter(file => file.endsWith('.model.json')).sort()) {
  const { root, source, info, dispose } = buildModel(JSON.parse(readFileSync(new URL(file, sources), 'utf8')));
  const surfaces = new Map();
  try {
    root.updateMatrixWorld(true);
    for (const mesh of root.children) {
      const material = mesh.material;
      if (!surfaces.has(material)) {
        surfaces.set(material, {
          color: material.color.getHex(), roughness: material.roughness,
          metalness: material.metalness, opacity: material.opacity, vertices: [],
        });
      }
      const vertices = surfaces.get(material).vertices;
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geometry.applyMatrix4(mesh.matrixWorld);
      const { position, normal } = geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        vertices.push(round(position.getX(i)), round(position.getY(i)), round(position.getZ(i)),
          round(normal.getX(i)), round(normal.getY(i)), round(normal.getZ(i)));
      }
      geometry.dispose();
    }
    models[source.id] = { size: info.bounds.size, surfaces: [...surfaces.values()] };
  } finally {
    dispose();
  }
}

writeFileSync(fileURLToPath(new URL('../assets/studio/models.json', import.meta.url)),
  `{\n${Object.entries(models).map(([id, model]) => `  "${id}": ${JSON.stringify(model)}`).join(',\n')}\n}\n`);
