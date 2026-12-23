import * as T from './vendor/three.module.js';
// Ring perturbation adapted from VFX Forge / Arcane portal, MIT, Kevin Ngo.
export const arcaneVertex='varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
export const arcaneFragment=`
varying vec2 vUv;uniform float uT,opening;
float ringWobble(float a){
 float env=.25+.75*smoothstep(-.2,.9,sin(4.*a+1.7*uT+sin(7.*a-2.3*uT)));
 return .9*(.015*sin(2.*a-2.5*uT+.7)+.021*sin(3.*a+3.9*uT)+.014*sin(5.*a+2.-5.9*uT)+env*(.012*sin(11.*a-8.1*uT+2.*sin(3.*a+uT))+.009*sin(19.*a+12.1*uT)+.0068*sin(31.*a-15.3*uT+1.1)+.0045*sin(47.*a+19.7*uT+2.3)));
}
float fh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1,0)),f.x),mix(fh(i+vec2(0,1)),fh(i+1.),f.x),f.y);}
void main(){
 vec2 q=(vUv-.5)*2.45;float a=atan(q.y,q.x),r=length(q),R=(.86+.10*opening)*(1.+ringWobble(a));
 float d=r-R;float arc=pow(.5+.5*sin(a*19.+uT*2.3+6.*fn(vec2(a*5.,uT*.55))),3.);
 float core=exp(-abs(d)*145.);float halo=exp(-abs(d)*20.)*(.45+.55*arc);
 float veil=(1.-smoothstep(R-.075,R+.015,r))*opening;
 float swirl=fn(vec2(a*3.8+r*8.-uT*.65,r*16.+uT*.65))+fn(vec2(a*7.+uT*.35,r*11.-uT*.6))*.42;
 vec3 col=mix(vec3(.013,.018,.043),vec3(.10,.24,.35),clamp(swirl-.18,0.,1.))*veil;
 col+=vec3(.28,.80,1.3)*halo+vec3(1.35,1.65,1.8)*core+vec3(.95,.38,.09)*halo*arc*.65;
 float alpha=clamp(veil*.88+halo*.65+core,0.,1.)*opening;
 if(alpha<.008)discard;gl_FragColor=vec4(col,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function createArcaneEncounter(parent,guardian,{x=0,z=16.1,y=0}={}){
 const root=new T.Group();root.name='Fenda arcana';root.position.set(x,y,z);root.visible=false;parent.add(root);
 const uniforms={uT:{value:0},opening:{value:0}};
 const ring=new T.Mesh(new T.PlaneGeometry(4.7,4.7),new T.ShaderMaterial({vertexShader:arcaneVertex,fragmentShader:arcaneFragment,uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}));ring.position.y=2.04;ring.renderOrder=6;root.add(ring);
 // A real geometric rim also remains visible if a device rejects the custom portal shader.
 const rimMat=new T.MeshBasicMaterial({color:0x72d9e9,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
 const rimMesh=new T.Mesh(new T.TorusGeometry(1.84,.024,8,100),rimMat);rimMesh.position.y=2.04;rimMesh.position.z=.026;rimMesh.renderOrder=7;root.add(rimMesh);
 const innerMat=new T.MeshBasicMaterial({color:0xd4f1fd,transparent:true,opacity:0,depthWrite:false,toneMapped:false});
 const innerRim=new T.Mesh(new T.TorusGeometry(1.80,.009,6,96),innerMat);innerRim.position.copy(rimMesh.position);innerRim.position.z=.036;innerRim.renderOrder=7;root.add(innerRim);ring.frustumCulled=false;
 const n=100,positions=new Float32Array(n*3),geo=new T.BufferGeometry(),attr=new T.BufferAttribute(positions,3);geo.setAttribute('position',attr);
 const sparks=new T.Points(geo,new T.PointsMaterial({size:.043,color:0x9ccbff,transparent:true,opacity:.65,depthWrite:false,blending:T.AdditiveBlending}));sparks.frustumCulled=false;root.add(sparks);
 const light=new T.PointLight(0x78c0e7,0,9,2);light.position.set(0,1.7,0);root.add(light);
 const spirit=new T.Group();root.add(spirit);spirit.visible=false;
 if(guardian){
  const geometry=guardian.geometry,bounds=geometry.boundingBox;
  const mat=guardian.material.clone();mat.color.set(0x6d7892);mat.emissive.set(0x255477);mat.emissiveIntensity=.8;mat.metalness=.42;mat.roughness=.74;
  const mesh=new T.Mesh(geometry,mat);mesh.frustumCulled=false;const sc=2.25/(bounds.max.y-bounds.min.y);mesh.scale.setScalar(sc);mesh.position.y=-bounds.min.y*sc;spirit.add(mesh);
  const ph={value:0};mat.onBeforeCompile=s=>{s.uniforms.spiritTime=ph;s.vertexShader='uniform float spiritTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y+=sin(position.x*4.0+spiritTime*2.5)*.012; transformed.z+=sin(position.y*3.0+spiritTime*1.7)*.014;');};
  mat.customProgramCacheKey=()=> 'spirit-breath-v1';spirit.userData.clock=ph;
 }
 // If the imported lion is unavailable, a distinct original horned quadruped still emerges.
 if(!guardian){
  const body=new T.MeshStandardMaterial({color:0x243447,roughness:.74,emissive:0x16354b,emissiveIntensity:.7});
  const horn=new T.MeshStandardMaterial({color:0x7c8da3,roughness:.65,emissive:0x15304d,emissiveIntensity:.5});
  const eye=new T.MeshBasicMaterial({color:0x78efff,toneMapped:false});
  const sphere=new T.SphereGeometry(1,16,10);
  function part(mat,x,y,z,sx,sy,sz){const m=new T.Mesh(sphere,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);spirit.add(m);return m;}
  part(body,0,.92,0,.43,.48,1.05);part(body,0,1.31,.72,.37,.52,.55);part(body,0,1.56,1.07,.36,.39,.37);part(body,0,1.39,1.31,.29,.2,.34);
  for(const side of [-1,1]){
   part(eye,side*.20,1.66,1.31,.075,.047,.046);
   for(const z of [-.7,.54]){part(body,side*.32,.49,z,.15,.48,.18);part(body,side*.32,.13,z+.14,.17,.13,.24);}
   const h=new T.Mesh(new T.ConeGeometry(.13,.67,9),horn);h.position.set(side*.22,1.99,1.02);h.rotation.z=-side*.30;spirit.add(h);
   const wing=new T.Mesh(new T.ConeGeometry(.48,1.25,5),body);wing.position.set(side*.55,1.43,-.2);wing.scale.set(.65,1,.18);wing.rotation.z=-side*1.1;spirit.add(wing);
  }
  part(body,0,.98,-1.19,.13,.12,.72);
 }
 let amount=0,enabled=false,age=0;
 const location={x,z,r:2.2,title:'Fenda arcana',text:'Uma passagem sobrenatural liga os jardins ao palácio.',arcane:true,portal:'arcane'};
 return {root,location,spirit,ring,usesModel:!!guardian,setActive(v){enabled=v;if(v){age=0;amount=.18;root.visible=true;spirit.visible=true;spirit.position.set(0,.1,.35);spirit.scale.setScalar(.42);}else{spirit.visible=false;}},get enabled(){return enabled;},update(dt,t,player){
  amount=T.MathUtils.lerp(amount,enabled?1:0,Math.min(1,dt*2.4));root.visible=amount>.009;if(!root.visible)return;uniforms.opening.value=amount;uniforms.uT.value=t;light.intensity=13*amount;rimMat.opacity=amount*.85;innerMat.opacity=amount*.65;
  for(let i=0;i<n;i++){const phase=(t*(.34+(i%7)*.025)+i*.618)%1,a=i*2.399+t*(1.1+(i%3)*.35),r=1.7+phase*.55;positions[i*3]=Math.cos(a)*r;positions[i*3+1]=2.04+Math.sin(a)*r;positions[i*3+2]=Math.sin(i*8.+t)*phase*.35;}attr.needsUpdate=true;sparks.material.opacity=.57*amount;
  if(enabled)age+=dt;spirit.visible=enabled;
  if(spirit.visible){const ix=player.x-x,iz=player.z-z;const goalX=1.35+T.MathUtils.clamp(ix*.12,-.35,.35),goalZ=.80+T.MathUtils.clamp(iz*.10,-.25,.65);spirit.scale.setScalar(.42+.58*T.MathUtils.smoothstep(age,0,1.5));spirit.position.x=T.MathUtils.lerp(spirit.position.x,goalX,dt*.65);spirit.position.z=T.MathUtils.lerp(spirit.position.z,goalZ,dt*.65);spirit.position.y=.2+.08*Math.sin(t*2.1);spirit.rotation.y=guardian?Math.atan2(iz-spirit.position.z,-(ix-spirit.position.x)):Math.atan2(ix-spirit.position.x,iz-spirit.position.z);if(spirit.userData.clock)spirit.userData.clock.value=t;}
 }};
}
