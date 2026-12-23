import * as T from './vendor/three.module.js';

// The atlas is shared by all original GNM citizens. Standard glTF-compatible
// PBR channels, no additional custom shader/draw calls, WebGL 2 safe.
let cached;
export function loadCitizenSurfaces(){
 if(!cached){
  const loader=new T.TextureLoader();
  const names=['albedo','normal','orm'];
  cached=Promise.all(names.map(async name=>{
   try{
    const tex=await loader.loadAsync('./assets/citizens/citizen-'+name+'.webp');
    tex.name='Citizen '+name+' — shared atlas';
    tex.flipY=false;tex.colorSpace=name==='albedo'?T.SRGBColorSpace:T.NoColorSpace;
    tex.anisotropy=2;tex.wrapS=tex.wrapT=T.ClampToEdgeWrapping;
    tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;return tex;
   }catch(e){console.warn('Citizen surface fallback:',name,e);return null;}
  })).then(([albedo,normal,orm])=>({albedo,normal,orm}));
 }
 return cached;
}
export function attachCitizenSurfaces(gltf,surfaces){
 gltf.scene.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.geometry.attributes.uv)return;
  for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
   if(!mat?.isMeshStandardMaterial)continue;
   if(surfaces.albedo)mat.map=surfaces.albedo;
   if(surfaces.normal){mat.normalMap=surfaces.normal;mat.normalScale.set(.52,.52);}
   if(surfaces.orm){mat.roughnessMap=surfaces.orm;mat.roughness=1;}
   else mat.roughness=.87;
   mat.metalness=0;mat.vertexColors=true;mat.needsUpdate=true;
  }
 });
 return gltf;
}
