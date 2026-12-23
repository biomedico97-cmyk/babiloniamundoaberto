import * as THREE from './vendor/three.module.js';
import {vertexShader as forgeVertex,fragmentShader as forgeFragment} from './fire-shader.js?v=41';
let forgeTextures=null,forgeSteps=22;
export function setForgeQuality(q){forgeSteps=q==='high'?32:q==='low'?14:22;}
export async function prepareForgeFire(){
 try{
  const data=await Promise.all(['noise','curl'].map(async name=>{const r=await fetch('./assets/vfx/'+name+'.bin');if(!r.ok)throw Error(r.status);const b=await r.arrayBuffer();if(b.byteLength!==32**3*4)throw Error('Textura incompleta');const t=new THREE.Data3DTexture(new Uint8Array(b),32,32,32);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;return t;}));forgeTextures=data;
 }catch(e){console.warn('Fogo Forge: mantendo shader anterior',e);}
}
const forgeBox=new THREE.BoxGeometry(1.46,2.1,1.46);


// Local raymarched emission/absorption volume. Only pixels within the small
// torch bounding box execute the shader. No animated image or external service.
export const fireVertex=`
varying vec3 vWorld;
void main(){vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}
`;
export const fireFragment=`
uniform vec3 center,extent;
uniform float fireTime,ignition,seed;
varying vec3 vWorld;
float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return .66*noise(p)+.25*noise(p*2.03+7.9)+.09*noise(p*4.13+21.);}
vec2 field(vec3 p){
 float h=p.y+.5,t=fireTime;
 float rise=clamp(h,0.,1.);
 vec2 bend=vec2(sin(t*2.2+rise*5.4+seed),cos(t*1.7-rise*6.2+seed*1.4))*.12*rise;
 float n=fbm(p*vec3(8.,5.3,8.)+vec3(seed,-t*3.25,seed*.37));
 float n2=noise(p*vec3(14.,9.,14.)+vec3(seed*1.3,-t*5.8,0.));
 float radius=length(p.xz-bend);
 float width=(.34*pow(max(.002,1.-rise),.78)+.027)*(.84+.48*n);
 float turbulence=.10*(n-.48)+.045*(n2-.5);
 float envelope=smoothstep(-.06,.065,width-radius+turbulence)*smoothstep(-.015,.065,h)*(1.-smoothstep(.69,1.,h));
 float tongues=smoothstep(.20,.67,n+.13*(1.-rise));
 float density=envelope*(.45+.85*tongues);
 float hot=clamp((1.-radius/max(width,.03))*.68+(1.-rise)*.23+n*.19,0.,1.);
 return vec2(density,hot);
}
void main(){
 vec3 ro=(cameraPosition-center)/extent, hit=(vWorld-center)/extent;
 vec3 rd=normalize(hit-ro),safe=sign(rd+vec3(.000001))*max(abs(rd),vec3(.00001));
 vec3 a=(-.5-ro)/safe,b=(.5-ro)/safe;
 vec3 lo=min(a,b),hi=max(a,b);
 float t0=max(0.,max(lo.x,max(lo.y,lo.z))),t1=min(hi.x,min(hi.y,hi.z));
 if(t1<=t0||ignition<.008)discard;
 float ds=(t1-t0)/18.;vec4 acc=vec4(0.);
 for(int i=0;i<18;i++){
  vec3 p=ro+rd*(t0+(float(i)+.5)*ds);
  vec2 f=field(p);
  float h=clamp(p.y+.5,0.,1.);
  float alpha=1.-exp(-f.x*ds*9.2);
  vec3 c=mix(vec3(1.7,.065,.007),vec3(3.0,.64,.035),smoothstep(.13,.55,f.y));
  c=mix(c,vec3(4.5,2.25,.60),smoothstep(.53,.91,f.y));
  c=mix(c,vec3(4.2,3.2,1.52),smoothstep(.72,.98,f.y)*(1.-h));
  acc.rgb+=(1.-acc.a)*alpha*c;acc.a+=(1.-acc.a)*alpha;
  if(acc.a>.985)break;
 }
 if(acc.a<.008)discard;
 gl_FragColor=vec4(acc.rgb/max(acc.a,.001),acc.a*ignition);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
const sparkVertex=`
uniform float fireTime,ignition,seed;
attribute vec3 phase;
varying float vFade;
void main(){
 float age=fract(fireTime*(.34+phase.z*.22)+phase.x);
 float angle=phase.y*6.283+age*2.1+seed;
 vec3 p=vec3(cos(angle)*age*.34+sin(fireTime*1.8+phase.y*12.)*.04*age,
   .1+age*(.88+phase.z*.42),sin(angle)*age*.34);
 vec4 mv=modelViewMatrix*vec4(p,1.);
 vFade=ignition*smoothstep(0.,.12,age)*(1.-smoothstep(.35,1.,age))*(.4+.6*phase.z);
 gl_PointSize=clamp((.8+phase.z*1.7)*17./max(1.,-mv.z),1.,4.);
 gl_Position=projectionMatrix*mv;
}
`;
const sparkFragment=`
varying float vFade;
void main(){float r=length(gl_PointCoord-.5)*2.;float a=(1.-smoothstep(.03,1.,r))*vFade;
 if(a<.015)discard;gl_FragColor=vec4(2.6,.76,.075,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
const volumeGeo=new THREE.BoxGeometry(1,1,1);
const sparkGeo=new THREE.BufferGeometry();
{
 const n=12,pos=new Float32Array(n*3),phase=new Float32Array(n*3);
 for(let i=0;i<n;i++){phase[i*3]=(i*.618034)%1;phase[i*3+1]=(i*.381966+.22)%1;phase[i*3+2]=(i*.714286+.4)%1;}
 sparkGeo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 sparkGeo.setAttribute('phase',new THREE.BufferAttribute(phase,3));
}
export function createTorch(parent,x,baseY,z,{width=.65,height=.94,power=22,range=7,seed=0}={}){
 const group=new THREE.Group();group.name='Fogo volumétrico';group.position.set(x,baseY,z);parent.add(group);group.visible=false;
 const common={fireTime:{value:0},ignition:{value:0},seed:{value:seed}};
 const center=new THREE.Vector3(x,baseY+height*.5,z),extent=new THREE.Vector3(width,height,width);
 const mat=new THREE.ShaderMaterial({uniforms:{...common,center:{value:center},extent:{value:extent}},vertexShader:fireVertex,fragmentShader:fireFragment,transparent:true,depthWrite:false,side:THREE.FrontSide});
 const fu=forgeTextures?{camLocal:{value:new THREE.Vector3()},boxHalf:{value:new THREE.Vector3(.73,1.05,.73)},uNoise:{value:forgeTextures[0]},uCurl:{value:forgeTextures[1]},uTime:common.fireTime,uPower:common.ignition,uWind:{value:0},uSmoke:{value:.55},uSeed:common.seed,uSteps:{value:forgeSteps}}:null;
 const fm=fu?new THREE.ShaderMaterial({vertexShader:forgeVertex,fragmentShader:forgeFragment,uniforms:fu,transparent:true,depthWrite:false,side:THREE.FrontSide}):mat;
 const flame=new THREE.Mesh(fu?forgeBox:volumeGeo,fm);flame.position.y=height*.5;
 if(fu){flame.scale.set(width/1.46,height/2.1,width/1.46);flame.onBeforeRender=(r,s,c)=>{fu.camLocal.value.setFromMatrixPosition(c.matrixWorld);flame.worldToLocal(fu.camLocal.value);fu.uSteps.value=forgeSteps;};}
 else flame.scale.copy(extent);
 flame.renderOrder=3;group.add(flame);
 const spark=new THREE.Points(sparkGeo,new THREE.ShaderMaterial({uniforms:common,vertexShader:sparkVertex,fragmentShader:sparkFragment,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
 spark.position.y=height*.31;spark.scale.setScalar(height);spark.frustumCulled=false;spark.renderOrder=4;group.add(spark);
 const light=new THREE.PointLight(0xff9a40,0,range,2);light.position.y=height*.50;group.add(light);
 const hot=new THREE.Color(0xffb668),cool=new THREE.Color(0xff7726);
 function update(t,amount){
  const on=THREE.MathUtils.clamp(amount,0,1);group.visible=on>.012;common.fireTime.value=t;common.ignition.value=on;
  const flicker=.86+.12*Math.sin(t*13.7+seed*2.1)+.075*Math.sin(t*24.2+seed)+.045*Math.sin(t*8.3+seed*4.5);
  light.intensity=power*flicker*on;light.color.copy(cool).lerp(hot,.54+.24*Math.sin(t*9.8+seed));
  light.position.x=.045*Math.sin(t*7.2+seed);light.position.z=.04*Math.cos(t*5.9+seed);
 }
 return {group,flame,spark,light,update};
}
