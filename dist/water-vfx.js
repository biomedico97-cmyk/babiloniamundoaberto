import * as T from './vendor/three.module.js';
export const waterFXVertex=`varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
export const waterFXNoise=`
float waterHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float waterNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(waterHash(i),waterHash(i+vec2(1,0)),f.x),mix(waterHash(i+vec2(0,1)),waterHash(i+1.),f.x),f.y);}
`;
export const waterfallFragment=`
uniform float clock,night;varying vec2 vUv;varying vec3 vP;
${waterFXNoise}
void main(){vec2 u=vUv;
 float x=u.x+.012*sin(u.y*15.+clock*2.1)+.007*sin(u.y*43.-clock*2.);
 float speed=(1.-u.y)*1.45+(.25+.75*(1.-u.y))*(1.-u.y);
 float a=waterNoise(vec2(x*42.,speed*8.-clock*5.3));
 float b=waterNoise(vec2(x*112.,speed*20.-clock*9.5));
 float sheet=waterNoise(vec2(x*21.,speed*4.-clock*2.9));
 float strand=smoothstep(.36,.86,a*.68+b*.32);
 float froth=smoothstep(.5,.91,(a*.6+b*.4)+pow(1.-u.y,5.)*.35);
 float rim=smoothstep(0.,.07,u.x)*smoothstep(0.,.07,1.-u.x);
 float holes=smoothstep(.05,.39,sheet);
 vec3 dark=mix(vec3(.055,.15,.16),vec3(.035,.07,.10),night);
 vec3 clear=mix(vec3(.28,.43,.44),vec3(.10,.17,.22),night);
 vec3 foam=mix(vec3(.66,.74,.74),vec3(.21,.34,.44),night);
 vec3 c=mix(mix(dark,clear,strand),foam,froth*.86);
 float edgeLight=pow(1.-clamp(abs(dot(normalize(cameraPosition-vP),normalize(cross(dFdx(vP),dFdy(vP))))),0.,1.),4.);
 c+=mix(vec3(.10,.15,.16),vec3(.025,.045,.07),night)*edgeLight*strand;
 float alpha=rim*(.25+.48*strand+.14*froth+.06*edgeLight)*holes;
 gl_FragColor=vec4(c,clamp(alpha,0.,.86));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export const foamFragment=`
uniform float clock,night;varying vec2 vUv;varying vec3 vP;
${waterFXNoise}
void main(){vec2 p=(vUv-.5)*2.;float r=length(p*vec2(.83,1.));
 float cover=(1.-smoothstep(.12,1.,r))*.72;
 float a=waterNoise(p*11.+vec2(clock*.32,-clock*.22)),b=waterNoise(p*26.+vec2(-clock*.18,clock*.41));
 float pat=a*.70+b*.30;
 // Layered coverage threshold inspired by Forge water foam; no FFT ocean implementation.
 float th=.7-cover*.47;
 float froth=smoothstep(th-.09,th+.13,pat)*smoothstep(.015,.20,cover);
 float ripple=exp(-abs(r-fract(clock*.47))*23.)*.12*(1.-smoothstep(.45,1.,r));
 float alpha=(froth*.45+ripple)*cover;
 if(alpha<.012)discard;
 gl_FragColor=vec4(mix(vec3(.72,.78,.77),vec3(.27,.39,.45),night),alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createFoam(at,uniforms,width=2.5,depth=1.55){
 const m=new T.Mesh(new T.PlaneGeometry(width,depth),new T.ShaderMaterial({uniforms,vertexShader:waterFXVertex,fragmentShader:foamFragment,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));m.rotation.x=-Math.PI/2;m.position.set(at[0],at[1],at[2]);m.renderOrder=4;return m;
}
