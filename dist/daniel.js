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
export function createBronzeSword(){
 const sword=new THREE.Group();
 const gripMat=new THREE.MeshStandardMaterial({color:0x4a2c16,roughness:.85});
 const goldMat=new THREE.MeshStandardMaterial({color:0xd8a848,metalness:.85,roughness:.25});
 const bladeMat=new THREE.MeshStandardMaterial({color:0xc9d2db,metalness:.88,roughness:.22,emissive:0x1b222c,emissiveIntensity:.15});
 const grip=new THREE.Mesh(new THREE.CylinderGeometry(.019,.022,.16,8),gripMat);grip.position.y=.08;sword.add(grip);
 const pommel=new THREE.Mesh(new THREE.SphereGeometry(.032,8,8),goldMat);pommel.position.y=-.01;sword.add(pommel);
 const guard=new THREE.Mesh(new THREE.BoxGeometry(.18,.028,.042),goldMat);guard.position.y=.17;sword.add(guard);
 const blade=new THREE.Mesh(new THREE.BoxGeometry(.044,.68,.014),bladeMat);blade.position.y=.52;blade.castShadow=true;sword.add(blade);
 const tip=new THREE.Mesh(new THREE.ConeGeometry(.026,.11,4),bladeMat);tip.position.y=.91;tip.rotation.y=Math.PI*.25;sword.add(tip);
 return sword;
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
 const rightHand=model.getObjectByName('mixamorigRightHand');
 const rightArm=model.getObjectByName('mixamorigRightArm');
 const rightForeArm=model.getObjectByName('mixamorigRightForeArm');
 const sword=createBronzeSword();
 sword.position.set(0,.07,.03);
 sword.rotation.set(Math.PI*.48,0,-Math.PI*.12);
 const slashArc=new THREE.Mesh(
  new THREE.RingGeometry(.65,1.15,18,1,-.7,1.4),
  new THREE.MeshBasicMaterial({color:0xffe074,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false})
 );
 slashArc.rotation.x=Math.PI*.5;slashArc.position.set(0,1.1,.25);root.add(slashArc);
 if(rightHand)rightHand.add(sword);
 let state='idle',attackTimer=0,attackCooldown=0;actions.idle.play();mixer.update(0);
 root.rotation.y=Math.PI*.5;
 return {root,mixer,actions,sword,
  get isSwinging(){return attackTimer>0;},
  swing(){if(attackCooldown>0)return false;attackTimer=.42;attackCooldown=.52;return true;},
  update(dt,next,dx,dz){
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
   if(attackCooldown>0)attackCooldown=Math.max(0,attackCooldown-dt);
   if(attackTimer>0){
    attackTimer=Math.max(0,attackTimer-dt);
    const p=1-(attackTimer/.42),swing=Math.sin(p*Math.PI);
    if(rightArm){rightArm.rotation.x-=1.35*swing;rightArm.rotation.z+=.75*swing;}
    if(rightForeArm){rightForeArm.rotation.x-=.65*swing;}
    slashArc.material.opacity=.65*swing;
    slashArc.rotation.z=-.6+p*1.5;
   }else{
    slashArc.material.opacity=0;
   }
  }
 };
}
export async function loadDaniel(url){return createDaniel(await new GLTFLoader().loadAsync(url));}
