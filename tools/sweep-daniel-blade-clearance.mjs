// Varre a inclinacao (tilt) da espada em volta dos eixos x/z do frame da palma e mede
// a menor distancia da lamina ao corpo (excluindo a zona do cabo = mao), a altura da
// ponta e o angulo lamina x antebraco, em parado/guarda/golpe0/golpe2.
//   node tools/sweep-daniel-blade-clearance.mjs
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/loaders/GLTFLoader.js';
import {createDaniel} from '../dist/daniel.js';

globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:4,height:4,close(){}});

const glb=readFileSync(new URL('../dist/assets/daniel.glb',import.meta.url));
const d=createDaniel(await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),''));
const B={};d.root.traverse(o=>{if(o.isBone)B[o.name.replace(/^mixamorig:?/,'')]=o;});
let skin;d.root.traverse(o=>{if(o.isSkinnedMesh)skin=o;});
const sword=d.sword,q0=sword.quaternion.clone(),v=new T.Vector3();
const frame=d.grip;
const X=new T.Vector3().copy(frame.x),Z=new T.Vector3().copy(frame.z);

const seg=new T.Vector3(),base=new T.Vector3(),tip=new T.Vector3(),h0=new T.Vector3(),h1=new T.Vector3(),tmp=new T.Vector3();
function pointSeg(p,a,b){
  seg.subVectors(b,a);const t=T.MathUtils.clamp(tmp.subVectors(p,a).dot(seg)/seg.lengthSq(),0,1);
  return p.distanceTo(tmp.copy(a).addScaledVector(seg,t));
}
function minBodyDist(){
  skin.skeleton.update();
  const pos=skin.geometry.attributes.position;let mn=1e9;
  for(let i=0;i<pos.count;i++){
    skin.getVertexPosition(i,v);v.applyMatrix4(skin.matrixWorld);
    if(pointSeg(v,h0,h1)<.10)continue; // zona do cabo = mao; nao conta como corpo atravessado
    const dd=pointSeg(v,base,tip);if(dd<mn)mn=dd;
  }
  return mn;
}
const fa=new T.Vector3();
function run(guard,variant,extra,axis,tiltDeg){
  sword.quaternion.copy(q0);
  if(axis)sword.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axis,tiltDeg*Math.PI/180));
  d.setGuard(guard);
  for(let i=0;i<30;i++)d.update(1/60,'idle',0,0);
  if(variant!==null)d.swing(variant);
  for(let i=0;i<extra;i++)d.update(1/60,'idle',0,0);
  d.root.updateMatrixWorld(true);
  sword.localToWorld(base.set(0,sword.userData.grip,0));
  sword.localToWorld(tip.set(0,sword.userData.length,0));
  h0.copy(sword.position);
  sword.localToWorld(h1.set(0,sword.userData.grip,0));
  const md=minBodyDist();
  fa.subVectors(B.RightHand.getWorldPosition(new T.Vector3()),B.RightForeArm.getWorldPosition(new T.Vector3())).normalize();
  const blade=tip.clone().sub(base).normalize();
  const ang=Math.acos(T.MathUtils.clamp(blade.dot(fa),-1,1))*180/Math.PI;
  return {md,tipY:tip.y,ang,dir:[blade.x,blade.y,blade.z].map(n=>+n.toFixed(2))};
}
const poses=[['parado',false,null,40],['guarda',true,null,60],['golpe0',true,0,8],['golpe2',true,2,6]];
const configs=[[null,0],['x',10],['x',-10],['x',20],['x',-20],['x',30],['x',-30],['x',40],['z',10],['z',-10],['z',20],['z',-20],['z',30],['z',-30],['z',40]];
for(const [ax,deg] of configs){
  const axis=ax==='x'?X:ax==='z'?Z:null;
  const r=poses.map(([t,g,vr,ex])=>[t,run(g,vr,ex,axis,deg)]);
  const worst=Math.min(...r.map(x=>x[1].md));
  const label=ax?(ax+(deg>=0?'+':'')+deg):'base';
  console.log(label.padEnd(6),r.map(([t,x])=>`${t}:${(x.md*1000).toFixed(0)}mm`).join(' '),
    `tipYmin:${Math.min(...r.map(x=>x[1].tipY)).toFixed(2)}`,
    `angParado:${r[0][1].ang.toFixed(0)}°`,`PIOR:${(worst*1000).toFixed(0)}mm`,
    `dirParado:[${r[0][1].dir.join(',')}]`);
}
