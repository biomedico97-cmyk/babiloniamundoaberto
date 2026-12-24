import * as T from './vendor/three.module.js';
// HDR radiance reconstructed from the existing LDR sky, not a measured HDRI.
export function radianceSky(image, night=false){
 const c=document.createElement('canvas');c.width=512;c.height=256;const g=c.getContext('2d');g.drawImage(image,0,0,512,256);const p=g.getImageData(0,0,512,256).data;const a=new Float32Array(p.length);
 for(let i=0;i<p.length;i+=4){const rgb=[0,1,2].map(k=>{const v=p[i+k]/255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});const l=Math.max(...rgb);const gain=1+(night?1:3)*Math.pow(l,6);for(let k=0;k<3;k++)a[i+k]=rgb[k]*gain;a[i+3]=1;}
 const tex=new T.DataTexture(a,512,256,T.RGBAFormat,T.FloatType);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.LinearSRGBColorSpace;tex.needsUpdate=true;return tex;
}
export function normalFromHeight(canvas){const w=canvas.width,h=canvas.height,g=canvas.getContext('2d'),p=g.getImageData(0,0,w,h).data,c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d'),out=ctx.createImageData(w,h);const at=(x,y)=>p[4*(((y+h)%h)*w+(x+w)%w)]/255;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const dx=(at(x-1,y)-at(x+1,y))*2,dy=(at(x,y+1)-at(x,y-1))*2,n=Math.hypot(dx,dy,1),i=4*(y*w+x);out.data[i]=128+127*dx/n;out.data[i+1]=128+127*dy/n;out.data[i+2]=128+127/n;out.data[i+3]=255;}ctx.putImageData(out,0,0);return new T.CanvasTexture(c);}
export function createAAA(renderer, camera, source, volumeScene, screenCam){
 const rt=()=>new T.WebGLRenderTarget(2,2,{type:T.HalfFloatType,depthBuffer:false});const lit=rt();let history=rt(),next=rt(),valid=false;const prev=new T.Matrix4(),vp=new T.Matrix4(),inv=new T.Matrix4();const size=new T.Vector2(2,2);let lastQuality='',lastZone='';
 const vertexShader='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const u={current:{value:lit.texture},history:{value:history.texture},depth:{value:source.depthTexture},size:{value:size},inverseVP:{value:inv},previousVP:{value:prev},valid:{value:0},high:{value:0}};
 const mat=new T.ShaderMaterial({uniforms:u,vertexShader,depthTest:false,depthWrite:false,toneMapped:false,fragmentShader:`varying vec2 vUv;uniform sampler2D current,history,depth;uniform vec2 size;uniform mat4 inverseVP,previousVP;uniform float valid,high;
 vec3 sampleC(vec2 p){vec3 s=texture2D(current,clamp(p,0.,1.)).rgb;bvec3 ok=bvec3(s.r>=0.&&s.r<=64.,s.g>=0.&&s.g<=64.,s.b>=0.&&s.b<=64.);return vec3(ok.x?s.r:0.,ok.y?s.g:0.,ok.z?s.b:0.);} vec3 bright(vec3 c){return c*max(0.,1.-1.1/max(max(c.r,max(c.g,c.b)),.001));}
 void main(){vec2 uv=vUv,px=1./size;float d=texture2D(depth,uv).r;vec3 c=sampleC(uv),lo=c,hi=c,bloom=vec3(0.);float ao=0.;vec4 world=inverseVP*vec4(uv*2.-1.,d*2.-1.,1.);world/=world.w;vec4 old=previousVP*world;vec2 oldUV=old.xy/max(old.w,.0001)*.5+.5;vec2 vel=uv-oldUV;
 for(int i=0;i<8;i++){float a=float(i)*.785398;vec2 dir=vec2(cos(a),sin(a));vec3 n=sampleC(uv+dir*px);lo=min(lo,n);hi=max(hi,n);bloom+=bright(sampleC(uv+dir*px*5.));if(d<.99999){vec2 q=clamp(uv+dir*px*5.,0.,1.);float nd=texture2D(depth,q).r;vec4 w=inverseVP*vec4(q*2.-1.,nd*2.-1.,1.);w/=w.w;float dist=length(w.xyz-world.xyz);ao+=step(nd+.00002,d)*(1.-smoothstep(.03,.65,dist));}}
 c*=1.-ao*.018;c+=bloom*.008;
 if(valid>.5&&high>.5&&d<.99999&&old.w>0.&&all(greaterThan(oldUV,vec2(.002)))&&all(lessThan(oldUV,vec2(.998)))){vec4 h=texture2D(history,oldUV);float expected=old.z/old.w*.5+.5;float motion=length(vel*size);float accept=(1.-smoothstep(.0004,.003,abs(h.a-expected)))*(1.-smoothstep(2.,24.,motion));c=mix(c,clamp(h.rgb,lo,hi),.65*accept);vec2 blur=vel*min(1.,3./max(motion,.001));vec3 sum=c;float count=1.;for(int j=1;j<=3;j++){vec2 q=uv-blur*float(j)/3.;float dd=texture2D(depth,q).r;float ok=1.-smoothstep(.0003,.002,abs(dd-d));sum+=sampleC(q)*ok;count+=ok;}c=mix(c,sum/count,.25*smoothstep(1.,5.,motion));}
 gl_FragColor=vec4(max(c,0.),d);}`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat),scene=new T.Scene();scene.add(quad);
 const output=new T.ShaderMaterial({uniforms:{map:{value:next.texture}},vertexShader,depthTest:false,depthWrite:false,fragmentShader:`varying vec2 vUv;uniform sampler2D map;void main(){gl_FragColor=vec4(texture2D(map,vUv).rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});const outScene=new T.Scene();outScene.add(new T.Mesh(new T.PlaneGeometry(2,2),output));
 return {resize(w,h){size.set(w,h);for(const t of [lit,history,next])t.setSize(w,h);valid=false;},reset(){valid=false;},render(quality,zone){if(lastQuality!==quality||lastZone!==zone)valid=false;lastQuality=quality;lastZone=zone;vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);inv.copy(vp).invert();u.valid.value=valid?1:0;u.high.value=quality==='high'?1:0;u.history.value=history.texture;renderer.setRenderTarget(lit);renderer.render(volumeScene,screenCam);renderer.setRenderTarget(next);renderer.render(scene,screenCam);renderer.setRenderTarget(null);output.uniforms.map.value=next.texture;renderer.render(outScene,screenCam);prev.copy(vp);[history,next]=[next,history];valid=true;}};
}
