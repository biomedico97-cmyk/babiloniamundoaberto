// Original procedural cinematic underscore; no external assets.
export function createIntroScore(){
 let ctx=null,bus=null;
 function stop(){const old=ctx;ctx=null;bus=null;if(old)old.close().catch(()=>{});}
 function start(){stop();const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 try{ctx=new AC();const c=ctx;bus=c.createGain();bus.gain.value=.65;bus.connect(c.destination);c.resume().catch(()=>{});
 const t=c.currentTime+.08;const hz=n=>440*2**((n-69)/12);
 function note(n,at,dur,vol,type='sine',attack=.12){const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=hz(n);g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(vol,t+at+attack);g.gain.exponentialRampToValueAtTime(.0001,t+at+dur);o.connect(g);g.connect(bus);o.start(t+at);o.stop(t+at+dur+.02);}
 const chords=[[38,45,50,53],[34,41,46,50],[36,43,48,51],[38,45,50,57]];
 chords.forEach((ch,i)=>ch.forEach((n,j)=>{note(n,i*5,5.5,j===0?.32:.18,'sine',1.2);note(n+12,i*5,5.3,.045,'triangle',1.5);}));
 [62,63,66,65,62,57,60,62,66,67,65,62].forEach((n,i)=>note(n,1+i*1.45,1.8,.23,'triangle',.05));
 for(let i=0;i<10;i++)note(29,i*2,.55,.2,'sine',.025);
 bus.gain.setValueAtTime(.65,t);bus.gain.setValueAtTime(.65,t+17);bus.gain.linearRampToValueAtTime(0,t+20);
 }catch(e){stop();console.warn('Trilha introdutória indisponível',e);}
 }return {start,stop};
}
