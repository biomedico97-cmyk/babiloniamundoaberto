import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel} from '../dist/daniel.js';
import {createSocialDirector,dialogueFor} from '../dist/npc-dialogue.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const ctx=new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
globalThis.document={createElement:()=>({width:4,height:4,getContext:()=>ctx})};
const {createCity}=await import('../dist/city.js');const {createCityLife,clearSegment}=await import('../dist/city-life.js');
const load=async file=>{const b=readFileSync(new URL('../dist/assets/'+file,import.meta.url));return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};
const opts={mapped:()=>new T.MeshStandardMaterial()};
const assets={};for(const [key,file] of Object.entries({gate:'ishtar-gate-hunyuan.glb',processionalWall:'processional-wall-module.glb',adobe:'desert-adobe-house.glb',house:'egyptian-village-house.glb'})){const root=(await load('original-market/'+file)).scene,bounds=new T.Box3().setFromObject(root);assets[key]={root,bounds,size:bounds.getSize(new T.Vector3())};}
const d=createDaniel(await load('daniel.glb')),city=createCity({...opts,assets}),life=createCityLife(city,d,assets);
life.register('woman',await load('noblewoman.glb'));life.register('nobleman',await load('nobleman.glb'));
assert.ok(life.npcs.length>60);assert.equal(new Set(life.npcs.map(n=>n.profile.id)).size,life.npcs.length);
assert.ok(life.rigs===3);assert.ok(life.stats.stalls>=3);assert.ok(life.stats.doorHomes>=30);
for(const n of life.npcs){for(let i=0;i<n.route.length;i++)assert.ok(clearSegment(city,n.route[i],n.route[(i+1)%n.route.length]),'blocked route '+n.profile.id);assert.ok(dialogueFor(n.profile).text);assert.ok(clearSegment(city,n.route[n.route.length-1],n.home));}
console.log('population',life.stats,'types',new Set(life.npcs.map(n=>n.type)));
let time=0,walks=0,merchant=false,visibleMax=0;const player=V(0,0,144);
function V(x,y,z){return new T.Vector3(x,y,z);}
function tick(n,night,q){for(let i=0;i<n;i++){time+=.10;life.update(.10,time,night,player,q);if(i%10===0){visibleMax=Math.max(visibleMax,life.visibleCount);assert.ok(life.visibleCount<=(q==='high'?20:q==='low'?8:14));for(const a of life.npcs){assert.ok(city.free(a.root.position.x,a.root.position.z),'NPC crossed collision');if(a.root.visible&&a.state==='walk')walks++;if(a.root.visible&&a.profile.kind==='merchant')merchant=true;}}}}
tick(200,0,'balanced');assert.ok(visibleMax>=5&&walks>0&&merchant,'empty spawn');
const dyed=life.npcs.find(n=>n.view&&n.type==='common'&&n.tint!==0xffffff);assert.ok(dyed);const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};dyed.view.meshes[0].material.onBeforeCompile(shader);assert.ok(shader.uniforms.citizenDye&&shader.fragmentShader.includes('vCitizenCloth'));
console.log('spawn max',visibleMax,'walk sample count',walks,'visible',life.visibleCount);
player.set(0,0,24);tick(250,0,'high');assert.ok(life.visibleCount>=5);
const visible=life.npcs.find(n=>n.root.visible&&n.view);assert.ok(visible);player.copy(visible.root.position);const p=visible.root.position.clone();life.update(.1,time+=.1,0,player,'low',visible);assert.ok(visible.root.position.distanceTo(p)<.01);assert.equal(visible.state,'talk');
const social=createSocialDirector();assert.equal(social.nearest(life.npcs,player),visible);
player.set(0,0,144);tick(1400,1,'low');const retired=life.npcs.filter(n=>n.retired).length;console.log('night retired',retired,'visible',life.visibleCount);assert.ok(retired>life.npcs.length*.35);
tick(400,0,'balanced');assert.equal(life.npcs.filter(n=>n.retired).length,0);assert.ok(life.visibleCount>=3);
for(const n of life.npcs.filter(n=>n.view)){n.root.updateMatrixWorld(true);const b=new T.Box3().setFromObject(n.root,true);assert.ok(b.max.y-b.min.y>1.25&&b.max.y-b.min.y<2.05,'rig height '+n.type);}
console.log('day return, conversation, placement and quality cap passed');
