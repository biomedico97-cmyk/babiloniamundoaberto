import {questNear,advanceQuest,questHUD,resetQuests,currentMission,target as questTarget} from './map-quests.js?v=611';
import {createLionEncounter,createQuestBeacon} from './lion-hunt.js';
import {createSoldierBattle} from './sword-battle.js';
import {createControls} from './controls.js?v=543';
import {createMultiplayer} from './multiplayer.js';
import {createAAA,radianceSky,normalFromHeight} from './aaa-render.js?v=618';
import {createCinematic} from "./cinematic.js?v=545";
import * as THREE from './vendor/three.module.js';
import {RoomEnvironment} from './vendor/RoomEnvironment.js';
import {createPoolWater,poolStone,poolLightGLSL} from './pool-water.js?v=613';
import {loadStaticGLB} from './vendor/static-glb.js';
import {createBirdFlocks,skyState} from './world-life.js';
import {loadDaniel} from './daniel.js?v=45';
import {loadNoblewoman} from './noblewoman.js';
import {noblemanProfile} from './npc-dialogue.js';
import {createSocialDirector,dialogueFor,purchaseOffer} from './npc-dialogue.js';
import {POOL,poolState,jumpHeight,diveStep} from './pool-motion.js';
import {createGardens} from './gardens.js?v=41';
import {createMarket} from './market.js?v=41';
import {loadCitizens} from './citizens.js';
import {createOriginalMarket} from './original-market.js';
import {createRoyalHall,palaceGround,HALL_FLOOR} from './royal-hall.js?v=50';
import {hallShaftGLSL} from './royal-lighting.js';
import {createCity} from './city.js?v=617';
import {createCityLife,loadCityVariants} from './city-life.js';
import {createTorch,prepareForgeFire,setForgeQuality} from './torch-fire.js?v=41';
import {createArcaneEncounter} from './arcane-vfx.js?v=42';
import {createGuardianSplatPilot} from './guardian-splats.js';
import {configureMenu,setMenuError,markSave,setLocation,showMenu,hideMenu,applySettings,getSettings} from './menu-ui.js';
import {writeSave,validateSave} from './game-save.js';
const $=id=>document.getElementById(id);
const view=$('view'), panel=$('panel'), start=$('start'), err=$('error');
let renderer;
try { renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'}); }
catch(e){setMenuError('WebGL 2 indisponível neste navegador. Abra em um navegador com aceleração gráfica ativada.');throw e;}
view.appendChild(renderer.domElement);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
// Filtros anisotrópicos mantêm a textura legível em ângulo rasante: o piso repete o
// mapa 14x22 vezes. Em mesa o cap de 4 deixava de lado o resto do que o GPU oferece;
// em celular o cap de 4 continua, para não acrescentar custo de filtro onde o FPS aperta.
const texAniso=Math.min(renderer.capabilities.getMaxAnisotropy(),matchMedia('(pointer:coarse)').matches?4:8);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(64,1,.1,110);
const multiplayer=createMultiplayer(scene);
const sky=new THREE.Color(0x9fbed3);scene.background=sky;
scene.fog=new THREE.FogExp2(0xa8bbc2,.0055);
const sun=new THREE.DirectionalLight(0xffdeb1,3.0);sun.position.set(-19,15,-11);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-35,right:35,top:40,bottom:-40,near:.5,far:110});sun.shadow.bias=-.00035;sun.shadow.normalBias=.025;sun.target.position.set(0,0,-9);scene.add(sun,sun.target);
const hemi=new THREE.HemisphereLight(0xb9d6f5,0x514235,.72);scene.add(hemi);
const fill=new THREE.DirectionalLight(0x9eb8e0,.18);fill.position.set(12,12,-10);scene.add(fill);
let seed=737;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
function texCanvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c}
// Multiscale tileable noise for albedo, height and roughness.
function hash2(x,y){let a=Math.imul(x,374761393)+Math.imul(y,668265263);a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967295;}
function noise(x,y,period=256){let ix=Math.floor(x),iy=Math.floor(y),f=x-ix,g=y-iy;f=f*f*(3-2*f);g=g*g*(3-2*g);const wrap=i=>((i%period)+period)%period;let a=hash2(wrap(ix),wrap(iy)),b=hash2(wrap(ix+1),wrap(iy)),c=hash2(wrap(ix),wrap(iy+1)),d=hash2(wrap(ix+1),wrap(iy+1));return (a+(b-a)*f)+(c+(d-c)*f-a-(b-a)*f)*g;}
// Seam-continuous spherical radiance panoramas; all clouds are baked offline.
// Texture sampling and prefiltered image-based lighting are inexpensive on mobile.
async function skyTexture(url,fallback){
 try {let t=await new THREE.TextureLoader().loadAsync(url);
  if(matchMedia('(pointer:coarse)').matches&&t.image.width>2048){const full=t;t=new THREE.CanvasTexture(texCanvas(2048,1024,(g,w,h)=>g.drawImage(full.image,0,0,w,h)));full.dispose();}
  t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;return t;}
 catch(error){console.warn('Céu alternativo:',error);return fallback;}
}
const fallbackSky=new THREE.CanvasTexture(texCanvas(512,256,(g,w,h)=>{
 const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#3675bd');gr.addColorStop(.49,'#c6dce1');gr.addColorStop(.55,'#ad9a7c');gr.addColorStop(1,'#655139');g.fillStyle=gr;g.fillRect(0,0,w,h);
}));fallbackSky.mapping=THREE.EquirectangularReflectionMapping;fallbackSky.colorSpace=THREE.SRGBColorSpace;
const fallbackNight=new THREE.CanvasTexture(texCanvas(512,256,(g,w,h)=>{
 const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#0c142b');gr.addColorStop(.49,'#30455e');gr.addColorStop(.56,'#111821');gr.addColorStop(1,'#070a11');g.fillStyle=gr;g.fillRect(0,0,w,h);
}));fallbackNight.mapping=THREE.EquirectangularReflectionMapping;fallbackNight.colorSpace=THREE.SRGBColorSpace;
const [env,envNight,clearDay,clearNight,cloudLayer]=await Promise.all([
 skyTexture('./assets/sky-day.webp',fallbackSky),skyTexture('./assets/sky-night.webp',fallbackNight),
 skyTexture('./assets/sky-clear-day.webp',null),skyTexture('./assets/sky-clear-night.webp',null),skyTexture('./assets/sky-clouds.webp',null)
]);
const pmrem=new THREE.PMREMGenerator(renderer);
// Low-resolution convolution retained for illumination; full-resolution pano is visual only.
function prefilterSky(t){
 const low=radianceSky(t.image,t===envNight);
 const rt=pmrem.fromEquirectangular(low);low.dispose();return rt;
}
const roomEnv=new RoomEnvironment();
const dayLighting=prefilterSky(env),nightLighting=prefilterSky(envNight),roomLighting=pmrem.fromScene(roomEnv,.04);roomEnv.dispose();
scene.environment=dayLighting.texture;scene.environmentIntensity=.28;scene.background=env;scene.backgroundIntensity=1.05;
// Moving photographic cloud layer. Directions are world-relative but camera translation
// is removed, so sky stays at infinity, including in the planar water reflection.
const animatedSky=Boolean(clearDay&&clearNight&&cloudLayer);
let skyMaterial=null;
if(animatedSky){
 for(const t of [clearDay,clearNight,cloudLayer]){
  t.mapping=THREE.UVMapping;t.wrapS=THREE.RepeatWrapping;t.wrapT=THREE.ClampToEdgeWrapping;t.needsUpdate=true;
 }
 skyMaterial=new THREE.ShaderMaterial({
  side:THREE.BackSide,depthTest:true,depthWrite:false,depthFunc:THREE.LessEqualDepth,
  uniforms:{dayMap:{value:clearDay},nightMap:{value:clearNight},cloudMap:{value:cloudLayer},drift:{value:0},nightMode:{value:0},sunset:{value:0},sunDirection:{value:sun.position.clone().normalize()},moonDirection:{value:new THREE.Vector3(.25,.5,-.83).normalize()},moonVisible:{value:0}},
  vertexShader:`varying vec3 vDirection;
  void main(){
   vDirection=position;
   vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);
   gl_Position=clip.xyww;
  }`,
  fragmentShader:`varying vec3 vDirection;
  uniform sampler2D dayMap,nightMap,cloudMap;
  uniform float drift,nightMode,sunset,moonVisible;uniform vec3 sunDirection,moonDirection;
  const float PI=3.14159265359;
  vec4 sampleSpherical(sampler2D tex,vec2 uv){
   // Correct derivative across atan's seam to avoid a blurred vertical line.
   vec2 gx=dFdx(uv),gy=dFdy(uv);
   gx.x-=floor(gx.x+0.5);gy.x-=floor(gy.x+0.5);
   return textureGrad(tex,uv,gx,gy);
  }
  void main(){
   vec3 d=normalize(vDirection);
   vec2 uv=vec2(atan(d.z,d.x)/(2.0*PI)+0.5,asin(clamp(d.y,-1.0,1.0))/PI+0.5);
   float altitude=clamp(d.y,0.0,1.0);
   float above=smoothstep(-0.055,0.035,d.y);
   float angle=acos(clamp(dot(d,sunDirection),-1.0,1.0));
   float moonAngle=acos(clamp(dot(d,moonDirection),-1.0,1.0));
   vec3 dayColor=sampleSpherical(dayMap,uv).rgb;
   vec3 nightColor=sampleSpherical(nightMap,uv).rgb;
   // Long optical paths tint the horizon amber and the zenith violet-blue.
   float horizon=exp(-altitude*5.2);
   float west=0.26+0.74*exp(-angle*1.45);
   vec3 twilight=mix(vec3(.075,.12,.25),mix(vec3(.48,.145,.095),vec3(1.0,.48,.13),west),horizon);
   twilight+=vec3(.32,.092,.045)*exp(-angle*4.1);
   vec3 clearColor=mix(dayColor,twilight,sunset*above);
   clearColor=mix(clearColor,nightColor,nightMode);
   float sunFade=(1.0-nightMode)*smoothstep(-.055,.045,sunDirection.y);
   float aureole=exp(-angle*13.0)*.34+exp(-angle*43.0)*.64;
   vec3 sunGlow=mix(vec3(1.0,.82,.53),vec3(1.0,.36,.065),sunset);
   clearColor+=sunGlow*aureole*sunFade;
   float solarDisk=1.0-smoothstep(.010,.014,angle);
   clearColor+=sunGlow*solarDisk*5.5*sunFade;
   float lunarDisk=1.0-smoothstep(.010,.014,moonAngle);
   clearColor+=vec3(.34,.48,.78)*exp(-moonAngle*18.0)*.25*moonVisible;
   clearColor+=vec3(.72,.80,.93)*lunarDisk*moonVisible;
   vec2 cloudUV=vec2(uv.x-drift+0.006*altitude*sin(drift*2.0*PI),uv.y);
   vec4 cloud=sampleSpherical(cloudMap,cloudUV);
   float brightness=dot(cloud.rgb,vec3(0.2126,0.7152,0.0722));
   vec3 roseCloud=mix(vec3(.21,.072,.12),vec3(1.0,.44,.18),smoothstep(.07,.8,brightness));
   roseCloud*=.72+.32*west;
   vec3 cloudColor=mix(cloud.rgb,roseCloud,sunset);
   float lunarLight=.30+.70*exp(-moonAngle*3.0);
   vec3 moonCloud=vec3(.017,.033,.075)*(.18+brightness)*lunarLight;
   cloudColor=mix(cloudColor,moonCloud,nightMode);
   gl_FragColor=vec4(mix(clearColor,cloudColor,cloud.a),1.0);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
 });
 const dome=new THREE.Mesh(new THREE.SphereGeometry(1,48,24),skyMaterial);
 dome.name='Céu atmosférico animado';dome.frustumCulled=false;dome.renderOrder=100000;
 scene.background=null;scene.add(dome);
 // PMREM render targets already contain the fixed ambient lighting; the original
 // composite maps are only kept if we need the static-sky fallback.
 env.dispose();envNight.dispose();
}

const textureSources=[];
function loadImage(url){return new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>resolve(null);img.src=url;});}
const [atlas,reliefAtlas]=await Promise.all([loadImage('./assets/material-atlas.webp'),loadImage('./assets/relief-atlas.webp')]);
function quadrant(img,index,ctx,w,h){const half=img.width/2,hh=img.height/2;ctx.drawImage(img,(index%2)*half+3,Math.floor(index/2)*hh+3,half-6,hh-6,0,0,w,h);}

function materialTexture(kind){
 const w=512,h=512;const c=document.createElement('canvas'),b=document.createElement('canvas'),r=document.createElement('canvas');c.width=b.width=r.width=w;c.height=b.height=r.height=h;
 const g=c.getContext('2d'),n=b.getContext('2d'),rg=r.getContext('2d');const a=g.createImageData(w,h),d=n.createImageData(w,h),ro=rg.createImageData(w,h);
 const glaze=kind==='glaze',floor=kind==='floor',wood=kind==='wood',metal=kind==='metal',marble=kind==='marble';
 const rows=floor?4:glaze?8:wood?1:4,cols=floor?3:glaze?5:wood?6:4;const palettes=glaze?[[12,48,79],[16,62,96],[18,72,105],[17,51,83]]:floor?[[148,126,96],[161,139,109],[119,104,84]]:marble?[[167,140,105],[181,155,121]]:wood?[[66,40,23],[87,53,30],[94,61,34]]:metal?[[180,131,62],[140,96,42],[195,145,65]]:[[157,125,88],[173,143,104],[142,112,77]];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let gy=y/h*rows,iy=Math.floor(gy),gx=x/w*cols+((!wood&&!floor&&iy%2)?0.5:0),ix=Math.floor(gx);
  const u=gx-ix,v=gy-iy,edge=wood?Math.min(u,1-u)*w/cols:Math.min(u*w/cols,(1-u)*w/cols,v*h/rows,(1-v)*h/rows);
  const p=palettes[Math.floor(hash2(ix%cols,iy%rows)*palettes.length)];
  const coarse=noise(x/32,y/32,16),med=noise(x/8,y/8,64),fine=noise(x/2,y/2,256),grain=hash2(x,y);let height=.60+(coarse-.5)*.13+(med-.5)*.08+(fine-.5)*.06;
  let mod=(coarse-.5)*(glaze?31:40)+(med-.5)*21+(fine-.5)*14+(grain-.5)*15;
  if(wood){let grain2=noise(x/1.5,y/89,512);mod+=Math.sin(x*.24+coarse*5)*8+(grain2-.5)*38;height+=grain2*.15;}
  if(metal){mod+=Math.sin(x*.43+med*5)*3; height+=fine*.12;}
  if(!glaze&&!wood&&!metal&&Math.abs(noise(x/15,y/24,64)-.44)<.011){mod-=22;height-=.06;}
  const chipping=(med-.5)*4;let border=metal||marble?1:THREE.MathUtils.smoothstep(edge+chipping,1.2,4.3);
  const recess=metal||marble?1:Math.min(1,edge/5);height=.16+(height-.16)*border;
  const idx=(y*w+x)*4;
  for(let k=0;k<3;k++){const base=p[k]+mod+(1-recess)*-11;const mortar=glaze?22:wood?32:63;a.data[idx+k]=THREE.MathUtils.clamp(mortar+(base-mortar)*border,0,255);d.data[idx+k]=THREE.MathUtils.clamp(height*255,0,255);ro.data[idx+k]=THREE.MathUtils.clamp((glaze?.43:metal?.42:wood?.75:.82)*255+(coarse-.5)*62+(1-border)*55,0,255);}
  a.data[idx+3]=d.data[idx+3]=ro.data[idx+3]=255;
 }
 g.putImageData(a,0,0);n.putImageData(d,0,0);rg.putImageData(ro,0,0);
 // Image-generated albedo atlas is cropped at runtime into repeating PBR surfaces.
 if(atlas){const idx=glaze?0:wood?2:metal?3:1;
  if(marble){g.drawImage(atlas,atlas.width*.66,atlas.height*.025,atlas.width*.225,atlas.height*.079,0,0,w,h);}else quadrant(atlas,idx,g,w,h);
  const col=g.getImageData(0,0,w,h);
  for(let i=0;i<col.data.length;i+=4){const rr=col.data[i]/255,gg=col.data[i+1]/255,bb=col.data[i+2]/255;
    let l=.21*rr+.72*gg+.07*bb;let ht=glaze?(.25+.65*Math.max(0,bb-Math.min(rr,gg))+.18*l):(.18+.72*l);
    if(metal)ht=.33+.38*l;
    for(let j=0;j<3;j++){d.data[i+j]=THREE.MathUtils.clamp(ht*255,0,255);ro.data[i+j]=THREE.MathUtils.clamp((glaze?.52:metal?.50:wood?.82:.88)*255+(0.5-l)*35,0,255);}}
  n.putImageData(d,0,0);rg.putImageData(ro,0,0);
 }

 const map=new THREE.CanvasTexture(c),bump=new THREE.CanvasTexture(b),rough=new THREE.CanvasTexture(r);map.colorSpace=THREE.SRGBColorSpace;
 for(const t of [map,bump,rough]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=texAniso;}
 // O normal derivado ficava sem filtro anisotrópico nenhum, nitidez diferente do albedo.
 const normalMap=normalFromHeight(b);normalMap.wrapS=normalMap.wrapT=THREE.RepeatWrapping;normalMap.anisotropy=texAniso;
 const set={kind,map,bumpMap:bump,normalMap,roughnessMap:rough,clones:[]};textureSources.push(set);return set;
}
// Caldera material maps are baked offline: no runtime shader baking or external API.
async function calderaTexture(kind,folder='caldera'){
 const loaded=await Promise.all(['base','normal','orm'].map(async name=>{try{return await new THREE.TextureLoader().loadAsync('./assets/'+folder+'/'+kind+'-'+name+'.webp'+(folder==='royal-pbr'?'?v=2':''));}catch(e){return null;}}));
 if(loaded.some(t=>!t)){loaded.forEach(t=>t?.dispose());console.warn('Material Caldera indisponível:',kind);return null;}
 const [map,normalMap,orm]=loaded;map.colorSpace=THREE.SRGBColorSpace;
 for(const t of loaded){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=texAniso;}
 return {kind,map,normalMap,roughnessMap:orm,orm,clones:[]};
}
const [pbrStone,pbrCedar,pbrBrass,pbrHammer,pbrCeramic]=await Promise.all(['stone','cedar','brass','hammer','ceramic'].map(async kind=>{if(kind==='stone'||kind==='brass'){const vtd=await calderaTexture(kind,'vtd');if(vtd)return vtd;}return calderaTexture(kind);}));
const stoneTex=pbrStone||materialTexture('stone'),blueTex=materialTexture('glaze'),floorTex=materialTexture('floor'),woodTex=materialTexture('wood'),metalTex=pbrHammer||materialTexture('metal'),marbleTex=materialTexture('marble');
const cedarTex=pbrCedar||woodTex,brassTex=pbrBrass||metalTex,ceramicTex=pbrCeramic||blueTex;
const [newGold,newBronze,newMarble]=await Promise.all(['royal-gold','royal-bronze','royal-marble'].map(kind=>calderaTexture(kind,'royal-pbr')));
const palaceGoldTex=newGold||brassTex,palaceBronzeTex=newBronze||metalTex,palaceMarbleTex=newMarble||marbleTex;
// O latão vinha sem relevo nenhum: vtd/brass-normal.webp tinha 4 valores únicos em 768²
// dentro de 1 KB, e o caldera/brass-normal, que é o fallback, idem. Latão veste os metais da
// cidade, as fontes dos jardins e os frisos do salão, então era o metal mais visto e o pior
// servido. tools/bake_brass_detail.py deriva um normal do próprio base+orm do conjunto; se o
// arquivo faltar, o mapa achatado continua no lugar e o resto do material não é tocado.
if(pbrBrass){const brassNormal=await new THREE.TextureLoader().loadAsync('./assets/brass-pbr/brass-normal.webp')
 .catch(error=>{console.warn('Normal do latão indisponível:',error);return null;});
 if(brassNormal){brassNormal.wrapS=brassNormal.wrapT=THREE.RepeatWrapping;brassNormal.anisotropy=texAniso;pbrBrass.normalMap.dispose();pbrBrass.normalMap=brassNormal;}}
// Painel da Porta de Ishtar (leoes dourados em tijolo azul), arte unica do menu;
// se o arquivo faltar, a cidade usa o painel de canvas pintado como fallback.
const ishtarTex=await new THREE.TextureLoader().loadAsync('./assets/ishtar-lions.jpg?v=1')
 .then(t=>{t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=texAniso;return t;})
 .catch(error=>{console.warn('Painel da Porta de Ishtar indisponível:',error);return null;});
const materialCache=new Map();
function mapped(tex,rx,ry,roughness,metalness=0){
 const key=[tex.kind,rx,ry,roughness,metalness].join('|');if(materialCache.has(key))return materialCache.get(key);
 const m=tex.map.clone(),r=tex.roughnessMap.clone();m.repeat.set(rx,ry);r.repeat.set(rx,ry);tex.clones.push(m);
 const options={map:m,roughnessMap:r,roughness:Math.min(1,roughness*1.3),metalness};
 if(tex.orm){
  const n=tex.normalMap.clone();n.repeat.set(rx,ry);
  options.normalMap=n;options.normalScale=new THREE.Vector2(tex.kind==='stone'?.8:1,tex.kind==='stone'?.8:1);
  options.aoMap=r;options.aoMapIntensity=.65;
  options.metalnessMap=r;options.metalness=metalness>0?1:0;
  options.roughness=1;
 }else{const n=tex.normalMap.clone();n.repeat.set(rx,ry);options.normalMap=n;const ns=tex.kind==='glaze'?1.25:.55;options.normalScale=new THREE.Vector2(ns,ns);}
 const mat=new THREE.MeshStandardMaterial(options);materialCache.set(key,mat);return mat;
}
const stone=mapped(stoneTex,1,1,.83),sand=mapped(stoneTex,2,2,.88),blue=mapped(blueTex,1,1,.7,.04),floor=mapped(floorTex,14,22,.92),gold=new THREE.MeshStandardMaterial({map:palaceBronzeTex.map,normalMap:palaceBronzeTex.normalMap,normalScale:new THREE.Vector2(.9,.9),metalness:.8,roughness:.25}),goldBright=new THREE.MeshStandardMaterial({map:palaceGoldTex.map,normalMap:palaceGoldTex.normalMap,normalScale:new THREE.Vector2(.9,.9),metalness:.8,roughness:.25}),blueVase=new THREE.MeshStandardMaterial({map:blueTex.map,normalMap:blueTex.normalMap,normalScale:new THREE.Vector2(.8,.8),metalness:.8,roughness:.25}),dark=new THREE.MeshStandardMaterial({color:0x203429,roughness:.88}),marble=mapped(palaceMarbleTex,1,1,.81),wood=mapped(cedarTex,3,1,.9),green=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.82,side:THREE.DoubleSide,vertexColors:true});
const unit=new THREE.BoxGeometry(1,1,1),rounded=new THREE.BoxGeometry(1,1,1,3,3,3);
const rp=rounded.attributes.position,rn=rounded.attributes.normal;
for(let i=0;i<rp.count;i++){const orig=new THREE.Vector3(rp.getX(i),rp.getY(i),rp.getZ(i));const p=orig.clone();for(const a of ['x','y','z'])if(Math.abs(p[a])<.49)p[a]=Math.sign(p[a])*.463;const q=p.clone().clampScalar(-.463,.463),n=p.clone().sub(q).normalize();p.copy(q).addScaledVector(n,.037);rp.setXYZ(i,p.x,p.y,p.z);rn.setXYZ(i,n.x,n.y,n.z);}
const cyl=new THREE.CylinderGeometry(1,1,1,12),colliders=[];
function box(x,y,z,w,h,d,mat=stone,block=false,cast=true){const o=new THREE.Mesh(Math.max(w,h,d)<3.9&&Math.min(w,h,d)>.17?rounded:unit,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=cast;o.receiveShadow=true;scene.add(o);if(block)colliders.push([x-w/2,x+w/2,z-d/2,z+d/2]);return o}
function cylinder(x,y,z,r,h,mat=stone,rTop=r){let o=new THREE.Mesh(rTop===r?cyl:new THREE.CylinderGeometry(rTop,r,1,20),mat);o.position.set(x,y,z);o.scale.set(rTop===r?r:1,h,rTop===r?r:1);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o}
function band(x,y,z,w,d,mat=gold){box(x,y,z,w,.12,d,mat);}
// A genuine opening in the paving for the sunken basin.
box(-9.65,-.35,0,12.7,.68,51,mapped(floorTex,5.6,22,.92),false,false);
box(9.65,-.35,0,12.7,.68,51,mapped(floorTex,5.6,22,.92),false,false);
box(0,-.35,-17,6.6,.68,17,mapped(floorTex,2.9,7.3,.92),false,false);
box(0,-.35,18,6.6,.68,15,mapped(floorTex,2.9,6.5,.92),false,false);
for(const s of [-1,1]){
 box(s*14.8,5.25,0,1,10.5,47,mapped(blueTex,16,5,.84,.035),true);
 box(s*14.1,1.1,0,.34,2.2,47,mapped(stoneTex,16,2,.82));
 for(const y of [2.25,2.52,8.55,9.18,10.42])box(s*14.05,y,0,.5,.16,47,y===2.52?gold:marble);
 box(s*11.85,7.75,0,5.9,.55,46,mapped(stoneTex,8,2,.7));
 box(s*9.2,7.35,0,.55,.65,46,blue);
 box(s*8.88,7.02,0,.18,.15,46,gold);
 for(let z=-20;z<=20;z+=5){
  const x=s*9.6; box(x,.22,z,1.9,.42,1.9,marble,true);box(x,.6,z,1.5,.38,1.5,blue);band(x,.84,z,1.58,1.58);
  box(x,3.75,z,1.12,5.7,1.12,mapped(blueTex,1,3,.8,.04));
  for(const dx of [-.6,.6])for(const dz of [-.6,.6])box(x+dx,3.72,z+dz,.13,5.76,.13,gold);
  for(const y of [1.1,1.4,6.25,6.5])band(x,y,z,1.3,1.3,goldBright);
  box(x,6.78,z,1.65,.5,1.65,marble);box(x,7.1,z,1.98,.25,1.98,gold);
  // small raised diamonds on forward-facing pier
  for(let y=2;y<6;y+=.76){const o=box(x,y,z+.577,.24,.24,.085,goldBright,false,false);o.rotation.z=Math.PI/4;}
 }
 // merlons over outside wall
 for(let z=-22;z<=22;z+=2.6)box(s*14.8,10.9,z,1.15,.75,1.4,blue);
}
for(const side of [-1,1])box(side*9.83,5.3,-23,10.34,10.6,1,mapped(blueTex,5,5,.84,.035),true);
box(0,10.37,-23,9.33,.46,1,blue);
for(const k of [-1,1]){box(k*9.3,4.4,23,11.4,8.8,1,mapped(stoneTex,5,4,.8),true);box(k*3.85,3.0,22.55,.55,6,1.3,blue);}
box(0,7.3,23,7.2,3,1,blue);box(0,5.8,22.45,8.1,.22,1.3,goldBright);
for(const y of [1.2,2.4,8.8,9.6,10.4]){if(y>10)box(0,y,-22.38,30,.19,.38,marble);else for(const k of [-1,1])box(k*9.83,y,-22.38,10.34,.19,.38,y===2.4?gold:marble);}
for(let x=-14;x<=14;x+=2.1)box(x,11,-23,1.12,.8,1.1,blue);
for(const s of [-1,1]){
 box(s*6.8,6.1,-20.8,3.3,12.2,4.2,mapped(blueTex,3,5,.84,.035),true);
 for(const y of [1.1,2.3,9.7,10.3,11.9])box(s*6.8,y,-20.7,3.65,.22,4.6,goldBright);
 for(let i=0;i<3;i++)box(s*6.8,12.35+i*.35,-20.7,3.45-i*.7,.35,4.2-i*.55,blue);
 // decorative geometric relief, original stylized wing emblem
 const x=s*6.8,z=-18.63;
 if(!reliefAtlas)for(let j=0;j<5;j++){const a=box(x-s*(j*.19),6.5+j*.17,z,.32,.18,.1,goldBright);a.rotation.z=s*.5;}
 const disc=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.11,32),goldBright);disc.rotation.x=Math.PI/2;disc.position.set(x,6.4,z);if(!reliefAtlas)scene.add(disc);
 if(!reliefAtlas)for(let i=0;i<3;i++)for(let j=0;j<3;j++){const q=box(x+(i-1)*.7,3.2+j*.72,z,.27,.27,.12,goldBright,false,false);q.rotation.z=.785;}
}
// Deeply recessed monumental entry with real beveled masonry voussoirs.
const portalZ=-19.3, spring=5.35,rad=4.65;
function archBlock(a0,a1,r0,r1,z,depth,mat){
 const shape=new THREE.Shape();shape.moveTo(Math.cos(a0)*r0,spring+Math.sin(a0)*r0);shape.absarc(0,spring,r0,a0,a1,false);shape.lineTo(Math.cos(a1)*r1,spring+Math.sin(a1)*r1);shape.absarc(0,spring,r1,a1,a0,true);shape.closePath();const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.035,bevelSize:.035,bevelSegments:1,curveSegments:5});const o=new THREE.Mesh(geo,mat);o.position.z=z;o.castShadow=o.receiveShadow=true;scene.add(o);
}
for(let i=0;i<18;i++){const a=i*Math.PI/18,b=(i+1)*Math.PI/18;archBlock(a+.009,b-.009,rad,rad+.62,portalZ,.54,i%3===0?marble:blue);archBlock(a+.012,b-.012,rad+.64,rad+.80,portalZ+.13,.3,goldBright);}
for(const side of [-1,1]){box(side*(rad+.32),spring/2,portalZ+.2,.65,spring,.7,blue);box(side*(rad+.72),spring/2,portalZ+.28,.13,spring,.66,gold);box(side*(rad-.08),spring/2,portalZ+.1,.1,spring,.20,marble);}
box(0,10.6,-21,10.8,.63,2.2,blue);box(0,10.99,-21,11.25,.14,2.25,gold);box(0,11.27,-21,10.8,.44,2.25,marble);
for(let i=0;i<7;i++)box((i-3)*1.5,11.75,-21,.95,.52,2.1,blue);
// Open cedar doors are physically turned inward, with their gold hardware retained.
for(const side of [-1,1]){
 const dg=new THREE.Group();dg.position.set(side*4.48,HALL_FLOOR,-22.22);dg.rotation.y=Math.PI/2;scene.add(dg);colliders.push([side*4.48-.15,side*4.48+.15,-26.5,-22.1]);
 const slab=new THREE.Mesh(new THREE.BoxGeometry(4.25,7.8,.18),wood);slab.position.set(2.09,3.9,0);slab.castShadow=slab.receiveShadow=true;dg.add(slab);
 for(const x of [.14,4.02]){const m=new THREE.Mesh(new THREE.BoxGeometry(.12,7.78,.24),goldBright);m.position.set(x,3.9,0);dg.add(m);}
 for(const y of [.55,2.9,5.2,7.45]){const m=new THREE.Mesh(new THREE.BoxGeometry(4.14,.14,.28),gold);m.position.set(2.08,y,0);dg.add(m);}
 for(let i=0;i<7;i++)for(const y of [.55,2.9,5.2,7.45]){const m=new THREE.Mesh(new THREE.SphereGeometry(.061,8,6),goldBright);m.position.set(.35+i*.58,y,.16);dg.add(m);}
 const handle=new THREE.Mesh(new THREE.TorusGeometry(.23,.04,7,20),goldBright);handle.position.set(3.8,2.6,.17);dg.add(handle);
}
for(let z=-15.2;z>-20.2;z-=.85){const h=.18+(-15.2-z)*.19;box(0,h/2,z,11.4,h,.89,marble);}
for(const s of [-1,1]){box(s*5.8,.5,-17.3,.45,1,5.5,blue,true);box(s*5.8,1.06,-17.3,.62,.13,5.5,gold);}
// User-generated Tripo guardians. One shared texture set, geometry and instanced draw.
let guardiansLoaded=false, guardianStatues=null, splatPilot=null, lionHunt=null, questBeacon=null, soldierBattle=null;
const guardianPromise=loadStaticGLB('./assets/babylon_winged_lion.glb',texAniso).then(({geometry,material})=>{
 const statues=new THREE.InstancedMesh(geometry,material,2), dummy=new THREE.Object3D();
 const bounds=geometry.boundingBox, scale=3.25/(bounds.max.y-bounds.min.y);
 for(const [i,side] of [-1,1].entries()){
  dummy.position.set(side*7.65,-.01,-16.1);
  dummy.scale.setScalar(scale);
  // Lion faces local -X; point both heads toward the courtyard and central approach.
  dummy.rotation.y=side===-1?Math.PI*0.79:Math.PI*0.21;
  dummy.updateMatrix();statues.setMatrixAt(i,dummy.matrix);
  const b=bounds.clone().applyMatrix4(dummy.matrix);
  colliders.push([b.min.x,b.max.x,b.min.z,b.max.z]);
 }
 statues.name='Guardiões alados do palácio';guardianStatues=statues;
 statues.castShadow=statues.receiveShadow=true;
 statues.instanceMatrix.needsUpdate=true;statues.computeBoundingSphere();scene.add(statues);applyDithering(statues);
 renderer.shadowMap.needsUpdate=true;guardiansLoaded=true;
}).catch(error=>{console.warn('Guardiões: modelo não carregado',error);});
// Royal bas-reliefs: generated source atlas is mapped on recessed architectural panels.
function reliefMaterial(idx){
 if(!reliefAtlas)return goldBright;
 const c=texCanvas(512,512,(g,w,h)=>quadrant(reliefAtlas,idx,g,w,h)),b=document.createElement('canvas');b.width=b.height=512;const bg=b.getContext('2d'),a=c.getContext('2d').getImageData(0,0,512,512);for(let i=0;i<a.data.length;i+=4){let r=a.data[i],g=a.data[i+1],bl=a.data[i+2];const v=idx===3?(.3*r+.6*g+.1*bl):Math.min(255,Math.max(0,90+(r-bl)*.8));a.data[i]=a.data[i+1]=a.data[i+2]=v;}bg.putImageData(a,0,0);
 const t=new THREE.CanvasTexture(c),norm=normalFromHeight(b);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=texAniso;norm.anisotropy=texAniso;
 const isGoldRelief=idx===1||idx===2;
 return new THREE.MeshStandardMaterial({map:t,normalMap:norm,normalScale:new THREE.Vector2(1.15,1.15),roughness:isGoldRelief?.25:.55,metalness:isGoldRelief?.8:.25});
}
const reliefLion=reliefMaterial(0),reliefWing=reliefMaterial(1),reliefRosette=reliefMaterial(2),reliefStone=reliefMaterial(3);
function panelMesh(x,y,z,w,h,rot,mat){const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);o.position.set(x,y,z);o.rotation.y=rot;o.receiveShadow=true;scene.add(o);return o;}
if(reliefAtlas){
 for(const k of [-1,1]){
  panelMesh(k*6.8,5.25,-18.54,2.27,2.27,0,reliefLion);panelMesh(k*6.8,8.3,-18.54,2.05,2.05,0,reliefWing);
  for(let z=-17.5;z<20;z+=5){panelMesh(k*14.24,4.48,z,3.6,3.6,-k*Math.PI/2,reliefLion);panelMesh(k*14.22,7.1,z,1.85,1.8,-k*Math.PI/2,reliefRosette);}
  for(const z of [-13,12]){panelMesh(k*14.20,1.23,z,1.8,1.8,-k*Math.PI/2,reliefStone);}
 }
}
// Detail the roof with transverse beams and decorated stone thresholds.
for(const side of [-1,1])for(let z=-19;z<=19;z+=5){box(side*11.9,7.37,z,5.75,.22,.35,mapped(cedarTex,3,1,.9));box(side*11.9,7.2,z,.22,.12,.52,gold);}
for(const side of [-1,1])for(let z=-18;z<19;z+=5){box(side*14.0,2.84,z,.45,.14,4.55,gold);box(side*14.0,6.4,z,.45,.14,4.55,gold);}
 // Clear basin with sun/moon shafts and decorated stone border.
const pool={x:0,z:1,w:6.6,d:19};
const poolClock={value:0},poolLighting={direction:{value:new THREE.Vector3(-.66,.60,-.45).normalize()},color:{value:new THREE.Color(0xffe2b7)},power:{value:1}};
const basinFloor=poolStone(mapped(ceramicTex,4,12,.5),poolClock,poolLighting);
const basinWall=poolStone(mapped(ceramicTex,8,2,.6),poolClock,poolLighting,true);
box(0,POOL.bottom-.09,1,6.65,.18,19.05,basinFloor);
for(const side of [-1,1]){box(side*3.47,-1.1,1,.32,2.48,19.6,basinWall);box(0,-1.1,1+side*9.66,7.1,2.48,.32,basinWall);}

for(const s of [-1,1]){box(s*3.55,.18,1,.55,.36,19.8,mapped(stoneTex,12,1,.86));box(0,.18,1+s*9.65,7.65,.36,.55,mapped(stoneTex,4,1,.86));box(s*3.55,.39,1,.68,.12,19.87,mapped(palaceMarbleTex,1,10,.8));box(0,.39,1+s*9.65,7.72,.12,.68,mapped(palaceMarbleTex,5,1,.8));box(s*3.3,.11,1,.10,.19,19.2,gold);}
// The rim is traversable by walking or jumping; other colliders remain.
const water=createPoolWater();scene.add(water);
 // Geometric inlaid walkway borders.
for(const side of [-1,1]){box(side*4.45,.025,1,.16,.03,40,goldBright,false,false);box(side*5.05,.025,1,.12,.03,40,dark,false,false);for(let z=-18;z<20;z+=1.1){const o=box(side*4.75,.04,z,.33,.04,.33,mapped(ceramicTex,1,1,.5),false,false);o.rotation.y=.785;}}
 // Date palms constructed from tapered trunks and curved fronds.
function palm(x,z,size=1){
 const group=new THREE.Group();group.position.set(x,0,z);group.scale.setScalar(size);scene.add(group);
 const barkGeo=new THREE.CylinderGeometry(.16,.29,5.4,16,20);const bp=barkGeo.attributes.position;for(let i=0;i<bp.count;i++){let y=bp.getY(i),xx=bp.getX(i),zz=bp.getZ(i),rr=1+.06*Math.sin(y*17+Math.atan2(zz,xx)*5);bp.setXYZ(i,xx*rr+.09*Math.sin((y+2.7)*.6),y,zz*rr);}barkGeo.computeVertexNormals();
 const trunk=new THREE.Mesh(barkGeo,mapped(woodTex,2,6,.95));trunk.position.y=2.7;trunk.castShadow=true;trunk.receiveShadow=true;group.add(trunk);
 const verts=[],cols=[];function tri(a,b,c,t){verts.push(...a,...b,...c);const color=new THREE.Color().setRGB(.12*t,.23*t,.055*t);for(let j=0;j<3;j++)cols.push(color.r,color.g,color.b);}
 for(let i=0;i<24;i++){const a=i*2.39996,dx=Math.cos(a),dz=Math.sin(a),l=2.0+rand()*1.6,rise=.4+rand()*1.65;const rib=f=>[dx*l*f+.07,5.32+Math.sin(f*Math.PI*.92)*rise-f*f*1.45,dz*l*f];for(let j=1;j<21;j++){const f=j/22,r=rib(f),rn=rib(f+.045);const w=Math.sin(Math.PI*f)*(.38+rand()*.28);for(const k of [-1,1]){const t=.65+rand()*.72,tip=[r[0]-dz*k*w+dx*.28,r[1]-.18-w*.45,r[2]+dx*k*w+dz*.28],mid=[(r[0]+tip[0])*.5,(r[1]+tip[1])*.5+.045,(r[2]+tip[2])*.5];tri(r,rn,mid,t);tri(rn,tip,mid,t*.82);tri(r,mid,tip,t*1.08);} }}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));geo.computeVertexNormals();const leaves=new THREE.Mesh(geo,green);leaves.castShadow=true;leaves.receiveShadow=true;group.add(leaves);
 cylinder(x,.15,z,.85,.30,marble);colliders.push([x-.65,x+.65,z-.65,z+.65]);
}
for(const s of [-1,1])for(const z of [-12,13])palm(s*6.6,z,.91+rand()*.25);
 // Ceramic pots and low shrubs.
const clay=new THREE.MeshStandardMaterial({color:0x985b35,roughness:.78}),leaf=new THREE.MeshStandardMaterial({color:0x526b39,roughness:.9});
const leafVertices=[],leafColors=[];for(let i=0;i<190;i++){let a=rand()*Math.PI*2,r=Math.sqrt(rand())*.44,y=.75+rand()*.63;let cx=Math.cos(a)*r,cz=Math.sin(a)*r,dx=Math.cos(a+.7),dz=Math.sin(a+.7),len=.10+rand()*.13,wd=.045+rand()*.025;const aa=[cx-dx*len,y-.02,cz-dz*len],bb=[cx+dz*wd,y+.015,cz-dx*wd],cc=[cx+dx*len,y+.05,cz+dz*len],dd=[cx-dz*wd,y+.015,cz+dx*wd];leafVertices.push(...aa,...bb,...cc,...aa,...cc,...dd);let t=.45+rand()*.5;for(let j=0;j<6;j++)leafColors.push(.13*t,.24*t,.055*t);}
const shrubGeo=new THREE.BufferGeometry();shrubGeo.setAttribute('position',new THREE.Float32BufferAttribute(leafVertices,3));shrubGeo.setAttribute('color',new THREE.Float32BufferAttribute(leafColors,3));shrubGeo.computeVertexNormals();const shrubMat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.88});
for(const s of [-1,1])for(const z of [-15,-5,5,16]){
 const x=s*12.3;const p=new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(.28,0),new THREE.Vector2(.44,.16),new THREE.Vector2(.5,.55),new THREE.Vector2(.39,.78),new THREE.Vector2(.46,.83),new THREE.Vector2(.46,.89)],16),s===1&&z===5?blueVase:clay);p.position.set(x,0,z);p.castShadow=true;scene.add(p);
 const o=new THREE.Mesh(shrubGeo,shrubMat);o.position.set(x,.03,z);o.rotation.y=rand()*Math.PI;o.castShadow=true;scene.add(o);
}
 // Baked-in procedural contact occlusion decals, no full-screen SSAO pass.
const aoCanvas=texCanvas(128,128,(g,w,h)=>{const grad=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5);grad.addColorStop(0,'rgba(20,18,13,.50)');grad.addColorStop(.48,'rgba(20,18,13,.25)');grad.addColorStop(1,'rgba(20,18,13,0)');g.fillStyle=grad;g.fillRect(0,0,w,h);});
const aoTex=new THREE.CanvasTexture(aoCanvas);aoTex.colorSpace=THREE.SRGBColorSpace;
const aoMat=new THREE.MeshBasicMaterial({map:aoTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,toneMapped:false});
const aoGeo=new THREE.PlaneGeometry(1,1);let aoPlaces=[];for(const side of [-1,1]){for(let z=-20;z<=20;z+=5)aoPlaces.push([side*9.6,z,3,3]);for(const z of [-12,13])aoPlaces.push([side*6.6,z,2.8,2.8]);}
const ao=new THREE.InstancedMesh(aoGeo,aoMat,aoPlaces.length),aoDummy=new THREE.Object3D();aoPlaces.forEach(([x,z,w,h],i)=>{aoDummy.position.set(x,.012,z);aoDummy.rotation.x=-Math.PI/2;aoDummy.scale.set(w,h,1);aoDummy.updateMatrix();ao.setMatrixAt(i,aoDummy.matrix);});ao.renderOrder=1;scene.add(ao);
// Volumetric torches with independent turbulence and warm light.
await prepareForgeFire();
const lamps=[];for(const side of [-1,1])for(const z of [-15,0,15]){
 const x=side*13.7;box(x,2.7,z,.45,.16,.34,gold);
 lamps.push(createTorch(scene,x,2.78,z,{width:.58,height:.90,power:25,range:7,seed:lamps.length*2.71}));
}
 // Depth-aware volumetric ray integration and cinematic color grading.
 // Half-float render targets need EXT_color_buffer_float (or EXT_color_buffer_half_float).
 // Without it the framebuffer is incomplete and the whole cinematic path draws black,
 // which is why ?cinematic=1 showed only the HUD on some GPUs. Degrade to 8-bit.
const floatOK=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
const target=new THREE.WebGLRenderTarget(2,2,{type:floatOK?THREE.HalfFloatType:THREE.UnsignedByteType,depthBuffer:true});target.depthTexture=new THREE.DepthTexture(2,2,THREE.UnsignedIntType);
const post=new THREE.Scene(),screenCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
const volume=new THREE.ShaderMaterial({toneMapped:false,depthTest:false,depthWrite:false,uniforms:{colorMap:{value:target.texture},depthMap:{value:target.depthTexture},invProjection:{value:new THREE.Matrix4()},cameraWorld:{value:new THREE.Matrix4()},night:{value:0},underwater:{value:0},poolEnabled:{value:0},hallSunStrength:{value:0},poolLightDir:poolLighting.direction,poolLightColor:poolLighting.color,poolLightPower:poolLighting.power,density:{value:1},time:{value:0}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`varying vec2 vUv;uniform sampler2D colorMap,depthMap;uniform mat4 invProjection,cameraWorld;uniform float night,density,time,underwater,poolEnabled,poolLightPower,hallSunStrength;uniform vec3 poolLightDir,poolLightColor;
${poolLightGLSL}
${hallShaftGLSL}
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 uv=vUv;if(underwater>.5){uv+=vec2(sin(vUv.y*39.+time*.9),cos(vUv.x*31.-time*.7))*.0011;uv=clamp(uv,vec2(.001),vec2(.999));}
vec3 src=texture2D(colorMap,uv).rgb;float dep=texture2D(depthMap,uv).r; if(dep>=.999999&&underwater<.5){gl_FragColor=vec4(src,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
return;}vec4 v=invProjection*vec4(uv*2.-1.,min(dep,.999999)*2.-1.,1.);v/=v.w;vec3 end=(cameraWorld*vec4(v.xyz,1.)).xyz,origin=cameraWorld[3].xyz;vec3 dir=normalize(end-origin);float distanceTo=min(length(end-origin),90.);float stepSize=distanceTo/8.;float fog=0.;float beam=0.;float hallBeam=0.;
for(int i=0;i<8;i++){vec3 p=origin+dir*(float(i)+.5)*stepSize;float base=exp(-max(p.y,0.)*.25)*.0018;float s=sin((p.z+p.y*.23-p.x*.18)*1.26);float shafts=smoothstep(.25,.87,s)*smoothstep(-13.,-5.,p.x+p.y*.8)*(1.-smoothstep(5.,15.,p.x))*exp(-max(0.,p.y-7.)*.3);float inside=poolEnabled*hallInterior(p);
 fog+=base*stepSize*mix(1.,.48,inside);beam+=shafts*base*stepSize*.43*(1.-inside);
 if(inside>.5&&hallSunStrength>.01){hallBeam+=hallWindow(p,poolLightDir)*stepSize*.0026;}}
vec3 haze=mix(vec3(.46,.54,.60),vec3(.19,.25,.42),night);src=mix(src,haze,1.-exp(-fog*density));src+=vec3(1.,.72,.37)*beam*density*(1.-night)*.55;src+=poolLightColor*min(hallBeam,.024)*hallSunStrength*density;if(poolEnabled>.5){
 // Integrate only the segment inside the water, clipped by the first opaque
 // surface (floor, walls or Daniel). Surface itself does not write depth.
 vec2 span=poolInterval(origin,dir,distanceTo);
 float len=max(0.,span.y-span.x);
 if(len>.002){
  vec3 down=poolRayDirection(poolLightDir);
  vec3 trans=exp(-len*vec3(.115,.048,.038));
  vec3 waterFog=mix(vec3(.040,.100,.107),vec3(.017,.032,.049),night);
  src=src*trans+waterFog*(1.-trans);
  float ds=len/12.;vec3 scatter=vec3(0.);
  for(int j=0;j<12;j++){
   float travel=(float(j)+.5)*ds;
   vec3 p=origin+dir*(span.x+travel);
   float depth=max(0.,.18-p.y);
   vec2 entry=poolEntry(p,down);
   float focus=poolFocus(entry,time);
   float aperture=poolAperture(entry);
   float phaseFn=.58+.42*pow(abs(dot(dir,down)),3.);
   vec3 atten=exp(-travel*vec3(.115,.048,.038));
   float rayLight=(.005+pow(focus,1.5)*.075)*aperture*exp(-depth*.38)*phaseFn;
   scatter+=poolLightColor*poolLightPower*rayLight*atten*ds;
  }
  src+=scatter/(1.+scatter*1.4);
 }
 if(underwater>.5){float specks=pow(hash(floor(gl_FragCoord.xy*.65)+floor(time*2.)),27.)*.004;src+=specks*(1.-night*.7);}
}
 float vig=1.-.10*pow(length((vUv-.5)*1.42),1.7);src*=vig;src+=(hash(gl_FragCoord.xy+time*.03)-.5)*.001;gl_FragColor=vec4(src,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
post.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),volume));
const aaa=createAAA(renderer,camera,target,post,screenCam);
const mobileSafe=matchMedia('(pointer:coarse)').matches;
const compatibilitySafe=!renderer.extensions.has('EXT_color_buffer_float')||new URLSearchParams(location.search).get('safe')==='1'||new URLSearchParams(location.search).get('cinematic')!=='1';
let directFallback=mobileSafe||compatibilitySafe;
let sessionStarted=false,lastSaveAt=0;
let frame=0,quality=mobileSafe?'low':getSettings().quality, active=false,yaw=0,pitch=0,keys=new Set(),last=performance.now(),fps=60,metricAt=0,steps=0,footAt=0,aaaProbe=false;
const player=new THREE.Vector3(0,0,-12.1);let groundY=0,jumpY=0,jumpClock=-1,jumpStrength=1,jumpHeld=false,jumpQueued=false,thirdPerson=getSettings().thirdPerson,daniel=null;
const danielPromise=loadDaniel('./assets/daniel.glb').then(actor=>{daniel=actor;scene.add(actor.root);actor.root.position.copy(player);renderer.shadowMap.needsUpdate=true;}).catch(e=>{console.warn('Daniel não carregou',e);thirdPerson=false;$('camera-mode').textContent='Câmera: 1ª';$('camera-mode').disabled=true;});
const jumpCurve=await fetch('./assets/jump-curve.json').then(r=>r.json()).catch(()=>({duration:1,heights:[0,.6,1,.6,0]}));
let garden=null,market=null,palaceGroup=null,royalHall=null,city=null,zone='palace',portalCooldown=0,hallLighting=null;
const arcane={};let arcaneEnabled=false;
let noblewoman=null,nobleLoading=null,nobleman=null,noblemanLoading=null,cityLife=null;
const social=createSocialDirector();let callNpc=null,callUntil=0,invitation=false;
function ensureNoblewoman(){
 if(!royalHall)return;
 const walkable=(x,z)=>!colliders.some(([a,b,c,d])=>x>a-.30&&x<b+.30&&z>c-.30&&z<d+.30);
 if(!noblewoman&&!nobleLoading)nobleLoading=loadNoblewoman('./assets/noblewoman.glb',(x,z)=>palaceGround(x,z,HALL_FLOOR),walkable)
 .then(npc=>{noblewoman=npc;royalHall.group.add(npc.root);renderer.shadowMap.needsUpdate=true;})
 .catch(e=>console.warn('Nobre babilônica não carregou:',e))
 .finally(()=>nobleLoading=null);
 if(!nobleman&&!noblemanLoading)noblemanLoading=loadNoblewoman("./assets/nobleman.glb",(x,z)=>palaceGround(x,z,HALL_FLOOR),walkable,{name:"Bel-Usur",profile:noblemanProfile,route:[[0,-28],[0,-32.3]],pace:1.05,strideSpeed:1.2,gestures:false})
 .then(npc=>{nobleman=npc;royalHall.group.add(npc.root);renderer.shadowMap.needsUpdate=true;})
 .catch(e=>console.warn("Nobre babilônico não carregou:",e)).finally(()=>noblemanLoading=null);
}
const zoneMeta={city:['Babilônia','Cidade de<br><em>Babilônia</em>','Atravesse a ponte, caminhe pela Via Processional e descubra os bairros e monumentos.','Explorar a cidade'],palace:['Palácio Real','Palácio de<br><em>Nabucodonosor</em>','Explore o pátio cerimonial e o portal do Palácio Real.','Explorar o palácio'],gardens:['Jardins Suspensos','Jardins<br><em>Suspensos</em>','Explore os terraços reais, as cascatas e o mirante da Babilônia.','Explorar os jardins'],market:['Mercado da Via Processional','Mercado da<br><em>Via Processional</em>','Explore o mercado original, converse com comerciantes e descubra seus produtos.','Explorar o mercado']};
const zonePositions={city:new THREE.Vector3(0,0,144),palace:new THREE.Vector3(0,0,-12.1),gardens:new THREE.Vector3(0,0,19.7),market:new THREE.Vector3(0,0,19)};
let wetPlayer=false,swimming=false,diveRequested=false,diveDepth=0,underwater=false,rippleIndex=0,lastWade=-Infinity;
const splashCount=32,splashPos=new Float32Array(splashCount*3),splashVel=new Float32Array(splashCount*3);
const splashGeo=new THREE.BufferGeometry();splashGeo.setAttribute('position',new THREE.BufferAttribute(splashPos,3));
const splash=new THREE.Points(splashGeo,new THREE.PointsMaterial({color:0xc4e9e5,size:.046,transparent:true,opacity:0,depthWrite:false}));splash.visible=false;splash.frustumCulled=false;scene.add(splash);let splashAge=9;
function waterPulse(x,z,power,particles=false,entry=false){
 water.userData.spawnRipple?.(x,z,power);
 if(particles){splashAge=0;splash.visible=true;for(let i=0;i<splashCount;i++){const a=rand()*Math.PI*2,r=.25+rand()*.65;let j=i*3;splashPos[j]=x+(rand()-.5)*.22;splashPos[j+1]=POOL.surface+.025;splashPos[j+2]=z+(rand()-.5)*.22;splashVel[j]=Math.cos(a)*r;splashVel[j+1]=.6+rand()*1.45*power;splashVel[j+2]=Math.sin(a)*r;}splashGeo.attributes.position.needsUpdate=true;}
 waterSound(power,entry);
}
function updateSplash(dt){if(!splash.visible)return;splashAge+=dt;for(let j=0;j<splashPos.length;j+=3){splashVel[j+1]-=5.5*dt;splashPos[j]+=splashVel[j]*dt;splashPos[j+1]+=splashVel[j+1]*dt;splashPos[j+2]+=splashVel[j+2]*dt;}splashGeo.attributes.position.needsUpdate=true;splash.material.opacity=Math.max(0,.8*(1-splashAge/.7));if(splashAge>.7)splash.visible=false;}
const bubbleCount=28,bubblePositions=new Float32Array(bubbleCount*3),bubbleAges=new Float32Array(bubbleCount);
const bubbleGeo=new THREE.BufferGeometry();bubbleGeo.setAttribute('position',new THREE.BufferAttribute(bubblePositions,3));
const bubbles=new THREE.Points(bubbleGeo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},vertexShader:`void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(11./max(.35,-v.z),2.,12.);}`,fragmentShader:`void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;float rim=exp(-pow((r-.72)*8.,2.));float gleam=exp(-length(p-vec2(-.32,.35))*7.);gl_FragColor=vec4(vec3(.69,.91,.91),rim*.48+gleam*.40);}`}));
bubbles.frustumCulled=false;bubbles.visible=false;scene.add(bubbles);
let bubblesWereVisible=false;
function animateBubbles(dt){
 const show=swimming&&diveDepth>.40;
 bubbles.visible=show;
 if(!show){bubblesWereVisible=false;return;}
 for(let i=0;i<bubbleCount;i++){
  let k=i*3;bubbleAges[i]+=dt;
  if(!bubblesWereVisible||bubblePositions[k+1]>=POOL.surface-.06||bubbleAges[i]>3.7){
   const facing=daniel?.root.rotation.y||0;
   bubblePositions[k]=player.x+.54*Math.cos(facing)+(rand()-.5)*.25;
   bubblePositions[k+1]=POOL.surface-diveDepth+(rand()-.5)*.12+(bubblesWereVisible?0:rand()*diveDepth*.74);
   bubblePositions[k+2]=player.z-.54*Math.sin(facing)+(rand()-.5)*.25;
   bubbleAges[i]=rand()*.8;
  }
  bubblePositions[k]+=Math.sin(bubbleAges[i]*3.1+i)*.055*dt;
  bubblePositions[k+1]+=(.29+(i%7)*.035)*dt;
  bubblePositions[k+2]+=Math.cos(bubbleAges[i]*2.4+i)*.05*dt;
 }
 bubblesWereVisible=true;bubbleGeo.attributes.position.needsUpdate=true;
}
const cameraTarget=new THREE.Vector3(),cameraGoal=new THREE.Vector3();
$('camera-mode').onclick=()=>{if(!daniel)return;applySettings({thirdPerson:!thirdPerson});};
camera.position.set(-5.2,1.72,16.2);yaw=-.15;pitch=.035;camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);
function resize(){const w=innerWidth,h=innerHeight,px=quality==='high'?Math.min(devicePixelRatio,1.25):quality==='low'?.58:Math.min(devicePixelRatio,.90);renderer.setPixelRatio(px);renderer.setSize(w,h);const size=renderer.getDrawingBufferSize(new THREE.Vector2());target.setSize(size.x,size.y);aaa.resize(size.x,size.y);camera.aspect=w/h;camera.updateProjectionMatrix();volume.uniforms.density.value=quality==='low'?.6:1;}
addEventListener('resize',resize);$('quality').onchange=e=>{applySettings({quality:e.target.value});};
// Automatic compressed day cycle, with manual reversible transitions.
const birds=createBirdFlocks(scene);
let phase=.5,phaseTarget=.5,holdTime=0,lifeTime=0,shadowClock=0,lastPhase=-1;
const sunDir=new THREE.Vector3(),moonDir=new THREE.Vector3(.25,.5,-.83).normalize(),lightDir=new THREE.Vector3();
const daySun=new THREE.Color(0xffdeb1),duskSun=new THREE.Color(0xff7d35),moonSun=new THREE.Color(0x82aaff),poolMoonColor=new THREE.Color(0x8dc7ff);
const dayFog=new THREE.Color(0xa8bbc2),duskFog=new THREE.Color(0xd38d67),nightFog=new THREE.Color(0x223248);
const dayHemi=new THREE.Color(0xb9d6f5),duskHemi=new THREE.Color(0xf0ad82),nightHemi=new THREE.Color(0x52699b);
let torchAmount=0;
function toggleNight(){
 // Ciclo de tres estados: dia claro -> tarde dourada (o clima da capa) -> noite -> dia.
 phaseTarget=phaseTarget===0?.5:phaseTarget===.5?1:0;holdTime=0;
 $('time').textContent=phaseTarget===.5?'Tarde dourada':phaseTarget===1?'Noite':'Dia claro';
}
$('time').onclick=toggleNight;
function updateWorldTime(dt,now){
 lifeTime+=dt;
 if(active&&phase===phaseTarget){
  holdTime+=dt;
  if(holdTime>(phase===.5?1e12:phase===0?100:75)){toggleNight();}// a tarde dourada e o clima padrao e nao escapa sozinha
 }
 const step=dt/28;
 if(phase!==phaseTarget)phase=phaseTarget>phase?Math.min(phaseTarget,phase+step):Math.max(phaseTarget,phase-step);
 const state=skyState(phase);
 birds.update(lifeTime,phase);
 if(phase!==lastPhase){
  sunDir.set(Math.cos(state.azimuth)*Math.cos(state.elevation),Math.sin(state.elevation),Math.sin(state.azimuth)*Math.cos(state.elevation));
  lightDir.copy(sunDir);lightDir.y=Math.max(.075,lightDir.y);lightDir.normalize().lerp(moonDir,state.moon).normalize();
  sun.position.copy(lightDir).multiplyScalar(40).add(sun.target.position);
  sun.color.copy(daySun).lerp(duskSun,state.sunset).lerp(moonSun,state.night);
  sun.intensity=state.dayLight+.23*state.moon;
  hemi.color.copy(dayHemi).lerp(duskHemi,state.sunset).lerp(nightHemi,state.night);
  hemi.intensity=THREE.MathUtils.lerp(.72,.38,state.night)-.10*state.sunset;
  fill.intensity=THREE.MathUtils.lerp(.18,.25,state.night);
  scene.fog.color.copy(dayFog).lerp(duskFog,state.sunset).lerp(nightFog,state.night);
  scene.fog.density=.0055+.0009*state.sunset-.0014*state.night;
  scene.environment=zone==='palace'?(hallLighting||roomLighting).texture:(state.night>.82?nightLighting.texture:dayLighting.texture);
  // A sonda reconstruída agora aponta o céu para cima (antes caía no nadir) e traz um disco
  // solar: pico real 41,7 no sky-day.webp contra o teto antigo de 4,0. A intensidade externa é
  // recalibrada com isso -- a difusa de quem olha para o alto fica ~2x e o reflexo espelhado do
  // sol passa de 2,2 para 11,5. O salão usa a própria captura (ou RoomEnvironment como
  // recuperação), que não passa pela reconstrução, e mantém os valores antigos de acerto.
  const indoor=zone==='palace';
  scene.environmentIntensity=indoor?(state.night>.82?THREE.MathUtils.lerp(.12,.35,(state.night-.82)/.18):THREE.MathUtils.lerp(.56,.10,state.night)-.10*state.sunset):(state.night>.82?THREE.MathUtils.lerp(.07,.21,(state.night-.82)/.18):THREE.MathUtils.lerp(.28,.05,state.night)-.05*state.sunset);
  if(skyMaterial){
   skyMaterial.uniforms.sunDirection.value.copy(sunDir);
   skyMaterial.uniforms.sunset.value=state.sunset;
   skyMaterial.uniforms.nightMode.value=state.night;
   skyMaterial.uniforms.moonVisible.value=state.moon;
  }else{scene.background=state.night>.5?envNight:env;}
  volume.uniforms.night.value=state.night;
  torchAmount=state.torch;
  shadowClock+=dt;
  if(shadowClock>.30||phase===phaseTarget||lastPhase<0){
   renderer.shadowMap.needsUpdate=true;shadowClock=0;
  }
  lastPhase=phase;
 }
 for(const lamp of lamps)lamp.update(now*.001,torchAmount);
}
function toggleDive(){if(swimming){diveRequested=!diveRequested;if(diveRequested)waterPulse(player.x,player.z,.70,true,true);}}
$('dive').onclick=toggleDive;
function setActive(v){active=v;$('cross').hidden=!v;$('touch').hidden=!v;$('interact').hidden=!v;$('movement-actions').hidden=!v;if(v){hideMenu();}else{closeDialogue();hideCall();$('city-map-dialog').hidden=true;keys.clear();jumpQueued=false;if(document.pointerLockElement)document.exitPointerLock();if(sessionStarted){saveProgress();showMenu('pause');updateAmbience();}else showMenu('home');}}
function enterGame(){sessionStarted=true;setActive(true);if(getSettings().sound&&!soundOn)setSound(true);else if(!getSettings().sound&&soundOn)setSound(false);saveProgress();if(matchMedia('(pointer:fine)').matches)try{renderer.domElement.requestPointerLock()?.catch?.(()=>{});}catch{}}
$('menu').onclick=()=>{if(active)setActive(false);};
addEventListener('keydown',e=>{if(!active)return;if(cinematic.active){if(e.code==='Escape'||e.code==='Space'){e.preventDefault();cinematic.stop();}return;}if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyC'].includes(e.code)&&active)e.preventDefault();if(e.code==='Escape'){if(!$('journal').hidden){closeDialogue();return;}if(!$('city-map-dialog').hidden){$('city-map-dialog').hidden=true;return;}setActive(false);return;}if(e.code==='KeyP'&&!e.repeat){e.preventDefault();$('arcane').click();return;}if(e.code==='KeyT'&&!e.repeat&&arcaneEnabled){e.preventDefault();$('arcane-cross').click();return;}if(e.code==='KeyE'&&active&&!e.repeat)interact();if(e.code==='KeyF'&&active&&!e.repeat)triggerAttack();if(e.code==='KeyC'&&active&&!e.repeat)toggleDive();if(e.code==='Space'&&active&&!e.repeat){if(swimming&&diveDepth>.05)diveRequested=false;else jumpQueued=true;}keys.add(e.code);});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
let dragging=false,lastX=0,lastY=0;function triggerAttack(){if(!active||cinematic.active||!$('journal').hidden||!$('city-map-dialog').hidden)return;if(zone==='city'&&soldierBattle)soldierBattle.playerAttack(player);else daniel?.swing?.();}window.addEventListener('daniel-attack',triggerAttack);renderer.domElement.addEventListener('pointerdown',e=>{if(!active)return;if(e.button===0&&document.pointerLockElement===renderer.domElement){triggerAttack();return;}dragging=true;lastX=e.clientX;lastY=e.clientY;renderer.domElement.setPointerCapture(e.pointerId);});renderer.domElement.addEventListener('pointerup',()=>dragging=false);renderer.domElement.addEventListener('pointercancel',()=>dragging=false);
addEventListener('pointermove',e=>{if(!active||cinematic.active)return;if(document.pointerLockElement===renderer.domElement||dragging){let dx=document.pointerLockElement?e.movementX:e.clientX-lastX,dy=document.pointerLockElement?e.movementY:e.clientY-lastY;lastX=e.clientX;lastY=e.clientY;yaw-=dx*.0027;pitch=Math.max(-1.25,Math.min(1.25,pitch-dy*.0027));}});
for(const b of document.querySelectorAll('[data-key]')){b.addEventListener('contextmenu',e=>e.preventDefault());b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.key);if(b.dataset.key==='Space'){if(swimming&&diveDepth>.05)diveRequested=false;else jumpQueued=true;}});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>keys.delete(b.dataset.key));}
function free(x,z,cameraTest=false){if(!cameraTest&&socialActors().some(n=>n.root.visible!==false&&Math.abs(n.root.position.y-player.y)<1.2&&Math.hypot(x-n.root.position.x,z-n.root.position.z)<.54&&Math.hypot(x-n.root.position.x,z-n.root.position.z)<Math.hypot(player.x-n.root.position.x,player.z-n.root.position.z)))return false;if(zone==='city'&&city)return city.free(x,z);if(zone==='market'&&market)return market.free(x,z);if(zone==='gardens'&&garden)return garden.free(x,z,cameraTest?x:player.x,cameraTest?z:player.z)&&(!cameraTest||garden.height(x,z)<=groundY+1.1);if(z<-43||z>21.9||Math.abs(x)>(z<-22.4?10.15:13.5))return false;let p=.34;return !colliders.some(([a,b,c,d])=>x>a-p&&x<b+p&&z>c-p&&z<d+p);}
const locations=[{x:0,z:12.2,r:3.8,title:'Espelho de água',text:'O pátio central apresenta uma piscina de água cristalina, molduras de pedra e uma composição simétrica. Daniel pode nadar e mergulhar até o fundo. Use C ou Mergulhar para descer e voltar à superfície.'},{x:6.6,z:13,r:3.3,title:'Jardim Real',text:'Palmeiras e vasos artesanais foram criados proceduralmente para esta demonstração. A disposição é uma interpretação artística original.'},{x:0,z:-14.1,r:3.5,title:'Portão cerimonial',text:'Atravesse as portas de cedro abertas e entre no Salão de Audiências, seguindo o tapete real até o trono de Nabucodonosor.'}];
const visited={city:new Set(),palace:new Set(),gardens:new Set(),market:new Set()};
function currentLocations(){const list=zone==='city'&&city?city.locations:zone==='market'&&market?market.locations:zone==='gardens'&&garden?garden.locations:locations;return arcaneEnabled&&arcane[zone]?[...list,arcane[zone].location]:list;}
function near(){return currentLocations().map(l=>({l,d:Math.hypot(player.x-l.x,player.z-l.z)})).filter(o=>o.d<o.l.r).sort((a,b)=>a.d-b.d)[0]?.l;}
function switchZone(next,entry=null,direction=null){
 if(!garden||!market||!palaceGroup||!city||(next===zone&&!entry)||!zoneMeta[next])return;
 closeDialogue();zonePositions[zone].copy(player);zone=next;player.copy(entry||zonePositions[next]);groundY=next==='city'?city.height(player.x,player.z):next==='gardens'?garden.height(player.x,player.z):next==='market'?0:palaceGround(player.x,player.z,poolState(player.x,player.z).ground);player.y=groundY;portalCooldown=performance.now()+1500;
 jumpClock=-1;jumpY=0;wetPlayer=false;swimming=false;diveRequested=false;diveDepth=0;underwater=false;keys.clear();splash.visible=false;yaw=direction??(next==='palace'?-.15:0);pitch=next==='palace'?.035:-.02;
 sun.target.position.set(next==='city'?player.x:0,0,next==='city'?player.z:next==='palace'?-9:0);sun.position.copy(lightDir).multiplyScalar(40).add(sun.target.position);palaceGroup.visible=next==='palace';garden.group.visible=next==='gardens';market.group.visible=next==='market';city.group.visible=next==='city';camera.far=next==='city'?300:110;camera.updateProjectionMatrix();$('journal').hidden=true;$('city-map-dialog').hidden=true;$('map-toggle').hidden=next!=='city';
 const m=zoneMeta[next];$('area').textContent=m[0];$('zone').value=next;setLocation(next);renderer.shadowMap.needsUpdate=true;
 $('wallet').hidden=next!=='market'&&next!=='city';splatPilot?.zoneChanged(next);if(next==='palace')ensureNoblewoman();
 if(daniel){daniel.root.position.copy(player);daniel.root.rotation.y=Math.PI*.5;}
 lastPhase=-1;updateArcaneButton();
}
$('zone').onchange=e=>switchZone(e.target.value);
function toggleMap(){if(zone!=='city'||!city)return;const box=$('city-map-dialog');box.hidden=!box.hidden;keys.clear();if(!box.hidden){if(document.pointerLockElement)document.exitPointerLock();city.drawMap($('city-map-canvas'),player,yaw,true);}}
$('map-toggle').onclick=toggleMap;$('close-map').onclick=toggleMap;
addEventListener('keydown',e=>{if(active&&e.code==='KeyM'&&!e.repeat&&zone==='city'){e.preventDefault();toggleMap();}});

let silver=20,offer=null;const inventory=new Map(),npcPurchases=new Map();
function socialActors(){return zone==='palace'?[noblewoman,nobleman].filter(Boolean):zone==='market'&&market?market.npcs:zone==='city'&&cityLife?cityLife.npcs:[];}
const socialForward=new THREE.Vector3();
function socialNearest(range=2.5){if(!active||cinematic.active||!$('journal').hidden||!$('city-map-dialog').hidden||swimming||jumpClock>=0)return null;camera.getWorldDirection(socialForward);socialForward.y=0;if(socialForward.lengthSq()<.01)return null;socialForward.normalize();return social.nearest(socialActors(),player,range,socialForward);}
function stopVoice(){try{window.speechSynthesis?.cancel();}catch{}}
function say(text,profile){
 if(!soundOn||!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
 try{
  const voices=speechSynthesis.getVoices().filter(v=>/^pt(?:-|_)/i.test(v.lang));
  const local=voices.filter(v=>v.localService),pool=local.length?local:voices;
  const u=new SpeechSynthesisUtterance(text);u.lang='pt-BR';u.rate=.91;u.pitch=profile.female?1.08:.88;
  if(pool.length){const preferred=pool.filter(v=>/pt[-_]BR/i.test(v.lang));const list=preferred.length?preferred:pool;u.voice=list[(profile.female?0:profile.id.length+profile.id.charCodeAt(profile.id.length-1))%list.length];}
  speechSynthesis.cancel();speechSynthesis.speak(u);
 }catch(e){console.warn('Voz local indisponível',e);}
}
function hideCall(){callNpc=null;callUntil=0;$('npc-call').hidden=true;}
function closeDialogue(){
 if(social.active)social.end(lifeTime);
 hideCall();stopVoice();$('journal').hidden=true;$('dialogue-choices').replaceChildren();offer=null;keys.clear();
}
function renderDialogue(topic='start'){
 const n=social.active;if(!n)return;
 const profile=n.profile,answer=dialogueFor(profile,topic,{silver,purchased:npcPurchases.get(profile.id)||0,visits:social.visits(n)});
 $('journal-title').textContent=profile.name;$('journal-role').textContent=profile.role;$('journal-role').hidden=false;
 $('journal-text').textContent=answer.text;$('npc-replay').hidden=!(window.speechSynthesis&&window.SpeechSynthesisUtterance);offer=answer.offer||null;$('buy').hidden=!offer;$('buy').disabled=false;
 $('purchase-status').textContent=offer?'Saldo: '+silver+' siclos':'';
 if(offer)$('buy').textContent='Comprar '+offer.item+' · '+offer.price+' siclos';
 const choices=$('dialogue-choices');choices.replaceChildren();
 for(const choice of answer.options){const b=document.createElement('button');b.type='button';b.textContent=choice.label;b.onclick=()=>choice.id==='leave'?closeDialogue():renderDialogue(choice.id);choices.appendChild(b);}
 if(answer.objective){invitation=true;$('objective').hidden=false;$('objective').textContent=answer.objective;}
 $('journal').hidden=false;$('close-journal').textContent='Encerrar conversa';say(answer.text,profile);
}
function openNpc(n,already=false){
 if(!n||!active)return;
 if(!already)social.begin(n,lifeTime);hideCall();keys.clear();jumpQueued=false;
 if(document.pointerLockElement)document.exitPointerLock();renderDialogue();
}
function updateSocial(){
 if(invitation&&zone==='palace'&&Math.hypot(player.x,player.z+39)<2.5){invitation=false;$('objective').textContent='Convite concluído: trono real visitado';}
}

function wallet(){ $('wallet').textContent=silver+' siclos · '+[...inventory.values()].reduce((a,b)=>a+b,0)+' itens'; }
$('buy').onclick=()=>{if(!offer)return;const n=social.active;const result=purchaseOffer(offer,silver,inventory);if(!result.ok){if(n)renderDialogue('poor');$('purchase-status').textContent='Prata insuficiente.';return;}const item=result.item;silver=result.silver;wallet();if(n){npcPurchases.set(n.profile.id,(npcPurchases.get(n.profile.id)||0)+1);renderDialogue('bought');}else if(silver<offer.price)$('buy').disabled=true;$('purchase-status').textContent=item+' adquirido. Saldo: '+silver+' siclos.';};
function updateArcaneButton(){const b=$('arcane');b.hidden=false;b.textContent=arcaneEnabled?'Fechar portal':'Abrir portal';b.setAttribute('aria-pressed',String(arcaneEnabled));$('arcane-status').hidden=!arcaneEnabled||!arcane[zone];$('arcane-cross').hidden=!arcaneEnabled||!arcane[zone];}
function faceArcane(next){
 const a=arcane[next];if(!a)return false;
 // Explicit user action brings Daniel to an unobstructed view of the rift.
 switchZone(next,new THREE.Vector3(a.location.x,0,a.location.z+5.1),0);
 pitch=0;return true;
}
$('arcane').onclick=()=>{
 if(!active||!arcane.gardens||!arcane.palace)return;
 arcaneEnabled=!arcaneEnabled;for(const a of Object.values(arcane))a.setActive(arcaneEnabled);
 if(arcaneEnabled){faceArcane(arcane[zone]?zone:'gardens');arcane[zone]?.update(.1,lifeTime,player);renderer.shadowMap.needsUpdate=true;}
 updateArcaneButton();
};
$('arcane-cross').onclick=()=>{if(active&&arcaneEnabled&&arcane[zone])usePortal(arcane[zone].location);};
function usePortal(l){
 if(!l?.portal)return false;
 if(l.arcane&&arcaneEnabled){const next=zone==='gardens'?'palace':'gardens';return faceArcane(next);}
 const target=l.portal;
 if(target==='city'){
  const loc=city.portals.find(p=>p.portal===zone);
  if(loc){const sign=Math.sign(loc.x);switchZone('city',new THREE.Vector3(loc.x-sign*3,0,loc.z),sign*Math.PI/2);return true;}
 }else if(zone==='city'){
  const spawn=target==='palace'?new THREE.Vector3(0,0,17.8):target==='gardens'?new THREE.Vector3(0,0,18.3):market.spawn.clone();
  switchZone(target,spawn,0);return true;
 }
 return false;
}
function interact(){if(!active||cinematic.active||!$('journal').hidden||!$('city-map-dialog').hidden)return;if(advanceQuest(zone,player,n=>{silver+=n;wallet();saveProgress();})){questHUD(zone,player,active);return;}const npc=socialNearest();if(npc){openNpc(npc);return;}const l=near();if(!l)return;hideCall();$('journal-role').hidden=true;$('npc-replay').hidden=true;$('dialogue-choices').replaceChildren();$('close-journal').textContent='Continuar';visited[zone].add(l.title);if(usePortal(l))return;$('journal-title').textContent=l.title;$('journal-text').textContent=l.text;offer=l.item?l:null;$('buy').hidden=!offer;$('buy').disabled=!!offer&&silver<offer.price;$('purchase-status').textContent='';if(offer)$('buy').textContent='Comprar '+offer.item+' · '+offer.price+' siclos';$('journal').hidden=false;if(document.pointerLockElement)document.exitPointerLock();}
$('npc-replay').onclick=async()=>{const n=social.active;if(!n)return;if(!soundOn){applySettings({sound:true},{notify:false});await setSound(true);}if(social.active===n)say($('journal-text').textContent,n.profile);};
$('interact').onclick=interact;$('close-journal').onclick=closeDialogue;
let marketGain=null,cascadeLoop=null,poolLoop=null;
let audio=null,soundOn=false,amb=null,gullBuffer=null,prayerBuffer=null,gullGain=null,gullPan=null,prayerGain=null,gardenWaterGain=null,entryBuffer=null,strokeBuffers=[],lastWaterSound=-Infinity,waterBus=null,waterFilter=null;
let gullSource=null,gullFlock=-1,lastGull=-Infinity,prayerSource=null,prayerPlayed=false;
const flockArmed=birds.positions.map(()=>true);
async function loadAudio(url){try{const res=await fetch(url);if(!res.ok)throw Error(res.status);return await audio.decodeAudioData(await res.arrayBuffer());}catch(e){console.warn('Som ambiente indisponível:',url,e);return null;}}
function oneShot(buf,node,onEnd){const src=audio.createBufferSource();src.buffer=buf;src.loop=false;src.connect(node);src.onended=()=>{src.disconnect();onEnd?.(src);};src.start();return src;}
function loadWaterLoop(path){return loadAudio(path).then(b=>{if(!b)return null;const src=audio.createBufferSource(),gain=audio.createGain(),pan=audio.createStereoPanner(),filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=11000;gain.gain.value=0;src.buffer=b;src.loop=true;src.connect(filter).connect(gain).connect(pan).connect(audio.destination);src.start();return {gain,pan,filter};});}
function placeWaterLoop(loop,pos,volume,t){if(!loop)return;const dx=pos[0]-camera.position.x,dz=pos[2]-camera.position.z,dist=Math.hypot(dx,dz)||1;const m=camera.matrixWorld.elements;loop.pan.pan.setTargetAtTime(THREE.MathUtils.clamp((dx*m[0]+dz*m[2])/dist,-.92,.92),t,.18);loop.gain.gain.setTargetAtTime(volume,t,.25);loop.filter.frequency.setTargetAtTime(underwater?680:8500,t,.2);}
async function setSound(enabled){try{
 if(!audio){
  audio=new (window.AudioContext||window.webkitAudioContext)();let length=audio.sampleRate*3,b=audio.createBuffer(1,length,audio.sampleRate),d=b.getChannelData(0),v=0;
  for(let i=0;i<length;i++){v=.96*v+.04*(Math.random()*2-1);d[i]=v*.4;}
  const src=audio.createBufferSource();src.buffer=b;src.loop=true;const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=850;amb=audio.createGain();amb.gain.value=0;src.connect(filter).connect(amb).connect(audio.destination);const fountainFilter=audio.createBiquadFilter();fountainFilter.type='bandpass';fountainFilter.frequency.value=700;fountainFilter.Q.value=.45;gardenWaterGain=audio.createGain();gardenWaterGain.gain.value=0;src.connect(fountainFilter).connect(gardenWaterGain).connect(audio.destination);src.start();
  gullGain=audio.createGain();gullGain.gain.value=0;
  gullPan=audio.createStereoPanner();gullGain.connect(gullPan).connect(audio.destination);
  prayerGain=audio.createGain();prayerGain.gain.value=0;prayerGain.connect(audio.destination);
  waterBus=audio.createGain();waterFilter=audio.createBiquadFilter();waterFilter.type='lowpass';waterFilter.frequency.value=11000;waterBus.connect(waterFilter).connect(audio.destination);
  loadWaterLoop('./assets/vfx/cascade.mp3').then(x=>cascadeLoop=x);loadWaterLoop('./assets/vfx/pool.mp3').then(x=>poolLoop=x);
  loadAudio('./assets/water-entry.mp3').then(b=>entryBuffer=b);
  Promise.all(['a','b','c'].map(x=>loadAudio('./assets/water-stroke-'+x+'.mp3'))).then(b=>strokeBuffers=b.filter(Boolean));
  loadAudio('./assets/gull-passing.mp3').then(b=>gullBuffer=b);
  loadAudio('./assets/aramaic-prayers.mp3').then(b=>prayerBuffer=b);
  loadAudio('./assets/market-ambience.mp3').then(b=>{if(!b)return;const src=audio.createBufferSource();src.buffer=b;src.loop=true;marketGain=audio.createGain();marketGain.gain.value=0;src.connect(marketGain).connect(audio.destination);src.start();});
 }
 await audio.resume();soundOn=enabled;if(!enabled)stopVoice();amb.gain.setTargetAtTime(enabled?.16:0,audio.currentTime,.15);$('sound').textContent=enabled?'Som: ligado':'Som: desligado';
 }catch(e){$('sound').textContent='Áudio indisponível';}}
$('sound').onclick=()=>applySettings({sound:!getSettings().sound});
function updateAmbience(){
 if(!audio)return;const t=audio.currentTime,smooth=THREE.MathUtils.smoothstep;
 const audible=soundOn&&active&&!cinematic.active;
 if(amb)amb.gain.setTargetAtTime(soundOn?(cinematic.active?.035:.16):0,t,.2);
 if(marketGain)marketGain.gain.setTargetAtTime(audible?(zone==='market'?.24*(1-.82*skyState(phase).night)*Math.max(.45,1-Math.abs(player.z-8)*.018):zone==='city'?.13*Math.min(1,(cityLife?.nearCount||0)/5)*(1-.75*skyState(phase).night):0):0,t,.7);
 if(waterFilter)waterFilter.frequency.setTargetAtTime(underwater?760:11000,t,.20);
 if(waterBus)waterBus.gain.setTargetAtTime(audible?1:0,t,.08);
 if(amb)amb.gain.setTargetAtTime(audible?(underwater?.035:.16):0,t,.20);
 const fountain=zone==='gardens'&&garden?garden.fountainCenters.reduce((best,p)=>{const d=Math.hypot(p[0]-player.x,p[2]-player.z,(p[1]-player.y)*.8);return d<best.d?{p,d}:best;},{p:[0,0,0],d:100}):{p:[0,0,0],d:100};
 if(gardenWaterGain)gardenWaterGain.gain.setTargetAtTime(audible&&!cascadeLoop? .30*(1-smooth(fountain.d,2,13)):0,t,.25);
 placeWaterLoop(cascadeLoop,fountain.p,audible?.48*(1-smooth(fountain.d,2,15)):0,t);
 const px=THREE.MathUtils.clamp(player.x,-3.3,3.3),pz=THREE.MathUtils.clamp(player.z,-8.5,10.5),pd=Math.hypot(px-player.x,pz-player.z);
 placeWaterLoop(poolLoop,[px,POOL.surface,pz],audible&&zone==='palace'?.16*(1-smooth(pd,1,6))*(underwater?.50:1):0,t);
 let nearest=-1,dist=Infinity;
 birds.positions.forEach((p,i)=>{
  const d=Math.hypot(p.x-player.x,p.z-player.z);
  if(d>40)flockArmed[i]=true;
  if(flockArmed[i]&&d<32&&d<dist){nearest=i;dist=d;}
 });
 // One call per nearby pass, then silence until a flock has gone away and returned.
 if(audible&&phase<.75&&gullBuffer&&!gullSource&&nearest>=0&&t-lastGull>18){
  gullFlock=nearest;flockArmed[nearest]=false;lastGull=t;
  gullSource=oneShot(gullBuffer,gullGain,src=>{if(gullSource===src){gullSource=null;gullFlock=-1;}});
 }
 let volume=0;
 if(gullSource&&gullFlock>=0){
  const p=birds.positions[gullFlock],dx=p.x-player.x,dz=p.z-player.z,d=Math.hypot(dx,dz);
  const side=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,d);
  gullPan.pan.setTargetAtTime(THREE.MathUtils.clamp(side,-1,1)*.70,t,.20);
  volume=audible?.19*(1-smooth(d,18,37))*(1-smooth(phase,.58,.83))*(underwater?.10:1):0;
 }
 gullGain.gain.setTargetAtTime(volume,t,.18);
 // Evening blessing is an event, not an endless night-time loop.
 if(phase<.12){prayerPlayed=false;if(prayerSource){prayerSource.stop();prayerSource=null;}}
 if(audible&&phaseTarget===1&&phase>=.37&&phase<.88&&prayerBuffer&&!prayerPlayed&&!prayerSource){
  prayerPlayed=true;prayerSource=oneShot(prayerBuffer,prayerGain,src=>{if(prayerSource===src)prayerSource=null;});
 }
 prayerGain.gain.setTargetAtTime(audible&&prayerSource?(.81*smooth(phase,.32,.55)*(underwater?.12:1)):0,t,.45);
}
function waterSound(power,entry=false){
 if(!soundOn||!audio||!waterBus)return;
 const t=audio.currentTime;if(!entry&&t-lastWaterSound<.42)return;
 const buffer=entry?entryBuffer:strokeBuffers[Math.floor(rand()*strokeBuffers.length)];
 if(!buffer)return;
 const src=audio.createBufferSource(),g=audio.createGain();src.buffer=buffer;src.playbackRate.value=entry?.91+rand()*.12:.87+rand()*.24;
 g.gain.value=entry?Math.min(.82,power*.74):Math.min(.27,power*.35);
 src.connect(g).connect(waterBus);src.onended=()=>{src.disconnect();g.disconnect();};src.start();lastWaterSound=t;
}
function foot(){if(!soundOn||!audio)return;const n=audio.createOscillator(),g=audio.createGain();n.type='triangle';n.frequency.setValueAtTime(100,audio.currentTime);n.frequency.exponentialRampToValueAtTime(38,audio.currentTime+.10);g.gain.setValueAtTime(.03,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.12);n.connect(g).connect(audio.destination);n.start();n.stop(audio.currentTime+.13);}
const cinematic=createCinematic(camera,renderer.domElement,()=>{keys.clear();jumpQueued=false;},()=>getSettings().sound);
$('cinematic-skip').onclick=()=>cinematic.stop();
const controls=createControls();
function animate(now){requestAnimationFrame(animate);let elapsed=Math.max(.001,(now-last)/1000||.016),dt=Math.min(.1,elapsed);last=now;const pad=controls.read();if(!active)return;fps=fps*.91+.09/elapsed;frame++;updateWorldTime(dt,now);if(skyMaterial)skyMaterial.uniforms.drift.value=(skyMaterial.uniforms.drift.value+dt*.0009)%1;let moving=false,vx=0,vz=0,running=false;
 const canMove=active&&!cinematic.active&&$('journal').hidden&&$('city-map-dialog').hidden;
 if(canMove){yaw-=pad.lookX*dt*2.3;pitch=Math.max(-1.25,Math.min(1.25,pitch-pad.lookY*dt*1.8));if(pad.interact)interact();if(pad.dive)toggleDive();if(pad.jumpEdge&&swimming&&diveDepth>.05)diveRequested=false;if(pad.menu){setActive(false);return;}}
 const pressJump=canMove&&(keys.has('Space')||pad.jump);
 if(canMove&&(jumpQueued||pressJump&&!jumpHeld)&&jumpClock<0&&!swimming){jumpClock=0;jumpStrength=wetPlayer?.48:1;}
 jumpHeld=pressJump;jumpQueued=false;
 if(canMove){
  const forward=pad.y+(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),strafe=pad.x+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
  running=pad.run||keys.has('ShiftLeft')||keys.has('ShiftRight');
  if(forward||strafe){
   const mag=Math.hypot(forward,strafe),speed=(swimming?1.32:wetPlayer?1.05:running?4.2:1.35)*dt;
   vx=(-Math.sin(yaw)*forward+Math.cos(yaw)*strafe)/Math.max(1,mag)*speed;vz=(-Math.cos(yaw)*forward-Math.sin(yaw)*strafe)/mag*speed;
   if((diveDepth<.25||poolState(player.x+vx,player.z).deep)&&free(player.x+vx,player.z))player.x+=vx;else vx=0;
   if((diveDepth<.25||poolState(player.x,player.z+vz).deep)&&free(player.x,player.z+vz))player.z+=vz;else vz=0;
   moving=Math.hypot(vx,vz)>.0001;steps+=dt*(running?12:6);
   if(moving&&!wetPlayer&&jumpClock<0&&now-footAt>(running?310:520)){footAt=now;foot();}
  }
 }
 if(moving&&now>portalCooldown){const l=currentLocations().find(q=>q.portal&&Math.hypot(q.x-player.x,q.z-player.z)<1.05);if(l){visited[zone].add(l.title);if(usePortal(l)){moving=false;vx=0;vz=0;}}}
 const wasJumping=jumpClock>=0,prevJump=jumpY;
 if(wasJumping){jumpClock+=dt;jumpY=jumpHeight(jumpCurve,jumpClock)*jumpStrength;if(jumpClock>=jumpCurve.duration){jumpClock=-1;jumpY=0;}}
 const poolInfo=zone==='city'?{inside:false,deep:false,ground:city.height(player.x,player.z)}:zone==='market'?{inside:false,deep:false,ground:0}:zone==='gardens'?{inside:false,ground:garden.height(player.x,player.z)}:poolState(player.x,player.z);
 const elevation=zone!=='palace'?poolInfo.ground:palaceGround(player.x,player.z,poolInfo.ground);
 groundY=THREE.MathUtils.lerp(groundY,elevation,Math.min(1,dt*(poolInfo.inside?6:12)));if(!poolInfo.deep)diveRequested=false;
 diveDepth=diveStep(diveDepth,diveRequested,!!poolInfo.deep,dt);
 player.y=groundY+jumpY-diveDepth;
 const nowWet=poolInfo.inside&&player.y<POOL.surface+.14;
 swimming=!!(daniel?.actions.swim&&nowWet&&poolInfo.deep&&jumpClock<0);
 if(nowWet&&!wetPlayer){waterPulse(player.x,player.z,prevJump>.1?1.25:.82,true,true);lastWade=now;}
 if(nowWet&&moving&&now-lastWade>(swimming?580:440)){if(diveDepth<.25)waterPulse(player.x,player.z,swimming?.48:.34,swimming);else waterSound(.30);lastWade=now;}
 if(wasJumping&&jumpClock<0&&!nowWet)foot();
 wetPlayer=nowWet;updateSplash(dt);animateBubbles(dt);
 $('dive').hidden=!active||!swimming;
 $('dive').textContent=diveRequested?'Emergir':'Mergulhar';
 $('dive').setAttribute('aria-pressed',String(diveRequested));
 if(daniel){daniel.root.position.copy(player);daniel.root.visible=thirdPerson;daniel.update(dt,jumpClock>=0?'jump':swimming?'swim':moving?(wetPlayer?'wade':running?'run':'walk'):'idle',vx,vz);if((moving||jumpClock>=0?frame%4===0:frame%24===0)&&thirdPerson)renderer.shadowMap.needsUpdate=true;}
 multiplayer.update(now,dt,player,zone,jumpClock>=0?'jump':swimming?'swim':moving?(wetPlayer?'wade':running?'run':'walk'):'idle',daniel?.root.rotation.y??yaw);
 if(thirdPerson&&daniel){
  cameraTarget.set(player.x,swimming?POOL.surface+.28-diveDepth:player.y+1.25,player.z);
  const orbitPitch=THREE.MathUtils.clamp(pitch-.21,-1.13,.45),distance=3.9;
  const ox=Math.sin(yaw)*Math.cos(orbitPitch),oz=Math.cos(yaw)*Math.cos(orbitPitch);
  const diveBlend=THREE.MathUtils.smoothstep(diveDepth,.02,.75);
  let safe=THREE.MathUtils.lerp(distance,2.35,diveBlend);for(let d=.5;d<=safe;d+=.18){if(diveDepth>.25&&!poolState(player.x+ox*d,player.z+oz*d).deep){safe=Math.max(.42,d-.35);break;}if(!free(player.x+ox*d,player.z+oz*d,true)){safe=Math.max(.42,d-.35);break;}}
  cameraGoal.set(player.x+ox*safe,THREE.MathUtils.lerp(Math.max(POOL.surface+.38,groundY+.45,cameraTarget.y-Math.sin(orbitPitch)*safe),THREE.MathUtils.clamp(cameraTarget.y-Math.sin(orbitPitch)*safe*.35,POOL.bottom+.25,POOL.surface-.12),diveBlend),player.z+oz*safe);
  camera.position.copy(cameraGoal);camera.lookAt(cameraTarget);daniel.root.visible=safe>.85;
 }else{camera.position.set(player.x,swimming?Math.max(POOL.bottom+.27,POOL.surface+.42-diveDepth):Math.max(POOL.surface+.3,player.y+1.72)+(moving&&jumpY===0?Math.sin(steps)*.035:0),player.z);camera.rotation.set(pitch,yaw,0);}
 underwater=zone==='palace'&&poolState(camera.position.x,camera.position.z).inside&&camera.position.y<POOL.surface-.025;
 volume.uniforms.underwater.value=underwater?1:0;
 poolClock.value=now*.001;
 const daylight=skyState(phase);
 poolLighting.direction.value.copy(lightDir);
 poolLighting.color.value.copy(sun.color).lerp(poolMoonColor,daylight.night*.35);
 poolLighting.power.value=.025+.84*daylight.dayLight/3+.12*daylight.moon;
 volume.uniforms.poolEnabled.value=zone==='palace'?1:0;volume.uniforms.hallSunStrength.value=zone==='palace'?daylight.dayLight/3:0;
 water.userData.update?.(dt,lifeTime,daylight.night,quality);
 cinematic.update(dt);camera.updateMatrixWorld();if(zone==='city'){city.update(lifeTime,daylight.night,player,quality);cityLife?.update(dt,lifeTime,daylight.night,player,quality,social.active||callNpc);if(lionHunt){const cm=currentMission();lionHunt.setMode(cm?.id==='lion-hunt'?(cm.step>=4?'captured':'prowling'):'hidden');lionHunt.update(lifeTime,player);}if(questBeacon){const qt=questTarget();questBeacon.update(lifeTime,qt,qt?city.height(qt.x,qt.z):0);}soldierBattle?.update(dt,lifeTime,player,jumpY);if(frame%9===0&&quality!=='low'&&cityLife?.visibleCount)renderer.shadowMap.needsUpdate=true;if(Math.hypot(sun.target.position.x-player.x,sun.target.position.z-player.z)>7){sun.target.position.set(Math.round(player.x/7)*7,0,Math.round(player.z/7)*7);sun.position.copy(lightDir).multiplyScalar(40).add(sun.target.position);renderer.shadowMap.needsUpdate=true;}if(frame%10===0){city.drawMap($('minimap'),player,yaw);if(!$('city-map-dialog').hidden)city.drawMap($('city-map-canvas'),player,yaw,true);}}if(zone!=='city')soldierBattle?.hideHud();if(zone==='palace'&&royalHall){royalHall.update(lifeTime,daylight.night,torchAmount,player);for(const npc of [noblewoman,nobleman].filter(Boolean)){npc.update(dt,player,quality,social.active===npc||callNpc===npc);if(frame%5===0&&quality!=='low')renderer.shadowMap.needsUpdate=true;}}if(zone==='gardens')garden.update(lifeTime,skyState(phase).night,torchAmount);if(zone==='market'){market.update(dt,lifeTime,daylight.night,torchAmount,player,quality,social.active||callNpc);if(frame%12===0)renderer.shadowMap.needsUpdate=true;}arcane[zone]?.update(dt,lifeTime,player);updateSocial();updateAmbience();volume.uniforms.time.value=now*.001;volume.uniforms.invProjection.value.copy(camera.projectionMatrixInverse);volume.uniforms.cameraWorld.value.copy(camera.matrixWorld);
 function drawFrame(){if(directFallback||(quality==='low'&&zone!=='palace'&&!underwater)){aaa.reset();renderer.render(scene,camera);}else{renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);aaa.render(quality,zone);if(!aaaProbe){aaaProbe=true;const gl=renderer.getContext(),err=gl.getError();if(err===gl.INVALID_FRAMEBUFFER_OPERATION){directFallback=true;aaa.reset();console.warn('Caminho cinematográfico indisponível nesta GPU (framebuffer incompleto); usando renderização direta.');renderer.render(scene,camera);}}}}
 try{drawFrame();splatPilot?.afterRender();}catch(error){splatPilot?.fallback();directFallback=true;console.warn('Renderização direta de recuperação',error);renderer.setRenderTarget(null);drawFrame();}renderer.shadowMap.autoUpdate=false;
 const npc=active?socialNearest():null,l=active?near():null;questHUD(zone,player,active&&!cinematic.active);const questReady=questNear(zone,player),qt=questTarget();$('hint').hidden=(!npc&&!l&&!questReady)||!$('journal').hidden;
 if(questReady&&qt)$('hint').textContent=(matchMedia('(pointer:coarse)').matches?'Toque em Concluir objetivo · ':'E · ')+qt.label;
 else if(npc)$('hint').textContent=(matchMedia('(pointer:coarse)').matches?'Conversar · ':'E · Conversar · ')+npc.profile.name;
 else if(l)$('hint').textContent=(matchMedia('(pointer:coarse)').matches?(l.portal?'Entrar · ':'Explorar · '):'E · ')+l.title;
 $('interact').hidden=!active||(!npc&&!l&&!questReady)||!$('journal').hidden||cinematic.active||!$('city-map-dialog').hidden;$('interact').disabled=(!npc&&!l&&!questReady)||!$('journal').hidden;$('interact').textContent=questReady?'Concluir objetivo':npc?'Conversar':l?.portal?'Entrar':'Explorar';
 if(sessionStarted&&now-lastSaveAt>10000){lastSaveAt=now;saveProgress();}
 if(now-metricAt>700){metricAt=now;$('metric').textContent=Math.round(fps)+' FPS · '+visited[zone].size+'/'+currentLocations().length+' locais'+(diveDepth>.25?' · Mergulho '+diveDepth.toFixed(1)+' m':swimming?' · Nadando':'');}
}
// Batch repeated static meshes, preserving materials, transforms and shadow behavior.
const buckets=new Map();for(const o of [...scene.children]){if(!o.isMesh||o===water||o.geometry!==unit&&o.geometry!==rounded&&o.geometry!==cyl)continue;const k=o.geometry.uuid+'|'+o.material.uuid+'|'+o.castShadow+'|'+o.receiveShadow;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(o);}
for(const batch of buckets.values()){if(batch.length<4)continue;const a=batch[0],inst=new THREE.InstancedMesh(a.geometry,a.material,batch.length);inst.castShadow=a.castShadow;inst.receiveShadow=a.receiveShadow;batch.forEach((o,i)=>{o.updateMatrix();inst.setMatrixAt(i,o.matrix);scene.remove(o);});inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();scene.add(inst);}
await Promise.all([guardianPromise,danielPromise]);
const luxLoader=new THREE.TextureLoader();
const luxTextures=await Promise.all(['royal-rug','royal-mural','royal-mosaic','royal-gold'].map(async name=>{try{const tex=await luxLoader.loadAsync('./assets/'+name+'.webp');tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=texAniso;return tex;}catch{return null;}}));
royalHall=createRoyalHall({mapped,stoneTex,blueTex,marbleTex:palaceMarbleTex,brassTex:palaceGoldTex,bronzeTex:newBronze,woodTex:cedarTex,ceramicTex,reliefs:[reliefLion,reliefWing],luxTextures});scene.add(royalHall.group);colliders.push(...royalHall.colliders);locations.push(...royalHall.locations);
const keep=new Set([sun,sun.target,hemi,fill,splash,bubbles,daniel?.root,...birds.meshes]);
palaceGroup=new THREE.Group();palaceGroup.name='Palácio Real';
for(const o of [...scene.children])if(!keep.has(o)&&!(skyMaterial&&o.material===skyMaterial))palaceGroup.add(o);
scene.add(palaceGroup);
if(guardianStatues)splatPilot=createGuardianSplatPilot({renderer,scene,camera,statues:guardianStatues,group:palaceGroup,button:$('gaussian')});
garden=await createGardens({mapped,stoneTex,blueTex,floorTex,marbleTex,woodTex:cedarTex,brassTex,ceramicTex});
scene.add(garden.group);
arcane.palace=createArcaneEncounter(palaceGroup,guardianStatues,{x:0,z:13.8,y:palaceGround(0,13.8,0)});
arcane.gardens=createArcaneEncounter(garden.group,guardianStatues,{x:0,z:13.8,y:garden.height(0,13.8)});
const marketLoader=new THREE.TextureLoader();
const clothMaps=await Promise.all(['market-weave',...Array.from({length:5},(_,i)=>'market-garment-'+i)].map(async(n,i)=>{try{const t=await marketLoader.loadAsync('./assets/'+n+'.webp');t.colorSpace=THREE.SRGBColorSpace;if(i===0){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(6,6);}else t.flipY=false;t.needsUpdate=true;return t;}catch{return null;}}));
let originalMarket=null;try{originalMarket=await createOriginalMarket();}catch(e){console.error('Mercado original não carregou',e);}
market=createMarket({mapped,stoneTex,blueTex,floorTex,woodTex:cedarTex,daniel,clothMaps,original:originalMarket});zonePositions.market.copy(market.spawn);scene.add(market.group);loadCitizens().then(rows=>market.registerCitizens(rows));wallet();
try{city=createCity({mapped,stoneTex,blueTex,floorTex,marbleTex,woodTex:cedarTex,brassTex,ceramicTex,assets:originalMarket?.assets||{},ishtarTex});}
catch(e){setMenuError('A cidade não carregou: '+(e&&e.message?e.message:e));console.error('createCity:',e);throw e;}
scene.add(city.group);
cityLife=createCityLife(city,daniel,originalMarket?.assets||{});loadCityVariants(cityLife);
lionHunt=createLionEncounter(city.group,guardianStatues,{x:72,z:62,y:city.height(72,62)});
questBeacon=createQuestBeacon(city.group);
soldierBattle=createSoldierBattle(city,daniel,{x:4,z:132,onReward:n=>{silver+=n;wallet();saveProgress();}});
locations.push({x:0,z:20.8,r:3,title:'Saída para a cidade',text:'Voltar à Via Processional.',portal:'city'});
garden.locations.push({x:0,z:22.0,r:2.3,title:'Saída para a cidade',text:'Voltar à Via Processional.',portal:'city'});
market.locations.push({x:0,z:originalMarket?41:20.4,r:2.6,title:'Saída para a cidade',text:'Voltar à Via Processional.',portal:'city'});
zonePositions.city.copy(city.spawn);
const initialPositions=Object.fromEntries(Object.entries(zonePositions).map(([k,v])=>[k,v.clone()]));
switchZone('city',city.spawn,0);city.drawMap($('minimap'),player,yaw);

if(guardiansLoaded){locations[2].text+=' Dois leões alados, gerados pelo criador no Tripo, guardam a entrada.';}else console.warn('Cena disponível sem os guardiões.');
function saveProgress(){
 if(!sessionStarted)return;
 const data={zone,position:player.toArray(),yaw,pitch,phase,phaseTarget,silver,inventory:[...inventory],purchases:[...npcPurchases],visited:Object.fromEntries(Object.entries(visited).map(([k,v])=>[k,[...v]])),invitation,objective:$('objective').hidden?'':$('objective').textContent};
 const ok=writeSave(data);markSave(validateSave({...data,version:1,updated:Date.now()}),ok);
}
function resetPositions(){for(const [k,v] of Object.entries(initialPositions))zonePositions[k].copy(v);}
function restoreGame(s){
 resetPositions();const p=new THREE.Vector3(...s.position);switchZone(s.zone,p,s.yaw);
 if(!free(player.x,player.z))switchZone(s.zone,initialPositions[s.zone],s.yaw);
 pitch=s.pitch;phase=s.phase;phaseTarget=s.phaseTarget;lastPhase=-1;holdTime=0;$('time').textContent=phaseTarget===1?'Amanhecer':'Anoitecer';
 silver=s.silver;inventory.clear();npcPurchases.clear();for(const x of s.inventory)inventory.set(...x);for(const x of s.purchases)npcPurchases.set(...x);
 for(const [k,v] of Object.entries(visited)){v.clear();for(const x of s.visited[k])v.add(x);}
 invitation=s.invitation;$('objective').textContent=s.objective;$('objective').hidden=!s.objective;wallet();enterGame();
}
function newGame(){
 resetQuests();
 arcaneEnabled=false;for(const a of Object.values(arcane))a.setActive(false);updateArcaneButton();silver=20;inventory.clear();npcPurchases.clear();for(const v of Object.values(visited))v.clear();invitation=false;$('objective').textContent='';$('objective').hidden=true;
 phase=.5;phaseTarget=.5;lastPhase=-1;holdTime=0;$('time').textContent='Tarde dourada';
 switchZone('city',initialPositions.city,0);resetPositions();wallet();enterGame();if(!mobileSafe&&!compatibilitySafe)cinematic.start();
}
function applyEngineSettings(s){
 quality=mobileSafe?'low':s.quality;setForgeQuality(quality);$('quality').value=quality;renderer.shadowMap.enabled=quality!=='low';renderer.shadowMap.needsUpdate=true;resize();
 thirdPerson=!!daniel&&s.thirdPerson;$('camera-mode').textContent=thirdPerson?'Câmera: 3ª':'Câmera: 1ª';
 if(active||audio){if(s.sound!==soundOn)setSound(s.sound).then(updateAmbience);}else $('sound').textContent=s.sound?'Som: ligado':'Som: desligado';
}
// Reflexo do próprio salão. RoomEnvironment é uma caixa de estúdio neutra: o ouro, o bronze e
// o mármore do palácio refletiam um quarto genérico em vez da sala onde estão, que é exatamente
// onde a textura metálica é lida. A geometria do salão é estática, uma captura resolve.
// 128 px por face: ~1,7 MB de cubo e ~3 MB de PMREM. Custo de carregamento, não de quadro.
// Qualquer falha devolve o salão à caixa de estúdio de antes, com as intensidades de antes.
function probePalace(){
 try{
  const cube=new THREE.WebGLCubeRenderTarget(128,{type:THREE.HalfFloatType}),cam=new THREE.CubeCamera(.15,70,cube);
  cam.position.set(0,4.4,-30);scene.add(cam);
  // Só a sala entra: as outras zonas e o Daniel ficariam presos no cubo. As luzes continuam
  // todas ligadas e o céu continua de fundo, para que a sonda mostre o salão como ele renderiza,
  // com as lanternas acesas e as tochas emissivas -- uma sonda mais escura que a sala enganaria.
  const hidden=[garden?.group,market?.group,city?.group,daniel?.root].filter(o=>o&&o.visible);
  for(const o of hidden)o.visible=false;
  cam.update(renderer,scene);
  for(const o of hidden)o.visible=true;
  hallLighting=pmrem.fromCubemap(cube.texture);
  scene.remove(cam);cube.dispose();pmrem.dispose();
 }catch(error){console.warn('Sonda do salão indisponível:',error);hallLighting=null;try{pmrem.dispose();}catch{}}
}
// Banding fica visível nas superfícies lisas depois da curva de tone mapping; o dithering do
// three resolve com um hash barato no fragment shader. Varredura única sobre o mundo já montado:
// os materiais vindos de mapped() são os mesmos objetos em cache, então o palácio, a cidade, o
// mercado e os jardins ficam cobertos de uma vez. Modelos GLB que chegam depois do carregamento
// assíncrono mantêm o padrão do three.
function applyDithering(root){root.traverse(o=>{for(const m of [].concat(o.material||[]))if(m&&m.isMeshStandardMaterial)m.dithering=true;});return root;}
// Ordem importa: varrer dithering antes da sonda faz cada material compilar já com a define
// ligada. Se a sonda vier primeiro, ela força a primeira compilação sem dithering e o three tem
// de reconstruir o programa de tudo depois.
applyDithering(scene);
probePalace();
resize();configureMenu({newGame,continue:restoreGame,resume:enterGame,saveExit:saveProgress,settings:applyEngineSettings});
addEventListener('pagehide',()=>{if(active)saveProgress();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)saveProgress();});
requestAnimationFrame(animate);

// Explicit photo mode for reproducible in-engine comparisons; does not save progress.
if(new URLSearchParams(location.search).get('photo')==='hall'){
 switchZone('palace',new THREE.Vector3(0,HALL_FLOOR,-24.1),0);
 thirdPerson=false;pitch=.10;phase=.5;phaseTarget=.5;lastPhase=-1;setActive(true);
 document.body.classList.add('hall-photo');
 const style=document.createElement('style');style.textContent='body.hall-photo > :not(#view):not(style):not(script){visibility:hidden!important}';document.head.append(style);
}
