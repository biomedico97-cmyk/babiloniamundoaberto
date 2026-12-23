import * as THREE from './vendor/three.module.js';
import {POOL} from './pool-motion.js';

// Shared pattern: trace a refracted light ray back to its entry point on the
// moving water surface. Use the same field for the volume and tiled basin.
export const poolLightGLSL=`
const vec3 poolMin=vec3(-3.30,-2.32,-8.50);
const vec3 poolMax=vec3(3.30,.18,10.50);
vec3 poolRayDirection(vec3 towardLight){
 return normalize(refract(-normalize(towardLight),vec3(0.,1.,0.),.7519));
}
float poolAperture(vec2 p){
 vec2 e=min(p-vec2(-3.30,-8.50),vec2(3.30,10.50)-p);
 return smoothstep(0.,.19,min(e.x,e.y));
}
vec2 poolEntry(vec3 p,vec3 ray){
 float depth=max(0.,.18-p.y);
 return p.xz-ray.xz*(depth/max(.08,-ray.y));
}
float poolFocus(vec2 p,float t){
 // Slow overlapping waves rather than high-contrast patterned bands.
 vec2 q=p*2.35;
 q+=vec2(sin(q.y*.49+t*.22),cos(q.x*.43-t*.19))*.48;
 float a=sin(q.x+sin(q.y*.83+t*.26)*.76+t*.14);
 float b=sin(q.y*.89+cos(q.x*.74-t*.20)*.81-t*.17);
 float ridges=pow(1.-smoothstep(.025,.53,abs(a*b)),1.65);
 float broad=.5+.5*cos(p.x*1.21+p.y*.88+sin(p.y*.78-t*.24)*.65+t*.27);
 return .67*ridges+.18*broad;
}
vec2 poolInterval(vec3 origin,vec3 dir,float maxDist){
 vec3 safeDir=mix(vec3(-1.),vec3(1.),step(vec3(0.),dir))*max(abs(dir),vec3(.000001));
 vec3 a=(poolMin-origin)/safeDir,b=(poolMax-origin)/safeDir;
 vec3 lo=min(a,b),hi=max(a,b);
 return vec2(max(0.,max(lo.x,max(lo.y,lo.z))),min(maxDist,min(hi.x,min(hi.y,hi.z))));
}
`;

export function createPoolWater(lighting,skyDay,skyNight){
 const uniforms={skyDay:{value:skyDay},skyNight:{value:skyNight},time:{value:0},night:{value:0},lightDirection:lighting.direction,lightColor:lighting.color,lightPower:lighting.power,rippleEvents:{value:Array.from({length:4},()=>new THREE.Vector4(0,0,-20,0))}};
 const water=new THREE.Mesh(new THREE.PlaneGeometry(6.6,19),new THREE.ShaderMaterial({
  uniforms,transparent:true,side:THREE.DoubleSide,forceSinglePass:true,depthWrite:false,depthTest:true,
  vertexShader:`varying vec2 poolUV; varying vec3 poolWorld;
  void main(){poolUV=uv;poolWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
 uniform sampler2D skyDay,skyNight;
 uniform float time,night,lightPower;uniform vec3 lightDirection,lightColor;
 uniform vec4 rippleEvents[4];varying vec2 poolUV;varying vec3 poolWorld;
 vec2 waves(vec2 p){
  return vec2(sin(dot(p,vec2(4.1,2.2))+time*.54)*.023+sin(dot(p,vec2(-8.7,5.9))-time*.80)*.010+sin(p.y*17.+time*.96)*.004,
  cos(dot(p,vec2(2.5,-4.8))+time*.62)*.019+cos(dot(p,vec2(10.8,3.5))-time*.72)*.009+cos(p.x*19.-time*.97)*.003);
 }
 void main(){
 vec2 local=(poolUV-.5)*vec2(6.6,19.);vec2 slope=waves(local);slope+=.0035*vec2(sin(local.x*23.1+local.y*15.3-time*1.4),cos(local.y*28.2-local.x*12.2+time*1.7));float rings=0.;
 for(int i=0;i<4;i++){
  vec4 e=rippleEvents[i];float age=time-e.z;vec2 d=local-e.xy;float r=length(d);
  float front=r-age*1.45;
  float wave=cos(front*15.)*exp(-abs(front)*3.0)*exp(-max(age,0.)*1.5)*e.w*step(0.,age)*step(age,3.);
  rings+=wave;slope+=normalize(d+vec2(.0001))*wave*.045;
 }
 vec3 N=normalize(vec3(slope.x,1.,-slope.y));vec3 V=normalize(cameraPosition-poolWorld);
 float grazing=pow(1.-clamp(abs(dot(V,N)),0.,1.),5.);
 vec3 R=reflect(-V,N);
 vec2 skyUV=vec2(atan(R.z,R.x)*.159154943+.5,asin(clamp(R.y,-1.,1.))*.318309886+.5);
 vec3 reflected=mix(texture2D(skyDay,skyUV).rgb,texture2D(skyNight,skyUV).rgb,night);
 float fresnel=.0204+.9796*grazing; // Schlick-style grazing response
 // Panoramic sky reflection with Schlick Fresnel; no local geometry reflection.
 float rip=sin(dot(local,vec2(9.1,6.7))+time*1.75+sin(local.y*3.1-time)*1.4);
 float shimmer=pow(.5+.5*rip,9.)*.009;
 float glint=pow(max(0.,dot(normalize(lightDirection+V),N)),75.)*.085;
 float alpha=.075+grazing*.11+max(0.,rings)*.015;
 vec3 tint=mix(vec3(.060,.175,.166),vec3(.035,.071,.100),night);
 vec3 c=tint+lightColor*(glint+shimmer)*lightPower+vec3(.19,.32,.28)*max(0.,rings-.24)*.025;
 if(gl_FrontFacing){c=mix(c,reflected,fresnel);alpha=mix(alpha,.85,fresnel);}
 if(!gl_FrontFacing){alpha=.075+grazing*.11;c=tint*.86+lightColor*shimmer*lightPower;}
 gl_FragColor=vec4(c,clamp(alpha,.075,.85));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`}));
 water.rotation.x=-Math.PI/2;water.position.set(POOL.x,POOL.surface,POOL.z);
 return water;
}

// Sun/moon caustics on the actual tiles, not a painted reflection.
export function poolStone(base,clock,lighting,wall=false){
 const m=base.clone();m.color.set(wall?0xb6ccc7:0xd3e0da);
 m.onBeforeCompile=s=>{
  s.uniforms.poolTime=clock;s.uniforms.poolLightPower=lighting.power;
  s.uniforms.poolLightDir=lighting.direction;s.uniforms.poolLightColor=lighting.color;
  s.vertexShader='varying vec3 vPoolWorld;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
   vec4 pp=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    pp=instanceMatrix*pp;
   #endif
   vPoolWorld=(modelMatrix*pp).xyz;
   #include <project_vertex>`);
  s.fragmentShader='varying vec3 vPoolWorld;uniform float poolTime,poolLightPower;uniform vec3 poolLightDir,poolLightColor;\n'+poolLightGLSL+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   vec3 poolRay=poolRayDirection(poolLightDir);
   vec2 entry=poolEntry(vPoolWorld,poolRay);
   float poolDepth=max(0.,.18-vPoolWorld.y);
   float caustic=poolFocus(entry,poolTime)*poolAperture(entry)*exp(-poolDepth*.30);
   totalEmissiveRadiance+=poolLightColor*poolLightPower*caustic*.18;
  `);
 };
 m.customProgramCacheKey=()=> 'pool-caustics-v3';
 return m;
}
