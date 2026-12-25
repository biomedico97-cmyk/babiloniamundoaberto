// QA numérico do combate do Daniel: pegada, timing do golpe, energia da ponta e estabilidade do
// loop de animação. Rodar com `node tools/test-daniel-combat.mjs`.
//
// Nada aqui é verificação visual: são números de geometria poseada na CPU. A malha nunca passa
// por um WebGLRenderer neste sandbox (não há libGL/Xvfb), então a única conferência de imagem é
// tools/render-daniel-combat.py, que rasteriza no CPU -- aproximação do que o shader mostra, não
// substituto dela.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel, gripFrame, gaitRate} from '../dist/daniel.js';

globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({width: 4, height: 4, close() {}});
const glb = readFileSync(new URL('../dist/assets/daniel.glb', import.meta.url));
const d = createDaniel(await new GLTFLoader().parseAsync(
  glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), ''));
const B = {};
d.root.traverse(o => { if (o.isBone) B[o.name.replace(/^mixamorig:?/, '')] = o; });
const local = v => d.root.worldToLocal(v.clone());
const tip = () => local(new T.Vector3(0, d.sword.userData.length, 0).applyMatrix4(d.sword.matrixWorld));
const hip = () => local(B.Hips.getWorldPosition(new T.Vector3()));
const step = (n = 1, state = 'idle', dx = 0, dz = 0) => {
  for (let i = 0; i < n; i++) d.update(1 / 60, state, dx, dz);
  d.root.updateMatrixWorld(true);
};
const settle = () => { d.setGuard(true); step(60); };

// -- 1. A empunhadura é medida no esqueleto, não chutada ------------------------------------
const g = gripFrame(B.RightHand);
assert.ok(Math.abs(g.center.y) < .09, 'soquete da mão centrado no pulso: ' + g.center.y);
assert.ok(g.reach > .05 && g.reach < .12, 'alcance do punho: ' + g.reach);
// O cabo (0.109 m) tem de ficar dentro do punho: a ponta do meio dos dedos passa a menos de
// metade do cabo do eixo da lâmina e do mesmo lado da palma.
settle();
const handInv = B.RightHand.matrixWorld.clone().invert();
const axis = new T.Vector3(0, 1, 0)
  .applyMatrix4(new T.Matrix4().extractRotation(d.sword.matrixWorld).premultiply(B.RightHand.matrixWorld))
  .normalize();
const gripMid = new T.Vector3(0, d.sword.userData.grip / 2, 0)
  .applyMatrix4(new T.Matrix4().copy(handInv).multiply(d.sword.matrixWorld));
for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
  const t = B['RightHand' + f + '3'].getWorldPosition(new T.Vector3()).applyMatrix4(handInv).sub(gripMid);
  assert.ok(t.clone().cross(axis).length() < .075, f + ' não envolve o cabo: ' + t.clone().cross(axis).length().toFixed(3));
  // Envolvido = a ponta do dedo fica do lado de fora da palma (o normal aponta para fora quando o
  // punho fecha) e dentro do vão do cabo ao longo do eixo.
  assert.ok(t.dot(g.palm) > -.005, f + ' atravessa para as costas da mão: ' + t.dot(g.palm).toFixed(3));
  assert.ok(Math.abs(t.dot(axis)) < .09, f + ' escorrega ao longo do cabo: ' + t.dot(axis).toFixed(3));
}
// A espada é filha da mão: o transform relativo não pode derivar em nenhum frame do golpe.
const rel0 = new T.Matrix4().copy(handInv).multiply(d.sword.matrixWorld);
const before = rel0.elements.slice();
d.swing(); step(9);
const rel1 = new T.Matrix4().copy(B.RightHand.matrixWorld.clone().invert()).multiply(d.sword.matrixWorld);
for (let i = 0; i < 16; i++) assert.ok(Math.abs(rel1.elements[i] - before[i]) < 1e-6, 'a espada soltou da mão no frame ' + i);

// -- 2. Timing: pico de energia antes do contato, contato em ~170 ms -------------------------
for (const v of [0, 1, 2]) {
  settle();
  const p0 = tip(); let prev = p0, peak = 0, at = 0, first = 0, last = 0;
  assert.ok(d.swing(v), `variante ${v}: swing(v) deveria aceitar o golpe`);
  for (let i = 0; i < 26; i++) {
    step(1);
    const p = tip(), s = prev.distanceTo(p) * 60;
    if (i === 0) first = s;
    if (i === 25) last = s;
    if (s > peak) { peak = s; at = i / 60; }
    prev = p.clone();
  }
  const end = tip();
  assert.ok(first < 1, `variante ${v}: a ponta se move ${first.toFixed(1)} m/s no primeiro frame (deve nascer do repouso)`);
  assert.ok(peak > 15 && peak < 60, `variante ${v}: pico de ${peak.toFixed(1)} m/s fora da faixa de golpe`);
  assert.ok(at > .08 && at < .21, `variante ${v}: pico em ${(at * 1000 | 0)} ms, o contato está em ~170 ms`);
  // 6 cm, não 2: o próprio clipe de idle respira e move a ponta ~2 cm em 0,4 s. O que prova a
  // continuidade do retorno é a velocidade do último frame, não a distância.
  assert.ok(end.distanceTo(p0) < .06, `variante ${v}: o golpe não voltou à guarda (${end.distanceTo(p0).toFixed(3)} m)`);
  // O critério é relativo: o acompanhamento continua em movimento depois do contato, então a
  // ponta não pode estar parada -- mas também não pode haver degrau. Um frame final a menos de
  // um terço do pico só acontece se a curva descontínua (era 22 m/s quando a guarda era reduzida
  // durante o ataque, e 174 m/s quando o blend zerava de uma vez).
  assert.ok(last < peak * .35, `variante ${v}: degrau no fim do golpe, ${last.toFixed(1)} m/s com pico de ${peak.toFixed(1)}`);
}
// A estocada é a única que projeta a ponta para a frente; os cortes descem cruzando o corpo. As
// pernas ficam plantadas em todos eles -- o que anda é o ombro e o braço, não a raiz.
const reach = v => {
  settle();
  const p0 = tip(); let ahead = 0, minY = 1e9;
  d.swing(v);
  for (let i = 0; i < 26; i++) { step(1); const p = tip(); ahead = Math.max(ahead, p.x - p0.x); minY = Math.min(minY, p.y); }
  return [ahead, minY];
};
const [t2, low2] = reach(2), [t0, low0] = reach(0), [t1, low1] = reach(1);
assert.ok(t2 > .18, `estocada projeta a ponta apenas ${t2.toFixed(2)} m à frente`);
assert.ok(low2 > .7, `estocada afunda a ponta para ${low2.toFixed(2)} m (deve ficar na altura do peito)`);
assert.ok(low0 < low2 && low1 < low2, `cortes precisam descer mais que a estocada: ${low0.toFixed(2)}/${low1.toFixed(2)} vs ${low2.toFixed(2)}`);
assert.ok(t0 < .9 && t1 < .9, `a ponta não pode atravessar a cena: ${t0.toFixed(2)}/${t1.toFixed(2)} m`);

// // -- 3. Guarda: os pés não mudam de altura e o golpe não deixa degrau -------------------------
d.setGuard(false); step(40);
const ankle0 = Math.min(local(B.LeftFoot.getWorldPosition(new T.Vector3())).y,
  local(B.RightFoot.getWorldPosition(new T.Vector3())).y);
settle();
const ankle1 = Math.min(local(B.LeftFoot.getWorldPosition(new T.Vector3())).y,
  local(B.RightFoot.getWorldPosition(new T.Vector3())).y);
assert.ok(Math.abs(ankle1 - ankle0) < .02, `guarda afunda o tornozelo em ${((ankle1 - ankle0) * 1000).toFixed(1)} mm`);
// A rotação de joelho tem de ser a do clipe, não uma acumulação: dois frames seguidos de guarda
// não podem mudar o ângulo. Se o mixer pulasse a escrita do osso, a perna dobraria sozinha.
const kneeAngle = () => {
  const hip = local(B.RightUpLeg.getWorldPosition(new T.Vector3())),
    knee = local(B.RightLeg.getWorldPosition(new T.Vector3())),
    foot = local(B.RightFoot.getWorldPosition(new T.Vector3()));
  const u = hip.clone().sub(knee).normalize(), v = foot.clone().sub(knee).normalize();
  return T.MathUtils.radToDeg(Math.acos(T.MathUtils.clamp(u.dot(v), -1, 1)));
};
// Se o mixer deixasse de reescrever o fêmur em algum frame, a rotação procedural do quadril se
// acumularia: a perna dobrava sozinha até 133 graus em ~20 frames. Dois frames seguidos de guarda
// têm de mostrar o mesmo ângulo.
settle(); const kn0 = kneeAngle(); step(3);
assert.ok(Math.abs(kneeAngle() - kn0) < 1.5, `joelho deriva ${(kneeAngle() - kn0).toFixed(1)} graus em 3 frames de guarda`);
step(45); assert.ok(Math.abs(kneeAngle() - kn0) < 3, `joelho deriva ${(kneeAngle() - kn0).toFixed(1)} graus em 45 frames de guarda`);

// -- 4. Contrato com o resto do jogo ----------------------------------------------------------
assert.deepEqual(Object.keys(d.actions).sort(), ['idle', 'jump', 'run', 'swim', 'wade', 'walk']);
assert.equal(typeof d.isSwinging, 'boolean');
// A guarda desliga gradual: setGuard(false) não pode derrubar o blend de uma vez, só soltá-lo.
d.setGuard(false); assert.equal(d.guardActive, true, 'a guarda some num frame');
step(220); assert.equal(d.guardActive, false, 'a guarda nunca desligou');
// Cooldown: é o booleano do swing() que sword-battle.js usa para liberar o dano.
settle(); assert.equal(d.swing(), true);
assert.equal(d.swing(), false, 'swing durante o cooldown precisa retornar false');
step(30); assert.equal(d.swing(), false, 'swing durante o golpe precisa retornar false');
step(10); assert.equal(d.swing(), true, 'o cooldown de 0,52 s não liberou o próximo golpe');
// A cadência do passo não pode travar fora do golpe.
assert.ok(gaitRate(.75, 'walk') > 0 && gaitRate(0, 'idle') > 0);
// Sem espada, sem crash: a cidade usa o mesmo rig para os NPCs.
  d.variant = 0;
  const seen = [];
  for (let i = 0; i < 4; i++) { step(40); if (d.swing()) seen.push(d.variant); }
  assert.deepEqual(seen, [1, 2, 0, 1], 'sem argumento o golpe tem de rodar diagonal, invertido, estocada');
  step(40); d.swing(2); assert.equal(d.variant, 2, 'swing(2) precisa escolher a estocada');
console.log('daniel-combate: pegada, timing, guarda e contrato ok');
