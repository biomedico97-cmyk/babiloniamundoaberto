import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel} from '../dist/daniel.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const b=readFileSync(new URL('../dist/assets/daniel.glb',import.meta.url));
const d=createDaniel(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),''));
const bones={};d.root.traverse(o=>{if(o.isBone)bones[o.name.replace(/^mixamorig:?/,'')]=o;});
const point=n=>bones[n].getWorldPosition(new T.Vector3());
const jump=d.actions.jump;d.mixer.stopAllAction();jump.reset().play();
let max=0;
for(let i=0;i<=160;i++){
 d.mixer.setTime(jump.getClip().duration*i/160);d.root.updateMatrixWorld(true);
 const bend=point('RightHandMiddle1').sub(point('RightHand')).angleTo(point('RightHand').sub(point('RightForeArm')))*180/Math.PI;
 max=Math.max(max,bend);assert.ok(bend<28,'right wrist flexion');
 for(const bn of Object.values(bones))assert.ok(bn.matrixWorld.elements.every(Number.isFinite));
}
console.log('Sampled 161 jump poses; max wrist flexion',max.toFixed(2),'degrees');
