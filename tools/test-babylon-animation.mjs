import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel} from '../dist/daniel.js';
import {createBabylonClips,inspectHumanoid} from '../dist/babylon-animation.js';
import {createNoblewoman} from '../dist/noblewoman.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
async function load(file){const b=readFileSync(new URL('../dist/assets/'+file,import.meta.url));return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');}
const noble=await load('noblewoman.glb'),daniel=createDaniel(await load('daniel.glb'));
const sources=[[noble.scene,noble.animations.find(a=>a.name==='idle')],[daniel.root.children[0],daniel.actions.idle.getClip()]];
for(const [model,idle] of sources){
 const rig=inspectHumanoid(model);assert.ok(rig.supported);
 const before=rig.bones.map(b=>b.quaternion.toArray());
 const clips=createBabylonClips(model,idle);assert.equal(Object.keys(clips).length,5);
 assert.deepEqual(rig.bones.map(b=>b.quaternion.toArray()),before);
 const mixer=new T.AnimationMixer(model);
 for(const [name,clip] of Object.entries(clips)){
  assert.ok(clip.tracks.length>=23);
  for(const tr of clip.tracks){
   assert.ok([...tr.values].every(Number.isFinite));const size=tr.getValueSize();
   const a=tr.values.slice(0,size),b=tr.values.slice(-size);assert.ok(a.every((x,i)=>Math.abs(x-b[i])<1e-5),name+' seam');
  }
  const action=mixer.clipAction(clip);action.play();mixer.setTime(0);model.updateMatrixWorld(true);
  const start=rig.righthand.getWorldPosition(new T.Vector3()),leftFoot=rig.leftfoot.getWorldPosition(new T.Vector3());
  let displacement=0;
  for(let i=1;i<40;i++){
   mixer.setTime(i/40*clip.duration);model.updateMatrixWorld(true);
   displacement=Math.max(displacement,rig.righthand.getWorldPosition(new T.Vector3()).distanceTo(start));
   assert.ok(rig.leftfoot.getWorldPosition(new T.Vector3()).distanceTo(leftFoot)<.005);
   assert.ok(rig.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)));
  }
  if(name!=='look')assert.ok(displacement>.02,name+' arm motion');
  action.stop();
  console.log(rig.bones.length,name,'duration',clip.duration,'max hand motion',displacement.toFixed(3));
 }
}
const npc=createNoblewoman(await load('noblewoman.glb'),()=>1.12,()=>true);const p=npc.root.position.clone();
npc.update(.05,p);assert.equal(npc.state,'greet');
for(let i=0;i<70;i++)npc.update(.05,p);
assert.equal(npc.state,'idle');npc.update(.05,new T.Vector3(20,0,20));npc.update(.05,npc.root.position.clone());assert.equal(npc.state,'greet');
console.log('Greeting triggers once per approach and resets on departure');
npc.update(.05,p,'high',true);assert.equal(npc.state,'talk');
