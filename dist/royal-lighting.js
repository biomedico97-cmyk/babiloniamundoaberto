import * as T from './vendor/three.module.js';

// Approximate architectural occlusion: one static 8-bit field for the entire hall,
// sampled by the existing PBR pass. No extra camera, shadow buffer or AO pass.
export const HALL_BOUNDS={x0:-10.5,x1:10.5,z0:-43.25,z1:-22.4};
export function contactField(colliders,size=256){
 const {x0,x1,z0,z1}=HALL_BOUNDS,data=new Uint8Array(size*size);
 const blocks=colliders.filter(([a,b,c,d])=>c<z1&&d>z0);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=x0+(i+.5)/size*(x1-x0),z=z0+(j+.5)/size*(z1-z0);
  let contact=0;
  for(const [a,b,c,d] of blocks){
   const dx=Math.max(a-x,0,x-b),dz=Math.max(c-z,0,z-d),distance=Math.hypot(dx,dz);
   const shadow=.59*Math.exp(-distance*distance/ .145);
   contact=Math.max(contact,shadow);
  }
  // Rear wall may sit just beyond the map.
  contact=Math.max(contact,.46*Math.exp(-Math.pow((z+42.67)/.41,2)));
  data[j*size+i]=Math.round(255*(1-contact));
 }
 const t=new T.DataTexture(data,size,size,T.RedFormat,T.UnsignedByteType);
 t.minFilter=T.LinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return t;
}

export function createHallLighting(){
 const contact={value:null},day={value:1},cache=new Map();
 function material(source){
  if(!source.isMeshStandardMaterial)return source;
  if(cache.has(source))return cache.get(source);
  const m=source.clone();
  m.customProgramCacheKey=()=> 'royal-interior-v25';
  m.onBeforeCompile=shader=>{
   shader.uniforms.hallContact=contact;shader.uniforms.hallDay=day;
   shader.vertexShader='varying vec3 vHallWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vec4 hallWorld=vec4(transformed,1.0);
    #ifdef USE_INSTANCING
     hallWorld=instanceMatrix*hallWorld;
    #endif
    vHallWorld=(modelMatrix*hallWorld).xyz;`);
   shader.fragmentShader='varying vec3 vHallWorld; uniform sampler2D hallContact; uniform float hallDay;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`
    // Restrict outdoor skylight in the roofed room; add a small diffuse
    // bounce from warm limestone, with weaker illumination toward the rear.
    float hallOpening=1.0-smoothstep(0.0,8.5,max(0.0,-22.4-vHallWorld.z));
    float hallSky=mix(.43,.78,hallOpening);
    reflectedLight.indirectDiffuse*=mix(.66,hallSky,hallDay);
    reflectedLight.indirectSpecular*=mix(.60,mix(.40,.67,hallOpening),hallDay);
    vec3 hallN=transformNormalByInverseViewMatrix(normal,viewMatrix);
    vec3 hallBounce=mix(vec3(.030,.022,.017),vec3(.085,.073,.055),hallDay);
    reflectedLight.indirectDiffuse+=material.diffuseContribution*hallBounce*(.65+.35*(1.0-abs(hallN.y)));
    #include <aomap_fragment>
    vec2 hallUV=vec2((vHallWorld.x+10.5)/21.0,(vHallWorld.z+43.25)/20.85);
    float hallAO=texture2D(hallContact,clamp(hallUV,0.0,1.0)).r;
    float hallNear=1.0-smoothstep(1.18,1.76,vHallWorld.y);
    float hallOcc=mix(1.0,hallAO,hallNear*.86);
    reflectedLight.indirectDiffuse*=hallOcc;
    reflectedLight.indirectSpecular*=mix(1.0,hallOcc,.65);
    reflectedLight.directDiffuse*=mix(1.0,hallOcc,.13);
   `);
  };
  cache.set(source,m);return m;
 }
 return {material,contact,day,finish:colliders=>{contact.value=contactField(colliders);},update:n=>{day.value=1-T.MathUtils.clamp(n,0,1);}};
}

// A shaft exists only if its ray toward the sun crosses a real clerestory gap.
// Approximation: does not trace all column/ceiling-beam occluders.
export const hallShaftGLSL=`
float hallInterior(vec3 p){
 return step(abs(p.x),10.24)*step(-42.65,p.z)*step(p.z,-22.44)*step(1.12,p.y)*step(p.y,10.32);
}
float hallWindow(vec3 p,vec3 light){
 if(light.y<=.035||abs(light.x)<.07)return 0.;
 float wall=sign(light.x)*10.75;
 float t=(wall-p.x)/light.x;
 if(t<=0.)return 0.;
 vec3 q=p+t*light;
 float apertureY=smoothstep(7.48,7.72,q.y)*(1.-smoothstep(9.38,9.62,q.y));
 float offset=abs(mod(q.z+23.6+1.6,3.2)-1.6);
 float apertureZ=smoothstep(.89,1.09,offset)*smoothstep(-42.8,-41.9,q.z)*(1.-smoothstep(-23.0,-22.45,q.z));
 return apertureY*apertureZ*exp(-t*.038)*hallInterior(p);
}
`;
