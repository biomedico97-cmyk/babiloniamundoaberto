import * as T from './vendor/three.module.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import {applyMaps,loadMaterials} from './original-market-materials.js';
import {createDatePalm} from './original-market-palms.js';
function bevelBox(w,h,d,b){const g=new T.BoxGeometry(w,h,d,3,3,3),p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i),q=v.clone().clamp(new T.Vector3(-w/2+b,-h/2+b,-d/2+b),new T.Vector3(w/2-b,h/2-b,d/2-b));const dir=v.clone().sub(q).normalize();q.addScaledVector(dir,b);p.setXYZ(i,q.x,q.y,q.z);n.setXYZ(i,dir.x,dir.y,dir.z);}return g;}
const lathe=(points,segments)=>new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),segments);
export const rand=(()=>{let s=4003;return()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296})();
const tex=(type,base)=>{
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.fillStyle=base;x.fillRect(0,0,512,512);
 const color=new T.Color(base); const rgb=(v)=>'#'+new T.Color(color).multiplyScalar(v).getHexString();
 if(type==='brick'||type==='tile'){const rows=type==='tile'?8:12,w=type==='tile'?64:128,h=512/rows;x.fillStyle=rgb(.46);x.fillRect(0,0,512,512);for(let j=0;j<rows;j++)for(let i=-1;i<512/w+1;i++){let px=i*w+(j%2)*w/2,py=j*h;x.fillStyle=rgb(.77+rand()*.35);x.fillRect(px+2,py+2,w-4,h-4);x.fillStyle=rgb(1.18);x.fillRect(px+2,py+2,w-4,2);x.fillStyle=rgb(.55);x.fillRect(px+2,py+h-5,w-4,2);}}
 for(let i=0;i<36000;i++){x.fillStyle=rand()>.5?'rgba(255,242,210,.035)':'rgba(32,18,7,.045)';const a=rand()*3;x.fillRect(rand()*512,rand()*512,a,a)}
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.userData.base=base;return t;
};
const mat=(c,r=.8,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const tiled=(kind,c,r=.85)=>{const t=tex(kind,c);return new T.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.055,roughness:r})};
const clay=tiled('brick','#ad7c4a'),sand=tiled('brick','#c99a66'),blue=tiled('brick','#175b84',.48),blueVase=mat(0x175b84,.8,.25),darkBlue=tiled('tile','#103f63',.48),gold=mat(0xc49a48,.8,.25),cream=mat(0xe4c18b),wood=mat(0x68452a),dark=mat(0x271d17),soil=tiled('sand','#b99364'),road=tiled('tile','#b5a089'),red=mat(0x8a3325),leaf=mat(0x334e2b),leaf2=mat(0x627842),bronze=mat(0x776042,.53,.6);
const boxGeo=new T.BoxGeometry(1,1,1),sphereGeo=new T.SphereGeometry(1,16,12),cylGeo=new T.CylinderGeometry(1,1,1,14);
const bevelCache=new Map();
function gel(mesh){return mesh;}
function mesh(g,m,p,s,parent){const a=new T.Mesh(g,m);a.position.set(...p);a.scale.set(...s);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a}
const box=(parent,m,x,y,z,w,h,d)=>mesh(boxGeo,m,[x,y,z],[w,h,d],parent);
const ball=(parent,m,x,y,z,w,h,d)=>mesh(sphereGeo,m,[x,y,z],[w,h,d],parent);
const cyl=(parent,m,x,y,z,r,h,r2=r)=>mesh(new T.CylinderGeometry(r,r2,h,16),m,[x,y,z],[1,1,1],parent);
function rounded(parent,m,x,y,z,w,h,d,b=.05){const key=[w,h,d,b].join();if(!bevelCache.has(key))bevelCache.set(key,gel(bevelBox(w,h,d,b)));return mesh(bevelCache.get(key),m,[x,y,z],[1,1,1],parent)}
function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function repeatMat(m,w,h){const q=m.clone();for(const key of ["map","normalMap","roughnessMap","bumpMap"]){if(m[key]){q[key]=m[key].clone();q[key].repeat.set(w,h);q[key].needsUpdate=true}}return q}
const fabrics=[mat(0xa24931),mat(0x1e5d69),mat(0xc9a363),mat(0x746449),mat(0x735146)];
export function upgradeMaterials(){for(const [m,k] of [[clay,'brick'],[sand,'brick'],[blue,'blue'],[darkBlue,'blue'],[road,'road']])applyMaps(m,k);for(const m of fabrics)applyMaps(m,'cloth');gold.roughness=.25;gold.metalness=.8;blueVase.roughness=.25;blueVase.metalness=.8;if(blue.normalMap){blueVase.map=blue.map;blueVase.normalMap=blue.normalMap;blueVase.normalScale=new T.Vector2(1.1,1.1);blueVase.needsUpdate=true;}bronze.metalness=.65;}
export function placeModel(model,parent,{x=0,y=0,z=0,height,width,depth,rotation=0}){
 if(!model)return null;
 const {root,bounds,size}=model;
 const pivot=new T.Group(), oriented=new T.Group(), instance=root.clone(true);
 const c=bounds.getCenter(new T.Vector3());
 instance.position.sub(new T.Vector3(c.x,bounds.min.y,c.z));
 const k=height/size.y;
 oriented.scale.set(width===undefined?k:width/size.x,k,depth===undefined?k:depth/size.z);
 oriented.add(instance);pivot.add(oriented);
 pivot.position.set(x,y,z);pivot.rotation.y=rotation;parent.add(pivot);
 return pivot;
}

export const gateDimensions={width:27,height:15.59,depth:8.824};
export function gateColliders(z=-46){
 const {width,height,depth}=gateDimensions,gap=4.5,tower=(width-gap)/2,arch=7.6;
 return [-1,1].map(s=>({x:s*(gap/2+tower/2),z,w:tower,d:depth,h:height,y:height/2}))
  .concat({x:0,z,w:gap,d:depth,h:height-arch,y:(height+arch)/2});
}
function makeWorld(scene,assets={},options={}){
 const detailed=options.detailed===true;
 const city=group(scene);
 const imported=group(scene);imported.name="Arquitetura e objetos GLTF";
 const colliders=[];let id=0;
 const block=(x,z,w,d,h,y=h/2)=>{colliders.push({x,z,w,d,h,y});};
 const ground=box(city,repeatMat(soil,18,24),0,-.16,0,220,.3,280);
 box(city,repeatMat(road,4,22),0,.015,-8,15,.08,117);for(const s of [-1,1]){box(city,cream,s*7.8,.1,-8,.28,.17,117);box(city,repeatMat(road,4,4),s*14,.02,16,13,.07,30)}
 for(const s of [-1,1])block(s*7.8,-8,.28,117,.18);
 const wallTex=repeatMat(sand,3,3),blueTex=repeatMat(blue,2,4);const street=[];
 function cornice(x,z,w,h,d,m=cream){box(city,m,x,h,z,w+.45,.22,d+.45);box(city,gold,x,h+.22,z,w+.65,.14,d+.65)}
 function battlements(x,z,w,y,d,m){for(let i=-w/2+.5;i<w/2;i+=1.4){box(city,m,x+i,y+.36,z-d/2,.67,.72,.45);box(city,m,x+i,y+.36,z+d/2,.67,.72,.45)}for(let i=-d/2+.5;i<d/2;i+=1.4){box(city,m,x-w/2,y+.36,z+i,.45,.72,.67);box(city,m,x+w/2,y+.36,z+i,.45,.72,.67)}}
 function building(x,z,w,d,h){
 const key=(Math.round(Math.abs(z)/16)+(x>0?1:0))%2?'adobe':'house', model=assets[key]||assets.adobe||assets.house;
 // Each house faces the processional street. Keep the physics footprint unchanged.
 if(model&&Math.abs(x)===20){
  placeModel(model,imported,{x,z,height:h,width:d,depth:w,rotation:x>0?-Math.PI/2:Math.PI/2});
  block(x,z,w,d,h);return;
 }
 box(city,wallTex,x,h/2,z,w,h,d);block(x,z,w,d,h);cornice(x,z,w,h,d);battlements(x,z,w,h+.2,d,sand);const near=x>0?-1:1;const face=x+near*w/2;for(let i=-d/2+2;i<d/2-1;i+=3.2){box(city,dark,face+near*.035,2.1,z+i,.07,2.8,1.15);box(city,wood,face+near*.055,2.0,z+i,.08,2.42,.91);box(city,cream,face+near*.1,3.6,z+i,.23,.16,1.45);if(h>6)box(city,dark,face+near*.04,h-1.7,z+i,.07,.85,.65)}for(let i=-w/2+.8;i<w/2;i+=2.25){box(city,clay,x+i,h/2,z+d/2+.07,.35,h,.25)}if(rand()>.4){box(city,blueTex,x,h+.9,z,w*.55,1.7,d*.48);cornice(x,z,w*.55,h+1.8,d*.48)}}
 for(const side of [-1,1]){for(let z=-49;z<48;z+=16){if(z>0&&z<31)continue;building(side*20,z,13+rand()*3,13,5+rand()*3);building(side*40,z+1,15,13,8+rand()*5)}}
 // V0.6 Blender sample: two short facades framing the last segment of the avenue.
 // Same shared geometry/materials in four instances. Keep the market and the
 // original gate intact; lower-quality/compatibility renderers keep the old city.
 if(assets.processionalWall&&detailed){
  for(const side of [-1,1]){
   for(const z of [-36.375,-29.625]){
    const wall=placeModel(assets.processionalWall,imported,{x:side*11.9,z,width:6.75,height:8.7,depth:1.35,rotation:-side*Math.PI/2});
    wall.name='Via Processional — amostra Blender';
    block(side*11.9,z,1.35,6.75,8.7);
   }
  }
 }
 // Ishtar-style gateway: richly detailed crenellated glazed towers
 function gateTower(x,z){const w=9,d=8,h=14;rounded(city,blueTex,x,h/2,z,w,h,d,.10);block(x,z,w,d,h);for(let jj of [-1,1]){let xx=x+jj*(w/2-.3);box(city,darkBlue,xx,h/2,z+d/2+.1,.48,h,.6);box(city,gold,xx,h/2,z+d/2+.42,.07,h,.07)}for(const yy of [1,4.7,8.45,11.8,13.8]){box(city,gold,x,yy,z+d/2+.05,w,.13,.12);box(city,darkBlue,x,yy+.23,z+d/2+.12,w,.18,.21)}for(let row=0;row<3;row++){for(let i=-2.7;i<=2.7;i+=2.7){const g=group(city,x+i,2.45+row*3.8,z+d/2+.24);lionRelief(g)}}cornice(x,z,w,h,d,darkBlue);battlements(x,z,w,h+.25,d,blueTex)}
 function lionRelief(g){ball(g,gold,0,.15,0,.61,.31,.08);ball(g,gold,.62,.28,0,.25,.28,.09);ball(g,gold,.53,.28,.02,.31,.35,.09);ball(g,gold,.85,.27,.025,.13,.09,.07);for(let x of [-.44,-.14,.29,.48]){const m=box(g,gold,x,-.17,0,.13,.51,.12);m.rotation.z=x<0?-.23:.18}const tail=mesh(new T.TorusGeometry(.28,.045,5,12,Math.PI*1.55),gold,[-.72,.35,0],[1,1,1],g);tail.rotation.z=.2}
 if(!assets.gate){gateTower(-9,-46);gateTower(9,-46);}
 function arch(x,z,r,depth){const outer=r+.85,shape=new T.Shape();shape.moveTo(-outer,0);shape.lineTo(-outer,5.1);shape.absarc(0,5.1,outer,Math.PI,0,true);shape.lineTo(outer,0);shape.lineTo(r,0);shape.lineTo(r,5.1);shape.absarc(0,5.1,r,0,Math.PI,false);shape.lineTo(-r,0);shape.closePath();const geom=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:30});const m=mesh(geom,blueTex,[x,0,z-depth/2],[1,1,1],city);for(let i=0;i<13;i++){const a=i*Math.PI/12;const g=box(city,gold,x+Math.cos(a)*(r+.35),5.1+Math.sin(a)*(r+.35),z+depth/2+.04,.12,.68,.10);g.rotation.z=a-Math.PI/2;}for(const s of [-1,1])box(city,gold,x+s*(r+.33),2.55,z+depth/2+.03,.09,5.1,.11)}
 if(assets.gate){
  placeModel(assets.gate,imported,{x:0,z:-46,...gateDimensions});
  colliders.push(...gateColliders());
 }else{arch(0,-46,4.5,6);box(city,blueTex,0,12.3,-46,10,2.1,6);for(let x=-4.6;x<5;x+=1.35)box(city,blueTex,x,13.85,-46,.7,.85,6.5);}
 for(const side of [-1,1]){box(city,blueTex,side*27,4,-49,27,8,4);block(side*27,-49,27,4,8);battlements(side*27,-49,27,8,4,darkBlue);for(let x=15;x<40;x+=3.6){const g=group(city,side*x,2.6,-46.83);lionRelief(g)}for(const y of [1,4.5,7.8])box(city,gold,side*27,y,-46.85,27,.14,.11)}
 // market stalls, using rounded Gelatin pottery and carved sandstone.
 const potGeo=gel(lathe([[0,0],[.25,0],[.34,.18],[.42,.47],[.34,.69],[.18,.78],[.18,.92],[.23,.95],[.23,1],[.15,1],[.14,.92]],18)); 
 function pot(g,x,y,z,scale,m){mesh(potGeo,m,[x,y,z],[scale,scale,scale],g);cyl(g,gold,x,y+scale*.27,z,.38*scale,.035*scale)}
 const fruitMats=[mat(0x7b301d,.82),mat(0x9c4f27,.78),mat(0x776431,.83),mat(0xb45c26,.75)],fruitGeo=new T.SphereGeometry(1,9,7);
 function stall(x,z,index){const g=group(city,x,0,z), cloth=fabrics[index%fabrics.length],w=4.8,d=3.2;for(const s of [-1,1])for(const t of [-1,1]){cyl(g,wood,s*w/2,1.65,t*d/2,.065,3.3);cyl(g,gold,s*w/2,3.22,t*d/2,.095,.09)}
 const geo=new T.PlaneGeometry(w+.4,d+.4,32,24);geo.rotateX(-Math.PI/2);const pos=geo.attributes.position;for(let i=0;i<pos.count;i++){const u=pos.getX(i)/(w/2+.2),v=pos.getZ(i)/(d/2+.2);pos.setY(i,3.26+.31*(1-u*u)-.18*(1-v*v)+.045*Math.sin(u*18+v*1.4)*(1-.4*Math.abs(v)));}geo.computeVertexNormals();const awning=cloth.clone();awning.side=T.DoubleSide;mesh(geo,awning,[0,0,0],[1,1,1],g).userData.marketCloth=true;
 for(let s of [-1,1]){
  const valance=new T.PlaneGeometry(w+.3,.42,40,7),verts=valance.attributes.position;
  for(let i=0;i<verts.count;i++){const xx=verts.getX(i),yy=verts.getY(i),t=(yy+.21)/.42;verts.setY(i,yy+.25*(1-(xx/(w/2+.15))**2)-.07*(1-t)*Math.cos(xx*16));verts.setZ(i,.055*Math.sin(xx*18)*(1-t));}
  valance.computeVertexNormals();mesh(valance,awning,[0,3.07,s*(d/2+.18)],[1,1,1],g).userData.marketCloth=true;
  if(detailed){const beam=box(g,wood,0,3.27,s*d/2,w+.16,.10,.10);beam.rotation.z=.017*s;}
 }
 box(g,wood,0,.49,0,w-.3,.88,1.6);box(g,cream,0,.96,0,w,.11,1.8);box(g,cloth,0,.92,.86,w*.94,.76,.06);for(let i=0;i<8;i++){
 const px=-1.9+i*.52,pz=rand()*.8-.4,height=.42+rand()*.27;
 const model=i===0?assets.vase:i===3?assets.pot:i===6?assets.vase:null;
 if(model)placeModel(model,imported,{x:x+px,y:1.02,z:z+pz,height:height*.93,rotation:i*.8});
 else pot(g,px,1.02,pz,height,i%3===0?red:i%3===1?cream:blueVase);
 }for(const s of [-1,1]){
  if(assets.pot)placeModel(assets.pot,imported,{x:x+s*2.2,z:z+1.4,height:.77,rotation:s*.7});
  else pot(g,s*2.2,0,1.4,.86,clay);
  if(assets.basket)placeModel(assets.basket,imported,{x:x+s*2.5,z:z-1.2,height:.5,rotation:s*.6});
  else pot(g,s*2.5,0,-1.2,.59,cream);
 }
 if(detailed){
  // Market stock: baskets of dates and pomegranates, folded dyed fabric,
  // slatted wooden storage crates and earthenware vessels.

  for(let k=0;k<2;k++){
   const xx=-1.35+k*2.7;const tray=group(g,xx,.0,-.96);
   cyl(tray,wood,0,.73,0,.61,.14,.55);
   cyl(tray,cream,0,.83,0,.53,.09,.57);
   for(let i=0;i<23;i++){const a=i*2.39996,r=.47*Math.sqrt(i/23),rr=.07+rand()*.035;mesh(fruitGeo,fruitMats[(index+k+i)%4],[Math.cos(a)*r,.94+(1-r/.47)*.14,Math.sin(a)*r],[rr,rr*.88,rr],tray);}
   for(let i=0;i<3;i++){const textile=rounded(g,fabrics[(index+i+1)%5],xx+i*.025,.12+i*.055,-1.57,.84,.055,.50,.025);textile.rotation.y=.055*(i-1);}
  }
  for(const side of [-1,1]){const crate=group(g,side*1.85,0,-1.36);box(crate,wood,0,.29,0,.68,.58,.60);for(let i=0;i<4;i++)for(const face of [-1,1]){box(crate,clay,0,.075+i*.145,face*.31,.70,.028,.03);box(crate,wood,face*.35,.075+i*.145,0,.03,.028,.64);}for(const sx of [-1,1])for(const sz of [-1,1])box(crate,wood,sx*.34,.31,sz*.30,.07,.63,.075);}
 }
 block(x,z,w-.3,1.5,1.0)}
 for(const s of [-1,1])for(let j=0;j<5;j++)stall(s*(10.7+(j%2)*1.1),25-j*9,j+(s===1?2:0));
 // palm trees with individually bent leaf strips.
 function palm(x,z,h){if(detailed){createDatePalm(city,x,z,h,Math.round(Math.abs(x+z))%3);block(x,z,.65,.65,h);return;}const g=group(city,x,0,z);const n=12;for(let k=0;k<n;k++){const r=.22*(1-k/n*.4);const p=cyl(g,k%2?wood:clay,Math.sin(k/n)*.32,(k+.5)*h/n,0,r,h/n+.025);p.rotation.z=-.05}const crown=group(g,.30,h,0);for(let j=0;j<13;j++){const frond=group(crown);frond.rotation.y=j*Math.PI*2/13+rand()*.2;const length=2.6+rand()*1.8;const verts=[],ids=[];for(let k=0;k<=14;k++){const t=k/14,xx=t*length,yy=1.8*Math.sin(t*Math.PI*.83)-.8*t,ww=.45*Math.sin(Math.PI*t)*(.8+rand()*.3)+.015;verts.push(xx,yy,-ww,xx,yy+.1,0,xx,yy,ww);if(k<14){let i=k*3;ids.push(i,i+3,i+1,i+1,i+3,i+4,i+1,i+4,i+2,i+2,i+4,i+5)}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(ids);geo.computeVertexNormals();mesh(geo,new T.MeshStandardMaterial({color:(j%2?leaf:leaf2).color,side:T.DoubleSide,roughness:.8}),[0,0,0],[1,1,1],frond);for(let k=2;k<13;k++){const t=k/14;for(let s of [-1,1]){const zz=.68*Math.sin(Math.PI*t);const p=[t*length,1.8*Math.sin(t*Math.PI*.83)-.8*t,0,t*length+.26,1.8*Math.sin(t*Math.PI*.83)-.8*t-.11,s*zz,t*length+.16,1.8*Math.sin(t*Math.PI*.83)-.8*t-.31,s*zz*1.55,t*length-.08,1.8*Math.sin(t*Math.PI*.83)-.8*t-.18,s*zz*.62];const lgeo=new T.BufferGeometry();lgeo.setAttribute('position',new T.Float32BufferAttribute(p,3));lgeo.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));lgeo.setIndex([0,1,2,0,2,3]);lgeo.computeVertexNormals();mesh(lgeo,frond.children[0].material,[0,0,0],[1,1,1],frond)}}}block(x,z,.65,.65,h)}
 for(let z=-38;z<=43;z+=13){palm(-8.7,z,5+rand()*2.3);palm(8.7,z+3,5+rand()*2.3)}for(let z=-53;z<50;z+=23){palm(-32,z,7);palm(32,z,7)}
 // street decorations
 for(const s of [-1,1])for(let z=-35;z<43;z+=12){const x=s*6.6;rounded(city,cream,x,.34,z,1.15,.68,1.15,.08);cyl(city,bronze,x,1.05,z,.14,.85);cyl(city,bronze,x,1.54,z,.39,.18,.2);}
 // fountain plaza left of avenue; golden columns and courtyard
 const fx=-20,fz=17;const fountain=group(city,fx,0,fz);cyl(fountain,cream,0,.2,0,4,.4);cyl(fountain,sand,0,.55,0,3.55,.45);cyl(fountain,new T.MeshStandardMaterial({color:0x317a81,metalness:.3,roughness:.23}),0,.81,0,3.25,.05);cyl(fountain,cream,0,1.17,0,.52,1.1);cyl(fountain,gold,0,1.77,0,1.27,.24,.56);block(fx,fz,7,7,1);
 for(const s of [-1,1]){for(let k=0;k<4;k++){const x=s*24,z=20-k*4;rounded(city,cream,x,.26,z,1.1,.52,1.1,.07);cyl(city,cream,x,2.6,z,.36,4.4,.48);cyl(city,gold,x,4.9,z,.58,.25);block(x,z,.8,.8,5)}box(city,blueTex,s*24,5.3,14,1.2,.7,16);box(city,gold,s*24,5.72,14,1.4,.13,16)}
 // Carved colonnades, ceremonial stone portals, painted friezes and gardens.
 const sandstone=repeatMat(sand,1,3),polished=mat(0xc5ac80,.58,.05),glazed=blue.clone();glazed.roughness=.38;
 function rosette(g,x,y,z,r=.19){const center=ball(g,gold,x,y,z,r*.27,r*.27,.035);for(let k=0;k<8;k++){const a=k*Math.PI/4;const p=ball(g,gold,x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.55,z,r*.42,r*.18,.038);p.rotation.z=a}}
 function ornamentalPillar(g,x,z,h=4.4){rounded(g,polished,x,.14,z,1.05,.28,1.05,.045);rounded(g,gold,x,.36,z,.85,.10,.85,.035);
  mesh(gel(lathe([[.38,0],[.40,.1],[.31,.22],[.29,1.0],[.25,h-.55],[.32,h-.34],[.45,h-.19],[.45,h-.05]],24)),polished,[x,.43,z],[1,1,1],g);
  for(let j=0;j<10;j++){const a=j*Math.PI/5;let f=cyl(g,cream,x+.278*Math.sin(a),h*.45+.4,z+.278*Math.cos(a),.035,h*.75);f.castShadow=false}
  rounded(g,glazed,x,h+.31,z,.98,.28,.98,.04);rounded(g,gold,x,h+.51,z,1.10,.12,1.1,.03); }
 function reliefBand(g,x,y,z,w){box(g,glazed,x,y,z,w,.54,.13);box(g,gold,x,y+.32,z,w,.055,.17);box(g,gold,x,y-.32,z,w,.055,.17);for(let k=-w/2+.30;k<w/2;k+=.62)rosette(g,x+k,y,z+.10,.19)}
 function portal(x,z,rot){const g=group(city,x,0,z);g.rotation.y=rot;for(const q of [-1,1])ornamentalPillar(g,q*2.28,0,4.7);box(g,polished,0,.11,0,5.5,.22,2.2);box(g,glazed,0,5.35,0,5.6,.66,.9);reliefBand(g,0,5.35,.49,5.3);box(g,gold,0,5.76,0,5.85,.15,1.12);
  for(let k=-2.6;k<2.7;k+=.52){box(g,cream,k,5.96,0,.31,.24,1.1);}
  // Fabric banner with scalloped fall and visible fibers.
  const bg=new T.PlaneGeometry(.87,2.3,10,24);const a=bg.attributes.position;for(let i=0;i<a.count;i++){const y=a.getY(i),xx=a.getX(i);a.setZ(i,.11*Math.sin(xx*12+y*2)*(1-(y+1.15)/2.3));if(y<-.95)a.setY(i,y-.13*Math.cos(xx*6));}bg.computeVertexNormals();const m=applyMaps(mat(0x1c4880,.82),'cloth');m.side=T.DoubleSide;
  for(const q of [-1,1]){const banner=mesh(bg,m,[q*1.42,3.07,.32],[1,1,1],g);box(g,gold,q*1.42,4.25,.35,1.11,.07,.09);}
  return g;
 }
 for(const s of [-1,1]){portal(s*14,30,s*Math.PI/2);portal(s*14,7,s*Math.PI/2);for(let i=0;i<3;i++){const z=40-i*4.5;ornamentalPillar(city,s*17,z,5.5);block(s*17,z,.72,.72,6.1)}box(city,glazed,s*17,6.32,35,1.2,.64,12.5);box(city,gold,s*17,6.74,35,1.4,.17,12.8)}
 // Palace garden vegetation and ornamental planters.
 for(const s of [-1,1])for(let i=0;i<4;i++){const x=s*7.25,z=34-i*11;const g=group(city,x,0,z);rounded(g,polished,0,.32,0,.95,.64,.95,.08);const branchMat=mat(0x67472c);for(let k=0;k<5;k++){const stem=cyl(g,branchMat,(k-2)*.11,.95,0,.025,.74);stem.rotation.z=(k-2)*.11;for(let l=0;l<3;l++)ball(g,l%2?leaf2:leaf,(k-2)*.15+.07*l,.88+.23*l,Math.sin(k+l)*.14,.16,.13,.11)}block(x,z,.9,.9,.64)}
 // decorative rectangular rugs and baskets on the market floor
 for(let i=0;i<20;i++){let x=(i%2?-1:1)*(8.7+rand()*5),z=-15+rand()*45;let r=box(city,fabrics[i%5],x,.075,z,1.35,.025,2.2);r.rotation.y=rand()*.5;box(city,gold,x,.095,z,.95,.016,1.7)}

 return {city,imported,colliders,block};
}

const modelFiles={gate:'ishtar-gate-hunyuan.glb',processionalWall:'processional-wall-module.glb',adobe:'desert-adobe-house.glb',house:'egyptian-village-house.glb',vase:'brass_vase_02/brass_vase_02_1k.gltf',pot:'ceramic_pot/ceramic_pot_1k.gltf',basket:'wicker_basket_02/wicker_basket_02_1k.gltf'};
async function loadOriginalModels(){
 const loader=new GLTFLoader(),assets={};await Promise.all(Object.entries(modelFiles).map(async([key,file])=>{
  try{const {scene:root}=await loader.loadAsync('./assets/original-market/'+file);root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(root),size=bounds.getSize(new T.Vector3());root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});if(!bounds.isEmpty())assets[key]={root,bounds,size};}catch(e){console.warn('Original market asset fallback',key,e);}
 }));return assets;
}
function batchOriginal(root){
 root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),buckets=new Map(),cloth=[];
 root.traverse(o=>{
  if(!o.isMesh||Array.isArray(o.material))return;
  if(o.userData.marketCloth){cloth.push({mesh:o,base:o.geometry.attributes.position.array.slice()});return;}
  const sector=Math.floor(o.matrixWorld.elements[12]/18)+':'+Math.floor(o.matrixWorld.elements[14]/18);const key=o.material.uuid+'|'+sector+'|'+Object.keys(o.geometry.attributes).sort().join(',')+'|'+!!o.geometry.index;
  let b=buckets.get(key);if(!b)buckets.set(key,b={material:o.material,geos:[],objects:[]});
  const geo=o.geometry.clone();geo.applyMatrix4(inv.clone().multiply(o.matrixWorld));b.geos.push(geo);b.objects.push(o);
 });
 for(const b of buckets.values()){
  const geometry=mergeGeometries(b.geos,false);b.geos.forEach(g=>g.dispose());if(!geometry)continue;
  b.objects.forEach(o=>o.removeFromParent());const m=new T.Mesh(geometry,b.material);m.castShadow=true;m.receiveShadow=true;root.add(m);
 }return cloth;
}
export async function createOriginalMarket({assetsOverride=null,skipMaterials=false}={}){
 const group=new T.Group();group.name='Mercado original — Via Processional';
 const [assets]=await Promise.all([assetsOverride||loadOriginalModels(),skipMaterials?Promise.resolve():loadMaterials()]);upgradeMaterials();
 const world=makeWorld(group,assets,{detailed:true});const cloth=batchOriginal(world.city);
 // Shared original GLTF props: GPU instancing per source primitive rather than duplicated geometry.
 world.imported.updateMatrixWorld(true);const lists=new Map();world.imported.traverse(o=>{if(!o.isMesh||Array.isArray(o.material))return;const k=o.geometry.uuid+'|'+o.material.uuid;let a=lists.get(k);if(!a)lists.set(k,a=[]);a.push(o);});
 for(const list of lists.values()){if(list.length<2)continue;const first=list[0],mesh=new T.InstancedMesh(first.geometry,first.material,list.length);mesh.castShadow=true;mesh.receiveShadow=true;list.forEach((o,i)=>{mesh.setMatrixAt(i,o.matrixWorld);o.removeFromParent();});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();world.imported.add(mesh);}
 // Keep the historic curb traversable, restrict the restored district's edges.
 function free(x,z){if(Math.abs(x)>24||z<-40||z>43)return false;return !world.colliders.some(c=>c.h>.35&&c.y-c.h/2<1.6&&Math.abs(x-c.x)<c.w/2+.27&&Math.abs(z-c.z)<c.d/2+.27);}
 let frame=0;
 function update(time,quality){if(++frame%5!==0||quality==='low')return;for(const {mesh,base} of cloth){const p=mesh.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,base[i*3+1]+.024*Math.sin(time*1.3+base[i*3]*2+base[i*3+2]));p.needsUpdate=true;}}
 group.visible=false;
 const stalls=[];for(const side of [-1,1])for(let j=0;j<5;j++)stalls.push({x:side*(10.7+j%2*1.1),z:25-j*9});
 return {group,free,update,stalls,assets,spawn:new T.Vector3(0,0,32)};
}
