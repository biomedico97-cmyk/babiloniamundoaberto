export const routes=[
{title:'A chegada à Babilônia',steps:[{x:0,z:132,label:'Margem do Eufrates'},{x:0,z:76,label:'Portão de Ishtar'},{x:0,z:48,label:'Via Processional'}],reward:30},
{title:'Rota dos comerciantes',steps:[{x:0,z:24,label:'Entrada do mercado'},{x:0,z:0,label:'Cruzamento central'},{x:0,z:48,label:'Retorno pela Via Processional'}],reward:45},
{title:'O decreto do rei',steps:[{x:0,z:-24,label:'Acesso ao palácio'},{x:0,z:-48,label:'Via real'},{x:0,z:-96,label:'Caminho dos escribas'}],reward:60},
{title:'Os segredos dos jardins',steps:[{x:0,z:62,label:'Acesso aos jardins'},{x:0,z:87,label:'Margem norte'},{x:0,z:48,label:'Retorno à cidade'}],reward:75},
{title:'O segredo de Nabucodonosor',reward:250,steps:[
{x:0,z:-24,label:'Investigue o desaparecimento',story:'Um mensageiro deixou um selo real partido. A tabuleta desaparecida foi levada em direção ao mercado.'},
{x:0,z:24,label:'Examine a pista do mercado',story:'Você encontra um fragmento de argila: “Onde as águas sustentam a cidade, procure a marca do leão.”'},
{x:0,z:115,label:'Procure a marca na ponte',story:'Sob a marca do leão há uma inscrição. Decifre o enigma para descobrir o esconderijo.',question:'Qual rio atravessa Babilônia?',answers:['Nilo','Eufrates','Jordão'],correct:1},
{x:0,z:62,label:'Recupere a tabuleta nos jardins',story:'A tabuleta está escondida em um recipiente junto ao caminho dos jardins. Você recuperou a inscrição real.'},
{x:0,z:-24,label:'Devolva a tabuleta ao palácio',story:'O selo corresponde ao registro real. A tabuleta foi devolvida. Recompensa: 250 siclos.'}
]},
{title:'Os vigias do Portão de Ishtar',reward:300,steps:[
{x:0,z:76,label:'Fale com o vigia do Portão de Ishtar',story:'O vigia do Portão de Ishtar relata sinais de uma caravana atrasada vindo da Ponte Real.'},
{x:0,z:115,label:'Verifique a Ponte Real',story:'Na cabeceira da Ponte Real você encontra uma caixa de especiarias selada com o emblema dos mercadores.'},
{x:-11,z:24,label:'Entregue o selo no Mercado',story:'O mercador reconhece o selo, mas pede a senha da caravana para liberar a carga.',question:'Qual é a grande avenida que liga o Portão de Ishtar ao centro de Babilônia?',answers:['Via Real','Via Processional','Rua do Porto'],correct:1},
{x:0,z:48,label:'Informe a patrulha na Via Processional',story:'A patrulha confirma que a caravana chegou em segurança ao mercado. Recompensa: 300 siclos.'}
]}
];
let state={mission:0,step:0};try{const s=JSON.parse(localStorage.getItem('babylon-map-quests-v1'));if(s&&Number.isInteger(s.mission)&&s.mission>=0&&s.mission<=routes.length&&Number.isInteger(s.step)&&s.step>=0&&s.step<(routes[s.mission]?.steps.length||1))state=s;}catch{}
const save=()=>{try{localStorage.setItem('babylon-map-quests-v1',JSON.stringify(state));}catch{}};
export function resetQuests(){state={mission:0,step:0};save();}
export function target(){return routes[state.mission]?.steps[state.step];}
export function questNear(zone,p){const t=target();return zone==='city'&&t&&Math.hypot(p.x-t.x,p.z-t.z)<4;}
let reading=false;
export function advanceQuest(zone,p,reward){if(!questNear(zone,p))return false;if(reading)return true;const m=routes[state.mission],t=target();if(t.story){reading=true;const dialog=document.createElement('dialog');dialog.style.cssText='width:min(88vw,420px);background:#192820;color:#fff0cc;border:1px solid #d9b66b;border-radius:12px;padding:20px;z-index:9999';const title=document.createElement('h2');title.textContent=t.label;const body=document.createElement('p');body.textContent=t.story;dialog.append(title,body);const feedback=document.createElement('p');dialog.append(feedback);const finish=()=>{dialog.close();dialog.remove();reading=false;completeStep(m,reward);};for(const [i,label] of (t.answers||['Continuar']).entries()){const b=document.createElement('button');b.textContent=label;b.style.cssText='display:block;margin:8px 0;padding:10px;width:100%';b.onclick=()=>{if(t.answers&&i!==t.correct){feedback.textContent='A inscrição não corresponde. Tente novamente.';return;}finish();};dialog.append(b);}dialog.addEventListener('cancel',()=>{reading=false;dialog.remove();});document.body.append(dialog);if(document.pointerLockElement)document.exitPointerLock();dialog.showModal();return true;}completeStep(m,reward);return true;}
function completeStep(m,reward){state.step++;if(state.step===m.steps.length){state.mission++;state.step=0;reward(m.reward);}save();return true;}
export function questHUD(zone,p,active){const el=document.getElementById('quest-hud');if(!el)return;el.hidden=!active;const m=routes[state.mission],t=target();const msg=m?m.title+' · '+(state.step+1)+'/'+m.steps.length+' · '+t.label+(zone==='city'?' · '+Math.round(Math.hypot(p.x-t.x,p.z-t.z))+' m':' · Volte à cidade'):'Campanha de exploração concluída';if(el.textContent!==msg)el.textContent=msg;const list=document.getElementById('quest-list');if(list){const txt=routes.map((r,i)=>(i<state.mission?'✓ ':i===state.mission?'◆ ':'○ ')+r.title).join(' | ');if(list.textContent!==txt)list.textContent=txt;}}
export function drawQuestMarkers(ctx,px,pz,expanded){const t=target();if(!t)return;ctx.save();const x=px(t.x),y=pz(t.z),r=expanded?9:6;ctx.translate(x,y);ctx.fillStyle='#ffd35a';ctx.strokeStyle='#39240d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-r);ctx.lineTo(r,0);ctx.lineTo(0,r);ctx.lineTo(-r,0);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle='#30200c';ctx.font='bold '+(expanded?12:9)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('!',0,0);if(expanded){ctx.font='bold 11px system-ui';ctx.textBaseline='bottom';ctx.lineWidth=3;ctx.strokeStyle='#18251e';ctx.strokeText(t.label,0,-r-3);ctx.fillStyle='#fff4bd';ctx.fillText(t.label,0,-r-3);}ctx.restore();}
