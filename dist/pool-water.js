import * as THREE from './vendor/three.module.js';
import {POOL} from './pool-motion.js';

// Shared pattern: trace a refracted light ray back to its entry point on the
// moving water surface. Used by the volumetric shafts and tiled basin.
// Marcador de versão no console: serve para saber, sem adivinhar, se o navegador carregou este
// arquivo ou uma cópia em cache. Se esta linha NAO aparecer no console, o que esta rodando e
// velho, e o shader quebrado (min de tres argumentos em GLSL) volta a derrubar a cena.
console.log('pool-water v613: shader do volume corrigido (min encadeado)');
export const poolLightGLSL=`
const vec3 poolMin=vec3(-3.30,-2.32,-8.50);
const vec3 poolMax=vec3(3.30,.18,10.50);
vec3 poolRayDirection(vec3 towardLight){
 return normalize(refract(-normalize(towardLight),vec3(0.,1.,0.),.7519));
}
float poolAperture(vec2 p){
 vec2 e=min(p-vec2(-3.30,-8.50),vec2(3.30,10.50)-p);
 return smoothstep(0.,.19,min(e.x,e.y));
}
vec2 poolEntry(vec3 p,vec3 ray){
 float depth=max(0.,.18-p.y);
 return p.xz-ray.xz*(depth/max(.08,-ray.y));
}
float poolFocus(vec2 p,float t){
 vec2 q=p*2.35;
 q+=vec2(sin(q.y*.49+t*.22),cos(q.x*.43-t*.19))*.48;
 float a=sin(q.x+sin(q.y*.83+t*.26)*.76+t*.14);
 float b=sin(q.y*.89+cos(q.x*.74-t*.20)*.81-t*.17);
 float ridges=pow(1.-smoothstep(.025,.53,abs(a*b)),1.65);
 float broad=.5+.5*cos(p.x*1.21+p.y*.88+sin(p.y*.78-t*.24)*.65+t*.27);
 return .67*ridges+.18*broad;
}
vec2 poolInterval(vec3 origin,vec3 dir,float maxDist){
 vec3 safeDir=mix(vec3(-1.),vec3(1.),step(vec3(0.),dir))*max(abs(dir),vec3(.000001));
 vec3 a=(poolMin-origin)/safeDir,b=(poolMax-origin)/safeDir;
 vec3 lo=min(a,b),hi=max(a,b);
 // GLSL nao tem min/max de tres argumentos -- so de dois. min(hi.x,hi.y,hi.z) nao compila e
 // derrubava o programa inteiro do material de volume (console: "min : no matching overloaded
 // function found" seguido de "useProgram: program not valid"), o que deixava a cena toda preta
 // com o HUD e o FPS ainda rodando. Encadear e a forma valida e devolve o mesmo numero.
 float hiMin=min(hi.x,min(hi.y,hi.z));
 return vec2(max(0.,max(lo.x,max(lo.y,lo.z))),min(maxDist,hiMin));
}
`;

function createWaveNormalMap(size=256){
 const c=document.createElement('canvas');c.width=c.height=size;
 const ctx=c.getContext('2d'),img=ctx.createImageData(size,size),d=img.data;
 const h=new Float32Array(size*size);
 const tau=Math.PI*2;
 for(let y=0;y<size;y++){
  const v=y/size;
  for(let x=0;x<size;x++){
   const u=x/size;
   const w1=Math.sin(u*tau*3+v*tau*2)*.38;
   const w2=Math.cos(u*tau*5-v*tau*4)*.25;
   const w3=Math.sin((u+v)*tau*7)*.16;
   const w4=Math.cos((u*2-v)*tau*6)*.12;
   h[y*size+x]=w1+w2+w3+w4;
  }
 }
 const str=2.2;
 for(let y=0;y<size;y++){
  const ym=(y-1+size)%size,yp=(y+1)%size;
  for(let x=0;x<size;x++){
   const xm=(x-1+size)%size,xp=(x+1)%size;
   const dx=(h[y*size+xp]-h[y*size+xm])*str;
   const dy=(h[yp*size+x]-h[ym*size+x])*str;
   const len=Math.hypot(dx,dy,1);
   const i=(y*size+x)*4;
   d[i]=Math.round(((-dx/len)*.5+.5)*255);
   d[i+1]=Math.round(((-dy/len)*.5+.5)*255);
   d[i+2]=Math.round(((1/len)*.5+.5)*255);
   d[i+3]=255;
  }
 }
 ctx.putImageData(img,0,0);
 const tex=new THREE.CanvasTexture(c);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.repeat.set(4,10);
 tex.needsUpdate=true;
 return tex;
}

function createCausticsTexture(size=256){
 const c=document.createElement('canvas');c.width=c.height=size;
 const ctx=c.getContext('2d'),img=ctx.createImageData(size,size),d=img.data;
 const tau=Math.PI*2;
 for(let y=0;y<size;y++){
  const v=y/size;
  for(let x=0;x<size;x++){
   const u=x/size;
   const a=Math.sin(u*tau*4+Math.sin(v*tau*3)*.85);
   const b=Math.sin(v*tau*4+Math.cos(u*tau*3)*.85);
   const cell=1-Math.min(1,Math.abs(a*b)*2.2);
   const glow=Math.pow(cell,2.4);
   const i=(y*size+x)*4;
   d[i]=Math.round(glow*185);
   d[i+1]=Math.round(glow*235);
   d[i+2]=Math.round(glow*255);
   d[i+3]=255;
  }
 }
 ctx.putImageData(img,0,0);
 const tex=new THREE.CanvasTexture(c);
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 tex.repeat.set(3,8);
 tex.colorSpace=THREE.SRGBColorSpace;
 tex.needsUpdate=true;
 return tex;
}

export function createPoolWater(){
 const waveNormal=createWaveNormalMap(256);
 const dayColor=new THREE.Color(0x3b8ea5);
 const nightColor=new THREE.Color(0x1b4558);

 const waterMat=new THREE.MeshPhysicalMaterial({
  color:0x3b8ea5,
  transparent:true,
  opacity:0.68,
  roughness:0.08,
  metalness:0.1,
  reflectivity:0.9,
  clearcoat:1.0,
  clearcoatRoughness:0.1,
  envMapIntensity:1.5,
  normalMap:waveNormal,
  normalScale:new THREE.Vector2(0.35,0.35),
  side:THREE.DoubleSide,
  depthWrite:false
 });

 const water=new THREE.Mesh(new THREE.PlaneGeometry(6.6,19),waterMat);
 water.rotation.x=-Math.PI/2;
 water.position.set(POOL.x,POOL.surface,POOL.z);
 water.renderOrder=3;

 // Animated caustics layer on pool bottom & inner walls (AdditiveBlending)
 const causticsTex=createCausticsTexture(256);
 const causticsMat=new THREE.MeshBasicMaterial({
  map:causticsTex,
  transparent:true,
  opacity:0.25,
  blending:THREE.AdditiveBlending,
  depthWrite:false,
  side:THREE.DoubleSide
 });
 const causticsGroup=new THREE.Group();
 const floorCaustics=new THREE.Mesh(new THREE.PlaneGeometry(6.5,18.8),causticsMat);
 floorCaustics.rotation.x=-Math.PI/2;
 floorCaustics.position.set(0,POOL.bottom-POOL.surface+0.015,0);
 floorCaustics.renderOrder=2;
 causticsGroup.add(floorCaustics);

 const wallH=POOL.surface-POOL.bottom;
 const wallY=-wallH/2;
 for(const s of [-1,1]){
  const sideWall=new THREE.Mesh(new THREE.PlaneGeometry(18.8,wallH),causticsMat);
  sideWall.position.set(s*3.26,wallY,0);
  sideWall.rotation.y=-s*Math.PI/2;
  causticsGroup.add(sideWall);
  const endWall=new THREE.Mesh(new THREE.PlaneGeometry(6.5,wallH),causticsMat);
  endWall.position.set(0,wallY,s*9.38);
  if(s===1)endWall.rotation.y=Math.PI;
  causticsGroup.add(endWall);
 }
 // Counter-rotate causticsGroup since water is rotated -PI/2 on X
 causticsGroup.rotation.x=Math.PI/2;
 water.add(causticsGroup);

 // Pooled 3D ripple rings for player interaction
 const rippleCount=8;
 const rippleGeo=new THREE.RingGeometry(0.45,0.62,28);
 const ripples=[];
 for(let i=0;i<rippleCount;i++){
  const mat=new THREE.MeshBasicMaterial({
   color:0xdaf4ff,
   transparent:true,
   opacity:0,
   side:THREE.DoubleSide,
   depthWrite:false
  });
  const mesh=new THREE.Mesh(rippleGeo,mat);
  mesh.visible=false;
  mesh.position.z=0.012; // local Z is world +Y because water is rotated -PI/2 on X
  mesh.renderOrder=4;
  water.add(mesh);
  ripples.push({mesh,mat,age:99,life:1.6,maxScale:2.4});
 }
 let rippleIdx=0;

 water.userData.spawnRipple=(worldX,worldZ,power=1)=>{
  const r=ripples[rippleIdx++%rippleCount];
  r.age=0;
  r.life=1.25+power*0.45;
  r.maxScale=1.6+power*1.1;
  r.mesh.position.x=THREE.MathUtils.clamp(worldX-POOL.x,-3.0,3.0);
  r.mesh.position.y=THREE.MathUtils.clamp(-(worldZ-POOL.z),-9.1,9.1);
  r.mesh.scale.setScalar(0.25);
  r.mat.opacity=0.55;
  r.mesh.visible=true;
 };

 water.userData.update=(dt,t,night=0,quality='balanced')=>{
  // 1. Move normalMap offset continuously at different speeds
  waveNormal.offset.x=(waveNormal.offset.x+dt*0.032)%1;
  waveNormal.offset.y=(waveNormal.offset.y+dt*0.019)%1;

  // 2. Integrate with day/night and quality selector
  waterMat.color.copy(dayColor).lerp(nightColor,night);
  waterMat.envMapIntensity=THREE.MathUtils.lerp(1.5,0.65,night);
  waterMat.clearcoat=quality==='low'?0.45:1.0;

  // 3. Animate caustics smoothly
  const cOp=(quality==='low'?0.16:0.25)*(1-night*0.65);
  causticsMat.opacity=cOp;
  causticsTex.offset.x=(t*0.024)%1;
  causticsTex.offset.y=(t*0.017)%1;
  causticsTex.repeat.set(3+Math.sin(t*0.6)*0.22,8+Math.cos(t*0.5)*0.35);

  // 4. Expand & fade player interaction ripples
  for(const r of ripples){
   if(!r.mesh.visible)continue;
   r.age+=dt;
   if(r.age>=r.life){r.mesh.visible=false;continue;}
   const p=r.age/r.life;
   const sc=THREE.MathUtils.lerp(0.25,r.maxScale,1-Math.pow(1-p,2));
   r.mesh.scale.setScalar(sc);
   r.mat.opacity=(1-p)*0.52;
  }
 };

 return water;
}

// Sun/moon caustics on the actual tiles, not a painted reflection.
export function poolStone(base,clock,lighting,wall=false){
 const m=base.clone();m.color.set(wall?0xb6ccc7:0xd3e0da);
 m.onBeforeCompile=s=>{
  s.uniforms.poolTime=clock;s.uniforms.poolLightPower=lighting.power;
  s.uniforms.poolLightDir=lighting.direction;s.uniforms.poolLightColor=lighting.color;
  s.vertexShader='varying vec3 vPoolWorld;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
   vec4 pp=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    pp=instanceMatrix*pp;
   #endif
   vPoolWorld=(modelMatrix*pp).xyz;
   #include <project_vertex>`);
  s.fragmentShader='varying vec3 vPoolWorld;uniform float poolTime,poolLightPower;uniform vec3 poolLightDir,poolLightColor;\n'+poolLightGLSL+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   vec3 poolRay=poolRayDirection(poolLightDir);
   vec2 entry=poolEntry(vPoolWorld,poolRay);
   float poolDepth=max(0.,.18-vPoolWorld.y);
   float caustic=poolFocus(entry,poolTime)*poolAperture(entry)*exp(-poolDepth*.30);
   totalEmissiveRadiance+=poolLightColor*poolLightPower*caustic*.18;
  `);
 };
 m.customProgramCacheKey=()=> 'pool-caustics-v3';
 return m;
}
