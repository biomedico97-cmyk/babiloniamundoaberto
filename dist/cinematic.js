import {createIntroScore} from './intro-score.js?v=543';
import * as T from './vendor/three.module.js';
export function createCinematic(camera,canvas,onStop, soundEnabled=()=>true){
 const overlay=document.getElementById('cinematic-overlay'),caption=document.getElementById('cinematic-caption');
 const shots=[
 {p:[-18,38,150],q:[0,26,112],a:[0,3,65],b:[0,4,65],text:'BABILÔNIA · 605 a.C.'},
 {p:[0,26,112],q:[8,19,76],a:[0,4,65],b:[24,5,62],text:'Os jardins do reino'},
 {p:[8,19,76],q:[0,25,10],a:[24,5,62],b:[24,5,-24],text:'O caminho para o palácio'},
 {p:[0,25,10],q:[0,8,151],a:[24,5,-24],b:[0,1.5,144],text:'A história de Daniel começa'}];
 const voice=new Audio('./assets/voices/intro-pt-BR.mp3');voice.preload='auto';voice.volume=.95;
 const subtitles=[[0,3.7,'Às margens do Eufrates, ergue-se Babilônia.'],[3.7,7.3,'Uma cidade de ouro, poder e mistérios.'],[7.3,11.4,'Sob o reinado de Nabucodonosor, um jovem chamado Daniel'],[11.4,15.1,'enfrentará desafios capazes de transformar o destino de um império.'],[15.7,18.1,'Sua jornada começa agora.']];
 const score=createIntroScore();
 let elapsed=0,active=false;const v=new T.Vector3(),w=new T.Vector3();
 function stop(){if(!active)return;active=false;score.stop();voice.pause();voice.currentTime=0;overlay.hidden=true;document.body.classList.remove('cinematic-playing');onStop();}
 return {get active(){return active;},start(){elapsed=0;active=true;voice.currentTime=0;if(soundEnabled()){voice.addEventListener('playing',()=>{if(active)score.start();},{once:true});voice.play().catch(()=>{});}overlay.hidden=false;document.body.classList.add('cinematic-playing');if(document.pointerLockElement===canvas)document.exitPointerLock();},stop,update(dt){if(!active)return;elapsed+=dt;const i=Math.floor(elapsed/5);if(i>=shots.length){stop();return;}const s=shots[i],t=(elapsed%5)/5,u=t*t*(3-2*t);camera.position.fromArray(s.p).lerp(v.fromArray(s.q),u);camera.lookAt(w.fromArray(s.a).lerp(v.fromArray(s.b),u));if(!soundEnabled()){score.stop();if(!voice.paused)voice.pause();}const time=voice.paused?elapsed:voice.currentTime;const line=subtitles.find(([a,b])=>time>=a&&time<b);score.sync(time,!!line);caption.textContent=line?.[2]||s.text;}};
}
