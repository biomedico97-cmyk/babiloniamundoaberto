import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';

// The model is normalized offline to +X, with its original skin and idle.
// Never modify bind-pose bones procedurally before playing imported clips.
// Median support-phase ankle speed (m/s), measured on the normalized GLB.
const supportSpeed={walk:1.435,run:3.445,wade:1.435};
export function gaitRate(state,dt,dx,dz){
 const stride=supportSpeed[state];
 return stride&&dt>0?THREE.MathUtils.clamp(Math.hypot(dx,dz)/dt/stride,.30,1.55):1;
}
export function createDaniel(gltf){
 const root=new THREE.Group(),model=gltf.scene;root.add(model);
 let skinned=0;model.traverse(o=>{if(o.isSkinnedMesh)skinned++;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
 if(!skinned)throw new Error('Daniel sem esqueleto de deformação');
 model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model,true);
 const height=bounds.max.y-bounds.min.y;if(!Number.isFinite(height)||height<.1)throw new Error('Escala inválida para Daniel');
 model.position.y-=bounds.min.y;root.scale.setScalar(1.8/height);
 const mixer=new THREE.AnimationMixer(model),actions={};
 for(const clip of gltf.animations)actions[clip.name.toLowerCase()]=mixer.clipAction(clip);
 for(const name of ['idle','walk','run','jump','swim'])if(!actions[name])throw new Error('Animação ausente: '+name);
 actions.wade=mixer.clipAction(actions.walk.getClip().clone());
 actions.jump.setLoop(THREE.LoopOnce,1);actions.jump.clampWhenFinished=true;
 let state='idle';actions.idle.play();mixer.update(0);
 root.rotation.y=Math.PI*.5;
 return {root,mixer,actions,update(dt,next,dx,dz){
  const rate=gaitRate(next,dt,dx,dz);
  if(next!==state&&actions[next]){
   const prev=actions[state],incoming=actions[next];
   // Preserve gait-cycle phase across walking, running and shallow water.
   const phase=supportSpeed[state]&&supportSpeed[next]?(prev.time/prev.getClip().duration)%1:0;
   prev.fadeOut(.14);incoming.reset().setEffectiveTimeScale(rate).setEffectiveWeight(1);
   incoming.time=phase*incoming.getClip().duration;incoming.fadeIn(.14).play();state=next;
  }
  if(supportSpeed[state])actions[state].setEffectiveTimeScale(rate);
  if(Math.hypot(dx,dz)>.0001){const target=Math.atan2(-dz,dx),delta=Math.atan2(Math.sin(target-root.rotation.y),Math.cos(target-root.rotation.y));root.rotation.y+=delta*Math.min(1,dt*12);}
  if(next==='swim')actions.swim.setEffectiveTimeScale(Math.hypot(dx,dz)>.0001?1:.20);
  mixer.update(dt);
 }};
}
export async function loadDaniel(url){return createDaniel(await new GLTFLoader().loadAsync(url));}
