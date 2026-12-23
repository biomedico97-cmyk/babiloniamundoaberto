import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createNoblewoman} from '../dist/noblewoman.js';
import {noblemanProfile} from '../dist/npc-dialogue.js';
import {createRoyalHall,palaceGround,HALL_FLOOR} from '../dist/royal-hall.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const b=readFileSync(new URL('../dist/assets/nobleman.glb',import.meta.url));
const g=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
const hall=createRoyalHall({mapped:()=>new T.MeshStandardMaterial()});
const clear=(x,z)=>!hall.colliders.some(([a,b,c,d])=>x>a-.3&&x<b+.3&&z>c-.3&&z<d+.3);
const npc=createNoblewoman(g,(x,z)=>palaceGround(x,z,HALL_FLOOR),clear,{route:[[0,-28],[0,-32.3]],gestures:false,profile:noblemanProfile});
assert.equal(npc.profile.name,'Bel-Usur');assert.equal(npc.meshes[0].skeleton.bones.length,118);
assert.ok(g.animations.every(a=>a.duration>0));
let minY=Infinity,maxY=-Infinity,minHeight=Infinity,maxHeight=-Infinity,states=new Set(),minZ=Infinity,maxZ=-Infinity;
for(let i=0;i<700;i++){
 npc.update(.05,new T.Vector3(20,0,20));npc.root.updateMatrixWorld(true);
 assert.ok(clear(npc.root.position.x,npc.root.position.z));states.add(npc.state);
 minZ=Math.min(minZ,npc.root.position.z);maxZ=Math.max(maxZ,npc.root.position.z);
 if(i%7===0){const box=new T.Box3().setFromObject(npc.root,true);minY=Math.min(minY,box.min.y);maxY=Math.max(maxY,box.min.y);minHeight=Math.min(minHeight,box.max.y-box.min.y);maxHeight=Math.max(maxHeight,box.max.y-box.min.y);assert.ok(npc.meshes[0].skeleton.bones.every(o=>o.matrixWorld.elements.every(Number.isFinite)));}
}
console.log('floor',minY,maxY,'hall',HALL_FLOOR,'height',minHeight,maxHeight,'route',minZ,maxZ,'states',states);
assert.ok(minY>HALL_FLOOR-.12&&maxY<HALL_FLOOR+.12);
assert.ok(minHeight>1.5&&maxHeight<2.1);assert.ok(minZ<-32.1&&maxZ>-28.2);assert.ok(states.has('walk')&&states.has('idle'));
const p=npc.root.position.clone();for(let i=0;i<20;i++)npc.update(.05,p,'low',true);
assert.ok(npc.root.position.distanceTo(p)<.001);assert.equal(npc.state,'idle');
console.log('Nobleman: 118 joints; both clips; patrol, floor and interaction passed.');
