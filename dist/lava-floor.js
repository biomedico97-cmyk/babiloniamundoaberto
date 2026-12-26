import * as THREE from './vendor/three.module.js';

// Material do lago de magma (tecnica de lava dos jogos Three.js sem engine,
// tipo The Floor Is Lava): injecao nos mesmos pontos ja validados na GPU do
// jogador pelo rio e pelo tanque (begin_vertex / project_vertex /
// emissivemap_fragment). A leitura de magma sai de tres camadas baratas:
// 1) placas de crosta escura (padrao senoidal limiarizado), 2) rachaduras
 // emissivas amarelo-laranja nas juntas entre placas, 3) pulso lento de brilho.
// Nenhum min/max de tres argumentos, nenhum recurso fora de WebGL2 basico.
export function createLavaFloor(){
 const uLavaTime={value:0};
 const mat=new THREE.MeshStandardMaterial({color:0x140b08,roughness:.85,metalness:.05});
 mat.onBeforeCompile=s=>{
  s.uniforms.uLavaTime=uLavaTime;
  s.vertexShader='varying vec3 vLavaWorld;\nuniform float uLavaTime;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   transformed.z+=sin(position.x*2.2+uLavaTime*1.1)*.02+sin(position.y*2.7-uLavaTime*.9)*.02;`);
  s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`vec4 lwp=vec4(transformed,1.);
   vLavaWorld=(modelMatrix*lwp).xyz;
   #include <project_vertex>`);
  s.fragmentShader='varying vec3 vLavaWorld;\nuniform float uLavaTime;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   vec2 lp=vLavaWorld.xz*.62;
   float lwarp=sin(lp.y*1.8-uLavaTime*.31+sin(lp.x*1.2+uLavaTime*.17)*1.1);
   float lflow=sin(lp.x*1.6+uLavaTime*.42+lwarp*1.3)*cos(lp.y*2.1-uLavaTime*.26+lwarp*.8);
   float lplates=sin(lp.x*2.7+lwarp*1.6)*sin(lp.y*3.1-lwarp*1.2);
   float lcrust=smoothstep(-.30,.34,lplates+lflow*.55);
   vec3 lcrack=mix(vec3(1.0,.86,.34),vec3(.88,.20,.02),lcrust);
   totalEmissiveRadiance+=lcrack*(1.0-lcrust)*(1.35+.25*sin(uLavaTime*1.7+lplates*4.0))+vec3(.22,.035,0.0)*lcrust;`);
 };
 mat.customProgramCacheKey=()=>'lava-floor-v1';
 return {mat,uLavaTime};
}

// Brasas: 42 pontos aditivos subindo em loop sobre o lago. Custo desprezivel.
export function createEmbers(count=42){
 const pos=new Float32Array(count*3),base=[],ph=[];
 for(let i=0;i<count;i++){
  const a=Math.random()*Math.PI*2,r=7.9*Math.sqrt(Math.random());
  const x=Math.cos(a)*r,z=Math.sin(a)*r;
  pos[i*3]=x;pos[i*3+1]=-.8;pos[i*3+2]=z;
  base.push([x,z]);ph.push(Math.random()*9);
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const mat=new THREE.PointsMaterial({color:0xffa544,size:.14,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false});
 return {geo,mat,base,ph,count};
}
