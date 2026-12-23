// CPU-export posed geometry for offline visual QA, not shipped to browser.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel} from '../dist/daniel.js';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});
const b=readFileSync(new URL('../dist/assets/daniel.glb',import.meta.url));const d=createDaniel(await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),''));
const dir=process.argv[2];mkdirSync(dir,{recursive:true});
for(const [name,phase] of [['idle',0],['walk',0],['walk',.25],['walk',.5],['walk',.75],['run',.25],['jump',.5],['swim',.4]]){
 const action=d.actions[name];d.mixer.stopAllAction();action.reset().play();d.mixer.setTime(action.getClip().duration*phase);d.root.updateMatrixWorld(true);
 let mesh;d.root.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});const p=mesh.geometry.attributes.position,ind=mesh.geometry.index;
 const lines=[],v=new T.Vector3();for(let i=0;i<p.count;i++){mesh.getVertexPosition(i,v);mesh.localToWorld(v);lines.push('v '+v.x+' '+(-v.z)+' '+v.y);}
 for(let i=0;i<ind.count;i+=3)lines.push('f '+(ind.getX(i)+1)+' '+(ind.getX(i+1)+1)+' '+(ind.getX(i+2)+1));
 writeFileSync(dir+'/'+name+'-'+phase+'.obj',lines.join('\n'));
}
