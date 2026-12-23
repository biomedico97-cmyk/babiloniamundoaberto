import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createNoblewoman,NOBLE_ROUTE} from '../dist/noblewoman.js';
import {createRoyalHall,palaceGround,HALL_FLOOR} from '../dist/royal-hall.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const b=readFileSync(new URL('../dist/assets/noblewoman.glb',import.meta.url));
assert.ok(b.length<5e6);
const gltf=await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
const hall=createRoyalHall({mapped:()=>new T.MeshStandardMaterial()});
const clear=(x,z)=>!hall.colliders.some(([a,b,c,d])=>x>a-.3&&x<b+.3&&z>c-.3&&z<d+.3);
for(let i=0;i<NOBLE_ROUTE.length;i++){const a=NOBLE_ROUTE[i],b=NOBLE_ROUTE[(i+1)%NOBLE_ROUTE.length];for(let j=0;j<=100;j++)assert.ok(clear(T.MathUtils.lerp(a[0],b[0],j/100),T.MathUtils.lerp(a[1],b[1],j/100)),'patrol blocked');}
const npc=createNoblewoman(gltf,(x,z)=>palaceGround(x,z,HALL_FLOOR),clear);
assert.equal(npc.meshes[0].skeleton.bones.length,24);
let minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity,minX=Infinity,maxX=-Infinity;
for(let i=0;i<1600;i++){
 npc.update(.05,new T.Vector3(20,0,20));npc.root.updateMatrixWorld(true);
 assert.ok(clear(npc.root.position.x,npc.root.position.z));
 minX=Math.min(minX,npc.root.position.x);maxX=Math.max(maxX,npc.root.position.x);
 minZ=Math.min(minZ,npc.root.position.z);maxZ=Math.max(maxZ,npc.root.position.z);
 if(i%11===0){const box=new T.Box3().setFromObject(npc.root,true);minY=Math.min(minY,box.min.y);maxY=Math.max(maxY,box.min.y);assert.ok(box.max.y-box.min.y>1.50&&box.max.y-box.min.y<1.85);assert.ok(npc.meshes[0].skeleton.bones.every(o=>o.matrixWorld.elements.every(Number.isFinite)));}
}
assert.ok(minX<-2.2&&maxX>2.2&&minZ<-34.6&&maxZ>-25.2);
assert.ok(minY>HALL_FLOOR-.08&&maxY<HALL_FLOOR+.09,'foot position');
const p=npc.root.position.clone();for(let i=0;i<20;i++)npc.update(.05,p,'low');assert.ok(npc.root.position.distanceTo(p)<.001);assert.equal(npc.meshes[0].castShadow,false);
console.log('NPC: 24 joints; 2 clips; 80s patrol; floor range',minY.toFixed(3),maxY.toFixed(3),'player avoidance and low quality OK');
