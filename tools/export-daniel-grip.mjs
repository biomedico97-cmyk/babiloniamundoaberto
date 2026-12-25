// Exporta só a mão e a espada, no enquadramento do punho, para tools/render-daniel-grip.py.
// Ferramenta de QA: a empunhadura é pequena demais para ser julgada na folha do corpo inteiro.
//
//   node tools/export-daniel-grip.mjs > /tmp/grip.json
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel} from '../dist/daniel.js';

globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({width: 4, height: 4, close() {}});

const glb = readFileSync(new URL('../dist/assets/daniel.glb', import.meta.url));
const d = createDaniel(await new GLTFLoader().parseAsync(
  glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), ''));
const B = {};
d.root.traverse(o => { if (o.isBone) B[o.name.replace(/^mixamorig:?/, '')] = o; });
let skin;
d.root.traverse(o => { if (o.isSkinnedMesh) skin = o; });

const v = new T.Vector3(), r4 = n => +n.toFixed(4);
function grab(center, radius) {
  // só os triângulos perto da mão: o close precisa de resolução, não do corpo inteiro
  const near = p => Math.abs(p.x - center.x) < radius && Math.abs(p.y - center.y) < radius && Math.abs(p.z - center.z) < radius;
  const body = [], blade = [];
  skin.skeleton.update();
  const pos = skin.geometry.attributes.position, idx = skin.geometry.index;
  for (let i = 0; i < idx.count; i += 3) {
    const pts = [], tri = [];
    for (let k = 0; k < 3; k++) {
      skin.getVertexPosition(idx.getX(i + k), v); v.applyMatrix4(skin.matrixWorld);
      pts.push(v.clone()); tri.push(r4(v.x), r4(v.y), r4(v.z));
    }
    if (pts.some(near)) body.push(tri);
  }
  d.sword.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const tri = [], pts = [];
      for (let k = 0; k < 3; k++) {
        const j = ix ? ix.getX(i + k) : i;
        o.localToWorld(v.set(p.getX(j), p.getY(j), p.getZ(j)));
        pts.push(v.clone()); tri.push(r4(v.x), r4(v.y), r4(v.z));
      }
      if (pts.some(near)) blade.push(tri);
    }
  });
  return [body, blade];
}
const handCenter = () => {
  d.root.updateMatrixWorld(true);
  const a = B.RightHandIndex1.getWorldPosition(new T.Vector3());
  const b = B.RightHandPinky1.getWorldPosition(new T.Vector3());
  return a.add(b).multiplyScalar(.5);
};
const shots = [];
d.mixer.stopAllAction(); d.actions.idle.reset().play(); d.mixer.setTime(.4);
for (const [tag, guard, variant, frame] of [['parado', false, null, 40], ['guarda', true, null, 60],
                                            ['golpe 0', true, 0, 8], ['golpe 2', true, 2, 6]]) {
  d.setGuard(guard);
  for (let i = 0; i < 30; i++) d.update(1 / 60, 'idle', 0, 0);
  if (variant !== null) d.swing(variant);
  for (let i = 0; i < frame; i++) d.update(1 / 60, 'idle', 0, 0);
  d.root.updateMatrixWorld(true);
  const c = handCenter();
  shots.push([tag, c.toArray().map(r4), ...grab(c, .13)]);
}
console.log(JSON.stringify(shots));
