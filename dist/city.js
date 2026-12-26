import {drawQuestMarkers} from './map-quests.js?v=611';
import * as T from './vendor/three.module.js';
import {placeModel,gateDimensions} from './original-market.js';
import {createDatePalm} from './original-market-palms.js';
import {createRiverWater} from './river-water.js?v=1';
import {createLavaFloor,createEmbers} from './lava-floor.js?v=1';

const XROADS=[-144,-96,-48,0,48,96,144],ZROADS=[-144,-96,-48,0,48,76];
const RIVER=[92,124],BRIDGES=[{x:0,w:10},{x:-96,w:7}];
const LOTS=[
 {x:24,z:-24,w:36,d:38,name:'Palácio Real',kind:'palace',portal:{x:11.0,z:-24},text:'Atravesse o portal para entrar no Palácio Real e no Salão do Trono.'},
 {x:24,z:62,w:36,d:23,name:'Jardins Suspensos',kind:'gardens',portal:{x:11.0,z:62},text:'Entre nos terraços, fontes e jardins reais.'},
 {x:-24,z:24,w:36,d:38,name:'Mercado da Via Processional',kind:'market',portal:{x:-11.0,z:24},text:'Entre no mercado original, converse com comerciantes e compre produtos.'},
 {x:24,z:-120,w:38,d:39,name:'Recinto do Zigurate',kind:'future',text:'O grande zigurate de Marduk domina o horizonte norte do recinto sagrado.'},
 {x:-24,z:-72,w:36,d:36,name:'Arquivo dos Escribas',kind:'future',text:'Área reservada para a biblioteca, escribas e futuras missões.'},
 {x:-72,z:-120,w:36,d:37,name:'Quartel Real',kind:'future',text:'Área reservada para a guarnição e treinamento dos soldados.'},
 {x:72,z:-72,w:36,d:36,name:'Templo de Marduk',kind:'future',text:'Área reservada para o templo e sua praça cerimonial.'},
 {x:-72,z:24,w:36,d:36,name:'Praça do Povo',kind:'future',text:'A Fenda de Fogo abriu-se no centro da praça; atravesse pelas pedras de basalto e não caia no magma.'},
 {x:72,z:62,w:36,d:23,name:'Armazéns do Porto',kind:'future',text:'Área destinada aos armazéns e atividades do porto fluvial.'},
 {x:120,z:-24,w:36,d:36,name:'Bairro dos Artesãos',kind:'future',text:'Espaço reservado para oficinas e artesãos.'}
];
export const CITY_LOTS=LOTS;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function cityHeight(x,z){
 const bridge=BRIDGES.find(b=>Math.abs(x-b.x)<b.w/2);
 if(!bridge||z<84||z>132)return 0;
 return .66*Math.min(1,(z-84)/8,(132-z)/8);
}
export function createCity({mapped,stoneTex,blueTex,floorTex,marbleTex,woodTex,brassTex,ceramicTex,assets={},quality='balanced',ishtarTex=null}){
 const group=new T.Group();group.name='Babilônia — cidade e Via Processional';group.visible=false;
 let seed=82513;const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296),range=(a,b)=>a+(b-a)*rand();
 const solid=(c,r=.9,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const adobe=mapped(stoneTex,2,2,.92),brick=mapped(stoneTex,3,2,.91),stone=mapped(marbleTex,2,2,.82),blue=mapped(blueTex,2,3,.73,.04),wood=mapped(woodTex,2,1,.9),gold=mapped(brassTex,1,1,.66,.7);
 const plaster=solid(0xb59871),dark=solid(0x36291d),roof=solid(0xa38764),earth=solid(0xae8d64),sand=solid(0xc6a57b),green=solid(0x64734a),cloth=solid(0x9c6849),boatWood=solid(0x765337,.88),linen=solid(0xc3ad87,.95);
 // Painel da Porta de Ishtar: tijolo azul esmaltado com variacao de vidrado,
 // fileiras de leoes dourados marchando e faixas de rosetas -- a linguagem da capa.
 // Textura unica por face (UV 0..1 do bloco), desenhada uma vez em canvas.
const ishtar=(()=>{
 const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
 g.fillStyle='#173a86';g.fillRect(0,0,512,512);
 for(let row=0;row<16;row++)for(let col=0;col<9;col++){
  const off=(row%2)*32,x=(col*64+off)%512,y=row*32,shade=(col*37+row*61)%29;
  g.fillStyle=`rgb(${26+shade*.3|0},${58+shade},${148+shade*2})`;
  g.fillRect(x+1,y+1,60,29);
 }
 for(let i=0;i<260;i++){g.fillStyle=`rgba(255,255,255,${(i%7)*.014})`;g.fillRect((i*97)%512,(i*211)%512,3,9);}
 const rosette=(cx,cy,r)=>{g.fillStyle='#d9a441';for(let k=0;k<8;k++){const a=k*Math.PI/4;g.beginPath();g.ellipse(cx+Math.cos(a)*r*.62,cy+Math.sin(a)*r*.62,r*.34,r*.34,0,0,6.3);g.fill();}
  g.beginPath();g.arc(cx,cy,r*.62,0,6.3);g.fill();g.fillStyle='#173a86';g.beginPath();g.arc(cx,cy,r*.26,0,6.3);g.fill();};
 const lion=(cx,cy,s)=>{g.fillStyle='#e0b054';
  g.beginPath();g.ellipse(cx,cy-14*s,26*s,12.5*s,-.05,0,6.3);g.fill();
  g.beginPath();g.ellipse(cx-25*s,cy-22*s,10*s,9*s,0,0,6.3);g.fill();
  g.beginPath();g.ellipse(cx-20*s,cy-27*s,4.5*s,3.5*s,0,0,6.3);g.fill();
  for(const lx of [-19,-7,9,21])g.fillRect(cx+lx*s,cy-6*s,5*s,13*s);
  g.fillRect(cx+25*s,cy-30*s,3*s,12*s);
  g.fillRect(cx-34*s,cy-23*s,7*s,4*s);
 };
 for(const x of [51,153,255,357,459])rosette(x,34,21);
 for(const x of [51,153,255,357,459])rosette(x,478,21);
 g.fillStyle='#d9a441';g.fillRect(6,64,500,5);g.fillRect(6,443,500,5);g.fillRect(6,64,5,384);g.fillRect(501,64,5,384);
 for(const cy of [176,352])for(const cx of [103,255,407])lion(cx,cy,1.32);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
})();
const ishtarBase=ishtarTex||ishtar;
const ishtarMat=new T.MeshStandardMaterial({map:ishtarBase,roughness:.38,metalness:.06,envMapIntensity:.55});
// No arco (ExtrudeGeometry as UVs saem em unidades do mundo), repetir o painel
// viria um friso de leoes em fila, como no portao real; sem textura de arte, o
// arco usa o mesmo material dos torreoes.
const ishtarArchMat=ishtarTex?(()=>{const t=ishtarTex.clone();t.needsUpdate=true;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(.3,.3);return new T.MeshStandardMaterial({map:t,roughness:.38,metalness:.06,envMapIntensity:.55});})():ishtarMat;
const banner=solid(0x8c3232,.85),emberMat=new T.MeshStandardMaterial({color:0xffb35c,emissive:0xff7733,emissiveIntensity:1.5,roughness:.5});
 if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),d=g.createImageData(128,128);let n=137;
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){n=(Math.imul(n,1664525)+1013904223)>>>0;let f=.88+.12*(n/4294967296)+.05*Math.sin(x*.27)*Math.cos(y*.31);const i=(y*128+x)*4;d.data.set([Math.round(246*f),Math.round(239*f),Math.round(226*f),255],i);}
  g.putImageData(d,0,0);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(76,54);earth.map=t;earth.bumpMap=t;earth.bumpScale=.035;}
 const roads=mapped(floorTex,4,2,.94),pave=mapped(floorTex,2,2,.95),unit=new T.BoxGeometry(1,1,1),cy=new T.CylinderGeometry(1,1,1,12),batches=new Map(),dummy=new T.Object3D(),blocks=[],bakeBoxes=[],mapBuildings=[],trees=[],boats=[];
 const sectors=new Map(),sectorSize=48;
 function sector(x,z){const k=Math.floor(x/sectorSize)+':'+Math.floor(z/sectorSize);let s=sectors.get(k);if(!s){s=new T.Group();s.name='Quarteirão '+k;sectors.set(k,s);group.add(s);}return s;}
 const cells=new Map(),cellSize=12;
 function block(x,z,w,d){
  const c=[x-w/2,x+w/2,z-d/2,z+d/2];blocks.push(c);
  for(let ix=Math.floor((c[0]-.45)/cellSize);ix<=Math.floor((c[1]+.45)/cellSize);ix++)for(let iz=Math.floor((c[2]-.45)/cellSize);iz<=Math.floor((c[3]+.45)/cellSize);iz++){const key=ix+':'+iz;let a=cells.get(key);if(!a)cells.set(key,a=[]);a.push(c);}
 }
 function put(g,m,x,y,z,a,b,c,rx=0,ry=0,rz=0,cast=true,color=null){
  const s=Math.max(a,c)>75?group:sector(x,z),key=s.id+'|'+g.uuid+'|'+m.uuid+'|'+cast;let batch=batches.get(key);
  if(!batch)batches.set(key,batch={s,g,m,cast,matrices:[],colors:[],ao:[]});
  dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(a,b,c);dummy.updateMatrix();batch.matrices.push(dummy.matrix.clone());batch.colors.push(color);batch.ao.push({x,z,top:y+b/2});
  if(b>.2&&a*b*c>.02)bakeBoxes.push({x,z,hw:a/2,hd:c/2,top:y+b/2});
 }
 function box(x,y,z,w,h,d,m=adobe,collision=false,cast=true,color=null){put(unit,m,x,y,z,w,h,d,0,0,0,cast,color);if(collision)block(x,z,w,d);}
 function pole(x,y,z,r,h,m=wood){put(cy,m,x,y,z,r,h,r);}
 function pavement(x,z,w,d,mat=pave){box(x,mat===roads?.027:.012,z,w,.026,d,mat,false,false);}
 // Contiguous land, with a real open river gap and embankments below street level.
 function globalBox(x,y,z,w,h,d,material){const m=new T.Mesh(unit,material);m.position.set(x,y,z);m.scale.set(w,h,d);m.receiveShadow=true;group.add(m);}
 globalBox(0,-.19,-41,370,.38,266,earth);
 globalBox(0,-.19,155,370,.38,62,earth);
 for(const z of [91.6,124.4]){globalBox(0,-.82,z,365,1.62,.76,brick);globalBox(0,.05,z,365,.14,.8,stone);}
 // Large road network; main avenue wide enough for wagons, side streets much narrower.
 for(const x of XROADS){
  const w=x===0?13:7.2;
  for(let z=-170;z<86;z+=16)pavement(x,z+8,w,16.13,x===0?roads:pave);
  if(x===0)for(const s of [-1,1])for(let z=-160;z<78;z+=16){box(s*7.05,.05,z,1.0,.11,16,stone,false,false);}
 }
 for(const z of ZROADS)for(let x=-168;x<168;x+=16)pavement(x+8,z,16.08,z===76?8:7.1,pave);
 // Riverside street, promenades, quays and southern settlements.
 for(let x=-174;x<=174;x+=16){pavement(x,87,16.1,7.6,pave);pavement(x,132,16.1,7.6,pave);pavement(x,154,16.1,7,pave);}
 for(const x of XROADS)for(const z of [140,166,181])pavement(x,z,7.2,22,pave);
 for(const x of [0,-96])pavement(x,139,10,14,roads);
 // Buildings with roof terraces, parapets, beam ends, stepped entrances and inset
 // shadowed shutters. Shared PBR materials and sector instances keep this district light.
 const colors=[0xffffff,0xe7d4b4,0xc7aa84,0xf2e1c6,0xd7ba91].map(c=>new T.Color(c));
 function house(x,z,w,d,h,face=1,hero=false){
  const color=colors[Math.floor(rand()*colors.length)];
  if(hero&&(assets.adobe||assets.house)){
   const data=rand()>.5?(assets.adobe||assets.house):(assets.house||assets.adobe);
   placeModel(data,sector(x,z),{x,z,width:w,depth:d,height:h,rotation:face===1?0:Math.PI});
   block(x,z,w,d);mapBuildings.push({x,z,w,d});return;
  }
  box(x,h/2,z,w,h,d,adobe,true,true,color);
  box(x,h-.05,z,w+.22,.2,d+.22,plaster);
  for(const s of [-1,1]){box(x+s*(w/2-.12),h+.28,z,.26,.54,d+.13,brick);box(x,h+.28,z+s*(d/2-.12),w,.54,.26,brick);}
  const f=z+face*d/2,doorW=range(.88,1.25),dx=x+range(-w*.25,w*.25),dh=2.1;
  box(dx,dh/2,f+face*.027,doorW,dh,.085,dark);
  box(dx,dh/2,f+face*.085,doorW*.78,dh*.94,.12,wood);
  box(dx,dh+.11,f+face*.16,doorW+.5,.22,.45,plaster);
  box(dx,.10,f+face*.25,doorW+.32,.2,.58,stone);
  for(const k of [-1,1]){const wx=x+k*w*.32;
   if(Math.abs(wx-dx)>1.2){box(wx,h*.66,f+face*.045,.65,.65,.09,dark);for(let a=-1;a<=1;a++)box(wx+a*.18,h*.66,f+face*.109,.055,.65,.10,wood);}
  }
  for(let i=0;i<Math.floor(w/1.7);i++)box(x-w*.4+i*1.55,h-.44,f+face*.10,.18,.18,.56,wood);
  if(rand()>.72){const sw=w*.55,sd=d*.48,sh=range(1.4,2.4);box(x-.10,h+sh/2,z-face*d*.13,sw,sh,sd,brick,false,true,color);box(x-.10,h+sh+.08,z-face*d*.13,sw+.15,.16,sd+.14,plaster);}
  if(rand()>.79){const ww=Math.min(2.4,w*.3);box(dx,2.42,f+face*.77,ww,.10,1.55,cloth);for(const k of [-1,1])pole(dx+k*ww*.46,1.2,f+face*1.43,.05,2.4);}
  mapBuildings.push({x,z,w,d,door:{x:dx,z:f+face*.82}});
 }
 // Dense 6x5 block layout, reserving all specified parcels rather than putting
 // placeholder houses on required future building sites.
 for(let ix=0;ix<XROADS.length-1;ix++)for(let iz=0;iz<ZROADS.length-1;iz++){
  const cx=(XROADS[ix]+XROADS[ix+1])/2,cz=(ZROADS[iz]+ZROADS[iz+1])/2;
  if(LOTS.some(l=>Math.abs(l.x-cx)<1&&Math.abs(l.z-cz)<1))continue;
  const bw=36,bd=ZROADS[iz+1]-ZROADS[iz]-12,rows=bd>24?2:1;
  for(let r=0;r<rows;r++)for(let col=0;col<3;col++){
   const x=cx-12+col*12+range(-.36,.36),z=cz+(rows===2?(r===0?-9.5:9.5):0),w=range(9.3,10.9),d=Math.min(13.4,bd/rows-3);
   house(x,z,w,d,range(3.15,5.7),r===0?-1:1,Math.abs(cx)===24&&col===1&&r===1);
  }
  // Narrow alleys inside each residential block and modest enclosed courtyards.
  pavement(cx,cz,bw,1.7,sand);
  if(rows===2&&rand()>.3){box(cx,.11,cz,3.4,.22,3.4,stone,false,false);}
 }
 // The opposite bank contains its own streets and a more compact neighborhood.
 for(let ix=0;ix<XROADS.length-1;ix++){const cx=(XROADS[ix]+XROADS[ix+1])/2;
  for(let r=0;r<2;r++)for(let col=0;col<3;col++){const x=cx-12+col*12,z=145+r*24;house(x,z,range(8.8,11),range(10,13),range(2.9,4.9),r===0?-1:1,false);}
 }
 // City wall with an actual gap at each gate. Repeated battlements and projecting
 // towers mirror the reference without reconstructing an exact archaeological site.
 function wallHorizontal(z,from,to,h=6.8){
  if(to-from<.2)return;
  box((from+to)/2,h/2,z,to-from,h,1.55,brick,true);
  box((from+to)/2,h-.08,z,to-from+.1,.26,1.92,plaster);
  for(let x=from+.9;x<to-.4;x+=2.2)box(x,h+.38,z,1.05,.76,1.6,adobe);
  for(let x=from+6;x<to-3;x+=15){box(x,4.15,z,3.35,8.3,3.1,brick,true);box(x,8.21,z,3.62,.32,3.42,plaster);for(const s of [-1,1])box(x+s*1.05,8.65,z,.89,.65,3.35,adobe);}
 }
 function wallVertical(x,from,to){const h=6.8;box(x,h/2,(from+to)/2,1.55,h,to-from,brick,true);box(x,h-.08,(from+to)/2,1.92,.26,to-from,plaster);for(let z=from+1;z<to;z+=2.3)box(x,h+.38,z,1.6,.75,1.04,adobe);for(let z=from+6;z<to;z+=15){box(x,4.15,z,3.1,8.3,3.4,brick,true);box(x,8.22,z,3.45,.3,3.65,plaster);}}
 wallHorizontal(80,-162,-101);wallHorizontal(80,-91,-13.5);wallHorizontal(80,13.5,91);wallHorizontal(80,101,162);
 wallHorizontal(-164,-162,-5);wallHorizontal(-164,5,162);
 wallVertical(-162,-164,80);wallVertical(162,-164,80);
 // Arch geometry for secondary gates and ceremonial entrance facades.
 function arch(x,z,r,h,depth,m=brick,rotate=0){
  const shape=new T.Shape(),R=r+.8;shape.moveTo(-R,0);shape.lineTo(-R,h);shape.absarc(0,h,R,Math.PI,0,true);shape.lineTo(R,0);shape.lineTo(r,0);shape.lineTo(r,h);shape.absarc(0,h,r,0,Math.PI,false);shape.lineTo(-r,0);shape.closePath();
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:16});
  const mesh=new T.Mesh(geo,m);mesh.position.set(x,0,z);mesh.rotation.y=rotate;mesh.castShadow=mesh.receiveShadow=true;sector(x,z).add(mesh);
 }
 const gate=assets.gate;
 if(gate){placeModel(gate,sector(0,80),{x:0,z:80,...gateDimensions});
  const half=(gateDimensions.width-4.5)/2;block(-(half/2+2.25),80,half,gateDimensions.depth);block(half/2+2.25,80,half,gateDimensions.depth);
 }else{
  for(const s of [-1,1]){box(s*8.3,6.7,80,10.0,13.4,8,ishtarMat,true);for(const y of [1.2,4.1,8.6,13.15])box(s*8.3,y,84.06,10.2,.23,.25,gold);for(let i=-3;i<=3;i++)box(s*8.3+i*1.35,13.8,80,.72,.85,7.8,blue);}
  arch(0,76,3.25,5.8,8,ishtarArchMat);
  box(0,12.65,80,7.8,1.2,8,ishtarMat);
 }
 // Estandartes da Via Processional: astes com ponta de ouro e flanela vermelha
 // de portao em portao, e braseiros acesos na praça da entrada cerimonial.
 for(let z=-64;z<=72;z+=17)for(const s of [-1,1]){
  pole(s*10.6,2.1,z,.09,4.2,wood);
  box(s*10.6,4.4,z,.3,.36,.3,gold,false,true);
  box(s*10.6,3.1,z,.06,1.7,.66,banner,false,true);
 }
 for(const [bx,bz] of [[-5.4,73.6],[5.4,73.6],[-5.4,86.4],[5.4,86.4]]){
  pole(bx,.42,bz,.44,.84,gold);
  box(bx,.95,bz,.5,.24,.5,emberMat,false,true);
 }
 for(const x of [-96,96]){for(const s of [-1,1])box(x+s*3.9,4.4,80,2.8,8.8,3.5,brick,true);arch(x,78.2,2.45,4.0,3.6,brick);box(x,7.65,80,10,.55,3.8,plaster);}
 arch(0,-165,3.6,4.8,2,brick);box(0,8.6,-164,10,.65,2.5,plaster);
 // Stone bridges with arch-like openings under the deck, low parapets and
 // smooth ramps for Daniel. River is intentionally blocked away from bridges.
 for(const {x,w} of BRIDGES){
  box(x,.39,108,w,.54,32,stone,false);
  for(const [z,rx] of [[88,-Math.atan(.66/8)],[128,Math.atan(.66/8)]])put(unit,stone,x,.23,z,w,.24,8.05,rx,0,0,false);
  for(let z=94;z<124;z+=6.2){
   const shape=new T.Shape();const span=6.2,r=2.5,base=-2.1;shape.moveTo(-span/2,base);shape.lineTo(-span/2,.20);shape.lineTo(span/2,.20);shape.lineTo(span/2,base);shape.lineTo(r,base);shape.absellipse(0,base,r,1.88,0,Math.PI,false);shape.lineTo(-span/2,base);shape.closePath();
   // shape plane is Z/Y, extrusion spans bridge width.
   const g=new T.ExtrudeGeometry(shape,{depth:w-.5,bevelEnabled:false,curveSegments:16});
   const mesh=new T.Mesh(g,brick);mesh.rotation.y=Math.PI/2;mesh.position.set(x-w/2+.25,0,z);mesh.castShadow=mesh.receiveShadow=true;sector(x,z).add(mesh);
  }
  for(const side of [-1,1]){box(x+side*(w/2-.2),.91,108,.35,.56,32,stone,true);for(let z=94;z<124;z+=5.8)box(x+side*(w/2-.2),1.15,z,.55,.71,.55,stone);}
 }
 // Waterfront docks, mooring posts, small craft. Slow boats remain outside the
 // walking collision system.
 for(const side of [-1,1])for(let x=-145;x<150;x+=31){
  if(BRIDGES.some(b=>Math.abs(b.x-x)<12))continue;
  const z=side===1?92.8:123.2;box(x,-.28,z,6.5,.36,3.2,wood,false);
  for(const k of [-1,1])pole(x+k*2.7,.20,z,.11,1.03,wood);
 }
 // Rio vivo: normais de ondulacao rolando com o fluxo, deslocamento vertical
 // dos vertices, cintilancia do sol e espuma nas margens. Mesmo padrao de
 // injecao de shader do tanque do palacio (pool-water v613, ja validado na
 // GPU do jogador). Substitui o plano estatico de antes.
 const river=createRiverWater();group.add(river);
 function boat(x,z,rot,scale,drift=false){
  const root=new T.Group();root.position.set(x,-1.31,z);root.rotation.y=rot;root.scale.setScalar(scale);group.add(root);
  const pts=[],idx=[];for(let i=0;i<=12;i++){let v=i/12*2-1,w=.68*Math.sqrt(Math.max(0,1-v*v))+.025;for(const [a,b] of [[-w,.12],[-w*.58,-.28],[w*.58,-.28],[w,.12]])pts.push(v*2.45,b,a);if(i<12)for(let k=0;k<3;k++){let j=i*4+k;idx.push(j,j+4,j+5,j,j+5,j+1);}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();
  const hull=new T.Mesh(g,new T.MeshStandardMaterial({color:0x785031,roughness:.91,side:T.DoubleSide}));hull.castShadow=true;root.add(hull);
  const deck=new T.Mesh(new T.BoxGeometry(3.1,.1,.86),boatWood);deck.position.y=.09;root.add(deck);
  const mast=new T.Mesh(new T.CylinderGeometry(.035,.05,2.4,8),wood);mast.position.set(-.25,1.28,0);root.add(mast);
  const sail=new T.Mesh(new T.PlaneGeometry(1.95,1.50,8,8),new T.MeshStandardMaterial({color:0xd4bf94,roughness:1,side:T.DoubleSide}));const p=sail.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,.21*Math.sin((p.getX(i)/1.95+.5)*Math.PI)*Math.cos(p.getY(i)));sail.geometry.computeVertexNormals();sail.position.set(-.25,1.63,.06);root.add(sail);
  boats.push({root,x,z,rot,drift,phase:range(0,6.28)});
 }
 for(const [x,z,r,sc,d] of [[-60,109,.1,.83,true],[37,102,-.13,.9,true],[100,115,.07,.75,true],[-136,102,.15,.76,false],[145,116,2.7,1,false],[-29,120,.12,.65,false]])boat(x,z,r,sc,d);
 // Landmarks are city-side entrance silhouettes; the actual detailed areas are
 // preserved in their own coordinate spaces and entered via walk-through gates.
 function facade(lot){
  const x=lot.x,z=lot.z,s=Math.sign(x),entrance=lot.portal,within=x-s*9.5;
  pavement(x,z,lot.w,lot.d,pave);
  if(lot.kind==='palace'){
   for(const zz of [z-12,z+12]){box(within,4.7,zz,7.8,9.4,7.2,blue,true);for(const y of [1.0,3.1,8.6,9.45])box(within,y,zz,8.05,.24,7.45,gold);for(let i=-2;i<=2;i++)box(within,9.82,zz+i*1.4,7.85,.7,.76,blue);}
   box(x+s*5,4.3,z,21,8.6,32,adobe,true);
   box(within,5.6,z,2.2,1.1,16.5,blue);box(within,6.26,z,2.8,.22,16.8,gold);
   arch(within-s*.9,z,3.35,3.9,2,blue,Math.PI/2);
  }else if(lot.kind==='gardens'){
   for(let k=0;k<3;k++){const w=25-k*5,d=20-k*4,h=2.4+k*2.5;box(x+s*6,h/2,z,w,h,d,brick,true);box(x+s*6,h+.07,z,w+.35,.14,d+.32,green);for(const sz of [-1,1])for(let q=0;q<4-k;q++)trees.push([x+s*(4+k*1.1)+(q-1.5)*3.1,h+.15,z+sz*(d*.35),2.5+rand()*.9]);}
   arch(within-s*2,z,2.7,3.05,2,stone,Math.PI/2);
  }else{
   // Open market frontage with cloth awnings and a timber-framed portal.
   for(const zz of [z-11,z+11]){box(x,2.0,zz,17,4,8,adobe,true);for(let k=0;k<3;k++)pole(x-s*(5+k*3.1),1.5,zz-s*3.7,.07,3,wood);box(x,3.0,zz-s*3.7,14,.13,3.5,cloth);}
   box(x+s*8,2.1,z,8,4.2,30,brick,true);arch(within-s*2,z,2.8,3.2,2,blue,Math.PI/2);
  }
  // Broad entrance path is deliberately unblocked in front of the portal.
  pavement(s*10,z,9,7,roads);
 }
 for(const l of LOTS){
  if(l.kind!=='future'){facade(l);continue;}
  pavement(l.x,l.z,l.w,l.d,sand);
  // Unbuilt lots: low masonry boundary with entrances, no blocking geometry in
  // the central reserve; their coordinates are kept in CITY_LOTS for expansion.
  for(const s of [-1,1]){box(l.x+s*(l.w/2-.33),.47,l.z,.55,.94,l.d,brick,true);box(l.x+s*(l.w/2-.33),1.0,l.z,.72,.13,l.d,stone);}
  for(const s of [-1,1])for(const q of [-1,1]){const w=(l.w-7)/2;box(l.x+q*(w/2+3.5),.47,l.z+s*(l.d/2-.3),w,.94,.55,brick,true);}
  // Four corner planters make the reserved plots visually integrated.
  for(const s of [-1,1])for(const q of [-1,1]){box(l.x+s*(l.w/2-2),.20,l.z+q*(l.d/2-2),1.4,.4,1.4,stone,true);}
 }
 // A Fenda de Fogo na Praca do Povo: lago de magma rebaixado, borda de pedra
 // com colisao e passarela de basalto com guias -- ninguem nada em magma.
 // Mesma injecao de shader do rio e do tanque (padrao v613/lava v1).
 let lavaFX=null;
 {
  const lx=-72,lz=24,R=8.4;
  const pitFloor=new T.Mesh(new T.CircleGeometry(R+.2,40),new T.MeshStandardMaterial({color:0x15100c,roughness:.95}));
  pitFloor.rotation.x=-Math.PI/2;pitFloor.position.set(lx,-1.16,lz);pitFloor.receiveShadow=true;sector(lx,lz).add(pitFloor);
  const lava=createLavaFloor();
  const lake=new T.Mesh(new T.CircleGeometry(R-.15,40),lava.mat);
  lake.rotation.x=-Math.PI/2;lake.position.set(lx,-1.05,lz);sector(lx,lz).add(lake);
  const wall=new T.Mesh(new T.CylinderGeometry(R+.2,R+.2,1.34,40,1,true),new T.MeshStandardMaterial({color:0x1d1611,roughness:.92,side:T.BackSide}));
  wall.position.set(lx,-.5,lz);sector(lx,lz).add(wall);
  // Borda visual de pedra (sem colisao propria); a trancinha real e feita por
  // dois colisores de quadrante INVISIVEIS mais largos que o lago, que fecham
  // tudo fora da passarela -- inclusive as diagonais que um anel reto deixaria
  // escorrer. Corredor livre: |z| menor que ~1,0 no eixo da passarela.
  for(const s of [-1,1]){box(lx,.26,lz+s*7.8,14.4,.52,1.3,stone,false);box(lx,1.06,lz+s*7.8,14.9,.14,1.7,dark,false,false);}
  for(const s of [-1,1])for(const q of [-1,1]){box(lx+s*7.8,.26,lz+q*4.58,1.3,.52,6.44,stone,false);box(lx+s*7.8,1.06,lz+q*4.58,1.7,.14,6.94,dark,false,false);}
  for(const s of [-1,1])for(const q of [-1,1])box(lx+s*7.15,.30,lz+q*7.15,1.9,.60,1.9,stone,false);
  // Colisores invisiveis em escada colada no circulo do lago (validado por
  // varredura: zero vazamentos fora da passarela; a parede invisivel chega a
  // no maximo ~0,7m alem da borda e desaparece por r~9,6).
  for(const s of [-1,1])for(const [x0,x1,zt] of [[-8.4,-6.6,5.14],[-6.6,-4.9,6.76],[-4.9,-3.0,7.79],[-3.0,-1.4,8.22],[-1.4,1.4,8.34],[1.4,3.0,8.22],[3.0,4.9,7.79],[4.9,6.6,6.76],[6.6,8.4,5.14]])
   block(lx+(x0+x1)/2,lz+s*(1.36+zt)/2,x1-x0,zt-1.36);
  // Passarela de basalto (sem colisao, ao nivel da praca) com guias finas.
  for(let i=0;i<6;i++)box(lx-9.7+i*3.88,.07,lz,3.6,.14,2.3,i%2?stone:dark,false,false);
  box(lx,.18,lz-1.28,15.6,.36,.16,stone,true);box(lx,.18,lz+1.28,15.6,.36,.16,stone,true);
  // Luz do magma pulsante e brasas subindo.
  const lavaLight=new T.PointLight(0xff6a22,1.9,30,2);lavaLight.position.set(lx,1.6,lz);group.add(lavaLight);
  const embers=createEmbers();const emberPts=new T.Points(embers.geo,embers.mat);emberPts.position.set(lx,-.8,lz);group.add(emberPts);
  lavaFX={u:lava.uLavaTime,light:lavaLight,embers};
 }
 // O grande zigurate (Etemenanki) no recinto reservado: a silhueta que domina o
 // horizonte norte, como na capa do menu. Sete corpos em tijolo cru alternando
 // tom, espinha central de degraus na fachada sul e santuario de tijolo azul com
 // cornija de ouro no topo. Colisao so na base do pódio -- o recinto segue
 // visitavel e a escadaria e leitura de silhueta, rota de escalada fica para
 // um passe proprio com altura por tier em cityHeight.
 {
  const zx=24,zz=-120,base=30,plinth=2.7,step=2.35,shrink=2.4,faceZ=zz+base/2;
  const mudA=solid(0xc9a87c,.95),mudB=solid(0xb18d5f,.95);
  box(zx,plinth/2,zz,base+2.4,plinth,base+2.4,adobe,true,true);
  // flight de acesso ao pódio, rente ao muro sul do recinto sem atravessa-lo
  box(zx,plinth/2,zz+16.7,5.2,plinth,3.4,mudB,false,true);
  let ty=plinth,tw=base-6.6;
  for(let i=0;i<7;i++){
   const h=i===6?2.1:step,y=ty+h/2;
   box(zx,y,zz,tw,h,tw,i%2?mudB:mudA,false,true);
   box(zx,y,zz+tw/2+.55,5.2,h,1.1,i%2?mudA:mudB,false,true);
   ty+=h;tw-=shrink;
  }
  box(zx,ty+.95,zz,6.4,1.9,6.4,blue,false,true);
  box(zx,ty+2.0,zz,7.0,.26,7.0,gold,false,true);
  box(zx,ty+3.0,zz,3.4,1.7,3.4,blue,false,true);
  box(zx-1.15,ty+4.25,zz,.42,1.2,.42,gold,false,true);
  box(zx+1.15,ty+4.25,zz,.42,1.2,.42,gold,false,true);
  for(const s of [-1,1])for(const q of [-1,1]){pole(zx+s*15.4,1.5,zz+q*16.2,.26,3,stone);box(zx+s*15.4,3.15,zz+q*16.2,.62,.42,.62,gold,false,true);}
 }
 // Palm-lined main avenue, riverbanks and gardens. Original generated palm meshes
 // are reduced to near-road decoration rather than duplicating the entire skyline.
 for(let z=-144;z<76;z+=24)for(const s of [-1,1])trees.push([s*8.3,0,z+3,range(4.2,5.8)]);
 for(let x=-156;x<160;x+=22)for(const z of [87,134])if(!BRIDGES.some(b=>Math.abs(x-b.x)<10))trees.push([x,0,z,range(4.2,5.6)]);
 for(const [x,y,z,h] of trees){const root=createDatePalm(sector(x,z),x,z,h,Math.abs(Math.round(x+z))%3);root.position.y=y; if(y===0)block(x,z,.56,.56);}
 // Courtyard details along the widest avenue: small braziers without expensive
 // per-lamp dynamic lights; lamp glow is controlled by the existing day/night cycle.
 const lampMat=new T.MeshStandardMaterial({color:0xc2a36f,roughness:.75,emissive:0xe99545,emissiveIntensity:0});
 const lampGeo=new T.SphereGeometry(1,8,6);
 for(let z=-138;z<78;z+=18)for(const s of [-1,1]){const x=s*7.8;box(x,.18,z,.65,.36,.65,stone,true);pole(x,.8,z,.085,1.28,gold);pole(x,1.47,z,.24,.15,gold);put(lampGeo,lampMat,x,1.61,z,.085,.115,.085);}
 // Instantiate repeated static geometry by material and district, enabling
 // view-frustum culling and a bounded number of draw calls on mobile.
 // Iluminacao assada (a tecnica dos jogos Three.js sem engine, tipo The Floor
 // Is Lava): oclusao de ceu pre-computada uma vez no load. Cada caixa recebe um
 // fator de sombra pelas vizinhas mais altas e proximas; o chao recebe um splat
 // de cinza no mesmo calculo. Custo por frame: zero -- e cor, nao shader.
 const bakeGrid=new Map();
 for(const bb of bakeBoxes)for(let gx=Math.floor((bb.x-bb.hw)/8);gx<=Math.floor((bb.x+bb.hw)/8);gx++)for(let gz=Math.floor((bb.z-bb.hd)/8);gz<=Math.floor((bb.z+bb.hd)/8);gz++){const k=gx+':'+gz;let l=bakeGrid.get(k);if(!l)bakeGrid.set(k,l=[]);l.push(bb);}
 let queryStamp=0;
 function bakeOcc(px,pz,topY,radius=8.5){
  queryStamp++;let occ=0;
  const g0x=Math.floor((px-radius)/8),g1x=Math.floor((px+radius)/8),g0z=Math.floor((pz-radius)/8),g1z=Math.floor((pz+radius)/8);
  for(let gx=g0x;gx<=g1x;gx++)for(let gz=g0z;gz<=g1z;gz++){
   const l=bakeGrid.get(gx+':'+gz);if(!l)continue;
   for(const bb of l){
    if(bb.st===queryStamp)continue;bb.st=queryStamp;
    const hgt=bb.top-topY;if(hgt<=.15)continue;
    const dx=Math.max(0,Math.abs(px-bb.x)-bb.hw),dz=Math.max(0,Math.abs(pz-bb.z)-bb.hd);
    if(dx>=radius||dz>=radius)continue;
    const d=Math.hypot(dx,dz);if(d>=radius)continue;
    const side=Math.max(bb.hw,bb.hd);
    occ+=(hgt/(1.4+hgt))*(side/(1.8+side))*Math.pow(1-d/radius,1.5);
   }
  }
  return Math.min(1,occ*.42);
 }
 const bakeColor=new T.Color();
 for(const b of batches.values()){
  const inst=new T.InstancedMesh(b.g,b.m,b.matrices.length);inst.castShadow=b.cast;inst.receiveShadow=true;
  const skipAO=b.m.emissive&&b.m.emissiveIntensity>0;
  b.matrices.forEach((m,i)=>{
   inst.setMatrixAt(i,m);
   let c0=b.colors[i];
   if(!skipAO&&b.ao[i]){
    const shade=Math.max(.62,1-bakeOcc(b.ao[i].x,b.ao[i].z,b.ao[i].top));
    c0=c0?bakeColor.copy(c0).multiplyScalar(shade):bakeColor.setScalar(shade);
   }
   if(c0)inst.setColorAt(i,c0);
  });
  inst.instanceMatrix.needsUpdate=true;inst.computeBoundingSphere();b.s.add(inst);
 }
 {
  const S=384,cv=document.createElement('canvas');cv.width=cv.height=S;
  const bg=cv.getContext('2d'),img2=bg.createImageData(S,S),pd=img2.data;
  for(let ty=0;ty<S;ty++){
   const z=-174+(ty+.5)/S*358;
   for(let tx=0;tx<S;tx++){
    const x=-185+(tx+.5)/S*370,o=(ty*S+tx)*4;
    const v=(z>91.7&&z<124.3)?255:Math.max(168,255-bakeOcc(x,z,.3,8.5)*255*.78);
    pd[o]=pd[o+1]=pd[o+2]=v;pd[o+3]=255;
   }
  }
  bg.putImageData(img2,0,0);
  const splat=new T.Mesh(new T.PlaneGeometry(370,358),new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,blending:T.MultiplyBlending,depthWrite:false,toneMapped:false}));
  splat.rotation.x=-Math.PI/2;splat.position.set(0,.046,5);splat.renderOrder=1;group.add(splat);
 }
 function free(x,z){
  if(Math.abs(x)>176||z<-174||z>183)return false;
  if(z>91.7&&z<124.3&&!BRIDGES.some(b=>Math.abs(x-b.x)<b.w/2-.47))return false;
  const a=cells.get(Math.floor(x/cellSize)+':'+Math.floor(z/cellSize))||[];
  return !a.some(([minX,maxX,minZ,maxZ])=>x>minX-.30&&x<maxX+.30&&z>minZ-.30&&z<maxZ+.30);
 }
 const locations=[
  {x:0,z:86,r:4,title:'Portão de Ishtar',text:'O portão azul liga a ponte e a Via Processional.'},
  {x:0,z:115,r:5,title:'Ponte Real',text:'A grande ponte conecta as duas margens do Eufrates.'},
  ...LOTS.map(l=>({x:l.portal?.x??l.x,z:l.portal?.z??l.z,r:l.kind==='future'?5:3.1,title:l.name,text:l.text,portal:l.kind==='future'?null:l.kind}))
 ];
 const portals=locations.filter(l=>l.portal);
 function update(time,night,player,quality){
  river.userData.update(time,night,quality);
  for(const b of boats){b.root.position.y=-1.31+Math.sin(time*1.05+b.phase)*.035;b.root.rotation.z=Math.sin(time*.68+b.phase)*.012;if(b.drift)b.root.position.x=b.x+Math.sin(time*.035+b.phase)*5;}
  lampMat.emissiveIntensity=night*.95;
  if(lavaFX){
   lavaFX.u.value=time;
   lavaFX.light.intensity=(night>.5?2.5:1.9)+Math.sin(time*2.3)*.35+Math.sin(time*5.7)*.2;
   const p=lavaFX.embers.geo.attributes.position.array,b=lavaFX.embers.base,ph2=lavaFX.embers.ph;
   for(let i=0;i<lavaFX.embers.count;i++){
    p[i*3]=b[i][0]+Math.sin(time*.7+ph2[i])*.25;
    p[i*3+1]=((time*.55+ph2[i])%3.2);
    p[i*3+2]=b[i][1]+Math.cos(time*.6+ph2[i]*1.3)*.25;
   }
   lavaFX.embers.geo.attributes.position.needsUpdate=true;
  }
  const limit=quality==='low'?102:quality==='balanced'?150:220;
  for(const [key,s] of sectors){const [ix,iz]=key.split(':').map(Number);s.visible=Math.hypot((ix+.5)*sectorSize-player.x,(iz+.5)*sectorSize-player.z)<limit+sectorSize*.9;}
 }
 function drawMap(canvas,player,yaw,expanded=false){
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const left=-176,right=176,top=-174,bottom=184,pad=expanded?20:5,scale=Math.min((w-pad*2)/(right-left),(h-pad*2)/(bottom-top)),ox=(w-(right-left)*scale)/2,oz=(h-(bottom-top)*scale)/2;
  const px=x=>ox+(x-left)*scale,pz=z=>oz+(z-top)*scale;
  function rect(x,z,a,b,c){ctx.fillStyle=c;ctx.fillRect(px(x-a/2),pz(z-b/2),a*scale,b*scale);}
  ctx.fillStyle='#16251f';ctx.fillRect(0,0,w,h);rect(0,5,352,358,'#c7b18a');rect(0,108,352,32,'#577b83');
  for(const x of XROADS)rect(x,-41,x===0?13:7.2,250,'#f0deba');
  for(const z of ZROADS)rect(0,z,338,7,'#f0deba');
  rect(0,87,350,7,'#e7d5ae');rect(0,132,350,7,'#e7d5ae');rect(0,154,350,7,'#e7d5ae');
  for(const b of BRIDGES)rect(b.x,108,b.w,44,'#ead4a5');
  for(const b of mapBuildings)rect(b.x,b.z,b.w,b.d,'#987b56');
  ctx.strokeStyle='#705337';ctx.lineWidth=Math.max(1,2*scale);ctx.strokeRect(px(-162),pz(-164),324*scale,244*scale);
  for(const l of LOTS){const c=l.kind==='future'?'#b5a887':l.kind==='gardens'?'#5f8358':l.kind==='palace'?'#40688d':'#9a5b41';rect(l.x,l.z,l.w,l.d,c);
   if(expanded){ctx.fillStyle='#202b25';ctx.font='bold 10px system-ui';ctx.textAlign='center';const words=l.name.split(' '),lines=[];let line='';for(const word of words){if((line+' '+word).length>18&&line){lines.push(line);line=word;}else line=(line+' '+word).trim();}if(line)lines.push(line);lines.forEach((t,i)=>ctx.fillText(t,px(l.x),pz(l.z)+(i-(lines.length-1)/2)*11,Math.max(31,l.w*scale-2)));}}
  ctx.fillStyle='#24466a';rect(0,80,20,6,'#24466a');
  rect(24,-120,30,30,'#cdb488');rect(24,-120,23,23,'#dcc79b');rect(24,-120,15.6,15.6,'#ecdcb0');rect(24,-120,7.5,7.5,'#3e5a8c');
  ctx.fillStyle='#ffb041';ctx.beginPath();ctx.arc(px(-72),pz(24),Math.max(4,8.4*scale),0,6.3);ctx.fill();ctx.fillStyle='#8c2f0e';ctx.beginPath();ctx.arc(px(-72),pz(24),Math.max(2.5,5.4*scale),0,6.3);ctx.fill();
  if(expanded){ctx.fillStyle='#fff5d9';ctx.textAlign='center';ctx.font='bold 11px system-ui';ctx.fillText('E U F R A T E S',px(45),pz(108));}
  drawQuestMarkers(ctx,px,pz,expanded);ctx.save();ctx.translate(px(player.x),pz(player.z));ctx.rotate(-yaw);ctx.fillStyle='#fff9d4';ctx.strokeStyle='#152820';ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(4.5,5);ctx.lineTo(0,2);ctx.lineTo(-4.5,5);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
 }
 return {group,free,addObstacle:block,height:cityHeight,locations,portals,update,drawMap,spawn:new T.Vector3(0,0,144),buildings:mapBuildings,blocks,roads:{x:XROADS,z:ZROADS},lots:LOTS};
}
