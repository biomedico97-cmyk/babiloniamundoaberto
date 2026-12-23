import * as T from './vendor/three.module.js';
import {createTorch} from './torch-fire.js?v=41';
import {createHallLighting} from './royal-lighting.js';
export const HALL_FLOOR=1.12;
export function palaceGround(x,z,fallback=0){
 if(z<=-19.77&&z>=-43.2&&(z<-22.4?Math.abs(x)<10.6:Math.abs(x)<4.65)){
  if(z<-37.25&&Math.abs(x)<4.1)return HALL_FLOOR+Math.min(.72,Math.max(0,Math.floor((-37.25-z)/.54)+1)*.24);
  return HALL_FLOOR;
 }
 if(Math.abs(x)<5.65&&z<-14.76&&z>-19.78)return Math.min(HALL_FLOOR,.18+Math.max(0,Math.floor((-14.76-z)/.85)*.85)*.19);
 return fallback;
}
export function createRoyalHall({mapped,stoneTex,blueTex,marbleTex,brassTex,bronzeTex=null,woodTex,ceramicTex,reliefs=[],luxTextures=[]}){
 const group=new T.Group();group.name='Salão real de Nabucodonosor';
 const solid=(c,r=.8,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const ivory=mapped(marbleTex,2,2,.48).clone(),stone=mapped(stoneTex,3,2,.83),lapis=mapped(blueTex,2,2,.58,.05),wood=mapped(woodTex,2,1,.81),gold=mapped(brassTex,1,1,.36,1),glazed=mapped(ceramicTex,2,2,.6);
 ivory.roughness=.62;
 const bronze=bronzeTex?mapped(bronzeTex,1,1,.54,.78):solid(0xa87736,.41,.78),black=solid(0x30241c,.9),plaster=solid(0xc1a87e,.82),red=solid(0x752d24,.94),linen=solid(0xd5b183,.92),navy=solid(0x254970,.8);
 const mapMaterial=(tex,fallback,roughness=.83,metalness=0)=>tex?new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.022,roughness,metalness,side:T.DoubleSide}):fallback;
 const rug=mapMaterial(luxTextures[0],red,.96),mural=mapMaterial(luxTextures[1],lapis,.68),mosaic=mapMaterial(luxTextures[2],glazed,.7),ornament=mapMaterial(luxTextures[3],bronze,.47,.52);
 const colliders=[],torches=[],lights=[],batches=new Map(),dummy=new T.Object3D();
 const interiorLighting=createHallLighting();
 const cube=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,20),ringGeo=new T.TorusGeometry(1,.075,8,24),sphere=new T.SphereGeometry(1,12,9),plane=new T.PlaneGeometry(1,1);
 // Rounded unit geometry for compact ornamental fittings.
 const bevel=new T.BoxGeometry(1,1,1,6,6,6);
 const bp=bevel.attributes.position,bn=bevel.attributes.normal;
 for(let i=0;i<bp.count;i++){const p=new T.Vector3().fromBufferAttribute(bp,i),q=p.clone().clampScalar(-.46,.46),n=p.clone().sub(q).normalize();p.copy(q).addScaledVector(n,.04);bp.setXYZ(i,p.x,p.y,p.z);bn.setXYZ(i,n.x,n.y,n.z);}
 function put(g,m,x,y,z,a,b,c,rx=0,ry=0,rz=0,cast=true){
  if(z<-22.39)m=interiorLighting.material(m);
  const key=g.uuid+'|'+m.uuid+'|'+cast;let batch=batches.get(key);if(!batch)batches.set(key,batch={g,m,cast,matrices:[]});
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(a,b,c);dummy.updateMatrix();batch.matrices.push(dummy.matrix.clone());
 }
 function box(x,y,z,w,h,d,m=stone,block=false,cast=true){put(Math.max(w,h,d)<3.5&&Math.min(w,h,d)>.12?bevel:cube,m,x,y,z,w,h,d,0,0,0,cast);if(block)colliders.push([x-w/2,x+w/2,z-d/2,z+d/2]);}
 function cir(x,y,z,r,h,m=gold){put(cyl,m,x,y,z,r,h,r);}
 function ring(x,y,z,r,m=gold,rx=Math.PI/2,ry=0){put(ringGeo,m,x,y,z,r,r,r,rx,ry);}
 function panel(x,y,z,w,h,m,ry=0,rx=0){put(plane,m,x,y,z,w,h,1,rx,ry,0,false);}
 function ball(x,y,z,a,b,c,m){put(sphere,m,x,y,z,a,b,c);}
 function rosette(x,y,z,r,rotation=0){
  for(let i=0;i<8;i++){const a=i*Math.PI/4;put(sphere,gold,x+Math.cos(a)*r*.52,y+Math.sin(a)*r*.52,z,r*.45,r*.15,.04,0,rotation,a);}
  ball(x,y,z,r*.23,r*.23,.065,bronze);
 }
 // The entrance stair landing and the actual audience hall, not a painted backdrop.
 box(0,HALL_FLOOR-.13,-21.3,9.3,.26,3.1,ivory,false,false);
 box(0,HALL_FLOOR-.13,-33.13,21,.26,21.1,Object.assign(mapped(marbleTex,8,10,.48).clone(),{roughness:.48}),false,false);
 // Stone floor medallions, mosaic tesserae, brass inlays and red woven aisle runner.
 for(let z=-25;z>-42;z-=3.2)for(let x=-8;x<=8;x+=4)panel(x,HALL_FLOOR+.009,z,3.55,3.03,mosaic,0,-Math.PI/2);
 for(const z of [-26,-30.45,-34.9])panel(0,HALL_FLOOR+.022,z,3.65,4.38,rug,0,-Math.PI/2);
 for(const side of [-1,1]){
  box(side*2.03,HALL_FLOOR+.025,-30.45,.075,.025,13.8,gold,false,false);
  box(side*4.2,HALL_FLOOR+.012,-32.5,.14,.02,18.7,navy,false,false);
  box(side*9.58,HALL_FLOOR+.012,-32.5,.20,.02,18.7,gold,false,false);
  // thick perimeter walls with clerestory slots permitting shafts of daylight
  box(side*10.75,4.15,-33,1,6.06,21.2,lapis,true);
  box(side*10.75,10.15,-33,1,.9,21.2,stone);
  for(let z=-23.6;z>-43;z-=3.2)box(side*10.75,8.6,z,1,2.3,1.76,stone);
  box(side*10.15,2.05,-33,.26,1.78,21.2,ivory);
  for(const y of [2.94,3.19,6.87,7.15,9.65])box(side*10.09,y,-33,.29,.16,21.3,y===3.19||y===7.15?gold:ivory);
  for(const z of [-25.5,-30.5,-35.5,-40.5]){
   box(side*10.07,5.04,z,.21,3.15,3.75,black);
   panel(side*9.94,5.05,z,3.44,2.86,mural,-side*Math.PI/2);
   box(side*9.89,3.48,z,.22,.18,3.75,gold);box(side*9.89,6.60,z,.22,.18,3.75,gold);
   for(const k of [-1,1])box(side*9.89,5.04,z+k*1.82,.22,3.05,.12,gold);
  }
  // Heavy carved cedar benches, armrests, wool-covered cushions, ceremonial urns.
  for(const z of [-26.5,-34.4]){
   box(side*8.7,HALL_FLOOR+.27,z,.98,.54,2.5,wood,true);
   box(side*8.7,HALL_FLOOR+.62,z,1.05,.19,2.52,red);
   box(side*9.18,HALL_FLOOR+1.02,z,.15,.94,2.51,wood);
   for(const k of [-1,1]){box(side*8.7,HALL_FLOOR+.94,z+k*1.18,1.02,.15,.15,gold);box(side*8.22,HALL_FLOOR+.42,z+k*1.08,.12,.84,.2,wood);}
  }
 }
 box(0,5.85,-43.25,22,9.5,1.05,lapis,true);
 box(0,2.05,-42.66,21.5,1.74,.18,ivory);box(0,9.48,-42.62,21.3,.25,.20,gold);
 for(const s of [-1,1]){
  panel(s*5.5,5.45,-42.59,4.7,4.45,mural);
  box(s*5.5,3.07,-42.49,5.0,.18,.23,gold);box(s*5.5,7.82,-42.49,5.0,.18,.23,gold);
  for(const k of [-1,1])box(s*5.5+k*2.48,5.45,-42.48,.15,4.8,.22,gold);
 }
 // Central rear royal relief, raised gold frame and carved lapis panel.
 box(0,5.65,-42.57,5.15,6.8,.20,ivory);
 box(0,5.65,-42.42,4.78,6.46,.13,lapis);
 panel(0,6.30,-42.32,4.35,4.35,mural);panel(0,3.45,-42.30,4.35,1.22,ornament);
 for(const x of [-2.45,2.45])box(x,5.65,-42.21,.16,6.6,.22,gold);
 for(const y of [2.37,8.95])box(0,y,-42.21,5.12,.18,.25,gold);
 // Monumental fluted columns with lapis and golden crowns.
 const shaft=new T.LatheGeometry([[.56,0],[.54,.18],[.45,.34],[.42,4.6],[.46,4.85],[.57,5.08],[.7,5.16],[.7,5.32]].map(p=>new T.Vector2(...p)),32);
 for(const side of [-1,1])for(const z of [-25.4,-30.8,-36.2,-40.7]){
  const x=side*5.9,y=HALL_FLOOR;
  box(x,y+.15,z,1.68,.30,1.68,ivory,true);box(x,y+.37,z,1.46,.14,1.46,gold);box(x,y+.56,z,1.26,.24,1.26,lapis);
  put(shaft,ivory,x,y+.64,z,1,1.18,1);
  for(let k=0;k<14;k++){const a=k*Math.PI/7;put(cyl,plaster,x+Math.cos(a)*.424,y+3.37,z+Math.sin(a)*.424,.043,5.05,.043);}
  for(const h of [.76,1.03,5.87,6.27])cir(x,y+h,z,.58,.115,gold);
  cir(x,y+6.78,z,.74,.38,lapis);box(x,y+7.05,z,1.48,.22,1.48,ivory);box(x,y+7.24,z,1.68,.16,1.68,gold);
  // Upper gold lotus-like petals in raised metal rather than neon.
  for(let k=0;k<8;k++){const a=k*Math.PI/4;put(sphere,bronze,x+Math.cos(a)*.64,y+6.77,z+Math.sin(a)*.64,.17,.28,.15,0,a);}
 }
 // Cedar coffered ceiling, blue and gold painted timbers, inset geometric panels.
 box(0,10.56,-33,22.3,.38,21.8,wood);
 for(const z of [-23.2,-26.2,-29.2,-32.2,-35.2,-38.2,-41.2]){
  box(0,10.08,z,21.3,.43,.36,wood);box(0,9.82,z,21.3,.08,.44,gold);
  for(let x=-8;x<=8;x+=4){box(x,10.32,z-1.42,3.72,.17,2.55,lapis);panel(x,10.21,z-1.42,1.8,1.8,ornament,0,Math.PI/2);}
 }
 for(const x of [-9,-5,-2,2,5,9]){box(x,9.98,-33,.26,.31,21.1,wood);box(x,9.80,-33,.32,.075,21.1,gold);}
 // King’s dais: real 24 cm steps and platform. The red carpet continues to the throne.
 for(let i=0;i<3;i++){const top=HALL_FLOOR+(i+1)*.24,z=-37.50-i*.54;box(0,top-.12,z,8.2,.24,.55,ivory);box(0,top+.003,z,3.3,.02,.53,rug,false,false);box(0,top-.11,z+.28,8.2,.07,.07,gold);}
 box(0,HALL_FLOOR+.36,-41.03,8.2,.72,4.45,ivory);
 panel(0,HALL_FLOOR+.735,-40.6,4.2,3.4,rug,0,-Math.PI/2);
 const ty=HALL_FLOOR+.72,tz=-40.95;
 box(0,ty+.18,tz,2.1,.36,1.65,wood,true);box(0,ty+.45,tz,2.14,.20,1.72,gold);
 box(0,ty+.65,tz,1.75,.25,1.27,red);box(0,ty+1.56,tz-.67,2.05,2.3,.24,wood);
 box(0,ty+1.70,tz-.51,1.84,1.76,.16,lapis);panel(0,ty+1.73,tz-.40,1.6,1.61,ornament);
 for(const x of [-1.04,1.04]){
  box(x,ty+1.12,tz,.18,1.26,1.55,gold);box(x,ty+1.26,tz,.38,.16,1.58,wood);ball(x,ty+1.27,tz+.79,.24,.28,.22,bronze);
  box(x,ty+1.82,tz-.6,.19,2.71,.19,gold);ball(x,ty+3.16,tz-.6,.18,.19,.18,gold);
 }
 box(0,ty+2.86,tz-.58,2.24,.22,.36,gold);rosette(0,ty+3.15,tz-.47,.43);
 // Ceremonial vessels and lamp stands with lathed bronze and lapis bodies.
 const urn=new T.LatheGeometry([[.08,0],[.28,0],[.34,.12],[.51,.38],[.48,.7],[.28,.97],[.2,1.1],[.27,1.13],[.27,1.19],[.20,1.19],[.18,1.11]].map(v=>new T.Vector2(...v)),24);
 for(const s of [-1,1]){
  for(const z of [-24,-38.5]){const x=s*8.1;box(x,HALL_FLOOR+.18,z,1.16,.36,1.16,ivory,true);put(urn,bronze,x,HALL_FLOOR+.36,z,1,1,1);ring(x,HALL_FLOOR+.72,z,.49,gold);ring(x,HALL_FLOOR+1.08,z,.40,lapis);}
  for(const z of [-28,-38.0]){const x=s*3.7;cir(x,HALL_FLOOR+.14,z,.40,.28,ivory);cir(x,HALL_FLOOR+.87,z,.11,1.46,bronze);cir(x,HALL_FLOOR+1.67,z,.33,.18,gold);colliders.push([x-.38,x+.38,z-.38,z+.38]);
    torches.push(createTorch(group,x,HALL_FLOOR+1.78,z,{width:.28,height:.49,power:18,range:5.8,seed:s+z}));
  }
 }
 // Two suspended bronze oil lamp crowns. Limited local lighting, no excessive glow.
 const wick=solid(0xe1b36b,.8);
 for(const z of [-27.5,-34.7]){
  const y=7.0;cir(0,(10.15+y)/2,z,.045,10.15-y,bronze);cir(0,y,z,.75,.12,bronze);ring(0,y+.15,z,1.28,gold);
  for(let k=0;k<8;k++){const a=k*Math.PI/4,x=Math.cos(a)*1.27,zz=z+Math.sin(a)*1.27;cir(x,y+.18,zz,.20,.10,gold);ball(x,y+.28,zz,.045,.088,.045,wick);}
  const light=new T.PointLight(0xffcb91,11,9.5,2);light.position.set(0,y-.4,z);group.add(light);lights.push(light);
 }
 // 4.4: folded velvet hangings, gilded trim and a lightweight dust layer.
 const velvet=new T.MeshPhysicalMaterial({color:0x70221d,roughness:.87,sheen:1,sheenColor:0x9c4130,sheenRoughness:.75,side:T.DoubleSide});
 const folds=new T.PlaneGeometry(2.65,3.35,48,12);const fp=folds.attributes.position;
 for(let i=0;i<fp.count;i++){const x=fp.getX(i),y=fp.getY(i);fp.setZ(i,.10*Math.cos(x*19)+.025*Math.sin(y*3+x*7));}folds.computeVertexNormals();
 for(const side of [-1,1])for(const z of [-27.9,-37.9]){
  put(folds,velvet,side*9.78,5.15,z,1,1,1,0,-side*Math.PI/2,0,false);
  box(side*9.72,6.94,z,.12,.12,2.95,gold,false,false);
  box(side*9.65,3.43,z,.10,.08,2.65,gold,false,false);
 }
 // Throne upholstery: physical cloth sheen without changing the collision footprint.
 put(new T.BoxGeometry(1,1,1),velvet,0,ty+.79,tz,1.68,.035,1.19,0,0,0,false);
 const dustGeo=new T.BufferGeometry(),dustData=new Float32Array(180*3);
 for(let i=0;i<180;i++){dustData[i*3]=Math.sin(i*127.1)*9;dustData[i*3+1]=2+((i*37)%100)/100*7;dustData[i*3+2]=-23-((i*71)%100)/100*19;}
 dustGeo.setAttribute('position',new T.BufferAttribute(dustData,3));
 const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xe8c99a,size:.035,transparent:true,opacity:.16,depthWrite:false}));dust.name='Poeira do salão';group.add(dust);
 // 5.0: raised decorative friezes and throne canopy; no new walkable obstacles.
 for(const side of [-1,1]){
  for(let z=-24;z>-42;z-=.72){
   put(ringGeo,gold,side*9.88,7.38,z,.21,.21,.21,0,Math.PI/2);
   ball(side*9.85,7.38,z,.065,.085,.085,bronze);
  }
  for(const z of [-25.4,-30.8,-36.2,-40.7]){
   for(let k=0;k<12;k++){const a=k*Math.PI/6;ball(side*5.9+Math.cos(a)*.63,7.73,z+Math.sin(a)*.63,.10,.20,.10,gold);}
  }
 }
 for(const x of [-2.65,2.65]){cir(x,ty+2.3,tz-.85,.12,4.6,gold);ball(x,ty+4.65,tz-.85,.23,.28,.23,bronze);}
 box(0,ty+4.55,tz-.62,5.55,.24,1.55,wood);box(0,ty+4.39,tz+.15,5.55,.16,.14,gold);
 for(let x=-2.5;x<=2.51;x+=.25)ball(x,ty+4.23,tz+.17,.075,.13,.075,gold);
 // Courtyard additions: colored stone mosaic strips, lotus friezes, gilded ceramic
 // panels and a formal runner to the gate, leaving the pool and paths clear.
 for(const s of [-1,1]){
  for(let z=-12;z<=18;z+=5){panel(s*7.4,.012,z,2.2,2.2,mosaic,0,-Math.PI/2);}
  for(const z of [-17.5,-7.5,2.5,12.5]){
   panel(s*13.89,6.12,z,3.1,.92,ornament,-s*Math.PI/2);
  }
  for(const z of [-10.5,10.8]){const x=s*5.55;cir(x,.14,z,.45,.28,ivory);put(urn,glazed,x,.28,z,.82,.78,.82);ring(x,.75,z,.40,bronze);colliders.push([x-.48,x+.48,z-.48,z+.48]);}
 }
 panel(0,.012,-12.6,3.75,3.45,rug,0,-Math.PI/2);
 for(const b of batches.values()){
  const inst=new T.InstancedMesh(b.g,b.m,b.matrices.length);inst.castShadow=b.cast;inst.receiveShadow=true;b.matrices.forEach((m,i)=>inst.setMatrixAt(i,m));inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();group.add(inst);
 }
 interiorLighting.finish(colliders);
 function update(time,night,torch,player){
  interiorLighting.update(night);
  dust.visible=!!player&&player.z<-22.4&&player.z>-44;dust.position.y=.12*Math.sin(time*.25);dust.material.opacity=.07+.09*(1-night);
  for(let i=0;i<lights.length;i++)lights[i].intensity=(9+night*13)*(1+.035*Math.sin(time*4.9+i));
  for(const t of torches)t.update(time,Math.max(.62,torch));
 }
 return {group,colliders,update,interiorLighting,locations:[{x:0,z:-26.0,r:3.2,title:'Salão de audiências',text:'Colunas de pedra, madeira de cedro, mosaicos, tecidos e metais trabalhados compõem o salão real. A decoração é uma interpretação artística da Babilônia antiga.'},{x:0,z:-39.0,r:3.0,title:'Trono de Nabucodonosor',text:'O trono elevado marca o lugar das audiências reais. Suba os degraus e contemple o salão cerimonial.'}]};
}
