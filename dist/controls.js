export function createControls(){
 const stick=document.getElementById('virtual-stick'),knob=stick.firstElementChild;let x=0,y=0,id=null,prev=[];
 function move(e){const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,m=Math.max(1,Math.hypot(dx,dy)/(r.width*.32));x=dx/m/(r.width*.32);y=-dy/m/(r.height*.32);knob.style.transform='translate('+dx/m+'px,'+dy/m+'px)';}
 function reset(){id=null;x=y=0;knob.style.transform='';}
 stick.addEventListener('pointerdown',e=>{e.preventDefault();if(id!==null)return;id=e.pointerId;stick.setPointerCapture(id);move(e);});stick.addEventListener('pointermove',e=>{if(e.pointerId===id)move(e);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(ev,e=>{if(e.pointerId===id)reset();});window.addEventListener('blur',reset);
 const dead=v=>Math.abs(v)>.16?Math.sign(v)*(Math.abs(v)-.16)/.84:0;
 return {read(){const p=Array.from(navigator.getGamepads?.()||[]).find(g=>g&&g.mapping==='standard');const b=p?p.buttons.map(v=>v.pressed):[];const edge=i=>!!b[i]&&!prev[i];const out={x:Math.max(-1,Math.min(1,x+dead(p?.axes[0]||0))),y:Math.max(-1,Math.min(1,y-dead(p?.axes[1]||0))),lookX:dead(p?.axes[2]||0),lookY:dead(p?.axes[3]||0),run:!!(b[10]||b[7]),jump:!!b[0],jumpEdge:edge(0),interact:edge(2),dive:edge(1),menu:edge(9)};prev=b;return out;}};
}
