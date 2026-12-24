import * as THREE from 'three';
export async function loadComfyMaterial(folder, loader = new THREE.TextureLoader()) {
  const names = ['basecolor','normal','height','roughness','ao'];
  const results = await Promise.allSettled(names.map(n => loader.loadAsync(folder.replace(/\/$/, '') + '/' + n + '.png')));
  if (results.some(r => r.status === 'rejected')) {
    for (const r of results) if (r.status === 'fulfilled') r.value.dispose();
    throw new Error('Missing PBR maps: ' + names.filter((n,i)=>results[i].status==='rejected').join(', '));
  }
  const [map, normalMap, bumpMap, roughnessMap, aoMap] = results.map(r=>r.value);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [normalMap,bumpMap,roughnessMap,aoMap]) t.colorSpace = THREE.NoColorSpace;
  for (const t of [map,normalMap,bumpMap,roughnessMap,aoMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
  }
  return new THREE.MeshStandardMaterial({map,normalMap,bumpMap,roughnessMap,aoMap,roughness:1,metalness:0,bumpScale:0.025});
}
