// Exporta a malha já poseada (esqueleto + espada) em frames-chave do combate, em JSON, para a
// rasterização CPU de tools/render-daniel-combat.py. Ferramenta de QA, não vai ao navegador.
//
//   node tools/export-daniel-combat.mjs > /tmp/shots.json
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel} from '../dist/daniel.js';

globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({width: 4, height: 4, close() {}});

const glb = readFileSync(new URL('../dist/assets/daniel.glb', import.meta.url));
const daniel = createDaniel(await new GLTFLoader().parseAsync(
  glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), ''));
let skin;
daniel.root.traverse(o => { if (o.isSkinnedMesh) skin = o; });

const v = new T.Vector3();
const r4 = n => +n.toFixed(4);
// Um frame = dois planos de triângulos já em coordenadas do mundo: corpo (skinning aplicado) e
// espada (rigída). É a geometria que o jogador veria, não uma estimativa por ossos.
function grab() {
  const body = [], blade = [];
  const pos = skin.geometry.attributes.position, idx = skin.geometry.index;
  for (let i = 0; i < idx.count; i += 3) {
    const tri = [];
    for (let k = 0; k < 3; k++) { skin.getVertexPosition(idx.getX(i + k), v); v.applyMatrix4(skin.matrixWorld); tri.push(r4(v.x), r4(v.y), r4(v.z)); }
    body.push(tri);
  }
  daniel.sword.traverse(o => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) {
      const tri = [];
      for (let k = 0; k < 3; k++) {
        const j = ix ? ix.getX(i + k) : i;
        o.localToWorld(v.set(p.getX(j), p.getY(j), p.getZ(j)));
        tri.push(r4(v.x), r4(v.y), r4(v.z));
      }
      blade.push(tri);
    }
  });
  return [body, blade];
}

const FRAMES = [2, 5, 8, 12, 18]; // .21 cock -> .40 contato -> follow -> recovery, em 60 fps
const shots = [];
daniel.mixer.stopAllAction();
daniel.actions.idle.reset().play();
daniel.mixer.setTime(.4);
daniel.root.updateMatrixWorld(true);
for (const variant of [0, 1, 2]) {
  daniel.setGuard(true);
  for (let i = 0; i < 60; i++) daniel.update(1 / 60, 'idle', 0, 0);
  daniel.root.updateMatrixWorld(true);
  shots.push(['guarda v' + variant, ...grab()]);
  daniel.swing(variant);
  for (let i = 0; i < 24; i++) {
    daniel.update(1 / 60, 'idle', 0, 0);
    daniel.root.updateMatrixWorld(true);
    if (FRAMES.includes(i)) shots.push(['v' + variant + ' f' + i, ...grab()]);
  }
}
console.log(JSON.stringify(shots));
