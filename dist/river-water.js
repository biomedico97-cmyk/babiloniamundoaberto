import * as THREE from './vendor/three.module.js';

// Rio do Eufrates: superficeie viva no mesmo padrao do tanque do palacio
// (pool-water), que ja roda na GPU do jogador. Nada de reflexo planar (Lumen
// e coisa de Unreal); a leitura de "rio real" sai de quatro camadas baratas:
// 1) normal map de ondulacoes rolando com o fluxo, 2) deslocamento vertical
// suave dos vertices, 3) cintilancia especular do sol (roughness baixa + sol
// direcional que a cena ja tem), 4) espuma animada colada nas margens.
const RIVER={y:-1.46,z:108,width:370,depth:32};

function createRiverNormalMap(size=512){
 const c=document.createElement('canvas');c.width=c.height=size;
 const ctx=c.getContext('2d'),img=ctx.createImageData(size,size),d=img.data;
 const h=new Float32Array(size*size),tau=Math.PI*2;
 for(let y=0;y<size;y++){
  const v=y/size;
  for(let x=0;x<size;x++){
   const u=x/size;
   // Ondulacoes alongadas no sentido do fluxo (u): frequencia menor em u.
   const w1=Math.sin(u*tau*2+v*tau*6)*.34;
   const w2=Math.cos(u*tau*3-v*tau*9)*.22;
   const w3=Math.sin((u*1.5+v)*tau*7)*.17;
   const w4=Math.cos((u-v*1.7)*tau*11)*.11;
   const w5=Math.sin(u*tau*13+v*tau*4)*.07;
   h[y*size+x]=w1+w2+w3+w4+w5;
  }
 }
 const str=1.9;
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
 tex.repeat.set(26,3);
 tex.needsUpdate=true;
 return tex;
}

export function createRiverWater(){
 const waveNormal=createRiverNormalMap(512);
 const uRiverTime={value:0},uRiverNight={value:0};
 const dayColor=new THREE.Color(0x4c6a74),nightColor=new THREE.Color(0x13222f);

 const waterMat=new THREE.MeshPhysicalMaterial({
  color:0x4c6a74,
  roughness:.075,
  metalness:.02,
  clearcoat:.8,
  clearcoatRoughness:.14,
  envMapIntensity:1.15,
  normalMap:waveNormal,
  normalScale:new THREE.Vector2(.5,.5),
  side:THREE.DoubleSide
 });
 // Injecoes nos mesmos pontos que o pool-water ja usa com sucesso:
 // begin_vertex (ondulacao) e project_vertex (posicao de mundo para espuma),
 // emissivemap_fragment (espuma e brilho).
 waterMat.onBeforeCompile=s=>{
  s.uniforms.uRiverTime=uRiverTime;
  s.uniforms.uRiverNight=uRiverNight;
  s.vertexShader='varying vec3 vRiverWorld;\nuniform float uRiverTime;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float rwx=position.x*1.31,rwy=position.y*1.13;
   transformed.z+=sin(rwx*2.1+uRiverTime*1.7)*.030+sin(rwy*3.4-uRiverTime*1.15)*.020+sin((rwx+rwy)*5.3+uRiverTime*2.6)*.009;`);
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`vec4 rwp=vec4(transformed,1.);
   vRiverWorld=(modelMatrix*rwp).xyz;
   #include <project_vertex>`);
  s.fragmentShader='varying vec3 vRiverWorld;\nuniform float uRiverTime,uRiverNight;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   float riverBank=abs(vRiverWorld.z-108.0);
   float riverEdge=smoothstep(11.4,15.2,riverBank);
   float foamWave=sin(vRiverWorld.x*.62+uRiverTime*1.9)+sin(vRiverWorld.x*1.9-uRiverTime*1.2)*.55+sin(vRiverWorld.x*4.3+uRiverTime*2.7)*.32;
   float foam=smoothstep(.55,1.45,foamWave)*riverEdge;
   float sparkle=pow(max(0.0,sin(vRiverWorld.x*2.7+uRiverTime*2.2)*sin(vRiverWorld.z*3.3-uRiverTime*1.6)),8.0);
   float foamGlow=(foam*.42+sparkle*.10)*(1.0-uRiverNight*.82);
   totalEmissiveRadiance+=vec3(.93,.96,.99)*foamGlow;`);
 };
 waterMat.customProgramCacheKey=()=> 'river-water-v1';

 const water=new THREE.Mesh(new THREE.PlaneGeometry(RIVER.width,RIVER.depth),waterMat);
 water.rotation.x=-Math.PI/2;
 water.position.set(0,RIVER.y,RIVER.z);
 water.receiveShadow=true;

 water.userData.update=(time,night=0,quality='balanced')=>{
  uRiverTime.value=time;
  uRiverNight.value=night;
  waveNormal.offset.x=(time*.0062)%1;
  waveNormal.offset.y=(time*.0009)%1;
  waterMat.color.copy(dayColor).lerp(nightColor,night);
  waterMat.envMapIntensity=THREE.MathUtils.lerp(1.15,.5,night);
  waterMat.normalScale.setScalar(quality==='low'?.38:.5);
 };
 return water;
}
