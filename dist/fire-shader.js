import {forgeFunctions} from './forge-glsl.js?v=2';
export const vertexShader=`
varying vec3 localPos;
void main(){localPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
`;
export const fragmentShader=`
varying vec3 localPos;
uniform vec3 camLocal,boxHalf;
uniform highp sampler3D uNoise,uCurl;
uniform float uTime,uPower,uWind,uSmoke,uSeed;
uniform int uSteps;
float sq(float x){return x*x;}
float forgeSaturate(float x){return clamp(x,0.,1.);}
${forgeFunctions}
vec2 hitBox(vec3 ro,vec3 rd,vec3 halfBox){
 vec3 inv=1./(sign(rd)*max(abs(rd),vec3(1e-5))+vec3(equal(rd,vec3(0.)))*1e-5);
 vec3 a=(-halfBox-ro)*inv,b=(halfBox-ro)*inv;
 vec3 lo=min(a,b),hi=max(a,b);
 return vec2(max(lo.x,max(lo.y,lo.z)),min(hi.x,min(hi.y,hi.z)));
}
void main(){
 vec3 rd=normalize(localPos-camLocal);
 vec2 h=hitBox(camLocal,rd,boxHalf);
 float start=max(0.,h.x),end=h.y;
 if(end<=start||uPower<.015)discard;
 float ds=(end-start)/float(uSteps);
 float jitter=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 L=vec3(0.);float Tr=1.;
 for(int i=0;i<48;i++){
  if(i>=uSteps||Tr<.02)break;
  vec3 p=camLocal+rd*(start+(float(i)+jitter)*ds);
  // Unit volume, bottom at y=0, rising heat field and turbulent tapered envelope.
  vec3 q=vec3(p.x/boxHalf.x,p.y/boxHalf.y*.5+.5,p.z/boxHalf.z);
  float y=q.y;
  float t=uTime+uSeed;
  float flameHeight=.63+ .075*sin(t*3.3)+.035*sin(t*6.7);
  float fy=y/max(.25,flameHeight*(.72+.28*uPower));
  vec2 drift=vec2(uWind*.55*pow(max(y,0.),1.45),.06*sin(t*1.2+y*8.));
  vec3 nn=texture(uCurl,vec3(q.x*.24,y*.62-t*.17,q.z*.24)+uSeed*.11).xyz-.5;
  vec2 off=q.xz-drift+nn.xz*(.15+.32*y);
  float radius=mix(.68,.065,clamp(fy,0.,1.));
  float noise=texture(uNoise,vec3(off.x*.54,y*1.28-t*.49,off.y*.54)+.19).b;
  float core=1.-smoothstep(radius*.26,radius*.98+.13,length(off)+(noise-.5)*.21);
  float heat=core*smoothstep(0.,.04,y)*(1.-smoothstep(.72,1.07,fy))*(.62+.58*noise);
  // Original VFX Forge luminous flame sheet function and black-body color.
  vec2 layer=fxFlame(vec3(off.x*.5,y*1.65,off.y*.5),heat*1.55,t*.72,.047,1.45);
  float flame=heat*layer.x*(1.-smoothstep(.5,.96,fy)*.22);
  float sigmaFire=flame*12.0*uPower;
  float kelvin=mix(1050.,2600.,clamp(layer.y*.76+heat*.35,0.,1.));
  vec3 radiance=blackbodyColor(kelvin)*(1.6+4.5*heat*layer.y)*uPower;
  // A softer, widening plume, advected upward; no simulation of real-world combustion.
  float sy=smoothstep(.35,.65,y)*(1.-smoothstep(.79,1.,y));
  vec2 smokeOff=q.xz-drift*1.5+nn.xz*.65;
  float plume=1.-smoothstep(.14+.18*y,.35+.55*y,length(smokeOff));
  float sn=texture(uNoise,vec3(smokeOff.x*.44,y*.8-t*.16,smokeOff.y*.44)+.56).r;
  float smoke=sy*plume*smoothstep(.2,.79,sn)*uSmoke*uPower;
  float sigmaSmoke=smoke*1.5;
  float sig=sigmaFire+sigmaSmoke;
  if(sig>.0001){
   vec3 source=(radiance*sigmaFire+vec3(.11,.095,.084)*sigmaSmoke)/sig;
   float a=1.-exp(-sig*ds);
   L+=Tr*a*source;
   Tr*=1.-a;
  }
 }
 float a=1.-Tr;if(a<.008)discard;
 gl_FragColor=vec4(L/max(a,.0001),a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
