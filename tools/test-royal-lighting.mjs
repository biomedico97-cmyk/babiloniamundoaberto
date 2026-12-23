import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {createRoyalHall} from '../dist/royal-hall.js';
import {contactField,createHallLighting,HALL_BOUNDS,hallShaftGLSL} from '../dist/royal-lighting.js';
const contact=contactField([[-1,1,-31,-29]],256);
const {x0,x1,z0,z1}=HALL_BOUNDS;
function at(x,z) {return contact.image.data[Math.floor((z-z0)/(z1-z0)*256)*256+Math.floor((x-x0)/(x1-x0)*256)];}
assert.ok(at(0,-30)<120);assert.ok(at(1.25,-30)>at(0,-30));assert.ok(at(3,-30)>245);
const source=new T.MeshStandardMaterial(),lighting=createHallLighting(),m=lighting.material(source);
assert.notEqual(m,source);assert.equal(lighting.material(source),m);assert.notEqual(m.customProgramCacheKey(),source.customProgramCacheKey());
lighting.finish([[-1,1,-31,-29]]);
const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
m.onBeforeCompile(shader);assert.equal(shader.uniforms.hallContact.value.image.data.length,65536);
assert.match(shader.vertexShader,/instanceMatrix\*hallWorld/);assert.match(shader.fragmentShader,/material\.diffuseContribution/);
assert.match(T.ShaderChunk.lights_physical_fragment,/material\.diffuseContribution/);
assert.match(T.ShaderChunk.common,/transformNormalByInverseViewMatrix/);
assert.match(hallShaftGLSL,/apertureY\*apertureZ/);
const room=createRoyalHall({mapped:()=>source});
for(const n of [0,.5,1]){room.update(3,n,n,new T.Vector3(0,0,-30));assert.equal(room.interiorLighting.day.value,1-n);}
let torches=0,lights=0,interiorMeshes=0,exteriorMeshes=0;
room.group.traverse(o=>{if(o.name==='Fogo volumétrico')torches++;if(o.isPointLight){lights++;assert.ok(o.intensity>0&&Number.isFinite(o.intensity));}if(o.isInstancedMesh){if(o.material.customProgramCacheKey()==='royal-interior-v25')interiorMeshes++;else exteriorMeshes++;}});
assert.equal(torches,4);assert.equal(lights,6);assert.ok(interiorMeshes>0&&exteriorMeshes>0);
console.log('Royal hall: contact falloff, 64 KiB field, isolated materials, shader injection, day/night, 4 torches, 6 local lights OK');
