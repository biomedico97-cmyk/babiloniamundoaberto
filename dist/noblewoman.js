import * as T from './vendor/three.module.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {createBabylonClips} from './babylon-animation.js';
import {nobleProfile} from './npc-dialogue.js';

// A small fixed circuit along the central clear aisle: no new navigation system
// or physics engine. +Z is the model's forward axis.
export const NOBLE_ROUTE=[[2.35,-25.0],[2.35,-34.8],[-2.35,-34.8],[-2.35,-25.0]];
export function createNoblewoman(gltf,ground,clear,options={}){
 const root=new T.Group();root.name=options.name||'Nobre babilônica';const model=gltf.scene;root.add(model);
 const mixer=new T.AnimationMixer(model);
 const walkClip=gltf.animations.find(a=>a.name==='walk'),idleClip=gltf.animations.find(a=>a.name==='idle');
 if(!walkClip||!idleClip)throw new Error('NPC sem caminhada ou repouso');
 const walk=mixer.clipAction(walkClip),idle=mixer.clipAction(idleClip);
 let greet=null,talk=null;
 try{if(options.gestures!==false){const clips=createBabylonClips(model,idleClip,['greet','talk']);greet=mixer.clipAction(clips.greet);talk=mixer.clipAction(clips.talk);}}catch(e){console.warn('Saudação da nobre indisponível',e);}
 const meshes=[];model.traverse(o=>{if(o.isSkinnedMesh){meshes.push(o);o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
 if(!meshes.length)throw new Error('NPC sem malha articulada');
 idle.play();mixer.update(0);model.updateMatrixWorld(true);
 // Exact skinned bounds preserve the 1.70m model, even with the imported
 // armature root's 0.01 scale. The authored walk and idle clips keep the soles near the floor.
 const box=new T.Box3().setFromObject(model,true);
 if(box.isEmpty()||box.max.y-box.min.y<1.2||box.max.y-box.min.y>2.2)throw new Error('Escala inesperada da nobre');
 model.position.y-=box.min.y;
 const route=(options.route||NOBLE_ROUTE).map(([x,z])=>new T.Vector3(x,ground(x,z),z));
 if(route.some(p=>!clear(p.x,p.z)))throw new Error('Rota da nobre obstruída');
 root.position.copy(route[0]);root.rotation.y=Math.PI;
 let next=1,wait=.8,moving=false,speed=0,state='idle',greeting=0,greeted=false;
 const runClip=gltf.animations.find(a=>a.name==='run'),run=runClip?mixer.clipAction(runClip):null;
 const actions={walk,idle,greet,talk,run};
 function setState(nextState){
  if(nextState===state||!actions[nextState])return;
  actions[state].fadeOut(.23);actions[nextState].reset().setEffectiveWeight(1).setEffectiveTimeScale(nextState==='walk'?.87:1).fadeIn(.23).play();state=nextState;
 }
 function update(dt,player,quality='balanced',speaking=false){
  dt=Math.min(.10,Math.max(0,dt));
  const dest=route[next],dx=dest.x-root.position.x,dz=dest.z-root.position.z,dist=Math.hypot(dx,dz);
  if(dist<.075){next=(next+1)%route.length;wait=1.15;speed=0;}
  const playerDist=player?Math.hypot(root.position.x-player.x,root.position.z-player.z):Infinity;
  const target=route[next],nearby=playerDist<1.15||speaking;
  const face=nearby&&playerDist>.15?player:target;
  const angle=Math.atan2(face.x-root.position.x,face.z-root.position.z);
  const turn=Math.atan2(Math.sin(angle-root.rotation.y),Math.cos(angle-root.rotation.y));
  root.rotation.y+=turn*Math.min(1,dt*4.8);
  wait=Math.max(0,wait-dt);
  const nx=target.x-root.position.x,nz=target.z-root.position.z,len=Math.max(.001,Math.hypot(nx,nz));

  const proceed=!nearby&&wait<=0&&Math.abs(turn)<.36;
  speed=T.MathUtils.damp(speed,proceed?(options.pace||1.08):0,7,dt);
  const step=Math.min(len,speed*dt),x=root.position.x+nx/len*step,z=root.position.z+nz/len*step;
  if(!nearby&&step>0&&clear(x,z)){root.position.set(x,ground(x,z),z);}else if(nearby||!clear(x,z)){speed=0;}
  moving=speed>.12;
  if(playerDist>2.1){greeted=false;greeting=0;}
  if(nearby&&!greeted&&greet){greeting=greet.getClip().duration;greeted=true;}
  greeting=Math.max(0,greeting-dt);
  setState(speaking&&talk?'talk':moving?'walk':nearby&&greeting>0?'greet':'idle');
  if(moving)walk.setEffectiveTimeScale(T.MathUtils.clamp(speed/(options.strideSpeed||1.24),.20,1.12));
  mixer.update(dt);
  for(const o of meshes)o.castShadow=quality!=='low';
 }
 return {root,model,mixer,walk,idle,greet,talk,run,profile:options.profile||nobleProfile,meshes,update,get state(){return state;}};
}
export async function loadNoblewoman(url,ground,clear,options){
 return createNoblewoman(await new GLTFLoader().loadAsync(url),ground,clear,options);
}
