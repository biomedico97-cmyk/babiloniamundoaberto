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

// -- 1. Empunhadura: o cabo ATRAVESSA a palma e os quatro dedos fecham em volta dele ---------
// Estas asserções codificam a anatomia de quem segura uma espada, não a montagem antiga. A
// versão anterior deste arquivo aceitava a lâmina saindo a 40° da direção dos dedos, que é como
// quem aponta, não como quem empunha: só o indicador encostava no cabo (0 mm) enquanto médio,
// anelar e mindinho ficavam a 22 / 38 / 44 mm do eixo. Era esse o defeito que a mão aberta
// mostrava na tela.
const g = gripFrame(B.RightHand);
assert.ok(g.knuckleWidth > .05 && g.knuckleWidth < .12, 'largura da mão: ' + g.knuckleWidth);
assert.ok(g.palmDepth > .05 && g.palmDepth < .15, 'punho até os nós: ' + g.palmDepth);
// O eixo do cabo cruza a palma: quase perpendicular à direção dos dedos.
assert.ok(g.axisToFinger > 1.2, 'a lâmina tem de atravessar a palma, não seguir os dedos: '
  + (g.axisToFinger * 180 / Math.PI).toFixed(1) + '°');
settle();
const handInv = B.RightHand.matrixWorld.clone().invert();
// O eixo da lâmina no frame do pulso vem do quaternion LOCAL da espada, que é o que define a
// montagem. A conta antiga fazia `extractRotation(sword.matrixWorld).premultiply(hand.matrixWorld)`
// e aplicava a rotação do pulso duas vezes: o eixo saía [0.653, 0.536, -0.535] em vez do correto
// [0.938, 0.292, -0.184], e todas as distâncias medidas contra ele vinham erradas.
const axis = new T.Vector3(0, 1, 0).applyQuaternion(d.sword.quaternion).normalize();
const gripMid = new T.Vector3(0, d.sword.userData.grip / 2, 0)
  .applyMatrix4(new T.Matrix4().copy(handInv).multiply(d.sword.matrixWorld));
// (a) o cabo passa dentro do punho: cada falange que o abraça fica perto do eixo dele.
const distToAxis = p => { const t = p.clone().sub(gripMid).dot(axis); return p.distanceTo(gripMid.clone().addScaledVector(axis, t)); };
let worstPhalanx = 0;
for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
  for (const k of ['2', '3']) {
    const p = B['RightHand' + f + k].getWorldPosition(new T.Vector3()).applyMatrix4(handInv);
    const dd = distToAxis(p);
    worstPhalanx = Math.max(worstPhalanx, dd);
    assert.ok(dd < .025, f + k + ' não abraça o cabo: ' + (dd * 1000).toFixed(1) + ' mm do eixo');
  }
  // e cada dedo ocupa um trecho diferente do cabo, do indicador ao mindinho -- se todos ficassem
  // na mesma altura do eixo, a mão estaria fechada sobre si mesma, não sobre a espada.
  const t = B['RightHand' + f + '2'].getWorldPosition(new T.Vector3()).applyMatrix4(handInv).sub(gripMid).dot(axis);
  assert.ok(Math.abs(t) < d.sword.userData.grip, f + ' sai fora do cabo: ' + t.toFixed(3));
}
const spread = f => B['RightHand' + f + '2'].getWorldPosition(new T.Vector3())
  .applyMatrix4(handInv).sub(gripMid).dot(axis);
assert.ok(spread('Index') > spread('Pinky') + .04, 'os dedos precisam se espalhar ao longo do cabo: '
  + spread('Index').toFixed(3) + ' vs ' + spread('Pinky').toFixed(3));
// (b) a lâmina sai perpendicular aos dedos, no frame da mão.
const fingerDir = B.RightHandMiddle1.getWorldPosition(new T.Vector3()).applyMatrix4(handInv).normalize();
const bladeAngle = Math.acos(Math.abs(axis.dot(fingerDir)));
assert.ok(bladeAngle > 1.0, 'lâmina a ' + (bladeAngle * 180 / Math.PI).toFixed(1) + '° dos dedos (empunhadura de verdade: ~90°)');
// (c) o cabo está do lado da palma, não atrás da mão: os nós ficam entre o pulso e o cabo.
assert.ok(gripMid.clone().dot(g.palm) > 0, 'o cabo está atrás da mão, não na palma');
// (d) a espada é filha da mão: o transform relativo não pode derivar em nenhum frame do golpe.
const rel0 = new T.Matrix4().copy(handInv).multiply(d.sword.matrixWorld);
const before = rel0.elements.slice();
let gripWorst = 0;
d.swing();
for (let i = 0; i < 26; i++) {
  step(1);
  const rel1 = new T.Matrix4().copy(B.RightHand.matrixWorld.clone().invert()).multiply(d.sword.matrixWorld);
  for (let k = 0; k < 16; k++) assert.ok(Math.abs(rel1.elements[k] - before[k]) < 1e-6, 'a espada soltou da mão no frame ' + k);
  // e o punho não abre durante o golpe
  const hi = B.RightHand.matrixWorld.clone().invert();
  for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (const k of ['2', '3']) {
    const p = B['RightHand' + f + k].getWorldPosition(new T.Vector3()).applyMatrix4(hi);
    gripWorst = Math.max(gripWorst, distToAxis(p));
  }
}
assert.ok(gripWorst < .026, 'a mão abre durante o golpe: ' + (gripWorst * 1000).toFixed(1) + ' mm');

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
assert.ok(t2 > .15, `estocada projeta a ponta apenas ${t2.toFixed(2)} m à frente`);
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
