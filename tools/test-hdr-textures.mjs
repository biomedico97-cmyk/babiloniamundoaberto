import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';

// Céu falso sem navegador: drawImage é no-op e getImageData devolve um gradiente
// conhecido, com o zênite na primeira linha — como bake_sky.py escreve os panoramas.
// Assim dá para checar a orientação e o alcance da sonda HDR fora do WebGL.
const W=512,H=256,data=new Uint8ClampedArray(W*H*4);
for(let y=0;y<H;y++){
 const t=y/(H-1),val=y<H/2?Math.round(255*(1-t*.62)):Math.max(14,Math.round(96-140*(t-.5)));
 for(let x=0;x<W;x++){const i=(y*W+x)*4;data[i]=data[i+1]=data[i+2]=val;data[i+3]=255;}
}
globalThis.self=globalThis;
globalThis.document={createElement:()=>({width:W,height:H,getContext:()=>({drawImage(){},getImageData:()=>({data,width:W,height:H})})})};
const {radianceSky,SKY_LIGHT_DIR}=await import('../dist/aaa-render.js');

function probe(night){return radianceSky({width:W,height:H},night).image.data;}
function report(a){
 let best=-1,bi=0,up=0,down=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const p=y*W+x,i=p*4,l=.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
  if(l>best){best=l;bi=p;}
  const elev=((y+.5)/H-.5)*Math.PI;                 // v do DataTexture: linha 0 é v=0
  up+=l*Math.max(Math.sin(elev),0);down+=l*Math.max(-Math.sin(elev),0);
 }
 const x=bi%W,y=(bi/W)|0,elev=((y+.5)/H-.5)*Math.PI,az=((x+.5)/W-.5)*2*Math.PI;
 const d=[Math.cos(elev)*Math.cos(az),Math.sin(elev),Math.cos(elev)*Math.sin(az)];
 const n=Math.hypot(...SKY_LIGHT_DIR);
 return {peak:best,dot:(d[0]*SKY_LIGHT_DIR[0]+d[1]*SKY_LIGHT_DIR[1]+d[2]*SKY_LIGHT_DIR[2])/n,up:up/(W*H),down:down/(W*H)};
}

const day=report(probe(false)),night=report(probe(true));
// 1. Orientação: sem o flip das linhas, o zênite caía em v=0 e a luz vinha do chão.
assert.ok(day.up>day.down*2,'a sonda deve iluminar mais de cima do que de baixo');
assert.ok(night.up>night.down*2,'o mesmo vale à noite');
// 2. Alcance: o teto antigo era 4.0, o ACES e o joelho do bloom em 1.1 nunca abriam.
assert.ok(day.peak>20,`disco solar fraco demais: ${day.peak}`);
assert.ok(day.peak<120,`disco solar forte demais: ${day.peak}`);
assert.ok(night.peak>2&&night.peak<day.peak,'a lua deve existir e ser mais fraca que o sol');
// 3. O pico precisa ficar na direção em que o panorama foi assado e o sol aponta.
assert.ok(day.dot>.99,`pico fora da direção da luz: cos=${day.dot.toFixed(3)}`);
assert.ok(night.dot>.99,`pico lunar fora da direção: cos=${night.dot.toFixed(3)}`);
// 4. Filtros: DataTexture vem com Nearest e capturaria a sonda em blocos de 512 px.
const tex=radianceSky({width:W,height:H},false);
assert.equal(tex.minFilter,T.LinearFilter);assert.equal(tex.magFilter,T.LinearFilter);
assert.equal(tex.colorSpace,T.LinearSRGBColorSpace);assert.equal(tex.mapping,T.EquirectangularReflectionMapping);

const engine=readFileSync('dist/engine.js','utf8');
assert.ok(!/getMaxAnisotropy\(\),4\)/.test(engine),'o cap de anisotropia 4 não pode voltar nos carregadores de material');
assert.match(engine,/normalMap\.anisotropy=texAniso/);
assert.match(engine,/scene\.environmentIntensity=indoor\?/,'a intensidade externa recalibrada não pode valer para o salão');
assert.match(engine,/applyDithering\(scene\)/);
assert.match(engine,/aaa-render\.js\?v=616/);

// 5. Os mapas do palácio saírem achatados foi o defeito que motivou o re-bake.
const m=JSON.parse(readFileSync('dist/assets/royal-pbr/measure.json','utf8'));
for(const name of ['royal-gold','royal-bronze','royal-marble']){
 const s=m[name];
 assert.deepEqual(s.size,[2048,2048],`${name} normal deve ser 2048`);
 assert.deepEqual(s.ormSize,[1024,1024],`${name} ORM deve ser 1024`);
 assert.ok(s.normalUniqueR>=60,`${name}: normal com ${s.normalUniqueR} valores únicos é degenerado`);
 assert.ok(s.angleMean>=3&&s.angleMean<=20,`${name}: ângulo médio ${s.angleMean}° fora da faixa de acabamento`);
 assert.ok(s.angleMax<=60,`${name}: ângulo máximo ${s.angleMax}° vai serrar na silhueta`);
 assert.ok(s.aoStd>=10,`${name}: AO sem variação (${s.aoStd}) não afeta aoMapIntensity`);
 assert.ok(s.roughStd>=10,`${name}: roughness sem quebra (${s.roughStd}) não lê como material`);
}
assert.equal(m['royal-marble'].metalMean,0,'mármore não é metal');
assert.ok(m['royal-gold'].metalMean>200,'ouro precisa de metalidade no canal B do ORM');
console.log(`HDR: sonda dia pico ${day.peak.toFixed(1)} (antes 4.0), cima/baixo ${(day.up/day.down).toFixed(2)}× (antes 0.30), lua ${night.peak.toFixed(1)}, ângulo do pico ${(Math.acos(day.dot)*180/Math.PI).toFixed(2)}°; três mapas reais medidos em measure.json OK`);

// --- normalFromHeight: a força não pode depender do tamanho do canvas ---------------
// O campo abaixo tem quatro ondas por UV em qualquer largura, então a inclinação real é a
// mesma; com o escalonamento antigo por texel o mapa de 1024 saía com metade do relevo.
function heightField(w,h){const d=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=4*(y*w+x),val=128+127*Math.sin(8*Math.PI*x/w);d[i]=d[i+1]=d[i+2]=val;d[i+3]=255;}return d;}
let captured=null;
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({
 drawImage(){},getImageData:(x,y,w,h)=>({data:heightField(w,h),width:w,height:h}),
 createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
 putImageData(img){captured=img;},
})})};
const {normalFromHeight}=await import('../dist/aaa-render.js?v=616');
function fakeCanvas(w){return {width:w,height:w,getContext:()=>({getImageData:(x,y,ww,hh)=>({data:heightField(ww,hh),width:ww,height:hh})})};}
function tilt(w){captured=null;normalFromHeight(fakeCanvas(w));const d=captured.data;let s=0;for(let i=0;i<d.length;i+=4)s+=Math.atan(Math.hypot((d[i]-128)/127,(d[i+1]-128)/127));return 180/Math.PI*s/(d.length/4);}
const t512=tilt(512),t1024=tilt(1024);
assert.ok(t512>0,'normalFromHeight não produziu inclinação');
assert.ok(Math.abs(t1024-t512)/t512<.05,`relevo depende da resolução: 512 → ${t512.toFixed(2)}°, 1024 → ${t1024.toFixed(2)}°`);

// --- normal do latão, derivada dos próprios mapas do conjunto ------------------------
const brass=JSON.parse(readFileSync('dist/assets/brass-pbr/measure.json','utf8')).brassNormal;
assert.deepEqual(brass.size,[768,768],'o normal do latão deve casar com a resolução do conjunto');
assert.ok(brass.normalUniqueR>=60,`latão: ${brass.normalUniqueR} valores únicos, o achatado tinha 4`);
assert.ok(brass.angleMean>=5&&brass.angleMean<=14,`latão: ângulo médio ${brass.angleMean}° fora da faixa`);
assert.ok(brass.angleMax<=45,`latão: máximo ${brass.angleMax}° vai serrar na silhueta`);
assert.ok(brass.bytes<3e6,'latão: mapa maior que 3 MB não cabe no carregamento do jogo');

// --- sonda do salão ------------------------------------------------------------------
assert.match(engine,/function probePalace\(\)/);
assert.match(engine,/hallLighting=pmrem\.fromCubemap\(cube\.texture\)/);
assert.match(engine,/hallLighting\|\|roomLighting/,'RoomEnvironment tem de continuar como recuperação');
assert.ok(!/roomEnv\.dispose\(\);pmrem\.dispose\(\);/.test(engine),'o PMREMGenerator precisa viver até a sonda');
assert.match(engine,/new THREE\.WebGLCubeRenderTarget\(128/);
assert.match(engine,/applyDithering\(scene\);\nprobePalace\(\);/,'a sonda precisa vir depois da varredura de dithering');
console.log(`normalFromHeight 512 → ${t512.toFixed(2)}°, 1024 → ${t1024.toFixed(2)}°; latão ${brass.angleMean}° / ${brass.normalUniqueR} únicos; sonda do salão com recuperação OK`);
