import {readSave,loadSettings,saveSettings,normalizeSettings} from './game-save.js';
const $=id=>document.getElementById(id);
const locations={city:'Cidade de Babilônia',market:'Mercado da Via Processional',gardens:'Jardins Suspensos',palace:'Palácio Real'};
let settings=loadSettings(),saved=readSave(),ready=false,mode='home',page='main',callbacks={},currentLocation=locations.city,storageAvailable=true;
const elements=['main','settings','controls','confirm'];
function setPage(name){
 page=name;
 for(const p of elements)$('menu-'+p).hidden=p!==name;
 $('menu-back').hidden=name==='main';
 if(name!=='main')requestAnimationFrame(()=>{if(page===name)$('menu-back').focus({preventScroll:true});});
}
function paint(){
 $('panel').dataset.mode=mode;
 $('menu-context').textContent=mode==='pause'?'Jogo pausado': 'A história de Daniel';
 $('intro-title').textContent=mode==='pause'?'Babilônia':'Babilônia';
 $('intro-description').textContent=mode==='pause'?currentLocation:'Explore a cidade de Nabucodonosor e descubra o mundo de Daniel.';
 $('start').textContent=!ready?'Carregando mundo…':mode==='pause'||saved?'Continuar':'Novo jogo';
 $('start').disabled=!ready;
 $('new-game').hidden=mode==='pause'||!saved;
 $('new-game').disabled=!ready;
 $('save-exit').hidden=mode!=='pause';
 $('save-exit').disabled=!ready;
 $('menu-save-info').hidden=!saved||mode==='pause';
 if(saved){const date=new Date(saved.updated);const formatted=Number.isFinite(date.getTime())?date.toLocaleString('pt-BR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}):'';$('menu-save-info').textContent=locations[saved.zone]+(formatted?' · '+formatted:'');}
 $('menu-quality').value=settings.quality;
 $('menu-audio').checked=settings.sound;
 $('menu-camera').value=settings.thirdPerson?'third':'first';
 $('menu-status').textContent=storageAvailable?'':'O navegador não permitiu salvar. O progresso fica apenas nesta sessão.';
}
export function applySettings(patch,{notify=true}={}){
 settings=normalizeSettings({...settings,...patch});
 storageAvailable=saveSettings(settings);
 paint();if(notify)callbacks.settings?.({...settings});
 return {...settings};
}
export function getSettings(){return {...settings};}
export function configureMenu(next){
 callbacks=next;ready=true;$('error').textContent='';paint();
 callbacks.settings?.({...settings});
}
export function setMenuError(text){ready=false;paint();$('start').textContent='Motor indisponível';$('error').textContent=text;}
export function markSave(value,ok=true){saved=value||readSave();storageAvailable=ok;paint();}
export function setLocation(zone){currentLocation=locations[zone]||locations.city;if(mode==='pause')paint();}
export function showMenu(next='pause'){mode=next;setPage('main');paint();$('panel').hidden=false;document.body.classList.add('game-menu-open');document.body.classList.toggle('game-paused',mode==='pause');requestAnimationFrame(()=>{if(! $('panel').hidden&&!$('start').disabled)$('start').focus({preventScroll:true});});}
export function hideMenu(){$('panel').hidden=true;document.body.classList.remove('game-menu-open','game-paused');}
export function menuEscape(){if(page!=='main'){setPage('main');return true;}return false;}
function startNew(){if(!ready)return;setPage('main');callbacks.newGame?.();}
$('start').addEventListener('click',()=>{if(!ready)return;if(mode==='pause')callbacks.resume?.();else if(saved)callbacks.continue?.(saved);else startNew();});
$('new-game').addEventListener('click',()=>{if(ready)setPage(saved?'confirm':'main');if(!saved)startNew();});
$('confirm-new').addEventListener('click',startNew);
$('save-exit').addEventListener('click',()=>{if(!ready)return;callbacks.saveExit?.();showMenu('home');});
$('open-settings').addEventListener('click',()=>setPage('settings'));
$('open-controls').addEventListener('click',()=>setPage('controls'));
$('menu-back').addEventListener('click',()=>{setPage('main');requestAnimationFrame(()=>$('open-settings').focus({preventScroll:true}));});
$('cancel-new').addEventListener('click',()=>setPage('main'));
$('menu-quality').addEventListener('change',e=>applySettings({quality:e.target.value}));
$('menu-audio').addEventListener('change',e=>applySettings({sound:e.target.checked}));
$('menu-camera').addEventListener('change',e=>applySettings({thirdPerson:e.target.value==='third'}));
document.addEventListener('keydown',e=>{if(!$('panel').hidden&&e.key==='Escape'&&menuEscape()){e.preventDefault();e.stopImmediatePropagation();}},true);
paint();
