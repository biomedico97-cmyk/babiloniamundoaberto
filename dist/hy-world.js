// Experimental adapter; does not replace the original palace or its collisions.
export async function loadHYWorld({renderer,scene,camera,url,position=[0,0,0],rotation=[0,0,0],scale=1,maxSplats=250000}){
 if(!url)throw new Error('Informe um arquivo Gaussian PLY exportado pelo HY-World');
 const {GaussianSplatRenderer,SplatMesh}=await import('./vendor/splat/gaussian-splat-lite.module.min.js');
 let layer,mesh;
 function dispose(){
  if(mesh){mesh.removeFromParent();mesh.dispose();mesh=null;}
  if(layer){layer.removeFromParent();Promise.resolve(layer.dispose()).catch(console.warn);layer=null;}
 }
 try{
  layer=new GaussianSplatRenderer({renderer,autoUpdate:false,depthTest:true,depthWrite:false,maxSh:0,minSortIntervalMs:70});
  mesh=new SplatMesh({url,maxSh:0});
  await mesh.initialized;
  if(!mesh.numSplats||mesh.numSplats>maxSplats)throw new Error('Quantidade de splats fora do limite experimental');
  mesh.position.set(...position);mesh.rotation.set(...rotation);mesh.scale.setScalar(scale);
  scene.add(mesh);scene.add(layer);
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  await layer.update({scene,camera,waitForSort:true});
  if(!layer.activeSplats||layer.reportedRenderError)throw new Error('Falha na preparação do cenário');
  layer.autoUpdate=true;
  return {mesh,layer,dispose};
 }catch(e){dispose();throw e;}
}
