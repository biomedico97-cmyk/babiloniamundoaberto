import * as T from './vendor/three.module.js';
// HDR radiance reconstructed from the existing LDR sky, not a measured HDRI.
// Direction of the light painted into the panoramas by tools/bake_sky.py, which is also where
// engine.js aims its directional light at the start of the day cycle.
export const SKY_LIGHT_DIR=[-19,15,-11];
// Rows are written upside down on purpose: DataTexture sets flipY=false, while three maps
// equirectangular v as asin(dir.y)/pi+.5, so the top of the panorama (zenith) has to reach the
// last row of the buffer. Before that, the probe held the ground overhead and lit every upward
// face from below: measured 0.105 irradiance from the sky against 0.354 from the ground.
// The base curve 1+3*l^6 is kept so diffuse light stays as authored. The new HDR headroom is a
// sun disc and a wide glare, because a ceiling of 4.0 left only 2.6% of the dome above 1.0
// (0.47% once scene.environmentIntensity is applied): the ACES shoulder never compressed and
// the bloom knee at 1.1 never opened, so nothing in the image glowed.
export function radianceSky(image, night=false, direction=SKY_LIGHT_DIR){
 const W=512,H=256,c=document.createElement('canvas');c.width=W;c.height=H;
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0,W,H);
 const p=g.getImageData(0,0,W,H).data,a=new Float32Array(W*H*4);
 let sx=direction[0],sy=direction[1],sz=direction[2];const sl=Math.hypot(sx,sy,sz)||1;sx/=sl;sy/=sl;sz/=sl;
 const tint=night?[.86,.92,1.05]:[1,.93,.82],core=night?5.5:46,glare=night?.25:1.8,sig=night?.05:.06,sgl=night?.25:.3;
 for(let y=0;y<H;y++){
  const elev=(.5-(y+.5)/H)*Math.PI,ce=Math.cos(elev),se=Math.sin(elev),dst=(H-1-y)*W*4;
  for(let x=0;x<W;x++){
   const az=((x+.5)/W-.5)*2*Math.PI,dx=ce*Math.cos(az),dz=ce*Math.sin(az),src=(y*W+x)*4,i=dst+x*4;
   const lin=k=>{const v=p[src+k]/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)};
   const r=lin(0),gg=lin(1),b=lin(2),l=r>gg?(r>b?r:b):(gg>b?gg:b),l2=l*l,l6=l2*l2*l2;
   const th=Math.acos(Math.min(1,Math.max(-1,dx*sx+se*sy+dz*sz))),t=th*th;
   const s=(core*Math.exp(-t/(sig*sig))+glare*Math.exp(-t/(sgl*sgl)))*Math.sqrt(l),gain=1+(night?1:3)*l6;
   a[i]=r*gain+s*tint[0];a[i+1]=gg*gain+s*tint[1];a[i+2]=b*gain+s*tint[2];a[i+3]=1;
  }
 }
 const tex=new T.DataTexture(a,W,H,T.RGBAFormat,T.FloatType);
 // Nearest is the DataTexture default and would capture the probe in 512-wide blocks.
 tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.LinearSRGBColorSpace;
 tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}
export function normalFromHeight(canvas){const w=canvas.width,h=canvas.height,g=canvas.getContext('2d'),p=g.getImageData(0,0,w,h).data,c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d'),out=ctx.createImageData(w,h);
 // A inclinação passa a ser por unidade de UV: o escalonamento era fixo por texel e
 // dobrava ou caía pela metade conforme o tamanho do canvas. (w-1)/511*2 vale exatamente 2
 // no canvas de 512 que o projeto usa hoje, então nenhum relevo em uso muda.
 const s=(w-1)/511*2,at=(x,y)=>p[4*(((y+h)%h)*w+(x+w)%w)]/255;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=(at(x-1,y)-at(x+1,y))*s,dy=(at(x,y+1)-at(x,y-1))*s,n=Math.hypot(dx,dy,1),i=4*(y*w+x);out.data[i]=128+127*dx/n;out.data[i+1]=128+127*dy/n;out.data[i+2]=128+127/n;out.data[i+3]=255;}ctx.putImageData(out,0,0);return new T.CanvasTexture(c);}
export function createAAA(renderer, camera, source, volumeScene, screenCam){
 const floatOK=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
const rt=()=>new T.WebGLRenderTarget(2,2,{type:floatOK?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false});const lit=rt();let history=rt(),next=rt(),valid=false;const prev=new T.Matrix4(),vp=new T.Matrix4(),inv=new T.Matrix4();const size=new T.Vector2(2,2);let lastQuality='',lastZone='';
 const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const u={current:{value:lit.texture},history:{value:history.texture},depth:{value:source.depthTexture},size:{value:size},inverseVP:{value:inv},previousVP:{value:prev},valid:{value:0},high:{value:0}};
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`varying vec2 vUv;uniform sampler2D current,history,depth;uniform vec2 size;uniform mat4 inverseVP,previousVP;uniform float valid,high;
 vec3 sampleC(vec2 p){vec3 s=texture2D(current,clamp(p,0.,1.)).rgb;bvec3 ok=bvec3(s.r>=0.&&s.r<=64.,s.g>=0.&&s.g<=64.,s.b>=0.&&s.b<=64.);return vec3(ok.x?s.r:0.,ok.y?s.g:0.,ok.z?s.b:0.);} vec3 bright(vec3 c){return c*max(0.,1.-1.1/max(max(c.r,max(c.g,c.b)),.001));}
 void main(){vec2 uv=vUv,px=1./size;float d=texture2D(depth,uv).r;vec3 c=sampleC(uv),lo=c,hi=c,bloom=vec3(0.);float ao=0.;vec4 world=inverseVP*vec4(uv*2.-1.,d*2.-1.,1.);world/=world.w;vec4 old=previousVP*world;vec2 oldUV=old.xy/max(old.w,.0001)*.5+.5;vec2 vel=uv-oldUV;
 for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 dir=vec2(cos(a),sin(a));vec3 n=sampleC(uv+dir*px);lo=min(lo,n);hi=max(hi,n);bloom+=bright(sampleC(uv+dir*px*5.));if(d<.99999){vec2 q=clamp(uv+dir*px*5.,0.,1.);float nd=texture2D(depth,q).r;vec4 w=inverseVP*vec4(q*2.-1.,nd*2.-1.,1.);w/=w.w;float dist=length(w.xyz-world.xyz);ao+=step(nd+.00002,d)*(1.-smoothstep(.03,.65,dist));}}
 c*=1.-ao*.018;c+=bloom*vec3(.013,.011,.0075);
 if(valid>.5&&high>.5&&d<.99999&&old.w>0.&&all(greaterThan(oldUV,vec2(.002)))&&all(lessThan(oldUV,vec2(.998)))){vec4 h=texture2D(history,oldUV);float expected=old.z/old.w*.5+.5;float motion=length(vel*size);float accept=(1.-smoothstep(.0004,.003,abs(h.a-expected)))*(1.-smoothstep(2.,24.,motion));c=mix(c,clamp(h.rgb,lo,hi),.65*accept);vec2 blur=vel*min(1.,3./max(motion,.001));vec3 sum=c;float count=1.;for(int j=1;j<=3;j++){vec2 q=uv-blur*float(j)/3.;float dd=texture2D(depth,q).r;float ok=1.-smoothstep(.0003,.002,abs(dd-d));sum+=sampleC(q)*ok;count+=ok;}c=mix(c,sum/count,.25*smoothstep(1.,5.,motion));}
 gl_FragColor=vec4(max(c,0.),d);}`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat),scene=new T.Scene();scene.add(quad);
 const output=new T.ShaderMaterial({uniforms:{map:{value:next.texture},time:{value:0}},vertexShader,depthTest:false,depthWrite:false,fragmentShader:`varying vec2 vUv;uniform sampler2D map;uniform float time;float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){vec3 c=texture2D(map,vUv).rgb;float vig=1.-.17*pow(length(vUv-.5)*1.32,2.3);c*=vig;c+=(grain(vUv*913.+fract(time*.73))-.5)*.012;gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const outScene=new T.Scene();outScene.add(new T.Mesh(new T.PlaneGeometry(2,2),output));
 return {resize(w,h){size.set(w,h);for(const t of [lit,history,next])t.setSize(w,h);valid=false;},reset(){valid=false;},render(quality,zone){if(lastQuality!==quality||lastZone!==zone)valid=false;lastQuality=quality;lastZone=zone;vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);inv.copy(vp).invert();u.valid.value=valid?1:0;u.high.value=quality==='high'?1:0;u.history.value=history.texture;renderer.setRenderTarget(lit);renderer.render(volumeScene,screenCam);renderer.setRenderTarget(next);renderer.render(scene,screenCam);renderer.setRenderTarget(null);output.uniforms.map.value=next.texture;output.uniforms.time.value=performance.now()*.001;renderer.render(outScene,screenCam);prev.copy(vp);[history,next]=[next,history];valid=true;}};
}
