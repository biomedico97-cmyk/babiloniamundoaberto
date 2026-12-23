import * as T from './vendor/three.module.js';
import {clone} from './vendor/utils/SkeletonUtils.js';

// Babylon Animation Engine v1: standing gestures, generated once as reusable
// skeletal AnimationClips from an existing relaxed humanoid pose. No external service.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const normalized=s=>s.toLowerCase().replace(/^mixamorig[:_]?/,'').replace(/[^a-z0-9]/g,'');
const SPECS={greet:2.8,talk:3.6,pray:5.0,look:4.0,carry:4.0};
export function inspectHumanoid(model){
 const bones=[];model.traverse(o=>{if(o.isBone)bones.push(o);});
 const by=new Map(bones.map(b=>[normalized(b.name),b]));
 const get=(...keys)=>keys.map(k=>by.get(k)).find(Boolean);
 const rig={bones,hips:get('hips','pelvis'),head:get('head'),neck:get('neck'),
  spine:get('spine02')&&get('spine01')?get('spine'):get('spine2','spine1','spine','chest')};
 for(const s of ['left','right'])for(const k of ['arm','forearm','hand','shoulder','upleg','leg','foot','toebase'])
  rig[s+k]=get(s+k);
 const required=['hips','head','spine','leftarm','leftforearm','lefthand','rightarm','rightforearm','righthand'];
 const missing=required.filter(k=>!rig[k]);return {...rig,missing,supported:missing.length===0};
}
function aim(root,b,c,direction,amount){
 if(amount<.00001)return;
 root.updateMatrixWorld(true);
 const from=c.getWorldPosition(V()).sub(b.getWorldPosition(V())).normalize();
 const goal=from.clone().lerp(direction.clone().normalize(),amount).normalize();
 const delta=new T.Quaternion().setFromUnitVectors(from,goal);
 const parent=b.parent.getWorldQuaternion(new T.Quaternion()).invert();
 b.quaternion.copy(parent.multiply(delta.multiply(b.getWorldQuaternion(new T.Quaternion())))).normalize();
}
function nudge(root,b,axis,radians){
 if(!b||Math.abs(radians)<1e-8)return;
 root.updateMatrixWorld(true);
 const delta=new T.Quaternion().setFromAxisAngle(axis,radians);
 b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(delta.multiply(b.getWorldQuaternion(new T.Quaternion())))).normalize();
}
export function createBabylonClips(source,idleClip,requested=Object.keys(SPECS)){
 if(!idleClip)throw new Error('É necessária uma pose de repouso');
 const model=clone(source),rig=inspectHumanoid(model);
 if(!rig.supported)throw new Error('Rig incompatível: '+rig.missing.join(', '));
 const mixer=new T.AnimationMixer(model);mixer.clipAction(idleClip).play();mixer.update(0);model.updateMatrixWorld(true);
 const {bones}=rig,neutral=bones.map(b=>({q:b.quaternion.clone(),p:b.position.clone()}));
 const up=V(0,1,0);
 const side=rig.leftarm.getWorldPosition(V()).sub(rig.rightarm.getWorldPosition(V()));side.y=0;side.normalize();
 if(side.lengthSq()<.5)throw new Error('Eixo dos ombros indefinido');
 const forward=side.clone().cross(up).normalize();
 const vector=(l,y,f)=>side.clone().multiplyScalar(l).addScaledVector(up,y).addScaledVector(forward,f);
 const out={};
 for(const name of requested){
  const duration=SPECS[name];if(!duration)throw new Error('Movimento desconhecido: '+name);
  const n=Math.round(duration*20),times=[],values=bones.map(()=>[]),hipPositions=[];
  for(let i=0;i<=n;i++){
   const t=duration*i/n,u=i/n,w=i===0||i===n?0:Math.sin(Math.PI*u)**2,phase=u*Math.PI*2;
   times.push(t);bones.forEach((b,j)=>{b.quaternion.copy(neutral[j].q);b.position.copy(neutral[j].p);});
   // Shared low amplitude torso/head cues; no changes to support legs.
   nudge(model,rig.spine,side,.035*w*Math.sin(phase));
   nudge(model,rig.head,up,(name==='look'?.33:.07)*w*Math.sin(phase));
   nudge(model,rig.head,side,(name==='pray'?.18:.045)*w);
   function arm(s,upper,lower,amount=w){aim(model,rig[s+'arm'],rig[s+'forearm'],upper,amount);aim(model,rig[s+'forearm'],rig[s+'hand'],lower,amount);}
   if(name==='greet'){
    arm('right',vector(-.72,-.46,.5),vector(-.18,.95,.22+.14*Math.sin(phase*3)));
    nudge(model,rig.righthand,forward,.18*w*Math.sin(phase*3));
   }else if(name==='talk'){
    const pulse=.72+.20*Math.sin(phase*2);
    arm('right',vector(-.25,-.85,.36),vector(-.15,.3,.95),w*pulse);
    arm('left',vector(.25,-.9,.26),vector(.22,.13,.9),w*(1-pulse*.6));
    nudge(model,rig.head,side,.06*w*Math.sin(phase*2));
   }else if(name==='pray'){
    for(const [s,k] of [['left',1],['right',-1]])arm(s,vector(k*.28,-.7,.53),vector(-k*.35,.75,.48));
   }else if(name==='carry'){
    // Empty-handed carrying pose; attach prop to separate socket in future.
    for(const [s,k] of [['left',1],['right',-1]])arm(s,vector(k*.18,-.86,.42),vector(-k*.08,.10,.98));
   }
   bones.forEach((b,j)=>{const q=b.quaternion.clone(),v=values[j];if(v.length&&q.dot(new T.Quaternion().fromArray(v,v.length-4))<0)q.set(-q.x,-q.y,-q.z,-q.w);v.push(...q.toArray());});
   hipPositions.push(...rig.hips.position.toArray());
  }
  const tracks=bones.map((b,i)=>new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,values[i]));
  tracks.push(new T.VectorKeyframeTrack(rig.hips.name+'.position',times,hipPositions));
  out[name]=new T.AnimationClip('babylon-'+name,duration,tracks).optimize();
 }
 mixer.stopAllAction();mixer.uncacheRoot(model);
 return out;
}
