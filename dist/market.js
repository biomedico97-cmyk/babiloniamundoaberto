import {marketCitizen,ageProfile,loadCitizens} from './citizens.js';
import * as THREE from './vendor/three.module.js';
import {createTorch} from './torch-fire.js?v=41';
import {createBabylonClips} from './babylon-animation.js';
import {marketProfile} from './npc-dialogue.js';

function cloneRig(source){
 const clone=source.clone(true),a=[],b=[],map=new Map();
 source.traverse(o=>a.push(o));clone.traverse(o=>b.push(o));a.forEach((o,i)=>map.set(o,b[i]));
 a.forEach((o,i)=>{if(o.isSkinnedMesh){b[i].skeleton=o.skeleton.clone();b[i].skeleton.bones=o.skeleton.bones.map(bone=>map.get(bone));b[i].bind(b[i].skeleton,o.bindMatrix);}});
 return clone;
}
const palettes=[0xa56e50,0x668a8d,0xb2a06e,0x82885a,0x8f766e];
export function createMarket({mapped,stoneTex,blueTex,floorTex,woodTex,daniel,clothMaps=[],original=null}){
 const group=original?.group||new THREE.Group();group.name=original?'Mercado original — Via Processional':'Mercado de Babilônia';group.visible=false;
 let seed=93731;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296),range=(a,b)=>a+(b-a)*rand();
 const solid=(color,roughness=.9)=>new THREE.MeshStandardMaterial({color,roughness});
 const brick=mapped(stoneTex,2,2,.91),wall=mapped(stoneTex,3,2,.94),wood=mapped(woodTex,3,1,.93),blue=mapped(blueTex,2,1,.72);
 const paving=mapped(floorTex,12,20,.96),dark=solid(0x30251c),plaster=solid(0xb19772),terracotta=solid(0xb66b43),glaze=solid(0x35676b,.55),basket=solid(0x987447),grain=solid(0xd0ae6f),fruit=solid(0xffffff,.62),rope=solid(0x9d815d),linen=solid(0xb9ab8b),sack=solid(0xb09a71);
 if(clothMaps[0]){basket.map=clothMaps[0];linen.map=clothMaps[0];sack.map=clothMaps[0];}
 const boxGeo=new THREE.BoxGeometry(1,1,1),sphere=new THREE.SphereGeometry(1,10,7),cylinder=new THREE.CylinderGeometry(1,1,1,12),ring=new THREE.TorusGeometry(1,.085,5,20);
 const pot=new THREE.LatheGeometry([[.06,0],[.2,0],[.26,.06],[.33,.24],[.34,.46],[.24,.67],[.14,.76],[.13,.85],[.19,.86],[.19,.91],[.135,.91],[.12,.84],[.12,.77],[.13,.72],[.21,.64]].map(p=>new THREE.Vector2(...p)),20);
 const bowl=new THREE.LatheGeometry([[.08,0],[.48,0],[.72,.11],[.95,.32],[1,.48],[.94,.48],[.87,.32],[.65,.16],[.44,.07],[.08,.07]].map(p=>new THREE.Vector2(...p)),20);
 const batches=new Map(),dummy=new THREE.Object3D(),colliders=[],npcs=[],awnings=[],torches=[];
 function instance(g,m,x,y,z,sx,sy,sz,ry=0,color=null,rz=0,rx=0,cast=true){
  const k=g.uuid+'|'+m.uuid+'|'+cast;let b=batches.get(k);if(!b)batches.set(k,b={g,m,cast,items:[]});dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();b.items.push([dummy.matrix.clone(),color]);
 }
 function box(x,y,z,a,b,c,m,block=false,cast=true){instance(boxGeo,m,x,y,z,a,b,c,0,null,0,0,cast);if(block)colliders.push([x-a/2,x+a/2,z-c/2,z+c/2]);}
 function pole(x,y,z,r,h,m=wood){instance(cylinder,m,x,y,z,r,h,r)}
 function ball(x,y,z,a,b,c,m,color){instance(sphere,m,x,y,z,a,b,c,range(0,6.28),color,range(-.3,.3));}
 function free(x,z){if(original)return original.free(x,z);return Math.abs(x)<11.6&&z>-20.5&&z<21.9&&!colliders.some(([a,b,c,d])=>x>a-.29&&x<b+.29&&z>c-.29&&z<d+.29);}
 if(!original){
 // Paving, plastered mudbrick shops, shade and recessed doorways.
 box(0,-.13,0,27,.26,47,paving,false,false);
 for(const s of [-1,1]){
  for(let i=0;i<7;i++){
   const z=18-i*5.95,h=range(4.2,6.4),x=s*12.7;
   box(x,h/2,z,2.7,h,5.91,wall,true);box(s*11.28,h-.12,z,.24,.27,5.98,plaster);
   box(s*11.31,1.23,z,.09,2.45,1.24,dark);
   for(let l=0;l<5;l++)box(s*11.24,1.2,z-.46+l*.23,.12,2.38,.205,wood);
   box(s*11.22,2.49,z,.31,.2,1.53,wood);
   for(let p=-1;p<=1;p++){box(s*11.24,h-1.3,z+p*.72,.1,.72,.45,dark);for(let m=-1;m<=1;m++)box(s*11.16,h-1.3,z+p*.72+m*.13,.1,.68,.045,wood);}
   for(let p=-2;p<=2;p++)box(s*11.1,h-.48,z+p*1.12,.62,.14,.18,wood);
   if(i%2===0)box(s*11.42,3.05,z, .24,.33,5.8,blue);
  }
 }
 box(0,2.8,-22,26,5.6,1.2,brick,true);
 for(const s of [-1,1]){
  box(s*4.15,3.9,-19.8,3.15,7.8,2.3,blue,true);
  box(s*4.15,7.85,-19.8,3.45,.27,2.6,plaster);
  for(let i=-1;i<=1;i++)box(s*4.15+i*.95,8.33,-19.8,.62,.75,2.1,blue);
 }
 box(0,5.65,-20,5.3,1.15,1.7,blue,true);box(0,6.33,-20,6.3,.25,2,plaster);
 box(0,2.53,-21.33,5.2,5.06,.2,dark);
 for(let k=0;k<10;k++)box(-2.3+k*.51,2.5,-21.18,.44,4.98,.18,wood);
 // Linen awnings with cloth weave, uneven folds and softened earth-tone stripes.
 function canopy(s,z,idx){
  const geo=new THREE.PlaneGeometry(4.45,4.35,12,12),p=geo.attributes.position,cols=[];
  const base=new THREE.Color(palettes[idx%palettes.length]),stripe=new THREE.Color(0xd4bc8a);
  for(let i=0;i<p.count;i++){
   const u=p.getX(i),v=p.getY(i);const wave=.035*Math.sin(v*8+idx);p.setXYZ(i,s*(6.6+u),3.05-.22*u-.30*(1-(u/2.225)**2)+wave,z+v);
   const c=(Math.abs(Math.sin((v+.12)*3.65))>.89?stripe:base).clone().multiplyScalar(.91+.08*Math.cos(v*11));cols.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));geo.computeVertexNormals();
  const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1,map:clothMaps[0]||null});
  const mesh=new THREE.Mesh(geo,m);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
  const orig=p.array.slice();awnings.push({mesh,orig,phase:idx*.8});
  for(const d of [-1,1])for(const e of [-1,1])pole(s*(6.6+d*2.1),1.47,z+e*2.02,.075,2.94);
  for(const d of [-1,1])box(s*(6.6+d*2.1),2.83,z,.12,.12,4.3,wood);
  for(let j=0;j<15;j++)box(s*4.38,2.71,z-2.03+j*.29,.08,range(.13,.26),.18,idx%2?linen:sack);
 }
 function vessel(x,y,z,scale,m=terracotta){instance(pot,m,x,y,z,scale,scale,scale,range(-3,3));}
 function woven(x,y,z,r){instance(bowl,basket,x,y,z,r,.65*r,r);for(let k=0;k<5;k++)instance(ring,rope,x,y+.045+k*.061*r/.4,z,r*(.48+k*.12),r*(.48+k*.12),.22,0,null,0,Math.PI/2);}
 function produce(x,y,z,r,color,oval=false){
  woven(x,y,z,r);for(let k=0;k<22;k++){const a=rand()*6.28,rr=Math.sqrt(rand())*r*.77;const size=range(.075,.115);ball(x+Math.cos(a)*rr,y+r*.28+range(.04,.14),z+Math.sin(a)*rr,size,oval?size*.68:size*.94,oval?size*1.35:size,fruit,new THREE.Color(color).multiplyScalar(range(.72,1.15))); }
 }
 function makeStall(s,z,i,type){
  canopy(s,z,i);const x=s*5.0;
  box(x,.89,z,1.25,.16,3.5,wood,true);
  for(let p of [-1,1])for(let q of [-1,1])box(x+p*.48,.42,z+q*1.44,.16,.84,.16,wood);
  box(x,.40,z,1.13,.10,3,wood);
  const shelf=s*9.55;box(shelf,.42,z,1.35,.16,3.7,wood,true);
  if(type===0){
   produce(x,1.0,z-1.03,.43,0x812f27);produce(x,1.0,z,.43,0xa47636,true);produce(x,1.0,z+1.05,.43,0x718147);
   for(let j=0;j<3;j++){woven(shelf,.55,z+j-.99,.47);ball(shelf,.73,z+j-.99,.37,.18,.37,sack);}
  }else if(type===1){
   for(let j=0;j<7;j++)vessel(x+range(-.33,.33),.98,z-1.4+j*.45,range(.34,.58),j%3===0?glaze:terracotta);
   for(let j=0;j<4;j++)vessel(shelf,.51,z-1.3+j*.84,range(.69,1.08),j===1?glaze:terracotta);
   for(let j=0;j<3;j++)instance(bowl,terracotta,x-s*.29,.98,z-1.1+j*1.1,.24,.25,.24);
  }else if(type===2){
   for(let j=0;j<8;j++){const m=solid(palettes[(j+i)%palettes.length]);box(x,.99+Math.floor(j/4)*.12,z-1.22+(j%4)*.80,.77,.11,.67,m);}
   for(let j=0;j<3;j++){const m=new THREE.MeshStandardMaterial({color:palettes[(j+i)%palettes.length],side:THREE.DoubleSide,roughness:1,map:clothMaps[0]||null});
    let g=new THREE.PlaneGeometry(.82,1.86,10,16);let a=g.attributes.position;
    for(let k=0;k<a.count;k++){const u=a.getX(k),v=a.getY(k);a.setXYZ(k,s*9.8+.06*Math.sin(u*22)+.025*Math.cos(v*5),1.94+v,z-1.1+j*1.10+u);}
    g.computeVertexNormals();const rug=new THREE.Mesh(g,m);rug.castShadow=true;group.add(rug);box(s*9.78,1.08,z-1.1+j*1.1,.1,.12,.84,linen);}
  }else{
   for(let j=0;j<3;j++){woven(x,1,z-1.1+j*1.1,.43);ball(x,1.21,z-1.1+j*1.1,.36,.16,.36,grain);}
   for(let j=0;j<4;j++){ball(shelf,.77,z-1.22+j*.82,.43,.50,.39,sack);ball(shelf,1.15,z-1.22+j*.82,.24,.12,.22,rope);}
  }
  for(let j=0;j<2;j++)vessel(s*8.4,.02,z-1.1+j*2.2,range(.5,.8));
 }
 for(let i=0;i<6;i++)for(const s of [-1,1])makeStall(s,14-i*5.5,i+(s===1?2:0),(i+(s===1?2:0))%4);
 // Small pools of warm light after twilight, not a screen-wide glow.
 for(const s of [-1,1])for(const z of [5,-13]){
  pole(s*10.7,1.25,z,.08,2.5);const t=createTorch(group,s*10.7,2.55,z,{width:.4,height:.65,power:14,range:6,seed:z+s});if(t.group){group.add(t.group);torches.push(t);}
 }
 }else{
 for(const side of [-1,1])for(const z of [13,-11])torches.push(createTorch(group,side*6.6,1.67,z,{width:.32,height:.55,power:12,range:6,seed:z+side}));
 }
 const entries=[
  {x:-3.35,z:14,r:2.1,title:'Mercador de frutas',text:'“Paz a você, viajante! Tenho tâmaras do sul, figos e romãs frescas.”',item:'Tâmaras',price:2},
  {x:-3.35,z:8.5,r:2.1,title:'Oleiro',text:'“Veja estes vasos de barro, moldados à mão e cozidos em nosso forno.”',item:'Jarro de cerâmica',price:4},
  {x:-3.35,z:3,r:2.1,title:'Mercador de tecidos',text:'“Linho e lã, tecidos e tingidos por nossos artesãos. Escolha uma peça.”',item:'Tecido de linho',price:5},
  {x:-3.35,z:-2.5,r:2.1,title:'Mercador de grãos',text:'“Cevada, trigo e sementes para abastecer as famílias da cidade.”',item:'Saco de cevada',price:3}
 ];
 if(original){entries.forEach((e,i)=>{e.x=original.stalls[i].x;e.z=original.stalls[i].z+2.3;e.r=2.75;});}
 // Independent skeletons share mesh data, animation clips and texture variants.
 let merchantTalk=null;
 if(daniel)try{merchantTalk=createBabylonClips(daniel.root.children[0],daniel.actions.idle.getClip(),['talk']).talk;}catch(e){console.warn('Gestos de comerciante indisponíveis',e);}
 function npc(x,z,index,merchant=false){
  if(!daniel)return;
  const root=cloneRig(daniel.root);root.position.set(x,0,z);root.visible=true;root.scale.multiplyScalar(range(.89,1.07));root.rotation.y=merchant?Math.PI:0;
  root.traverse(o=>{if(o.isMesh){o.material=o.material.clone();/* New Daniel has a different UV layout: retain the original albedo, vary only the tint. */o.material.color.set(palettes[index%palettes.length]).lerp(new THREE.Color(0xffffff),.72);o.castShadow=true;o.receiveShadow=true;}});
  const mixer=new THREE.AnimationMixer(root.children[0]),idle=mixer.clipAction(daniel.actions.idle.getClip()),walk=mixer.clipAction(daniel.actions.walk.getClip()),run=mixer.clipAction(daniel.actions.run.getClip());idle.play();idle.time=rand()*idle.getClip().duration;const talk=merchantTalk?mixer.clipAction(merchantTalk):null;
  const lane=index%2===0?-1.6:1.6,route=original?[[lane*2,32],[lane*2.1,-20],[lane*2.8,-5],[lane*1.5,12],[lane*2.7,25]]:[[lane,17],[lane+.25,-15],[lane*1.8,-12],[lane*1.5,1],[lane*1.8,12]];
  group.add(root);npcs.push({root,mixer,idle,walk,run,talk,forward:'x',profile:ageProfile(marketProfile(index,merchant),marketCitizen(index)),state:'idle',merchant,route,goal:index%route.length,wait:range(.3,2.8),speed:range(.75,1.1),index,phase:rand()*6.28});
 }
 if(original){for(let i=0;i<4;i++)npc(original.stalls[i].x,original.stalls[i].z-1.55,i,true);for(let i=0;i<6;i++)npc((i%2?1:-1)*range(2.0,4.3),30-i*8,i+4);npc(original.stalls[5].x,original.stalls[5].z-1.55,10,true);npc(original.stalls[7].x,original.stalls[7].z-1.55,11,true);}else{for(let i=0;i<4;i++)npc(-6.2,14-i*5.5,i,true);for(let i=0;i<6;i++)npc((i%2?1:-1)*range(1.0,2.2),17-i*5.4,i+4);npc(6.2,14,10,true);npc(6.2,3,11,true);}
 for(const {g,m,cast,items} of batches.values()){const mesh=new THREE.InstancedMesh(g,m,items.length);mesh.castShadow=cast;mesh.receiveShadow=true;items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);if(color)mesh.setColorAt(i,color);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);}
 let tick=0;
 function update(dt,time,night,torch,player,quality,speaker=null){
  tick++;if(original)original.update(time,quality);const max=quality==='high'?12:quality==='low'?7:10;
  // Cloth movement is deliberately subtle and update frequency is capped on mobile.
  if(tick%4===0&&quality!=='low')for(const a of awnings){const p=a.mesh.geometry.attributes.position;for(let i=0;i<p.count;i++){let j=i*3;p.setY(i,a.orig[j+1]+.033*Math.sin(time*1.45+a.orig[j+2]*1.6+a.phase));}p.needsUpdate=true;}
  for(const t of torches)t.update(time,torch);
  for(const n of npcs){
   const priority=n.index===10?2:n.index===11?7:n.index>=2?n.index+1:n.index;n.root.visible=priority<max&&(night<.86||priority<7);
   if(!n.root.visible)continue;
   let moving=false,running=false,pace=n.speed;
   if(n===speaker){const dx=player.x-n.root.position.x,dz=player.z-n.root.position.z;if(Math.hypot(dx,dz)>.12){const target=(n.forward==='z'?Math.atan2(dx,dz):Math.atan2(-dz,dx));n.root.rotation.y+=Math.atan2(Math.sin(target-n.root.rotation.y),Math.cos(target-n.root.rotation.y))*Math.min(1,dt*5);}}
   else if(!n.merchant){const [x,z]=n.route[n.goal],dx=x-n.root.position.x,dz=z-n.root.position.z,d=Math.hypot(dx,dz);
    if(n.wait>0)n.wait-=dt;else if(d<.22){n.goal=(n.goal+1)%n.route.length;n.wait=.8+(n.index%4)*.48;}
    else if(Math.hypot(n.root.position.x-player.x,n.root.position.z-player.z)>.65){
     // Two errands occasionally hurry along the wide street, never while talking
     // or near the player. All 12 rigs share the retargeted run.
     running=n.forward!=='z'&&(n.index===5||n.index===9)&&d>5&&Math.hypot(n.root.position.x-player.x,n.root.position.z-player.z)>4.5&&((time+n.index*2.1)%23)<3.5;
     pace=running?3.35:n.speed;const step=Math.min(d,pace*dt);
     n.root.position.x+=dx/d*step;n.root.position.z+=dz/d*step;
     const target=(n.forward==='z'?Math.atan2(dx,dz):Math.atan2(-dz,dx));n.root.rotation.y+=Math.atan2(Math.sin(target-n.root.rotation.y),Math.cos(target-n.root.rotation.y))*Math.min(1,dt*5);moving=true;
    }
   }else{const dx=player.x-n.root.position.x,dz=player.z-n.root.position.z;const target=Math.hypot(dx,dz)<5?(n.forward==='z'?Math.atan2(dx,dz):Math.atan2(-dz,dx)):original?(n.forward==='z'?(n.root.position.x>0?-Math.PI/2:Math.PI/2):-Math.PI/2):n.root.position.x>0?Math.PI:0;n.root.rotation.y+=Math.atan2(Math.sin(target-n.root.rotation.y),Math.cos(target-n.root.rotation.y))*Math.min(1,dt*3);}
   const state=moving?(running?'run':'walk'):n.talk&&(n===speaker||n.merchant&&Math.hypot(n.root.position.x-player.x,n.root.position.z-player.z)<3.2)?'talk':'idle';if(n.state!==state){n[n.state].fadeOut(.18);n[state].reset().setEffectiveTimeScale(moving?(running?pace/4.9:pace/1.4):1).setEffectiveWeight(1).fadeIn(.18).play();n.state=state;}
   n.mixer.update(dt);
  }
 }
 function registerCitizens(rows){
  const sources=new Map(rows.map(({c,gltf})=>[c.id,gltf]));
  for(const n of npcs){const c=marketCitizen(n.index),g=sources.get(c.id);if(!g)continue;
   const model=cloneRig(g.scene),root=new THREE.Group();root.add(model);root.position.copy(n.root.position);root.rotation.y=n.root.rotation.y+Math.PI/2;
   const mixer=new THREE.AnimationMixer(model),action=name=>mixer.clipAction(g.animations.find(a=>a.name===name));
   const idle=action('idle'),walk=action('walk'),talk=action('talk');idle.play();mixer.update(0);model.updateMatrixWorld(true);
   const bounds=new THREE.Box3().setFromObject(model,true);model.position.y-=bounds.min.y;
   model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
   n.mixer.stopAllAction();n.mixer.uncacheRoot(n.root.children[0]);n.root.traverse(o=>{if(o.isMesh)o.material.dispose();});group.remove(n.root);group.add(root);
   Object.assign(n,{root,mixer,idle,walk,run:walk,talk,forward:'z',state:'idle',speed:c.age==='elder'?.60:c.age==='child'?.9:n.speed,citizen:c});
  }
 }
 return {group,free,locations:entries,update,npcs,registerCitizens,spawn:original?.spawn||new THREE.Vector3(0,0,19.0)};
}
