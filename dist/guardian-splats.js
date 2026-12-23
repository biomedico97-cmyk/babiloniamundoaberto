// An opt-in, one-guardian pilot. Keep the original meshes as a rollback path.
import {Matrix4} from './vendor/three.module.js';
const ASSET='./assets/splats/guardian.ply';
export function createGuardianSplatPilot({renderer,scene,camera,statues,group,button,loadLibrary=()=>import('./vendor/splat/gaussian-splat-lite.module.min.js')}){
 let generation=0, current=null, state='off', inPalace=false;
 const originalCount=statues.count;
 function label(text,title=text){button.textContent=text;button.title=title;button.setAttribute('aria-label',title);button.setAttribute('aria-pressed',String(state==='on'));}
 function remove(reason='off'){
  generation++;
  const old=current; current=null;state=reason;
  if(old?.shaderHook&&renderer.debug?.onShaderError===old.shaderHook)renderer.debug.onShaderError=old.previousShaderHook;
  statues.count=originalCount;renderer.shadowMap.needsUpdate=true;
  if(old?.mesh){old.mesh.removeFromParent();try{old.mesh.dispose();}catch(e){console.warn('Splat mesh dispose',e);}}
  if(old?.layer){old.layer.removeFromParent();try{Promise.resolve(old.layer.dispose()).catch(e=>console.warn('Splat renderer dispose',e));}catch(e){console.warn('Splat renderer dispose',e);}}
  if(reason==='error')label('Gaussian: indisponível','Gaussian indisponível; modelo original restaurado. Toque para tentar novamente.');
  else label('Gaussian: desligado','Testar Gaussian Splatting no guardião direito');
 }
 async function enable(){
  if(!inPalace||state==='loading'||state==='on')return;
  const token=++generation;state='loading';label('Gaussian: carregando…','Carregando os 60 mil splats. Toque para cancelar.');
  const record={};current=record;
  let timeout;
  const deadline=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('Tempo de carregamento excedido')),25000);});
  const stillCurrent=()=>{if(token!==generation)throw new Error('Cancelado');};
  try{
   const work=(async()=>{
    const {GaussianSplatRenderer,SplatMesh}=await loadLibrary();stillCurrent();
    if(renderer.getContext().isContextLost())throw new Error('Contexto WebGL perdido');
    const layer=record.layer=new GaussianSplatRenderer({renderer,autoUpdate:false,depthTest:true,depthWrite:false,minPixelRadius:.15,preBlurAmount:.15,minSortIntervalMs:70});
    const mesh=record.mesh=new SplatMesh({url:ASSET,maxSh:0});
    // The pilot takes exactly the same model transform as instance #1.
    const transform=new Matrix4();statues.getMatrixAt(1,transform);
    transform.decompose(mesh.position,mesh.quaternion,mesh.scale);
    mesh.name='Guardião direito · Gaussian Splatting';
    group.add(mesh);scene.add(layer);
    await mesh.initialized;stillCurrent();
    if(mesh.numSplats!==60000)throw new Error('Quantidade de splats inesperada: '+mesh.numSplats);
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    await layer.update({scene,camera,waitForSort:true});stillCurrent();
    // Do not remove the original until the data and initial sort are ready.
    if(layer.activeSplats<=0||layer.reportedRenderError)throw new Error('Não foi possível preparar os splats');
    if(renderer.debug){
     record.previousShaderHook=renderer.debug.onShaderError;
     record.shaderHook=(...args)=>{record.shaderFailed=true;if(record.previousShaderHook)record.previousShaderHook(...args);else console.warn('Falha GLSL durante teste Gaussian');};
     renderer.debug.onShaderError=record.shaderHook;
    }
    layer.autoUpdate=true;state='on';statues.count=1;renderer.shadowMap.needsUpdate=true;
    label('Gaussian: ligado','Guardião direito em Gaussian Splatting; esquerdo em malha original. Toque para voltar.');
   })();
   await Promise.race([work,deadline]);
  }catch(error){if(token===generation){console.warn('Gaussian pilot fallback:',error);remove('error');}}
  finally{clearTimeout(timeout);}
 }
 button.onclick=()=>{if(state==='on'||state==='loading')remove();else void enable();};
 button.hidden=true; label('Gaussian: desligado','Testar Gaussian Splatting no guardião direito');
 return {
  zoneChanged(zone){inPalace=zone==='palace';button.hidden=!inPalace;if(!inPalace&&state!=='off')remove();},
  afterRender(){if(state==='on'&&(current?.layer?.reportedRenderError||current?.shaderFailed))remove('error');},
  fallback(){if(state==='on'||state==='loading'){remove('error');return true;}return false;},
  get active(){return state==='on';}
 };
}
