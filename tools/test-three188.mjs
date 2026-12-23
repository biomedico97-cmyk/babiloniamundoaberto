import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel} from '../dist/daniel.js';
import {createGardens} from '../dist/gardens.js';
import {createMarket} from '../dist/market.js';
import {createRoyalHall} from '../dist/royal-hall.js';
import {createPoolWater,poolStone} from '../dist/pool-water.js';
import {POOL,poolState,diveStep} from '../dist/pool-motion.js';
import {createBirdFlocks,skyState} from '../dist/world-life.js';
assert.equal(T.REVISION,'188');
assert.equal(typeof T.WebGLRenderer,'function');
// Isolate scene/rig tests from browser and pixels: real glTF buffers, fake decoded image.
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const ctx=new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
globalThis.document={createElement:()=>({width:4,height:4,getContext:()=>ctx})};
const {createOriginalMarket}=await import('../dist/original-market.js');
const {createCity}=await import('../dist/city.js');
T.TextureLoader.prototype.loadAsync=async()=>new T.Texture({width:4,height:4});
const load=async file=>{const b=readFileSync(new URL('../dist/assets/'+file,import.meta.url));return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};
const assets={};
for(const file of ['daniel.glb','babylon_winged_lion.glb',...readdirSync(new URL('../dist/assets/original-market/',import.meta.url)).filter(f=>f.endsWith('.glb')).map(f=>'original-market/'+f)]){
 const g=await load(file);const box=new T.Box3().setFromObject(g.scene);assert.ok(!box.isEmpty()&&[...box.min,...box.max].every(Number.isFinite));assets[file]=g;console.log('GLB',file,g.animations.map(a=>a.name).join(','));
}
const d=createDaniel(assets['daniel.glb']);
for(const state of ['idle','walk','run','jump','swim','wade']){
 assert.ok(d.actions[state],state);
 for(let i=0;i<45;i++){d.update(1/60,state,1,0);d.root.updateMatrixWorld(true);d.root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),state));}
}
console.log('Daniel: 6 states, 270 frames');
const opts={mapped:(_t,w,h,r,m)=>new T.MeshStandardMaterial({roughness:r??.85,metalness:m??0})};
const modelAssets={};for(const [key,file] of Object.entries({gate:'ishtar-gate-hunyuan.glb',processionalWall:'processional-wall-module.glb',adobe:'desert-adobe-house.glb',house:'egyptian-village-house.glb'})){const root=assets['original-market/'+file].scene; const bounds=new T.Box3().setFromObject(root);modelAssets[key]={root,bounds,size:bounds.getSize(new T.Vector3())};}
const marketBase=await createOriginalMarket({assetsOverride:modelAssets,skipMaterials:true});
const market=createMarket({...opts,daniel:d,original:marketBase});
const city=createCity({...opts,assets:modelAssets}),garden=await createGardens(opts),hall=createRoyalHall(opts);
assert.equal(market.npcs.length,12);
const merchant=market.npcs[0];assert.ok(merchant.talk);market.update(.05,0,0,1,merchant.root.position.clone(),'high');assert.equal(merchant.state,'talk');
market.update(.05,1,0,1,new T.Vector3(100,0,100),'high');assert.equal(merchant.state,'idle');

const citizen=market.npcs.find(n=>!n.merchant);const before=citizen.root.position.clone();market.update(.05,2,0,1,before.clone(),'high',citizen);assert.equal(citizen.state,'talk');assert.ok(citizen.root.position.distanceTo(before)<.001);
const runner=market.npcs.find(n=>n.index===5);assert.ok(market.npcs.every(n=>n.run));runner.wait=0;runner.goal=0;runner.root.position.set(0,0,0);market.update(.05,13,0,1,new T.Vector3(100,0,100),'high');assert.equal(runner.state,'run');assert.ok(runner.root.position.length()>.15);
for(let i=0;i<120;i++) market.update(1/60,i/60,0,1,new T.Vector3(0,0,24),'high');
garden.update(1,0,1);hall.update(1,0,1,new T.Vector3(0,0,-30));
city.update(1,0,new T.Vector3(0,0,144),'balanced');
const birds=createBirdFlocks(new T.Scene());for(const phase of [0,.5,1]){birds.update(10,phase);assert.ok(birds.meshes.every(m=>m.instanceMatrix.array.every(Number.isFinite)));assert.ok(Object.values(skyState(phase)).every(Number.isFinite));}
for(const w of [city,garden,hall,market]){
 w.group.updateMatrixWorld(true);let n=0;w.group.traverse(o=>{assert.ok(o.matrixWorld.elements.every(Number.isFinite));if(o.isMesh){n++;if(o.isInstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite));}});assert.ok(n>0);console.log(w.group.name,n,'meshes');
}
assert.ok(city.free(0,144));assert.ok(garden.free(0,19.7));assert.ok(market.free(0,32));
assert.ok(poolState(0,1).deep);assert.ok(!poolState(20,1).inside);assert.equal(diveStep(0,true,true,10),POOL.maxDive);assert.equal(diveStep(POOL.maxDive,false,true,10),0);
const light={direction:{value:new T.Vector3(0,1,0)},color:{value:new T.Color(0xffffff)},power:{value:1}};
const water=createPoolWater(light);
const poolMat=poolStone(new T.MeshStandardMaterial(),{value:0},light);
const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};poolMat.onBeforeCompile(shader);assert.ok(shader.vertexShader!==T.ShaderLib.standard.vertexShader);assert.ok(shader.fragmentShader!==T.ShaderLib.standard.fragmentShader);
const files=readdirSync(new URL('../dist/',import.meta.url)).filter(f=>f.endsWith('.js'));
for(const f of files){const src=readFileSync(new URL('../dist/'+f,import.meta.url),'utf8');for(const match of src.matchAll(/#include\s*<([\w]+)>/g))assert.ok(T.ShaderChunk[match[1]],f+': '+match[1]);}
console.log('Pool transitions and shader chunk references OK');
