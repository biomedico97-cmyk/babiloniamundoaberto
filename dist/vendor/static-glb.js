// Small loader for the uncompressed, single-mesh static GLB assets in this demo.
// Embedded textures, indexed triangles and metallic-roughness PBR only.
import * as THREE from './three.module.js';

export function parseStaticGLB(buffer) {
 const dv=new DataView(buffer);
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==buffer.byteLength)throw Error('GLB inválido');
 const n=dv.getUint32(12,true);
 if(dv.getUint32(16,true)!==0x4e4f534a||dv.getUint32(24+n,true)!==0x004e4942)throw Error('Seções GLB inválidas');
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
 const offset=28+n;
 const bytes=i=>{const v=doc.bufferViews[i];return new Uint8Array(buffer,offset+(v.byteOffset||0),v.byteLength);};
 const attr=i=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType];
  if(!components||!Type||v.byteStride||a.sparse)throw Error('Atributo GLB não suportado');
  return new THREE.BufferAttribute(new Type(buffer,offset+(v.byteOffset||0)+(a.byteOffset||0),a.count*components),components,!!a.normalized);
 };
 if(doc.meshes.length!==1||doc.meshes[0].primitives.length!==1)throw Error('GLB deve conter uma malha estática');
 const p=doc.meshes[0].primitives[0];
 if(p.mode!==undefined&&p.mode!==4)throw Error('GLB deve usar triângulos');
 const geometry=new THREE.BufferGeometry();
 for(const [semantic,name] of Object.entries({POSITION:'position',NORMAL:'normal',TEXCOORD_0:'uv'}))geometry.setAttribute(name,attr(p.attributes[semantic]));
 geometry.setIndex(attr(p.indices)); geometry.computeBoundingBox();geometry.computeBoundingSphere();
 return {geometry,doc,bytes,material:doc.materials[p.material]};
}

export async function loadStaticGLB(url,anisotropy=4) {
 const response=await fetch(url);
 if(!response.ok)throw Error('Não foi possível carregar o modelo');
 const {geometry,doc,bytes,material}=parseStaticGLB(await response.arrayBuffer());
 const loadTexture=async(index,colorSpace)=>{
  const im=doc.images[doc.textures[index].source],blob=new Blob([bytes(im.bufferView)],{type:im.mimeType});
  const objectUrl=URL.createObjectURL(blob);
  try{const tex=await new THREE.TextureLoader().loadAsync(objectUrl);tex.flipY=false;tex.colorSpace=colorSpace;tex.anisotropy=anisotropy;tex.needsUpdate=true;return tex;}
  finally{URL.revokeObjectURL(objectUrl);}
 };
 const p=material.pbrMetallicRoughness;
 const [map,mr,normal]=await Promise.all([loadTexture(p.baseColorTexture.index,THREE.SRGBColorSpace),loadTexture(p.metallicRoughnessTexture.index,THREE.NoColorSpace),loadTexture(material.normalTexture.index,THREE.NoColorSpace)]);
 // The export's tangent data was invalid. Three derives the tangent basis from UVs.
 const mat=new THREE.MeshStandardMaterial({map,roughnessMap:mr,metalnessMap:mr,normalMap:normal,roughness:1,metalness:1,normalScale:new THREE.Vector2(.8,.8)});
 return {geometry,material:mat};
}
