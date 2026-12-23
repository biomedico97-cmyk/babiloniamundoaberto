// Original procedural cinematic underscore; no external assets.
export function createIntroScore(){
 let ctx=null,bus=null;
 function stop(){const old=ctx;ctx=null;bus=null;if(old)old.close().catch(()=>{});}
 function start(){stop();const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
 try{ctx=new AC();const c=ctx;bus=c.createGain();bus.gain.value=.26;bus.connect(c.destination);c.resume().catch(()=>{});
 const t=c.currentTime+.08;const hz=n=>440*2**((n-69)/12);
 function note(n,at,dur,vol,type='sine',attack=.12){const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.value=hz(n);g.gain.setValueAtTime(0,t+at);g.gain.linearRampToValueAtTime(vol,t+at+attack);g.gain.exponentialRampToValueAtTime(.0001,t+at+dur);o.connect(g);g.connect(bus);o.start(t+at);o.stop(t+at+dur+.02);}
 const chords=[[38,45,50,53],[34,41,46,50],[36,43,48,51],[38,45,50,57]];
 chords.forEach((ch,i)=>ch.forEach((n,j)=>{note(n,i*5,5.5,j===0?.25:.10,'sine',1.2);note(n+12,i*5,5.3,.085,'triangle',1.5);note(n+19,i*5+.15,5.1,.025,'sawtooth',1.7);}));
 [62,65,69,74].forEach((n,i)=>note(n,18.1+i*.28,1.6,.16,'triangle',.18));
 [0,4,8,12,15.15,18.2].forEach((at,i)=>{note(29,at,.8,i===5?.32:.18,'sine',.035);note(36,at+.08,.35,.08,'triangle',.025);});[62,65,63,62,57,60,62,66].forEach((n,i)=>note(n,.4+i*2.05,1.65,.095,'triangle',.3));
 bus.gain.setValueAtTime(.26,t);
 }catch(e){stop();console.warn('Trilha introdutória indisponível',e);}
 }function sync(time,speaking){if(!ctx||!bus)return;const level=time>=18.1? .58 : speaking?.24:.42;bus.gain.setTargetAtTime(level*Math.max(0,Math.min(1,(20-time)/.7)),ctx.currentTime,.12);}return {start,stop,sync};
}
