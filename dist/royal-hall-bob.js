import * as T from './vendor/three.module.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {createTorch} from './torch-fire.js';
export const HALL_FLOOR=1.12;
export function palaceGround(x,z,fallback=0){
 if(z<=-19.77&&z>=-43.2&&(z<-22.4?Math.abs(x)<10.6:Math.abs(x)<4.65)){
  if(z<-37.25&&Math.abs(x)<4.1)return HALL_FLOOR+Math.min(.72,Math.max(0,Math.floor((-37.25-z)/.54)+1)*.24);
  return HALL_FLOOR;
 }
 if(Math.abs(x)<5.65&&z<-14.76&&z>-19.78)return Math.min(HALL_FLOOR,.18+Math.max(0,Math.floor((-14.76-z)/.85)*.85)*.19);
 return fallback;
}
const ASSETS={
 piso:'./assets/bob/piso-marmore.glb',
 coluna:'./assets/bob/coluna-oreal.glb',
 parede:'./assets/bob/parede-azul.glb',
 leao:'./assets/bob/leao-alado.glb',
 trono:'./assets/bob/trono-real.glb',
};
function bboxOf(obj){const b=new T.Box3().setFromObject(obj);return[b.min.x,b.max.x,b.min.z,b.max.z];}
export async function createRoyalHallBob(){
 const group=new T.Group();group.name='Salao do trono (Bob cinematic)';
 const colliders=[],lights=[],dust=[];
 const loader=new GLTFLoader();
 const loaded=await Promise.all(Object.entries(ASSETS).map(async([name,url])=>{
  try{return [name,await loader.loadAsync(url)];}catch(e){console.warn('Bob asset nao carregou:',name,e);return [name,null];}
 }));
 const assets=new Map(loaded.filter(([,g])=>g));
 const firstMesh=scene=>{let m=null;scene.traverse(o=>{if(o.isMesh&&!m)m=o;});return m;};
 let pisoInst=null;if(assets.has('piso')){
  const scene=assets.get('piso').scene;const ref=firstMesh(scene);
  if(ref){
   const geo=ref.geometry.clone();const mat=ref.material;mat.roughness=.35;mat.metalness=.02;
   const xs=[-10,-8,-6,-4,-2,0,2,4,6,8,10];const zs=[-12,-14,-16,-18,-20,-22,-24,-26,-28,-30,-32,-34,-36,-38,-40,-42];
   const dummy=new T.Object3D();pisoInst=new T.InstancedMesh(geo,mat,xs.length*zs.length);pisoInst.castShadow=false;pisoInst.receiveShadow=true;let i=0;
   for(const x of xs)for(const z of zs){dummy.position.set(x,HALL_FLOOR,z);dummy.updateMatrix();pisoInst.setMatrixAt(i++,dummy.matrix);}
   pisoInst.instanceMatrix.needsUpdate=true;pisoInst.computeBoundingSphere();group.add(pisoInst);
  }
 }
 const place=(name,x,y,z,sx=1,sy=1,sz=1,ry=0,cast=true)=>{
  const entry=assets.get(name);if(!entry)return null;
  const inst=entry.scene.clone();inst.position.set(x,y,z);inst.scale.set(sx,sy,sz);inst.rotation.y=ry;
  inst.traverse(o=>{if(o.isMesh){o.castShadow=cast;o.receiveShadow=true;o.frustumCulled=false;}});
  group.add(inst);return inst;
 };
 const colPos=[-5.9,5.9];const colZs=[-25.4,-30.8,-36.2,-40.7];
 for(const x of colPos)for(const z of colZs){const c=place('coluna',x,HALL_FLOOR,z,1,1,1,0,true);if(c)colliders.push(bboxOf(c));}
 for(const x of [-10.6,10.6]){const w=place('parede',x,HALL_FLOOR+2.1,-33,1,1,1,0,true);if(w)colliders.push(bboxOf(w));}
 const rear=place('parede',0,HALL_FLOOR+2.1,-43.2,3.6,1,1,0,true);if(rear)colliders.push(bboxOf(rear));
 const lions=[];for(const s of [-1,1]){const l=place('leao',s*7.6,HALL_FLOOR,-16.1,1,1,1,s===-1?Math.PI*0.79:Math.PI*0.21,true);if(l){colliders.push(bboxOf(l));lions.push(l);}}
 const daisY=HALL_FLOOR+.72;
 const dais=new T.Mesh(new T.BoxGeometry(3.4,.72,2.6),assets.has('piso')?firstMesh(assets.get('piso').scene).material:null);
 dais.position.set(0,daisY/2,-40.9);dais.castShadow=true;dais.receiveShadow=true;group.add(dais);colliders.push([-1.7,1.7,-42.2,-39.6]);
 const trono=place('trono',0,daisY,-40.9,1,1,1,0,true);if(trono)colliders.push([-1.05,1.05,-42.0,-39.9]);
 const fill=new T.PointLight(0xb9d6f5,6,18);fill.position.set(0,7,-27);group.add(fill);lights.push(fill);
 for(const z of [-27.5,-34.7]){const l=new T.PointLight(0xffcb91,14,10,1.8);l.position.set(0,7,z);group.add(l);lights.push(l);}
 for(const x of [-13,13]){const l=new T.PointLight(0xffb86b,9,7,1.4);l.position.set(x,3,-27);group.add(l);lights.push(l);}
 const dGeo=new T.BufferGeometry(),dData=new Float32Array(120*3);
 for(let i=0;i<120;i++){dData[i*3]=(Math.random()-0.5)*20;dData[i*3+1]=1+(Math.random()*10);dData[i*3+2]=-30+(Math.random()*28);}
 dGeo.setAttribute('position',new T.Float32BufferAttribute(dData,3));
 const dMat=new T.PointsMaterial({color:0xe8c99a,size:.04,transparent:true,opacity:.15,depthWrite:false});
 const dPts=new T.Points(dGeo,dMat);dPts.name='Poeira do salao (Bob)';group.add(dPts);dust.push(dPts);
 const locations=[{x:0,z:-26,r:3.2,title:'Salão de audiências (Bob)',text:'Colunas com ornamentos dourados, paredes de tijolos azuis vitrificados, piso de mármore e trono real. Interpretacao artistica da Babilônia antiga.'},{x:0,z:-39,r:3,title:'Trono de Nabucodonosor (Bob)',text:'Trono elevado em pateo de marmore, com ornamentos dourados e iluminacao cinematografica.'}];
 function update(time,night,torch,player){
  const f=0.5+0.5*Math.sin(time*3);for(const l of lights)l.intensity=f>0? (l.color.equals(new T.Color(0xb9d6f5))?6:14)*f:1;
  dust.forEach(d=>{d.visible=player&&player.z<-22.4&&player.z>-44;d.position.y=.15*Math.sin(time*.3);d.material.opacity=.08+.12*(1-night);});
 }
 return {group,colliders,update,locations,HALL_FLOOR,palaceGround};
}
