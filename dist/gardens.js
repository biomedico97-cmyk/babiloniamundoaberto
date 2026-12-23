import {waterFXVertex,waterfallFragment,createFoam} from './water-vfx.js?v=41';
import * as THREE from './vendor/three.module.js';
import {createTorch} from './torch-fire.js?v=41';

const TIERS=[{front:2.4,h:2.4,w:30},{front:-5.8,h:4.8,w:26},{front:-14,h:7.2,w:22}];
const BACK=-24.5,STAIR_W=4.8,STAIR_LEN=5.4,NSTEPS=15;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function gardenHeight(x,z){
 let h=0;
 for(const t of TIERS){
  if(z<=t.front&&z>=BACK&&Math.abs(x)<=t.w/2)h=t.h;
  else if(Math.abs(x)<=STAIR_W/2&&z>t.front&&z<t.front+STAIR_LEN){
   const steps=clamp(Math.floor((t.front+STAIR_LEN-z)/STAIR_LEN*NSTEPS)+1,0,NSTEPS);
   h=Math.max(h,t.h-2.4+steps*2.4/NSTEPS);
  }
 }
 return h;
}
export const gardenLocations=[
 {x:0,z:14,r:3.8,title:'Praça das fontes',text:'Fontes e canais inspirados em antigas técnicas de irrigação. A água desce dos terraços superiores e irriga as plantas.'},
 {x:0,z:-.7,r:3.2,title:'Terraço dos aromas',text:'Murtas, flores, palmeiras e trepadeiras entre corredores de pedra e cerâmica azul.'},
 {x:0,z:-17.1,r:3.4,title:'Mirante real',text:'Do alto dos terraços, observe os jardins, as cascatas e o pôr do sol sobre Babilônia. A reconstrução é uma interpretação artística.'}
];

export async function createGardens({mapped,stoneTex,blueTex,floorTex,marbleTex,woodTex,brassTex,ceramicTex}){
 const group=new THREE.Group();group.name='Jardins Suspensos';group.visible=false;
 let seed=14297;const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);const range=(a,b)=>a+(b-a)*rand();
 const stone=mapped(stoneTex,2,1,.85),blue=mapped(blueTex,2,1,.7),marble=mapped(marbleTex,1,1,.83),gold=mapped(brassTex,1,1,.6,.9),wood=mapped(woodTex,2,1,.86),tile=mapped(ceramicTex,1,1,.6);
 const recess=new THREE.MeshStandardMaterial({color:0x342c21,roughness:.95});
 const soil=new THREE.MeshStandardMaterial({color:0x4a3720,roughness:1});
 const bark=mapped(woodTex,1,3,.97);
 const mortar=new THREE.MeshStandardMaterial({color:0xb2a184,roughness:.88});
 const boxGeo=new THREE.BoxGeometry(1,1,1),columnGeo=new THREE.CylinderGeometry(.86,1,1,16),branchGeo=new THREE.CylinderGeometry(.52,1,1,7),ballGeo=new THREE.SphereGeometry(1,8,5);
 const batches=new Map(),dummy=new THREE.Object3D(),colliders=[];
 function inst(geo,mat,p,s,q=null,cast=true,color=null){
  const key=geo.uuid+'|'+mat.uuid+'|'+cast;let b=batches.get(key);if(!b){b={geo,mat,cast,items:[]};batches.set(key,b);}
  dummy.position.set(...p);dummy.scale.set(...s);if(q)dummy.quaternion.copy(q);else dummy.rotation.set(0,0,0);dummy.updateMatrix();b.items.push({m:dummy.matrix.clone(),color});
 }
 function box(x,y,z,w,h,d,mat=stone,block=false,cast=true){inst(boxGeo,mat,[x,y,z],[w,h,d],null,cast);if(block)colliders.push({a:x-w/2,b:x+w/2,c:z-d/2,d:z+d/2,y:y-h/2,top:y+h/2});}
 function cylinder(x,y,z,r,h,mat=stone,block=false){inst(columnGeo,mat,[x,y,z],[r,h,r]);if(block)colliders.push({a:x-r,b:x+r,c:z-r,d:z+r,y:y-h/2,top:y+h/2});}
 function segment(a,b,r,mat=bark){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A),len=v.length();if(len<.02)return;const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());inst(branchGeo,mat,A.add(B).multiplyScalar(.5).toArray(),[r,len,r],q);}
 function surface(x,y,z,w,d,mat){box(x,y-.09,z,w,.18,d,mat,false,false);}
 surface(0,0,-1,39,54,mapped(floorTex,17,23,.9));
 // Monumental layered masonry, tiled walkways, deeply colored friezes.
 const archGeos=new Map();let innerArchGeo=null;
 for(const t of TIERS){
  const depth=t.front-BACK,below=t.h-2.4;
  box(0,t.h-1.2,(t.front+BACK)/2,t.w,2.4,depth,mapped(stoneTex,t.w/3,1.4,.85),false);
  surface(0,t.h,(t.front+BACK)/2,t.w-.06,depth-.06,mapped(floorTex,t.w/2.3,depth/2.3,.91));
  box(0,t.h-.14,t.front+.035,t.w+.25,.23,.4,marble);
  box(0,t.h-.37,t.front+.085,t.w+.15,.18,.23,gold);
  box(0,t.h-.59,t.front+.045,t.w,.31,.13,mapped(blueTex,t.w/2.5,1,.72));
  // Arched blind niches, individually cut voussoirs and shadowed pilasters.
  for(let x=-t.w/2+1.5;x<t.w/2-1;x+=3){
   if(Math.abs(x)<3.1||Math.abs(Math.abs(x)-6.3)<1.35)continue;
   const z=t.front+.13,base=below+.13,r=.83,sp=.98;
   box(x,base+.52,z,1.53,1.03,.11,recess);
   const shape=new THREE.Shape();shape.moveTo(-r,0);shape.lineTo(r,0);shape.absarc(0,0,r,0,Math.PI,false);shape.closePath();
   innerArchGeo??=new THREE.ShapeGeometry(shape,16);inst(innerArchGeo,recess,[x,base+sp,z+.065],[1,1,1],null,false);
   for(const s of [-1,1]){box(x+s*(r+.095),base+.5,z+.12,.25,1,.35,marble);box(x+s*(r+.095),base+.11,z+.16,.36,.18,.39,gold);}
   for(let i=0;i<11;i++){const a=i*Math.PI/11,b=(i+1)*Math.PI/11;
    const sh=new THREE.Shape();sh.moveTo(Math.cos(a)*r,Math.sin(a)*r);sh.absarc(0,0,r,a,b,false);sh.lineTo(Math.cos(b)*(r+.23),Math.sin(b)*(r+.23));sh.absarc(0,0,r+.23,b,a,true);sh.closePath();
    if(!archGeos.has(i))archGeos.set(i,new THREE.ExtrudeGeometry(sh,{depth:.17,bevelEnabled:false,curveSegments:2}));inst(archGeos.get(i),i%3===0?gold:marble,[x,base+sp,z+.04],[1,1,1]);
   }
  }
  for(let i=0;i<NSTEPS;i++){
   const z=t.front+STAIR_LEN-(i+.5)*STAIR_LEN/NSTEPS,top=below+(i+1)*2.4/NSTEPS;
   box(0,(below+top)/2,z,STAIR_W,top-below,STAIR_LEN/NSTEPS+.008,marble);
   box(0,top-.035,z+.16,STAIR_W,.055,.055,gold,false,false);
  }
  for(const s of [-1,1])for(let k=0;k<4;k++){
   const z=t.front+STAIR_LEN-k*STAIR_LEN/3,h=below+k*.8;
   cylinder(s*2.62,h+.47,z,.14,.94,blue);cylinder(s*2.62,h+.96,z,.22,.14,gold);
  }
  // Balustrades flank cascades, opening around central stairs.
  for(const s of [-1,1])for(let x=3.45;x<t.w/2-.2;x+=.72){
   if(Math.abs(x-6.3)<1.5)continue;
   const z=t.front-.42;
   cylinder(s*x,t.h+.39,z,.13,.78,marble);cylinder(s*x,t.h+.81,z,.17,.11,gold);
  }
  for(const s of [-1,1]){box(s*(t.w/2-.17),t.h+.35,(t.front+BACK)/2,.3,.55,depth,blue);box(s*(t.w/2-.17),t.h+.68,(t.front+BACK)/2,.45,.15,depth,gold);}
 }
 // Front courtyard flanked by monumental gardens and a central aisle.
 for(const s of [-1,1]){
  box(s*17.7,1.45,-1,1.05,2.9,50,mapped(stoneTex,16,2,.9),true);box(s*17.7,2.96,-1,1.32,.2,50,gold);
  for(let z=-20;z<=22;z+=7){box(s*17.7,2.05,z,1.5,4.1,2.2,mapped(blueTex,2,2,.8),true);box(s*17.7,4.18,z,1.82,.22,2.5,marble);}
  box(s*3.35,.015,15,.16,.035,14,gold,false,false);
  for(let z=8.5;z<22;z+=1.05){const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI/4);inst(boxGeo,tile,[s*3.72,.035,z],[.34,.04,.34],q,false);}
 }
 // Open pavilion on highest terrace.
 for(const x of [-8,-4,4,8])for(const z of [-19,-23]){
  cylinder(x,7.48,z,.6,.56,marble,true);cylinder(x,9.53,z,.36,3.7,blue,true);for(const y of [7.9,10.9,11.4])cylinder(x,y,z,.52,.17,gold);box(x,11.65,z,1.25,.25,1.25,marble);
 }
 box(0,12.0,-21,19,.45,5.7,mapped(stoneTex,7,2,.8));box(0,12.28,-21,19.6,.16,6,gold);box(0,12.55,-21,18.4,.36,5.2,blue);
 for(let x=-8.5;x<=8.5;x+=1.25)box(x,12.85,-18.4,.65,.55,.8,blue);
 // Elevated rear sanctuary and distant city towers, original artistic composition.
 box(0,10.8,-26,13,7,2.4,mapped(blueTex,7,4,.76));box(0,14.45,-26,13.7,.3,3,gold);
 for(const s of [-1,1]){box(s*12,8.5,-28,5,17,5,mapped(stoneTex,3,6,.84));for(let y=3;y<=15;y+=3)box(s*12,y,-25.40,5.2,.25,.4,blue);box(s*12,17.1,-28,5.6,.35,5.6,gold);for(let j=-2;j<=2;j++)box(s*12+j*.91,17.6,-25.5,.57,.8,.75,blue);}
 // Fountain pools and cascading water, all in world space.
 const waterNormalData=new Uint8Array(128*128*4);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){const a=x/128*Math.PI*2,b=y/128*Math.PI*2,i=(x+y*128)*4;const nx=.17*Math.cos(a*5+b*3)+.07*Math.sin(b*9-a*2),ny=.16*Math.cos(b*7-a*2)+.07*Math.sin(a*8+b*2);waterNormalData[i]=128+nx*127;waterNormalData[i+1]=128+ny*127;waterNormalData[i+2]=250;waterNormalData[i+3]=255;}
 const waterNormal=new THREE.DataTexture(waterNormalData,128,128);waterNormal.wrapS=waterNormal.wrapT=THREE.RepeatWrapping;waterNormal.repeat.set(2,3);waterNormal.generateMipmaps=true;waterNormal.minFilter=THREE.LinearMipmapLinearFilter;waterNormal.magFilter=THREE.LinearFilter;waterNormal.needsUpdate=true;
 const waterMat=new THREE.MeshPhysicalMaterial({color:0x35605a,metalness:.08,roughness:.25,clearcoat:.45,clearcoatRoughness:.24,normalMap:waterNormal,normalScale:new THREE.Vector2(.37,.37),envMapIntensity:.65,transparent:true,opacity:.70,depthWrite:false});
 const flowMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,uniforms:{clock:{value:0},night:{value:0}},vertexShader:waterFXVertex,fragmentShader:waterfallFragment});
 const foamUniforms=flowMat.uniforms;
 const fountainCenters=[];
 function basin(x,y,z,w,d){box(x,y+.09,z,w,.18,d,blue,true);box(x,y+.24,z,w-.2,.13,d-.2,tile);for(const s of [-1,1]){box(x+s*(w/2),y+.33,z,.24,.49,d+.30,marble);box(x,y+.33,z+s*(d/2),w+.3,.49,.24,marble);}const m=new THREE.Mesh(new THREE.PlaneGeometry(w-.39,d-.39),waterMat);m.rotation.x=-Math.PI/2;m.position.set(x,y+.43,z);group.add(m);}
 for(const t of TIERS)for(const s of [-1,1]){
  const x=s*6.3,z=t.front,low=t.h-2.4;
  // Raised gold-lined spillway, dark opening, broad sheet of moving water.
  box(x,t.h+.15,z-.78,2.9,.37,2.15,blue,true);box(x,t.h+.34,z-.78,2.7,.11,2.1,gold);
  box(x,t.h-.28,z+.21,2.3,.47,.33,recess);box(x,t.h-.08,z+.45,2.5,.14,.56,gold);
  basin(x,low,z+1.25,3.4,2.7);
  const f=new THREE.Mesh(new THREE.PlaneGeometry(2.15,2.18,1,8),flowMat);f.position.set(x,low+1.46,z+.56);f.rotation.x=-.035;group.add(f);group.add(createFoam([x,low+.445,z+.93],foamUniforms));fountainCenters.push([x,low+.58,z+.8]);
 }
 for(const s of [-1,1]){basin(s*8.5,0,13,6.2,6.7);cylinder(s*8.5,.68,13,.72,.58,marble);cylinder(s*8.5,1.12,13,.43,.42,gold);const bowl=new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(.12,0),new THREE.Vector2(.67,.16),new THREE.Vector2(1.04,.39),new THREE.Vector2(.99,.47),new THREE.Vector2(.66,.30),new THREE.Vector2(.12,.16)],24),gold);bowl.position.set(s*8.5,1.22,13);group.add(bowl);
  for(let j=0;j<7;j++){const a=j*Math.PI*2/7;const f=new THREE.Mesh(new THREE.PlaneGeometry(.075,1.1),flowMat);f.position.set(s*8.5+Math.cos(a)*.8,1.13,13+Math.sin(a)*.8);f.rotation.y=-a;group.add(f);}group.add(createFoam([s*8.5,.445,13],foamUniforms,2.6,2.6));fountainCenters.push([s*8.5,.49,13]);
 }
 // Photographic foliage cutouts, crossed at varying angles within true 3D branch structures.
 const plantLoader=new THREE.TextureLoader();
 const plants=await Promise.all(['tree','ivy','palm','flower'].map(async name=>{
  try{const t=await plantLoader.loadAsync('./assets/garden-'+name+'.webp');t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}catch{return null;}
 }));
 const wind={value:0};
 const leafMats=plants.map((tex,i)=>{
  const m=new THREE.MeshStandardMaterial({map:tex||null,color:tex?0xffffff:[0x557b32,0x376732,0x64813a,0x9d7051][i],side:THREE.DoubleSide,alphaTest:tex?.image?.width?.valueOf()? .38:0,roughness:.83,metalness:0});
  if(tex){m.onBeforeCompile=sh=>{sh.uniforms.windClock=wind;sh.vertexShader='uniform float windClock;\n'+sh.vertexShader;sh.vertexShader=sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  #ifdef USE_INSTANCING
   float w=sin(windClock*1.35+instanceMatrix[3].x*.57+instanceMatrix[3].z*.38);
   transformed.x+=w*.024*(position.y+.5); transformed.z+=w*.035*(position.y+.5);
  #endif`);};}
  return m;
 });
 const foliageGeo=new THREE.PlaneGeometry(1,1,2,3);
 function card(type,x,y,z,w,h,ry,rx=0,rz=0,tint=null){
  if(!plants[type]){inst(ballGeo,leafMats[type],[x,y,z],[w*.42,h*.38,w*.33],null,true,tint);return;}const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ'));inst(foliageGeo,leafMats[type],[x,y,z],[w,h,w],q,type!==1,tint);
 }
 function bush(x,y,z,r=1,flowers=false){
  for(let i=0;i<7;i++){const a=i*2.399,rad=range(.12,.76)*r;card(flowers?3:0,x+Math.cos(a)*rad,y+r*.62+range(-.12,.2),z+Math.sin(a)*rad,r*range(1.5,2.0),r*range(1.3,1.75),a,range(-.3,.3),range(-.2,.2),new THREE.Color().setScalar(range(.77,1.04)));}
 }
 function tree(x,y,z,s=1,palm=false){
  const h=(palm?4.1:3.4)*s;let prev=[x,y,z];
  for(let j=1;j<=5;j++){const p=[x+Math.sin(j*.5)*.13*s,y+h*j/5,z+Math.sin(j*.8)*.10*s];segment(prev,p,(palm?.18:.21)*s*(1-j*.09));prev=p;}
  if(palm){for(let i=0;i<10;i++){const a=i*Math.PI*2/10,rr=range(.65,1.07)*s;card(2,x+Math.cos(a)*rr,y+h-.14*s,z+Math.sin(a)*rr,2.75*s,1.98*s,-a+Math.PI/2,range(-.6,-.25),range(-.2,.25));card(2,x+Math.cos(a)*rr,y+h-.2*s,z+Math.sin(a)*rr,2.5*s,1.85*s,-a+Math.PI/2+Math.PI/2,-.34,0);}}
  else{for(let i=0;i<8;i++){const a=i*2.399,rr=range(.65,1.38)*s,by=y+h*range(.79,1.10),bx=x+Math.cos(a)*rr,bz=z+Math.sin(a)*rr;segment([x,y+h*.55,z],[bx,by,bz],.08*s);for(let j=0;j<3;j++)card(0,bx,by,bz,range(2.0,2.6)*s,range(1.7,2.3)*s,a+j*Math.PI/3,range(-.39,.39),range(-.15,.15),new THREE.Color().setScalar(range(.75,1.05)));}}
 }
 function planter(x,y,z,w,d){box(x,y+.2,z,w,.4,d,stone,true);box(x,y+.42,z,w+.14,.12,d+.14,marble);surface(x,y+.48,z,w-.22,d-.22,soil);}
 for(const t of [{front:24,h:0,w:34},...TIERS]){
  const start=t.h===0?20:t.front-1.35,end=t.h===0?6:t.h===7.2?t.front-4.1:t.front-6.9;
  for(const s of [-1,1]){
   const x=s*(t.w/2-2.1);
   for(let z=start;z>=end;z-=3.65){
    planter(x,t.h,z,3.0,2.5);
    tree(x,t.h+.49,z,range(.79,1.15),rand()<.55);
    for(let i=0;i<3;i++)bush(x+range(-1.0,1),t.h+.48,z+range(-.85,.85),range(.68,.86),rand()<.57);
   }
   // Overhanging foliage follows the parapet, but leaves stairs/cascades free.
   if(t.h>0)for(let xx=3.5;xx<t.w/2-.6;xx+=1.1){
    if(Math.abs(xx-6.3)<1.5)continue;
    const x=s*xx,z=t.front-.58;planter(x,t.h,z,.9,1.05);bush(x,t.h+.44,z,.56,rand()<.35);
    for(let j=0;j<2;j++)card(1,x+range(-.24,.24),t.h-.31-range(0,.3),t.front+.35,range(.93,1.45),range(1.8,2.85),range(-.2,.2),0,range(-.14,.14));
   }
  }
 }
 // Terracotta planters along main avenues and blooms at fountains.
 const clay=new THREE.MeshStandardMaterial({color:0xae6944,roughness:.79});
 for(const s of [-1,1])for(const z of [7.7,10,17.9,21.5]){const x=s*4.5;inst(columnGeo,clay,[x,.37,z],[.45,.73,.45]);cylinder(x,.75,z,.51,.1,gold);bush(x,.76,z,.60,true);}
 // Sunset lantern bowls, limited point lights with warm glow.
 const lanterns=[];
 for(const [x,y,z] of [[-3,0,20],[3,0,20],[-4,2.4,.7],[4,2.4,.7],[-4,4.8,-7.3],[4,4.8,-7.3],[-5,7.2,-18],[5,7.2,-18]]){
  cylinder(x,y+.65,z,.23,1.3,blue,true);cylinder(x,y+1.28,z,.37,.2,gold);lanterns.push(createTorch(group,x,y+1.39,z,{width:.79,height:1.10,power:22,range:7,seed:12+lanterns.length*2.93}));
 }
 // Reuse a single foam/spray geometry for all cascades.
 const sprayCount=fountainCenters.length*22,arr=new Float32Array(sprayCount*3),params=[];for(let i=0;i<sprayCount;i++)params.push([range(0,1),range(-1,1),range(-1,1)]);
 const sprayGeo=new THREE.BufferGeometry();sprayGeo.setAttribute('position',new THREE.BufferAttribute(arr,3));const spray=new THREE.Points(sprayGeo,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{night:flowMat.uniforms.night},vertexShader:'void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(26./max(1.,-mv.z),1.,6.);}',fragmentShader:'uniform float night;void main(){float r=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-r),1.4)*.49; if(a<.012)discard;gl_FragColor=vec4(mix(vec3(.75,.86,.83),vec3(.26,.37,.48),night),a);}'}));spray.frustumCulled=false;group.add(spray);
 for(const b of batches.values()){const mesh=new THREE.InstancedMesh(b.geo,b.mat,b.items.length);mesh.castShadow=b.cast;mesh.receiveShadow=true;b.items.forEach((it,i)=>{mesh.setMatrixAt(i,it.m);if(it.color)mesh.setColorAt(i,it.color);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);}
 function free(x,z,fromX=x,fromZ=z){
  if(Math.abs(x)>17.1||z<-23.6||z>23.3)return false;
  const h=gardenHeight(x,z),from=gardenHeight(fromX,fromZ);
  if(Math.abs(h-from)>.53)return false;
  return !colliders.some(c=>h<c.top-.06&&h+1.8>c.y&&x>c.a-.24&&x<c.b+.24&&z>c.c-.24&&z<c.d+.24);
 }
 function update(time,night,torch){
  wind.value=time;flowMat.uniforms.clock.value=time;flowMat.uniforms.night.value=night;waterNormal.offset.set(time*.035,time*.023);
  for(let i=0;i<sprayCount;i++){const [phase,ox,oz]=params[i],t=(time*.85+phase)%1,center=fountainCenters[Math.floor(i/22)],k=i*3;arr[k]=center[0]+ox*(.2+t*.82);arr[k+1]=center[1]+Math.sin(t*Math.PI)*(.24+Math.abs(ox)*.34);arr[k+2]=center[2]+oz*(.14+t*.62);}
  sprayGeo.attributes.position.needsUpdate=true;
  for(const l of lanterns)l.update(time,torch);
 }
 return {group,free,height:gardenHeight,update,locations:gardenLocations,fountainCenters,spawn:new THREE.Vector3(0,0,19.7)};
}
