import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {GaussianSplatRenderer,SplatMesh} from '../dist/vendor/splat/gaussian-splat-lite.module.min.js';
import {createGuardianSplatPilot} from '../dist/guardian-splats.js';
import {readFileSync} from 'node:fs';
assert.equal(T.REVISION,'188');
assert.ok(GaussianSplatRenderer.prototype instanceof T.Mesh);
assert.ok(SplatMesh.prototype instanceof T.Object3D);
const bytes=readFileSync(new URL('../dist/assets/splats/guardian.ply',import.meta.url));const end=bytes.indexOf('end_header\n')+11;
assert.ok(bytes.toString('ascii',0,end).includes('element vertex 60000'));
assert.equal(bytes.length-end,60000*17*4);
for(let i=end;i<bytes.length;i+=4)assert.ok(Number.isFinite(bytes.readFloatLE(i)));
const flush=()=>new Promise(resolve=>setTimeout(resolve,0));
const scene=new T.Scene(),group=new T.Group(),camera=new T.PerspectiveCamera();scene.add(group);
const statues=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),2);
const matrix=new T.Matrix4().makeTranslation(7,0,-16);statues.setMatrixAt(1,matrix);group.add(statues);
const button={hidden:false,setAttribute(k,v){this[k]=v}}, renderer={shadowMap:{},getContext:()=>({isContextLost:()=>false})};
let fail=false,layer,mesh;
class FakeLayer extends T.Mesh{constructor(){super();layer=this;this.activeSplats=60000;}async update(){if(fail)throw Error('sort failure');}dispose(){this.disposed=true;}}
class FakeMesh extends T.Object3D{constructor(){super();mesh=this;this.numSplats=60000;this.initialized=Promise.resolve();}dispose(){this.disposed=true;}}
const pilot=createGuardianSplatPilot({renderer,scene,camera,statues,group,button,loadLibrary:async()=>({GaussianSplatRenderer:FakeLayer,SplatMesh:FakeMesh})});
assert.ok(button.hidden);pilot.zoneChanged('palace');assert.ok(!button.hidden);
button.onclick();await flush();assert.equal(statues.count,1);assert.equal(pilot.active,true);assert.deepEqual(mesh.position.toArray(),[7,0,-16]);
button.onclick();assert.equal(statues.count,2);assert.ok(layer.disposed&&mesh.disposed);
button.onclick();await flush();layer.reportedRenderError='test';pilot.afterRender();assert.equal(statues.count,2);assert.ok(button.textContent.includes('indisponível'));
fail=true;button.onclick();await flush();assert.equal(statues.count,2);assert.ok(button.textContent.includes('indisponível'));
fail=false;button.onclick();pilot.zoneChanged('city');await flush();assert.equal(statues.count,2);assert.ok(button.hidden);
pilot.zoneChanged('palace');button.onclick();await flush();assert.equal(statues.count,1);pilot.zoneChanged('gardens');assert.equal(statues.count,2);assert.equal(pilot.active,false);
console.log('PLY 60k splats; r188 same classes; state, placement, recovery, cancellation and zone transitions OK (mocked rendering)');
