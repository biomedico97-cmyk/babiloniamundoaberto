import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel} from '../dist/daniel.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const load=async file=>{const b=readFileSync(new URL('../dist/assets/'+file,import.meta.url));return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};
const d=createDaniel(await load('daniel.glb'));
let skin;d.root.traverse(o=>{if(o.isSkinnedMesh)skin=o;});assert.equal(skin.skeleton.bones.length,50);assert.equal(skin.geometry.attributes.position.count,8475);
const byName=Object.fromEntries(skin.skeleton.bones.map(b=>[b.name.replace(/^mixamorig:?/,''),b]));
const point=n=>byName[n].getWorldPosition(new T.Vector3());
for(const state of ['idle','walk','run']){
 const a=d.actions[state],clip=a.getClip(); d.mixer.stopAllAction();a.reset().play();
 let lo=Infinity,hi=-Infinity,heightMin=Infinity,heightMax=0;
 for(let i=0;i<=32;i++){d.mixer.setTime(clip.duration*i/32);d.root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(d.root,true);if(state==='walk'||state==='run'){const side=point('LeftArm').sub(point('RightArm'));const pelvis=point('LeftUpLeg').sub(point('RightUpLeg'));assert.ok(side.x<-.22&&pelvis.x<-.07,'body must face the movement direction');}lo=Math.min(lo,b.min.y);hi=Math.max(hi,b.min.y);const h=b.max.y-b.min.y;heightMin=Math.min(heightMin,h);heightMax=Math.max(heightMax,h);}
 console.log(state,clip.duration,'sole',lo,hi,'height',heightMin,heightMax);
 assert.ok(lo>-.16&&hi<.25,'ground');assert.ok(heightMin>1.15&&heightMax<2.1);
 if(state==='walk'){assert.ok(lo>-.03&&hi<.06);assert.ok(heightMin>1.65&&heightMax<1.9);assert.ok(clip.duration>1.0&&clip.duration<1.06);assert.equal(clip.tracks.length,150);}
 if(state==='idle'){
  assert.equal(clip.duration,6);assert.ok(clip.tracks.length>=34);
  for(const tr of clip.tracks){const k=tr.getValueSize(),a=tr.values.slice(0,k),b=tr.values.slice(-k);assert.ok(a.every((x,i)=>Math.abs(x-b[i])<.001)||a.every((x,i)=>Math.abs(x+b[i])<.001),'idle seam');}
  assert.ok(lo>-.015&&hi<.015,'idle feet must stay planted');assert.ok(point('LeftFoot').distanceTo(point('RightFoot'))>.18,'idle stance should remain open');
  const hips=clip.tracks.find(t=>/Hips.position$/.test(t.name));assert.ok(hips);
  for(let k=0;k<3;k++){const values=hips.values.filter((_,i)=>i%3===k);assert.ok(Math.max(...values)-Math.min(...values)<.03,'idle should not drift');}
  const bones={};d.root.traverse(o=>{if(o.isBone)bones[o.name.replace(/^mixamorig/,'') .replace(/^:/,'')]=o;});
  for(const side of ['Left','Right']){const shoulder=bones[side+'Arm'].getWorldPosition(new T.Vector3());const hand=bones[side+'Hand'].getWorldPosition(new T.Vector3());assert.ok(shoulder.y-hand.y>.20,'hands should be down at rest');}
 }
 if(state==='run'){assert.ok(clip.duration>.5&&clip.duration<.55);assert.ok(clip.tracks.length>=34);for(const tr of clip.tracks){let k=tr.getValueSize(),a=tr.values.slice(0,k),b=tr.values.slice(-k);assert.ok(a.every((x,i)=>Math.abs(x-b[i])<1e-4)||a.every((x,i)=>Math.abs(x+b[i])<1e-4));}for(let i=0;i<=32;i++){d.mixer.setTime(clip.duration*i/32);d.root.updateMatrixWorld(true);const lk=point('LeftLeg'),rk=point('RightLeg'),lf=point('LeftFoot'),rf=point('RightFoot');assert.ok(rk.x-lk.x>.05&&rf.x-lf.x>0,'run legs must not cross');assert.ok(lk.distanceTo(rk)>.15,'run knees must stay separated');}}
}
const noble=await load('noblewoman.glb');const clip=noble.animations.find(a=>a.name==='run');assert.ok(clip&&clip.tracks.length>=23);
const mixer=new T.AnimationMixer(noble.scene);mixer.clipAction(clip).play();let low=Infinity,high=-Infinity;
for(let i=0;i<=32;i++){mixer.setTime(clip.duration*i/32);noble.scene.updateMatrixWorld(true);const box=new T.Box3().setFromObject(noble.scene,true);low=Math.min(low,box.min.y);high=Math.max(high,box.min.y);assert.ok(box.max.y-box.min.y>1.2&&box.max.y-box.min.y<2.1);}
console.log('Noble run sole',low,high);assert.ok(low>-.12&&high<.30);
