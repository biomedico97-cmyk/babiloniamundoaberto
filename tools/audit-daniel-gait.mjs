import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel,gaitRate} from '../dist/daniel.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const b=readFileSync(new URL('../dist/assets/daniel.glb',import.meta.url));
const d=createDaniel(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),''));
const bones={};d.root.traverse(o=>{if(o.isBone)bones[o.name.replace(/^mixamorig:?/,'')]=o;});
const p=n=>bones[n].getWorldPosition(new T.Vector3());
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
for(const [name, speed, old] of [['walk',1.35,.96],['run',4.2,.86],['wade',1.05,.75]]){
 const a=d.actions[name],dur=a.getClip().duration;d.mixer.stopAllAction();a.reset().play();
 const points=[];for(let i=0;i<120;i++){d.mixer.setTime(dur*i/120);d.root.updateMatrixWorld(true);points.push(['LeftFoot','RightFoot'].map(n=>p(n).toArray()));}
 const support=[];
 for(let s=0;s<2;s++){
  const rows=points.map(v=>v[s]);let ymin=Math.min(...rows.map(v=>v[1])),ymax=Math.max(...rows.map(v=>v[1]));
  const vels=rows.map((p,i)=>[(rows[(i+1)%120][2]-p[2])*120/dur,p[1]]);
  support.push(median(vels.filter(v=>v[1]<ymin+(ymax-ymin)*.36&&v[0]>0).map(v=>v[0])));
 }
 const estimate=(support[0]+support[1])/2,rate=gaitRate(name,1/60,speed/60,0);
 const before=Math.abs(estimate*old-speed),after=Math.abs(estimate*rate-speed);
 console.log(name,'support m/s',estimate.toFixed(3),'rate',rate.toFixed(3),'median support speed mismatch m/s',before.toFixed(3),'->',after.toFixed(3));
 assert.ok(after<before+.002);
}
assert.ok(gaitRate('run',.05,.1,0)<gaitRate('run',.05,.21,0));
assert.equal(gaitRate('idle',.05,0,0),1);
assert.equal(gaitRate('run',0,0,0),1);
// Check live transitions in a fresh rig (all actions driven by the game API).
const live=createDaniel(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),''));
const dt=1/60;
for(let i=0;i<40;i++)live.update(dt,'walk',0,-1.35*dt);
let phase=live.actions.walk.time/live.actions.walk.getClip().duration;
live.update(dt,'run',0,-4.2*dt);
const expected=(phase+dt*gaitRate('run',dt,0,-4.2*dt)/live.actions.run.getClip().duration)%1;
assert.ok(Math.abs(live.actions.run.time/live.actions.run.getClip().duration-expected)<1e-5);
for(const [state,speed] of [['run',4.2],['wade',1.05],['swim',1.32],['jump',0],['idle',0],['walk',1.35],['idle',0]]){
 for(let i=0;i<90;i++){live.update(dt,state,0,-speed*dt);live.root.updateMatrixWorld(true);live.root.traverse(o=>{if(o.isBone)assert.ok(o.matrixWorld.elements.every(Number.isFinite));});}
 assert.ok(live.actions[state].getEffectiveWeight()>.99);
}
console.log('Phase continuity and walk/run/wade/swim/jump/idle transitions passed');
