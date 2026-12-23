import * as T from './vendor/three.module.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {clone as cloneRig} from './vendor/utils/SkeletonUtils.js';
import {createBabylonClips} from './babylon-animation.js';
import {placeModel} from './original-market.js';
import {cityProfile} from './npc-dialogue.js';
import {citizenFor,ageProfile,loadCitizens} from './citizens.js';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const config={low:{count:8,radius:36},balanced:{count:14,radius:48},high:{count:20,radius:65}};
const colors=[0xffffff,0xac8053,0x758975,0x657f9e,0xa46e5a,0x9d917f,0xb19a65,0x88758d];
const point=(x,z)=>({x,z});
export function clearSegment(city,a,b){
 const steps=Math.max(1,Math.ceil(distance(a,b)/.35));
 for(let i=0;i<=steps;i++){const t=i/steps;if(!city.free(T.MathUtils.lerp(a.x,b.x,t),T.MathUtils.lerp(a.z,b.z,t)))return false;}
 return true;
}
function findPoint(city,x,z){
 for(const radius of [0,.9,1.8,2.7,3.6])for(let i=0;i<8;i++){const a=i*Math.PI/4,v=point(x+radius*Math.cos(a),z+radius*Math.sin(a));if(city.free(v.x,v.z))return v;}
 return null;
}
// Fixed street routes; tested against the real collision grid, not random wandering.
export function streetRoutes(city){
 const out=[];
 function add(a,b,kind='street',home=null){
  if(!clearSegment(city,a,b)||distance(a,b)<3)return;
  if(home&&(!clearSegment(city,b,home)||!clearSegment(city,home,a)))home=null;
  out.push({points:home?[a,b,home]:[a,b],kind});
 }
 // Two pedestrian lanes on the processional avenue, bridge and south bank.
 for(const lane of [-1.5,1.5])for(const [lo,hi] of [[-154,-122],[-122,-90],[-90,-58],[-58,-26],[-26,6],[6,38],[38,69],[71,87],[87,111],[111,132],[133,153],[153,178]])add(point(lane,lo),point(lane,hi),lo>=87&&hi<=132?'bridge':'avenue');
 // Side roads and neighborhoods. Each local loop starts at a safe street corner.
 for(const x of [-144,-96,-48,48,96,144])for(const z of [-132,-84,-36,12,54]){
  const lane=(x<0?1:-1)*1.15;
  add(point(x+lane,z-13),point(x+lane,z+13),'district',findPoint(city,x+lane*2.5,z+13));
 }
 for(const z of [-96,-48,0,48,76,87,132,154])for(const x of [-120,-72,-24,24,72,120]){
  add(point(x-11,z+1.1),point(x+11,z+1.1),z===87||z===132?'river':'district');
 }
 return out;
}
function template(source,clips,forward,height,gestures=false){
 const model=cloneRig(source);model.updateMatrixWorld(true);
 const idle=clips.find(a=>a.name==='idle'),walk=clips.find(a=>a.name==='walk');if(!idle||!walk)throw Error('Rig urbano sem idle/walk');
 const mx=new T.AnimationMixer(model);mx.clipAction(idle).play();mx.update(0);model.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(model,true);const scale=height/(box.max.y-box.min.y),floor=box.min.y;
 let extra={};if(gestures)try{extra=createBabylonClips(source,idle,['talk','pray','look','carry']);}catch(e){console.warn('Gestos urbanos indisponíveis',e);}
 mx.stopAllAction();mx.uncacheRoot(model);
 return {source,clips:{idle,walk,...extra},forward,scale,floor};
}
function dyeMaterial(material,tint){
 // Tint the neutral fabric only: use bind-position mask to leave head, skin,
 // hands, sandals and contrasting golden embroidery unchanged.
 const m=material.clone(),dye=new T.Color(tint);
 m.onBeforeCompile=shader=>{
  shader.uniforms.citizenDye={value:dye};
  shader.vertexShader='varying float vCitizenCloth;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  vCitizenCloth=smoothstep(0.61,0.72,position.y)*(1.0-smoothstep(1.49,1.57,position.y))*(1.0-smoothstep(0.37,0.49,abs(position.x)));`);
  shader.fragmentShader='uniform vec3 citizenDye;\nvarying float vCitizenCloth;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  float cMax=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b));
  float cMin=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b));
  float fabric=(1.0-smoothstep(0.10,0.29,cMax-cMin))*smoothstep(0.22,0.55,cMax)*vCitizenCloth;
  diffuseColor.rgb*=mix(vec3(1.0),citizenDye,0.83*fabric);`);
 };
 m.customProgramCacheKey=()=> 'city-cloth-dye-v1';return m;
}
function avatar(rig,actor){
 const container=new T.Group(),model=cloneRig(rig.source);container.add(model);container.scale.setScalar(rig.scale*actor.size);
 model.position.y-=rig.floor;
 const meshes=[];model.traverse(o=>{if(o.isMesh){
  meshes.push(o);o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
  if(!rig.originalCitizen&&actor.tint!==0xffffff){if(rig.forward==='x')o.material=dyeMaterial(o.material,actor.tint);else{o.material=o.material.clone();o.material.color.multiply(new T.Color(actor.tint).lerp(new T.Color(0xffffff),.8));}}
 }});
 const mixer=new T.AnimationMixer(model),actions={};for(const [k,clip] of Object.entries(rig.clips))actions[k]=mixer.clipAction(clip);
 actions.idle.play();actions.idle.time=actor.index%5*.69;mixer.update(0);
 return {container,model,meshes,mixer,actions,state:'idle',forward:rig.forward,rig};
}
function setAnimation(v,state,dt,speed){
 if(!v.actions[state])state='idle';
 if(state!==v.state){v.actions[v.state].fadeOut(.22);v.actions[state].reset().setEffectiveWeight(1).fadeIn(.22).play();v.state=state;}
 if(state==='walk')v.actions.walk.setEffectiveTimeScale(T.MathUtils.clamp(speed/1.10,.5,1.3));
 v.mixer.update(dt);
}
export function createCityLife(city,daniel,assets={}){
 const group=new T.Group();group.name='População e comércio das ruas';city.group.add(group);
 const rigs=new Map();if(daniel)rigs.set('common',template(daniel.root.children[0],Object.values(daniel.actions).map(a=>a.getClip()),'x',1.77,true));
 const roster=[],routes=streetRoutes(city);
 let seed=87341;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 function resident(route,kind,progress=0,role=null){
  const index=roster.length,a=route[0],b=route[1],root=new T.Group();root.name='Morador '+index;root.visible=false;group.add(root);
  root.position.set(T.MathUtils.lerp(a.x,b.x,progress),0,T.MathUtils.lerp(a.z,b.z,progress));root.position.y=city.height(root.position.x,root.position.z);
  const end=route[route.length-1];const door=city.buildings.filter(b=>b.door&&distance(b.door,end)<18&&city.free(b.door.x,b.door.z)).sort((a,b)=>distance(a.door,end)-distance(b.door,end)).find(b=>clearSegment(city,end,b.door))?.door;
  const type=role==='noble'?'nobleman':role==='woman'?'woman':index%7===3?'woman':index%13===7?'nobleman':'common';
  const citizen=citizenFor(index,role);
  const profile=ageProfile(cityProfile(index,role||kind,citizen.female),citizen);
  const n={root,index,type,profile,citizen,route,kind,home:door||end,hasDoor:!!door,goal:progress>.8?0:1,
   baseSpeed:(citizen.age==='elder'?.61:citizen.age==='child'?.90:.78)+rand()*.20,size:.97+rand()*.06,tint:colors[index%colors.length],wait:rand()*2.2,
   heading:Math.atan2(b.x-a.x,b.z-a.z),view:null,state:'idle',nightHome:false,retired:false,chatUntil:0,chatWith:null,nextChat:10+rand()*22,workUntil:0};
  roster.push(n);return n;
 }
 for(const r of routes){
  const n=r.kind==='avenue'||r.kind==='bridge'?2:1;
  for(let j=0;j<n;j++)resident(r.points,r.kind,(j+.15+rand()*.5)/n);
 }
 // Specific workers at real entrance or riverfront; each has a shift and a partner.
 const stations=[
  {x:-4.3,z:142,role:'porter'},{x:3.4,z:136,role:'merchant'},
  {x:-4.2,z:86,role:'watch'},{x:4.2,z:71,role:'watch'},
  {x:-5.4,z:29,role:'merchant'},{x:-6.0,z:20,role:'woman'},
  {x:5.5,z:-20,role:'noble'},{x:4.9,z:-30,role:'watch'},
  {x:5.6,z:57,role:'woman'},{x:-5.8,z:-48,role:'scribe'},
  {x:46.5,z:86,role:'porter'},{x:-46.5,z:132,role:'merchant'}
 ];
 const standGroup=new T.Group();group.add(standGroup);
 const tableGeo=new T.BoxGeometry(1,1,1),wood=new T.MeshStandardMaterial({color:0x795735,roughness:.9});
 const potMat=new T.MeshStandardMaterial({color:0x9d6746,roughness:.9});
 function stock(x,z){
  // Small roadside stock, using original market props where available.
  const stand=new T.Group();stand.position.set(x,city.height(x,z),z);standGroup.add(stand);
  const table=new T.Mesh(tableGeo,wood);table.scale.set(.85,.12,.65);table.position.y=.48;stand.add(table);table.castShadow=true;table.receiveShadow=true;
  for(const sx of [-.32,.32])for(const sz of [-.22,.22]){const leg=new T.Mesh(tableGeo,wood);leg.scale.set(.09,.48,.09);leg.position.set(sx,.24,sz);stand.add(leg);}
  if(assets.basket)placeModel(assets.basket,stand,{x:-.14,y:.54,z:0,height:.22});else{const pot=new T.Mesh(new T.CylinderGeometry(.14,.11,.20,12),potMat);pot.position.set(-.18,.64,0);stand.add(pot);}
  if(assets.pot)placeModel(assets.pot,stand,{x:.22,y:.54,z:.05,height:.27});
  if(city.addObstacle)city.addObstacle(x,z,.85,.65);
 }
 for(const s of stations){
  const a=findPoint(city,s.x,s.z),b=a&&findPoint(city,a.x,a.z+4.3);
  if(!a||!b||!clearSegment(city,a,b)||distance(a,b)<1.5)continue;
  const n=resident([a,b],s.role==='watch'?'patrol':'station',0,s.role);n.station=a;n.goal=0;
  if(s.role==='merchant'||s.role==='porter'){
   const x=a.x+Math.sign(a.x||1)*1.05,z=a.z;
   if(city.free(x,z)&&!routes.some(r=>r.points.some(p=>distance(p,point(x,z))<1.5)||r.points.slice(1).some((p,i)=>{const q=r.points[i];const dx=p.x-q.x,dz=p.z-q.z,u=T.MathUtils.clamp(((x-q.x)*dx+(z-q.z)*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-q.x-u*dx,z-q.z-u*dz)<1.1;})))stock(x,z);
  }
 }
 const api={group,npcs:roster,register(name,gltf,person=null){const r=template(gltf.scene,gltf.animations,'z',person?.height||(name==='woman'?1.66:1.77),!person&&name==='woman');if(person){for(const c of gltf.animations)r.clips[c.name]=c;r.originalCitizen=true;}rigs.set(name,r);for(const n of visible)if((n.type===name||n.citizen?.id===name)&&n.view&&n.view.rig!==r){dispose(n);activate(n);}},update,nearCount:0,visibleCount:0,stats:{population:roster.length,routes:routes.length,stalls:standGroup.children.length,doorHomes:roster.filter(n=>n.hasDoor).length},get rigs(){return rigs.size;}};
 let selection=0,lastQuality='',nightMode=false,eveningStart=-Infinity,duskArmed=true,visible=new Set();
 function dispose(n){
  if(!n.view)return;const v=n.view;v.mixer.stopAllAction();v.mixer.uncacheRoot(v.model);n.root.remove(v.container);
  if(!v.rig.originalCitizen&&n.tint!==0xffffff)v.meshes.forEach(m=>m.material.dispose());n.view=null;n.root.visible=false;
 }
 function activate(n){
  const rig=rigs.get(n.citizen?.id)||rigs.get(n.type)||rigs.get('common');if(!rig)return;
  if(n.view)return;n.view=avatar(rig,n);n.root.add(n.view.container);n.view.container.rotation.y=rig.forward==='x'?-Math.PI/2:0;n.root.rotation.y=n.heading;n.root.visible=true;
 }
 function face(n,dx,dz,dt){if(Math.hypot(dx,dz)<.01)return;n.heading+=wrap(Math.atan2(dx,dz)-n.heading)*Math.min(1,dt*5);}
 function stepTo(n,target,dt,player){
  const p=n.root.position,dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);
  if(d<.17)return false;
  face(n,dx,dz,dt);
  if(Math.abs(wrap(Math.atan2(dx,dz)-n.heading))>.65)return false;
  const s=Math.min(d,n.baseSpeed*dt),x=p.x+dx/d*s,z=p.z+dz/d*s;
  if(distance(p,player)<.70&&Math.hypot(x-player.x,z-player.z)<distance(p,player))return false;
  if(!city.free(x,z))return false;
  // Avoid stepping into nearby residents. Different lanes do most of the work.
  const blocking=n.view&&[...visible].find(o=>o!==n&&o.root.visible&&Math.hypot(x-o.root.position.x,z-o.root.position.z)<.51&&distance(p,o.root.position)>.39&&Math.hypot(x-o.root.position.x,z-o.root.position.z)<distance(p,o.root.position));
  if(blocking)return false;
  p.set(x,city.height(x,z),z);return true;
 }
 function update(dt,time,night,player,quality='balanced',speaker=null){
  dt=T.MathUtils.clamp(dt,0,.10);
  if(night>.74)nightMode=true;else if(night<.42)nightMode=false;
  if(night<.08)duskArmed=true;else if(night>.18&&duskArmed){duskArmed=false;eveningStart=time;}
  selection-=dt;const setting=config[quality]||config.balanced;
  if(selection<=0||quality!==lastQuality){
   selection=.45;lastQuality=quality;
   const candidates=roster.filter(n=>!n.retired&&distance(n.root.position,player)<setting.radius+ (n.view?7:0));
   candidates.sort((a,b)=>distance(a.root.position,player)-(a.view?3:0)-(distance(b.root.position,player)-(b.view?3:0)));
   const wanted=new Set(candidates.slice(0,setting.count));if(speaker&&roster.includes(speaker)){wanted.add(speaker);if(wanted.size>setting.count){const last=[...wanted].reverse().find(n=>n!==speaker);wanted.delete(last);}}
   for(const n of visible)if(!wanted.has(n))dispose(n);
   visible=wanted;for(const n of visible)activate(n);
  }
  for(const n of roster){
   const p=n.root.position,d=distance(p,player),isSpeaker=n===speaker;
   if(!nightMode&&n.retired){n.retired=false;n.goal=n.route.length-1;n.wait=1+n.index%3;} 
   const returning=nightMode&&n.kind!=='patrol'&&n.index%5!==0;
   if(n.retired){n.state='home';continue;}
   let state='idle',moving=false;
   if(isSpeaker){face(n,player.x-p.x,player.z-p.z,dt);state='talk';}
   else if(n.kind!=='patrol'&&n.index%4===0&&time>=eveningStart+n.index%3&&time<eveningStart+n.index%3+5){state='pray';}
   else if(n.chatWith&&time<n.chatUntil&&d>1.3&&distance(p,n.chatWith.root.position)<2.6&&!returning){
    face(n,n.chatWith.root.position.x-p.x,n.chatWith.root.position.z-p.z,dt);state=((time+n.index)%3<1.7)?'talk':'idle';
   }else{
    n.chatWith=null;
    if(returning){
     // Follow the existing segment(s) to its residential end instead of teleporting.
     const target=n.route[Math.min(n.route.length-1,n.goal)]; 
     if(distance(p,n.home)<.3){n.nightHome=true;state='idle';if(d>9){n.retired=true;dispose(n);visible.delete(n);}else if(n.index%4===0)state='pray';}
     else{n.nightHome=false;if(n.goal===n.route.length-1&&(distance(p,target)<.25||n.onHomePath)){n.onHomePath=true;moving=stepTo(n,n.home,dt,player);}else{if(distance(p,target)<.22)n.goal=Math.min(n.goal+1,n.route.length-1);moving=stepTo(n,n.route[n.goal],dt,player);}}
    }else if(n.onHomePath&&distance(p,n.route[n.route.length-1])>.23){moving=stepTo(n,n.route[n.route.length-1],dt,player);}
    else if(n.kind==='station'){
     n.nightHome=false;n.onHomePath=false;
     const t=n.station||n.route[0];
     if(distance(p,t)>.23)moving=stepTo(n,t,dt,player);
     else{face(n,player.x-p.x,player.z-p.z,dt*.18);state=n.profile.kind==='merchant'?(d<4?'talk':(time+n.index)%9<3?'look':'idle'):n.profile.role==='Carregador'?(time+n.index)%8<4?'carry':'idle':(time+n.index)%9<3?'look':'idle';}
    }else{
     n.nightHome=false;n.onHomePath=false;
     const target=n.route[n.goal];
     if(n.wait>0){n.wait-=dt;state=nightMode&&(n.index%5===0)&&(time+n.index)%12<5?'pray':'idle';}
     else if(distance(p,target)<.23){n.goal=(n.goal+1)%n.route.length;n.wait=.9+(n.index%4)*.45;}
     else moving=stepTo(n,target,dt,player);
    }
    if(!returning&&n.kind!=='patrol'&&n.view&&time>n.nextChat&&d>2.5&&d<20){
     n.nextChat=time+18+n.index%9;
     const partner=[...visible].find(o=>o!==n&&o!==speaker&&o.kind!=='patrol'&&!o.chatWith&&distance(p,o.root.position)>.7&&distance(p,o.root.position)<2.1);
     if(partner){n.chatWith=partner;partner.chatWith=n;n.chatUntil=partner.chatUntil=time+4.5;moving=false;state='talk';}
    }
   }
   if(moving)state='walk';n.state=state;
   if(n.view){n.root.rotation.y=n.heading;n.root.visible=!n.retired;
    const near=d<20;for(const o of n.view.meshes)o.castShadow=near&&quality!=='low';
    setAnimation(n.view,state,dt,n.baseSpeed);
   }
  }
  api.visibleCount=[...visible].filter(n=>n.root.visible).length;
  api.nearCount=[...visible].filter(n=>n.root.visible&&distance(n.root.position,player)<18).length;
 }
 return api;
}
export async function loadCityVariants(life){
 const loader=new GLTFLoader();
 const people=loadCitizens().then(rows=>{for(const {c,gltf} of rows)life.register(c.id,gltf,c);});
 await Promise.all([['woman','noblewoman.glb'],['nobleman','nobleman.glb']].map(async([name,file])=>{
  try{life.register(name,await loader.loadAsync('./assets/'+file));}catch(e){console.warn('Variante urbana indisponível:',name,e);}
 }));
 await people;
}
