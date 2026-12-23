import * as T from './vendor/three.module.js';
// Original date palm mesh. Crown leaves are individual curved lanceolate
// leaflets with a central ridge, not broad polygon sheets. No outside assets.
const barkMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.96});
const foliageMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.57,metalness:0});
const stemMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78});
const cache=new Map();
function makeBuilder(){
 const p=[],c=[],uv=[],i=[];
 return {p,c,uv,i,vertex(v,col,u=0,w=0){const at=p.length/3;p.push(...v);c.push(col.r,col.g,col.b);uv.push(u,w);return at;},
  tri(a,b,d){i.push(a,b,d)},quad(a,b,d,e){i.push(a,b,d,a,d,e)},
  geometry(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(i);g.computeVertexNormals();g.computeBoundingSphere();return g;}};
}
function rng(seed){let n=seed>>>0;return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);}
function makePalm(variant){
 const rnd=rng(381+variant*53),trunk=makeBuilder(),frond=makeBuilder(),stems=makeBuilder();
 const bend=variant===1?-.34:variant===2?.40:.23,center=t=>[bend*(Math.sin(t*1.9)**2),t*6,.11*Math.sin(t*Math.PI)];
 const bark=new T.Color('#98744e'),barkDark=new T.Color('#503d2a'),barkLight=new T.Color('#c5a580');
 const rings=96,sides=16;
 // Vertical taper with irregular scars left by the old fronds.
 for(let k=0;k<=rings;k++){
  const t=k/rings,base=.21-.065*t+.045*Math.pow(1-t,16)+.05*Math.pow(t,16),cc=center(t);
  for(let j=0;j<=sides;j++){const a=j/sides*Math.PI*2,offset=Math.sin(a*8+k*.48)*.013;
   const ridges=(k%3===0?.026:k%3===1?-.012:.005)+offset;
   const radius=base+ridges,co=(k%3===1?barkDark:bark).clone().lerp(barkLight,rnd()*.30).multiplyScalar(.82+rnd()*.27);
   trunk.vertex([cc[0]+Math.cos(a)*radius,cc[1]+Math.sin(a*4+k*.53)*.023,cc[2]+Math.sin(a)*radius],co,j/sides,t);
   if(k<rings&&j<sides){const a0=k*(sides+1)+j;trunk.quad(a0,a0+sides+1,a0+sides+2,a0+1);}
  }
 }
 const top=center(1),gold=new T.Color('#b7a36b'),green=new T.Color('#486d28'),lime=new T.Color('#789540'),olive=new T.Color('#304924'),dry=new T.Color('#8e8250');
 // Spiralling canopy: younger ascending fronds above older hanging fronds.
 for(let j=0;j<20;j++){
  const layer=j<8?0:j<15?1:2,angle=j*2.399963+rnd()*.20,len=(layer===2?2.35:3.6)+rnd()*.66,
   rise=[-.72,.36,1.7][layer]+(rnd()-.5)*.44,arch=[1.16,1.24,.62][layer];
  const dir=new T.Vector3(Math.cos(angle),0,Math.sin(angle)),side=new T.Vector3(-dir.z,0,dir.x);
  const c=t=>new T.Vector3(...top).addScaledVector(dir,len*t).add(new T.Vector3(0,arch*Math.sin(Math.PI*t)+rise*t-.18*t*t,0));
  const spineColor=gold.clone().lerp(green,.42+rnd()*.25);
  let prev;
  for(let k=0;k<=24;k++){const t=k/24,v=c(t),w=.029*(1-t)+.009;const a=stems.vertex(v.clone().addScaledVector(side,w).toArray(),spineColor),b=stems.vertex(v.clone().addScaledVector(side,-w).toArray(),spineColor),e=stems.vertex(v.clone().add(new T.Vector3(0,w,0)).toArray(),spineColor);
   if(prev){stems.quad(prev[0],a,e,prev[2]);stems.quad(prev[2],e,b,prev[1]);stems.quad(prev[1],b,a,prev[0]);}prev=[a,b,e];}
  const num=19;
  for(let k=0;k<num;k++)for(const s of [-1,1]){
   const t=.11+.86*(k+(s===1?.35:0))/num,base=c(t),spread=(.25+.81*Math.pow(Math.sin(Math.PI*t),.72))*(.85+rnd()*.3)*(layer===2?.8:1);
   const forward=.42+spread*.38,drop=layer===0?.60+spread*.29:.32+spread*.25;
   const tip=base.clone().addScaledVector(side,s*spread).addScaledVector(dir,forward).add(new T.Vector3(0,-drop,0));
   const mid=base.clone().lerp(tip,.49).add(new T.Vector3(0,.105+.04*rnd(),0));
   const width=(.055+.034*rnd())*Math.sin(Math.PI*t)*.85+.015;
   const along=tip.clone().sub(base),cross=new T.Vector3(-along.z,0,along.x).normalize();
   const color=green.clone().lerp(layer===0?olive:lime,rnd()*.61);
   const root=frond.vertex(base.toArray(),color.clone().lerp(olive,.45));
   const ridge=frond.vertex(mid.toArray(),color.clone().lerp(lime,.20));
   const left=frond.vertex(mid.clone().addScaledVector(cross,width).add(new T.Vector3(0,-.025,0)).toArray(),color.clone().multiplyScalar(.79));
   const right=frond.vertex(mid.clone().addScaledVector(cross,-width).add(new T.Vector3(0,-.018,0)).toArray(),color.clone().multiplyScalar(.91));
   const end=frond.vertex(tip.toArray(),color.clone().lerp(k>15?dry:green,k>15?.24:.09));
   frond.tri(root,left,ridge);frond.tri(root,ridge,right);frond.tri(left,end,ridge);frond.tri(ridge,end,right);
  }
 }
 return [trunk.geometry(),frond.geometry(),stems.geometry()];
}
export function createDatePalm(parent,x,z,h,variant=0){
 variant=((variant%3)+3)%3;if(!cache.has(variant))cache.set(variant,makePalm(variant));
 const root=new T.Group();root.name='Tamareira — folíolos individuais';root.position.set(x,0,z);root.rotation.y=variant*.81+x*.17+z*.05;root.scale.set(h/6,h/6,h/6);
 cache.get(variant).forEach((g,i)=>{const mesh=new T.Mesh(g,[barkMat,foliageMat,stemMat][i]);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);});
 parent.add(root);return root;
}
