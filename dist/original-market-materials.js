import * as T from './vendor/three.module.js';
const images={};
const load=url=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url});
function canvasTexture(canvas,color=true){const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;return t;}
function fromQuadrant(img,x,y,kind){const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,x*img.width/2+2,y*img.height/2+2,img.width/2-4,img.height/2-4,0,0,512,512);const pix=ctx.getImageData(0,0,512,512).data;const heights=new Float32Array(512*512);for(let i=0;i<heights.length;i++)heights[i]=(pix[i*4]*.24+pix[i*4+1]*.64+pix[i*4+2]*.12)/255;
 const normal=document.createElement('canvas'),rough=document.createElement('canvas');normal.width=normal.height=rough.width=rough.height=512;const nctx=normal.getContext('2d'),rctx=rough.getContext('2d'),n=nctx.createImageData(512,512),r=rctx.createImageData(512,512);
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){const i=y*512+x;const dx=(heights[y*512+(x+1)%512]-heights[y*512+(x+511)%512])*2.4,dy=(heights[((y+1)%512)*512+x]-heights[((y+511)%512)*512+x])*2.4,len=Math.hypot(dx,dy,1);n.data.set([128-dx/len*127,128+dy/len*127,128+127/len,255],i*4);const roughness=Math.max(0,Math.min(255,kind==='blue'?90+(1-heights[i])*55:180+(1-heights[i])*55));r.data.set([roughness,roughness,roughness,255],i*4)}
 nctx.putImageData(n,0,0);rctx.putImageData(r,0,0);const map=canvasTexture(c);map.userData.base=kind==='blue'?'#1b4490':kind==='cloth'?'#b39b75':'#b39065';
 return {map,normalMap:canvasTexture(normal,false),roughnessMap:canvasTexture(rough,false)};
}
export async function loadMaterials(){try{const img=await load('./assets/original-market/babylon-atlas.webp');for(const [name,x,y] of [['brick',0,0],['blue',1,0],['road',0,1],['cloth',1,1]])images[name]=fromQuadrant(img,x,y,name)}catch(e){console.warn('Texturas fotográficas indisponíveis',e)}}
export function materialMaps(kind){return images[kind]||{};}
export function applyMaps(m,kind){const maps=materialMaps(kind);if(maps.map){m.map=maps.map;m.normalMap=maps.normalMap;m.roughnessMap=maps.roughnessMap;m.bumpMap=null;m.normalScale=new T.Vector2(.65,.65);m.needsUpdate=true;}return m;}
