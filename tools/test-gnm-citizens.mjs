import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {clone} from '../dist/vendor/utils/SkeletonUtils.js';
import {attachCitizenSurfaces} from '../dist/citizen-surfaces.js';
import {citizens,citizenFor,marketCitizen,ageProfile} from '../dist/citizens.js';
const load=async f=>{const b=readFileSync(new URL('../dist/assets/'+f,import.meta.url));return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')};
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const ctx=new Proxy({}, {get:(_,k)=>k==='createImageData'||k==='getImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
globalThis.document={createElement:()=>({width:4,height:4,getContext:()=>ctx})};
const rows=[];let maxTriangles=0;
const surfaces={albedo:new T.Texture(),normal:new T.Texture(),orm:new T.Texture()};
for(const name of ['albedo','normal','orm']){const f=readFileSync(new URL('../dist/assets/citizens/citizen-'+name+'.webp',import.meta.url));assert.equal(f.toString('ascii',8,12),'WEBP');assert.ok(f.length>1000);}

for(const c of citizens){
 const g=attachCitizenSurfaces(await load('citizens/'+c.id+'.glb'),surfaces);rows.push({c,gltf:g});const mesh=g.scene.getObjectByProperty('isSkinnedMesh',true);
 assert.equal(mesh.skeleton.bones.length,64);assert.ok(mesh.geometry.index.count/3<18000);maxTriangles=Math.max(maxTriangles,mesh.geometry.index.count/3);
 assert.ok(mesh.geometry.attributes.color);
 const uv=mesh.geometry.attributes.uv;
 assert.equal(uv.count,mesh.geometry.attributes.position.count);
 assert.ok(uv.array.every(n=>Number.isFinite(n)&&n>=0&&n<=1));
 assert.equal(mesh.material.map,surfaces.albedo);assert.equal(mesh.material.normalMap,surfaces.normal);assert.equal(mesh.material.roughnessMap,surfaces.orm);
 const sw=mesh.geometry.attributes.skinWeight;
 for(let i=0;i<sw.count;i++){assert.ok(Math.abs(sw.getX(i)+sw.getY(i)+sw.getZ(i)+sw.getW(i)-1)<.0002);}
assert.equal(g.animations.length,6);
 const mix=new T.AnimationMixer(g.scene);
 const idle=mix.clipAction(g.animations.find(a=>a.name==='idle'));idle.play();mix.update(0);g.scene.updateMatrixWorld(true);
 const base=new T.Box3().setFromObject(g.scene,true);const height=base.max.y-base.min.y;
 assert.ok(height>c.height*.88&&height<c.height*1.11,c.id+' height '+height);
 for(const a of g.animations){mix.stopAllAction();mix.clipAction(a).reset().play();for(let i=0;i<7;i++){mix.update(a.duration/7);g.scene.updateMatrixWorld(true);const b=new T.Box3().setFromObject(g.scene,true);assert.ok(Number.isFinite(b.min.y)&&b.min.y>-.09&&b.min.y<.20,c.id+' '+a.name+' floor '+b.min.y);assert.ok(b.max.y-b.min.y>height*.75,c.id+' collapsed');}}
 mix.stopAllAction();
 console.log(c.id,c.age,'height',height.toFixed(2),'tris',mesh.geometry.index.count/3);
}
assert.equal(new Set(citizens.map(c=>c.id)).size,12);assert.equal(new Set(citizens.map(c=>c.age)).size,4);
const {createDaniel}=await import('../dist/daniel.js');const {createCity}=await import('../dist/city.js');const {createCityLife}=await import('../dist/city-life.js');const {createMarket}=await import('../dist/market.js');
const d=createDaniel(await load('daniel.glb'));const city=createCity({mapped:()=>new T.MeshStandardMaterial()});const life=createCityLife(city,d);
for(const {c,gltf} of rows)life.register(c.id,gltf,c);
assert.ok(life.rigs===13);
const player=new T.Vector3(0,0,144);let types=new Set();
for(let i=0;i<150;i++){life.update(.06,i*.06,0,player,'balanced');for(const n of life.npcs)if(n.view){assert.ok(n.view.rig.originalCitizen);types.add(n.citizen.id);assert.ok(city.free(n.root.position.x,n.root.position.z));}}
assert.ok(types.size>=6);console.log('city',life.visibleCount,'different models nearby',types.size);
const market=createMarket({mapped:()=>new T.MeshStandardMaterial(),daniel:d});market.registerCitizens(rows);assert.equal(market.npcs.length,12);
assert.equal(new Set(market.npcs.map(n=>n.citizen.id)).size,12);
for(let i=0;i<120;i++)market.update(.06,i*.06,0,0,new T.Vector3(0,0,10),'high');
const n=market.npcs[7];assert.equal(n.citizen.age,'child');market.update(.06,9,0,0,n.root.position,'high',n);
for(const n of market.npcs)assert.equal(n.root.getObjectByProperty('isSkinnedMesh',true).material.normalMap,surfaces.normal);
console.log('market: 12 unique clothed citizen models, commerce retained; max triangles',maxTriangles);
