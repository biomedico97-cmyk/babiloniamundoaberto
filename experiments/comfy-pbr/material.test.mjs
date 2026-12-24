import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {loadComfyMaterial} from './material.mjs';
test('loads five maps with correct color spaces', async () => {
 const paths=[];
 const material=await loadComfyMaterial('/textures/',{loadAsync:async path=>{paths.push(path);return new THREE.Texture();}});
 assert.deepEqual(paths,['basecolor','normal','height','roughness','ao'].map(n=>'/textures/'+n+'.png'));
 assert.equal(material.map.colorSpace,THREE.SRGBColorSpace);
 for(const t of [material.normalMap,material.bumpMap,material.roughnessMap,material.aoMap]){
 assert.equal(t.colorSpace,THREE.NoColorSpace);
 assert.equal(t.wrapS,THREE.RepeatWrapping);
 }
 material.dispose();
});
test('missing map rejects and disposes successful textures',async()=>{
 let disposed=0;
 await assert.rejects(loadComfyMaterial('/textures',{loadAsync:async path=>{
 if(path.endsWith('/normal.png'))throw new Error('missing');
 const t=new THREE.Texture();t.addEventListener('dispose',()=>disposed++);return t;
 }}),/Missing PBR maps: normal/);
 assert.equal(disposed,4);
});
