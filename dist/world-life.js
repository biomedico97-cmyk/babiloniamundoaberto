import * as THREE from './vendor/three.module.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;

// An illustrative compressed afternoon-to-night cycle. Angles are world-space.
export function skyState(phase){
 const p=clamp(phase);
 const sunset=smooth(.06,.42,p)*(1-smooth(.67,.98,p));
 const night=smooth(.55,.985,p);
 const elevation=lerp(.60,-.14,smooth(0,.84,p));
 const azimuth=lerp(-2.617,-1.62,smooth(0,.68,p));
 return {sunset,night,elevation,azimuth,dayLight:3*(1-smooth(.18,.86,p)),torch:smooth(.48,.94,p),moon:smooth(.73,1,p)};
}
function wingGeometry(sign){
 // Curved, swept feather outline, from shoulder to wingtip.
 const outline=[
  [0,.00,.09],[.20,.035,.18],[.43,.065,.22],[.75,.035,.08],
  [.62,.00,-.035],[.56,-.015,-.09],[.43,-.022,-.10],
  [.40,-.016,-.15],[.30,-.012,-.13],[.23,-.005,-.19],[0,0,-.13]
 ];
 const positions=[]; const center=[.20,.012,.004];
 for(let i=0;i<outline.length;i++){
  for(const p of [center,outline[i],outline[(i+1)%outline.length]]) positions.push(p[0]*sign,p[1],p[2]);
 }
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.computeVertexNormals();return geo;
}
function bodyGeometry(){
 const geo=new THREE.BufferGeometry();
 // Small 3D tapered bird body plus forked tail and rounded head.
 const v=[0,.07,.18, -.085,0,.06, 0,-.075,.06, .085,0,.06,
  0,.055,-.18, -.07,0,-.17, 0,-.045,-.18,.07,0,-.17,
  0,.035,.34,-.045,0,.25,.045,0,.25,0,-.025,.25,
  -.105,0,-.34,0,0,-.29,.105,0,-.34];
 const ix=[0,1,2,0,2,3,0,3,1,0,4,5,0,5,1,0,3,7,0,7,4,
  2,1,5,2,5,6,2,6,7,2,7,3,4,7,6,4,6,5,0,9,8,0,8,10,0,10,3,0,1,9,8,9,11,8,11,10,4,12,13,4,13,14,4,14,7,4,5,12];
 geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));geo.setIndex(ix);geo.computeVertexNormals();return geo;
}
export function createBirdFlocks(scene){
 const flocks=[{count:8,radius:36,z:-27,depth:14,alt:13.7,omega:.096,offset:-.66},{count:6,radius:40,z:-30,depth:19,alt:20.1,omega:.071,offset:2.4}];
 const positions=flocks.map(()=>new THREE.Vector3());
 const count=flocks.reduce((s,f)=>s+f.count,0);
 const material=new THREE.MeshBasicMaterial({color:0x483b2b,side:THREE.DoubleSide,fog:true});
 const body=new THREE.InstancedMesh(bodyGeometry(),material,count),left=new THREE.InstancedMesh(wingGeometry(-1),material,count),right=new THREE.InstancedMesh(wingGeometry(1),material,count);
 for(const m of [body,left,right]){m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(m);}
 const dummy=new THREE.Object3D(),joint=new THREE.Object3D(),world=new THREE.Matrix4();
 function update(seconds,phase){
  const state=skyState(phase);const visible=phase<.88;
  body.visible=left.visible=right.visible=visible;
  if(!visible)return;
  let index=0;
  for(let g=0;g<flocks.length;g++){
   const f=flocks[g],angle=f.offset+seconds*f.omega,leadX=f.radius*Math.sin(angle),leadZ=f.z+f.depth*Math.cos(angle);
   positions[g].set(leadX,f.alt+(state.night*4),leadZ);
   const vx=f.radius*Math.cos(angle),vz=-f.depth*Math.sin(angle),yaw=Math.atan2(vx,vz);
   for(let i=0;i<f.count;i++,index++){
    const row=Math.ceil(i/2),side=i===0?0:(i%2?-1:1),across=side*row*1.3,behind=-row*1.85;
    const bob=.25*Math.sin(seconds*1.9+i*1.8)+.17*Math.cos(seconds*.52+i);
    const size=.88+.17*Math.sin(i*2.23+g);
    dummy.position.set(leadX+Math.cos(yaw)*across+Math.sin(yaw)*behind,f.alt+bob+row*.13+(state.night*4),leadZ-Math.sin(yaw)*across+Math.cos(yaw)*behind);
    dummy.rotation.set(.06*Math.sin(seconds*1.4+i),yaw,.12*Math.sin(angle+i*.4));
    dummy.scale.setScalar(size);dummy.updateMatrix();body.setMatrixAt(index,dummy.matrix);
    // Alternate flapping and short glides, with independent wing phases.
    const glide=.26+.74*smooth(-.72,-.06,Math.sin(seconds*.57+i*1.87));
    const flap=.12+glide*.65*Math.sin(seconds*(8.1+g*.7)+i*1.38);
    for(const [mesh,sign] of [[left,-1],[right,1]]){
     joint.position.set(sign*.065,0,.045);joint.rotation.set(0,0,sign*flap);joint.updateMatrix();
     world.multiplyMatrices(dummy.matrix,joint.matrix);mesh.setMatrixAt(index,world);
    }
   }
  }
  for(const m of [body,left,right])m.instanceMatrix.needsUpdate=true;
 }
 update(0,0);
 return {update,count,positions,meshes:[body,left,right]};
}
