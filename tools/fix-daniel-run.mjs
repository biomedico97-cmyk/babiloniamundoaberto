// Fix Daniel's run animation leg adduction so knees and feet stay separated laterally.
// Usage: node tools/fix-daniel-run.mjs [glbPath]
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import { GLTFLoader } from '../dist/vendor/loaders/GLTFLoader.js';
import { createDaniel } from '../dist/daniel.js';

globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });

const glbPath = process.argv[2] || 'dist/assets/daniel.glb';
const buf = readFileSync(glbPath);
const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
const jsonLen = view.getUint32(12, true);
const jsonStart = 20;
const doc = JSON.parse(buf.subarray(jsonStart, jsonStart + jsonLen).toString('utf8'));
const binStart = jsonStart + jsonLen + 8;
const binLen = view.getUint32(jsonStart + jsonLen, true);
let blob = Buffer.from(buf.subarray(binStart, binStart + binLen));

const gltf = await new GLTFLoader().parseAsync(
  buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  ''
);
const d = createDaniel(gltf);
const bones = {};
d.root.traverse(o => {
  if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o;
});

const runAnim = doc.animations.find(a => a.name === 'run');
if (!runAnim) throw new Error('Run animation not found in GLB');

const nodeByShort = {};
doc.nodes.forEach((n, idx) => {
  if (n.name) nodeByShort[n.name.replace(/^mixamorig:?/, '')] = idx;
});

const readAccessor = accIdx => {
  const acc = doc.accessors[accIdx];
  const bv = doc.bufferViews[acc.bufferView];
  const offset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const comp = acc.type === 'VEC4' ? 4 : acc.type === 'VEC3' ? 3 : 1;
  return new Float32Array(
    blob.buffer,
    blob.byteOffset + offset,
    acc.count * comp
  );
};

const channelFor = boneName => {
  const nodeIdx = nodeByShort[boneName];
  return runAnim.channels.find(
    c => c.target.node === nodeIdx && c.target.path === 'rotation'
  );
};

const leftCh = channelFor('LeftUpLeg');
const rightCh = channelFor('RightUpLeg');
if (!leftCh || !rightCh) throw new Error('UpLeg channels not found');

const times = readAccessor(runAnim.samplers[leftCh.sampler].input);
const abductRad = 11 * Math.PI / 180;

const edited = {
  LeftUpLeg: new Float32Array(times.length * 4),
  RightUpLeg: new Float32Array(times.length * 4),
};

d.mixer.stopAllAction();
d.actions.run.reset().play();

for (let f = 0; f < times.length; f++) {
  d.mixer.setTime(times[f]);
  d.root.updateMatrixWorld(true);
  for (const [name, ang] of [['LeftUpLeg', -abductRad], ['RightUpLeg', abductRad]]) {
    const bone = bones[name];
    const parentQuat = new T.Quaternion();
    bone.parent.getWorldQuaternion(parentQuat);
    const worldQuat = new T.Quaternion();
    bone.getWorldQuaternion(worldQuat);
    const abduct = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), ang);
    const newWorld = abduct.multiply(worldQuat);
    const local = parentQuat.invert().multiply(newWorld).normalize();
    const out = edited[name];
    const base = f * 4;
    out[base] = local.x;
    out[base + 1] = local.y;
    out[base + 2] = local.z;
    out[base + 3] = local.w;
    if (f > 0) {
      const prevBase = (f - 1) * 4;
      const dot =
        out[base] * out[prevBase] +
        out[base + 1] * out[prevBase + 1] +
        out[base + 2] * out[prevBase + 2] +
        out[base + 3] * out[prevBase + 3];
      if (dot < 0) {
        out[base] = -out[base];
        out[base + 1] = -out[base + 1];
        out[base + 2] = -out[base + 2];
        out[base + 3] = -out[base + 3];
      }
    }
  }
}

// Enforce exact loop seam between first and last frame
for (const name of ['LeftUpLeg', 'RightUpLeg']) {
  const out = edited[name];
  const last = (times.length - 1) * 4;
  const prev = (times.length - 2) * 4;
  const dot =
    out[0] * out[prev] +
    out[1] * out[prev + 1] +
    out[2] * out[prev + 2] +
    out[3] * out[prev + 3];
  const sign = dot < 0 ? -1 : 1;
  out[last] = out[0] * sign;
  out[last + 1] = out[1] * sign;
  out[last + 2] = out[2] * sign;
  out[last + 3] = out[3] * sign;
}

const appendVec4 = arr => {
  const pad = (4 - (blob.length % 4)) % 4;
  if (pad) blob = Buffer.concat([blob, Buffer.alloc(pad)]);
  const rawBytes = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  const bvIdx = doc.bufferViews.length;
  doc.bufferViews.push({
    buffer: 0,
    byteOffset: blob.length,
    byteLength: rawBytes.length,
  });
  blob = Buffer.concat([blob, rawBytes]);
  const accIdx = doc.accessors.length;
  doc.accessors.push({
    bufferView: bvIdx,
    componentType: 5126,
    count: times.length,
    type: 'VEC4',
  });
  return accIdx;
};

runAnim.samplers[leftCh.sampler].output = appendVec4(edited.LeftUpLeg);
runAnim.samplers[rightCh.sampler].output = appendVec4(edited.RightUpLeg);

const binPad = (4 - (blob.length % 4)) % 4;
if (binPad) blob = Buffer.concat([blob, Buffer.alloc(binPad)]);
doc.buffers[0].byteLength = blob.length;

let jsonBuf = Buffer.from(JSON.stringify(doc), 'utf8');
const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.from(' '.repeat(jsonPad), 'utf8')]);

const totalLen = 12 + 8 + jsonBuf.length + 8 + blob.length;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(totalLen, 8);

const jsonChunkHdr = Buffer.alloc(8);
jsonChunkHdr.writeUInt32LE(jsonBuf.length, 0);
jsonChunkHdr.writeUInt32LE(0x4e4f534a, 4);

const binChunkHdr = Buffer.alloc(8);
binChunkHdr.writeUInt32LE(blob.length, 0);
binChunkHdr.writeUInt32LE(0x004e4942, 4);

writeFileSync(glbPath, Buffer.concat([header, jsonChunkHdr, jsonBuf, binChunkHdr, blob]));
console.log('Updated', glbPath, 'run frames:', times.length);
