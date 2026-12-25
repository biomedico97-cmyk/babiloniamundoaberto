import * as THREE from './vendor/three.module.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';

// The model is normalized offline to +X, with its original skin and idle.
// Never modify bind-pose bones procedurally before playing imported clips.
// Median support-phase ankle speed (m/s), measured on the normalized GLB.
const supportSpeed={walk:1.435,run:3.445,wade:1.435};
export function gaitRate(state,dt,dx,dz){
 const stride=supportSpeed[state];
 return stride&&dt>0?THREE.MathUtils.clamp(Math.hypot(dx,dz)/dt/stride,.30,1.55):1;
}
// Eixos de dobra medidos no próprio esqueleto, em coordenadas locais de cada osso.
// Varredura de 5° em todo o círculo procurando o giro que mais leva o pulso para a frente
// do personagem: cotovelo e ombro coincidem em (-0.57,0,-0.82) e o snap do pulso é -Z.
// O +Y local é o eixo do osso (girar nele não move a ponta), então a dobradiça real nunca
// é X nem Z puros -- assumir isso é o que fazia o braço virar ao meio do giro.
const FLEX=new THREE.Vector3(-.57,0,-.82),SNAP=new THREE.Vector3(.09,0,-1);
const YAXIS=new THREE.Vector3(0,1,0),XAXIS=new THREE.Vector3(1,0,0),ZAXIS=new THREE.Vector3(0,0,1);
// Durações travadas nos números que o duelo já usa: ataque .42s, trava .52s. Mexer aqui
// mexeria no DPS do jogador contra o soldado, então a coreografia cabe dentro de .42s.
const ATTACK=.42; // WIND/HIT/FOLLOW não existem mais: o tempo do golpe está nas chaves da tabela CUT.
const smooth=(a,b,t)=>{const x=THREE.MathUtils.clamp((t-a)/(b-a),0,1);return x*x*(3-2*x);};

export function createBronzeSword({grip=.16,blade=.68}={}){
 const sword=new THREE.Group();
 const gripMat=new THREE.MeshStandardMaterial({color:0x4a2c16,roughness:.85});
 const goldMat=new THREE.MeshStandardMaterial({color:0xd8a848,metalness:.85,roughness:.25});
 const bladeMat=new THREE.MeshStandardMaterial({color:0xc9d2db,metalness:.88,roughness:.22,emissive:0x1b222c,emissiveIntensity:.15});
 // Guarda e lâmina acompanham o cabo: um cabo encurtado com a guarda ainda em y=.17 deixaria
 // centímetros de madeira nua entre o punho fechado e o metal.
 const guardY=grip+.01,bladeY=guardY+.014+blade/2,total=bladeY+blade/2+.11;
 const gripMesh=new THREE.Mesh(new THREE.CylinderGeometry(.019,.022,grip,8),gripMat);gripMesh.position.y=grip/2;sword.add(gripMesh);
 const pommel=new THREE.Mesh(new THREE.SphereGeometry(.032,8,8),goldMat);pommel.position.y=-.01;sword.add(pommel);
 const guard=new THREE.Mesh(new THREE.BoxGeometry(.18,.028,.042),goldMat);guard.position.y=guardY;sword.add(guard);
 const bladeMesh=new THREE.Mesh(new THREE.BoxGeometry(.044,blade,.014),bladeMat);bladeMesh.position.y=bladeY;bladeMesh.castShadow=true;sword.add(bladeMesh);
 const tip=new THREE.Mesh(new THREE.ConeGeometry(.026,.11,4),bladeMat);tip.position.y=bladeY+blade/2+.055;tip.rotation.y=Math.PI*.25;sword.add(tip);
 sword.userData.grip=grip;sword.userData.length=total;
 return sword;
}
// Socket da empunhadura derivado da anatomia do próprio modelo, não chutado.
//
// COMO SE SEGURA UMA ESPADA. O cabo não continua os dedos nem sai pelo pulso: ele ATRAVESSA a
// palma, encostado na prega que vai do calcanhar da mão (lado do mindinho) até a base do
// indicador, e os quatro dedos fecham por cima dele. A lâmina sai pelo lado do indicador; o
// pomo fica do lado do mindinho, abaixo do punho. É por isso que uma mão fechada em volta de
// um cabo parece um punho, e não uma mão apontando.
//
// A versão anterior montava o eixo da lâmina de 40,5° em cima da direção dos dedos -- a espada
// saía quase pela ponta dos dedos. Medido no modelo: só o indicador encostava no cabo (0,000 m)
// enquanto médio, anelar e mindinho ficavam a 2,2 / 3,8 / 4,4 cm do eixo, em todos os frames,
// parado e golpeando. Eixo certo: a linha dos nós (Index1 − Pinky1), que atravessa a palma.
//
// Tudo em coordenadas LOCAIS do osso da mão. Os nós são filhos diretos do pulso e não se movem
// em relação a ele em nenhum frame de nenhum clipe, então a empunhadura não deriva durante o golpe.
export function gripFrame(hand){
 const kid=n=>hand.children.find(c=>c.name.endsWith(n));
 const idx=kid('Index1'),pink=kid('Pinky1'),mid=kid('Middle1'),ring=kid('Ring1');
 if(!idx||!pink||!mid)return null;
 // Linha dos nós: atravessa a palma do mindinho ao indicador. É o eixo do cabo.
 const axis=idx.position.clone().sub(pink.position);if(axis.lengthSq()<1e-8)return null;
 const width=axis.length();axis.normalize();
 // Direção dos dedos: do pulso para o nó do médio. O cabo cruza isso, não acompanha.
 const finger=mid.position.clone().normalize();
 // Normal da palma: (dedos × linha dos nós). O sinal é medido, não suposto -- no modelo o +Z do
 // pulso aponta para as costas da mão, então a conta tem de terminar apontando para a palma.
 const palm=new THREE.Vector3().crossVectors(finger,axis).normalize();
 // Posição do cabo dentro da palma, procurada por varredura e não estimada: para cada
 // deslocamento ao longo dos dedos e da normal da palma, mediu-se a distância das falanges
 // (nós 2 e 3 dos quatro dedos) até o eixo do cabo. O mínimo cai rente aos nós e a 3,5 cm para
 // o lado da palma -- rms de 11 mm, com a pior falange a 15 mm. Os valores anteriores
 // (recuar 30% e entrar 16% do comprimento do dedo) punham o cabo 2 cm ao lado da mão, com os
 // quatro dedos igualmente longe dele a 3,3-3,9 cm: a espada passava ao lado do punho, não por dentro.
 const palmDepth=mid.position.length(),knuckleMid=idx.position.clone().add(pink.position).multiplyScalar(.5);
 const center=knuckleMid.clone()
  .addScaledVector(finger,palmDepth*.05)
  .addScaledVector(palm,palmDepth*.365);
 // Base da espada: y = eixo do cabo, z = normal da palma, x completa (mão direita).
 const z=palm.clone().addScaledVector(axis,-palm.dot(axis)).normalize();
 const x=new THREE.Vector3().crossVectors(axis,z);
 // Eixo de enrolar das falanges: a dobradiça de um dedo fechando sobre o cabo é a própria
 // linha dos nós, então o giro que leva a ponta do dedo para a palma é (dedos × palma).
 const curl=new THREE.Vector3().crossVectors(finger,palm).normalize();
 return {axis,x,z,curl,palm,finger,center,knuckleWidth:width,reach:width,palmDepth,
  axisToFinger:Math.acos(THREE.MathUtils.clamp(Math.abs(axis.dot(finger)),-1,1))};
}
export function createDaniel(gltf){
 const root=new THREE.Group(),model=gltf.scene;root.add(model);
 let skinned=0;model.traverse(o=>{if(o.isSkinnedMesh)skinned++;if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;}});
 if(!skinned)throw new Error('Daniel sem esqueleto de deformação');
 model.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(model,true);
 const height=bounds.max.y-bounds.min.y;if(!Number.isFinite(height)||height<.1)throw new Error('Escala inválida para Daniel');
 model.position.y-=bounds.min.y;root.scale.setScalar(1.8/height);
 const mixer=new THREE.AnimationMixer(model),actions={};
 for(const clip of gltf.animations)actions[clip.name.toLowerCase()]=mixer.clipAction(clip);
 for(const name of ['idle','walk','run','jump','swim'])if(!actions[name])throw new Error('Animação ausente: '+name);
 actions.wade=mixer.clipAction(actions.walk.getClip().clone());
 actions.jump.setLoop(THREE.LoopOnce,1);actions.jump.clampWhenFinished=true;
 const bones={};model.traverse(o=>{if(o.isBone)bones[o.name.replace(/^mixamorig:?/,'')]=o;});
 const {RightHand:rightHand,RightArm:rightArm,RightForeArm:rightForeArm}=bones;
 const frame=rightHand?gripFrame(rightHand):null;
 // Cabo do tamanho da largura da mão: numa empunhadura de uma mão só, o punho ocupa o vão
 // entre o mindinho e o indicador, com o pomo saindo alguns centímetros abaixo do mindinho.
 const sword=createBronzeSword(frame?{grip:THREE.MathUtils.clamp(frame.knuckleWidth*1.35,.10,.14),blade:.56}:{});
 const tipNode=new THREE.Object3D(),midNode=new THREE.Object3D();
 if(frame){
  // O meio do cabo fica no centro da palma; a guarda sai pelo lado do indicador, o pomo pelo
  // lado do mindinho. Como o eixo ATRAVESSA a mão, a lâmina fica a ~90° dos dedos -- é isso que
  // faz a espada parecer empunhada em vez de espetada na ponta dos dedos.
  sword.position.copy(frame.center).addScaledVector(frame.axis,-sword.userData.grip/2);
  sword.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(frame.x,frame.axis,frame.z));
  tipNode.position.set(0,sword.userData.length,0);midNode.position.set(0,sword.userData.length*.55,0);
  sword.add(tipNode,midNode);
 }else if(rightHand){sword.position.set(0,.07,.03);sword.rotation.set(Math.PI*.48,0,-Math.PI*.12);}
 if(rightHand)rightHand.add(sword);
 // Fechar a mão no cabo. Em todos os clipes a mão do modelo fica semiaberta, e espada na mão
 // semiaberta lê como um pau equilibrado na palma, não como algo empunhado. Os alvos são os
 // ângulos de uma volta completa em torno de um cabo de 3,5 cm: MCP ~70°, PIP ~90°, DIP ~60°.
 // Não é um giro fixo acrescentado -- é o complemento até o alvo, medido no próprio frame do
 // clipe, então se a animação já fecha o dedo nada é acrescentado e não dobra duas vezes.
 const curlSetup=[];
 if(frame&&rightHand){
  const target={Index:[1.62,2.02,1.32],Middle:[1.62,2.02,1.32],Ring:[1.52,1.94,1.26],Pinky:[1.40,1.80,1.18],Thumb:[.92,.86,.66]};
  const handQ=rightHand.getWorldQuaternion(new THREE.Quaternion()),curl=frame.curl;
  // Vetor do frame do pulso para o frame de um osso: R_osso^-1 · R_pulso · v. A ordem importa
  // -- R_pulso · R_osso^-1 dá um eixo torto de até 90° e o dedo enrola de lado.
  const axisIn=bone=>new THREE.Quaternion().copy(bone.getWorldQuaternion(new THREE.Quaternion())).invert().multiply(handQ);
  for(const [name,angles] of Object.entries(target)){
   for(let k=1;k<=3;k++){
    const bone=bones['RightHand'+name+k],child=bones['RightHand'+name+(k+1)],prev=k>1?bones['RightHand'+name+(k-1)]:rightHand;
    // A terceira falange não tem osso filho (não existe Index4), então não há como medir o
    // ângulo dela por geometria: dobra direto pelo alvo, que é o que uma pontinha de dedo faz.
    if(!bone||!prev)continue;
    const axisLocal=curl.clone().applyQuaternion(axisIn(bone)).normalize();
    curlSetup.push({bone,prev,next:child,axis:axisLocal,target:angles[k-1]});
   }
  }
  // O polegar fica de fora do aperto, e isso é medido, não esquecido: neste modelo o nó dele
  // está a 60 mm da linha dos nós enquanto o polegar inteiro mede 55 mm, e com o cabo na posição
  // correta (dentro do punho) o nó do polegar fica a 86,9 mm do eixo -- mesmo esticado na direção
  // exata, a ponta para a 31,8 mm do cabo. Varredura em todas as rotações possíveis da base
  // confirma: não existe ângulo que o encoste. Aproximar o cabo até o polegar custaria caro --
  // medido, a pior falange dos quatro dedos saltaria de 19 mm para 73 mm, e a mão deixaria de
  // segurar a espada. Então o punho fecha com quatro dedos, como uma mão que segura de fato, e o
  // polegar acompanha a curvatura do punho sem tocar o cabo. Consertar isso exigiria um modelo
  // com polegar mais longo ou mais alto na palma, não mais uma linha de código aqui.
  if(bones.RightHandThumb1&&frame.palm)curlSetup.push({bone:bones.RightHandThumb1,prev:rightHand,next:bones.RightHandThumb2,
   axis:frame.palm.clone().applyQuaternion(axisIn(bones.RightHandThumb1)).normalize(),target:.85});
 }
 function applyGrip(weight){
  // O ângulo do dedo é medido pela geometria (entrada × saída na articulação), não pela
  // rotação relativa entre os frames dos ossos: numa mão mixamo o frame do filho já vem
  // girado ~90° do pai no bind, e subtrair isso dava "dedo já dobrado" o tempo todo --
  // a mão não fechava nada e a espada ficava apoiada aberta.
  const dir=(a,b2)=>b2.clone().sub(a).normalize(),off=new THREE.Vector3();
  const turn=j=>{if(!j.next)return 0;const p=j.prev.getWorldPosition(off.clone()),a=j.bone.getWorldPosition(off.clone()),b2=j.next.getWorldPosition(off.clone());
   const vin=dir(p,a),vout=dir(a,b2);return Math.acos(THREE.MathUtils.clamp(vin.dot(vout),-1,1));};
  const live=curlSetup.map(turn);
  for(let i=0;i<curlSetup.length;i++){
   const j=curlSetup[i],want=THREE.MathUtils.clamp(j.target-live[i],0,2)*weight;
   twist(j.bone,j.axis,want);
  }
 }
 // Rastro sobre o caminho real da ponta: as posições vêm da própria lâmina a cada frame,
 // então o arco não tem como descolar do golpe por mais que a coreografia mude.
 const TRAIL=9,ribbon=new THREE.BufferGeometry();
 const ribbonPos=new Float32Array(TRAIL*2*3),ribbonCol=new Float32Array(TRAIL*2*4);
 ribbon.setAttribute('position',new THREE.BufferAttribute(ribbonPos,3));
 ribbon.setAttribute('color',new THREE.BufferAttribute(ribbonCol,4));
 ribbon.setIndex(Array.from({length:TRAIL-1},(_,i)=>[i*2,i*2+1,i*2+2,i*2+2,i*2+1,i*2+3]).flat());
 const slashArc=new THREE.Mesh(ribbon,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
 slashArc.frustumCulled=false;slashArc.visible=false;root.add(slashArc); // some o rastro no frame em que ele ainda
 // não tem histórico: geometria zerada já não desenharia nada, mas clonar o rig (market.js copia o
 // root inteiro) não pode herdar um rastro armado na cena.
 // Snapshot da pose pura do clipe. O three só escreve num osso quando o valor amostrado da
 // trilha mudou desde o último frame (VersionedPropertyMap pula a gravação redundante): em 60
 // FPS metade dos frames não muda nada, e qualquer delta procedural aplicado sobre um osso
 // assim sobrevive ao mixer e acumula. Medido: o joelho da guarda dobrava 8° por frame até
 // 133° e o tornozelo subia 50 cm em um segundo. Restaurar antes de reaplicar é o que torna o
 // resto da pose determinístico, qualquer que seja a cobertura de trilhas do clipe.
 const posed=Object.values(bones),snapQ=posed.map(b=>b.quaternion.clone()),snapP=posed.map(b=>b.position.clone());
 let state='idle',attackTimer=0,attackCooldown=0,variant=2,guardHold=0,guardOn=false,guardLevel=0,aimYaw=0,aimOn=false;
 const tipHistory=[];
 const q=new THREE.Quaternion(),tmp=new THREE.Vector3(),tmp2=new THREE.Vector3();
 actions.idle.play();mixer.update(0);
 root.rotation.y=Math.PI*.5;
 // Delta sobre o clipe: o mixer escreve as rotações antes daqui, então nada acumula entre
 // frames. Composição por quatérnio -- mexer em .rotation.x e .rotation.z por cima de um
 // quatérnio vindo de importação reconverte para Euler e gimbal-loca no meio do giro.
 function twist(bone,axis,angle){if(!bone||!angle)return;bone.quaternion.multiply(q.setFromAxisAngle(axis,angle));}
 // Deslocamento sobre a pose do frame. Com o snapshot acima o acúmulo está contido, e o
 // `+=` continua respeitando a trilha de posição do Hips (que o idle anima de verdade).
 function place(bone,dx,dy,dz){if(!bone)return;bone.position.x+=dx;bone.position.y+=dy;if(dz)bone.position.z+=dz;}
 // Altura dos tornozelos no espaço da raiz. É o ponto de apoio da correção: ao dobrar os
 // joelhos, a pelve desce exatamente o tanto que os tornozelos desceriam, e a sola continua
 // no chão sem que eu precise saber onde a sola está no frame do osso do pé.
 function ankleY(){root.updateMatrixWorld(true);let sum=0,n=0;for(const name of ['LeftFoot','RightFoot']){const b=bones[name];if(!b)continue;tmp.set(0,0,0);b.localToWorld(tmp);root.worldToLocal(tmp);sum+=tmp.y;n++;}return n?sum/n:0;}
 // Variantes: 0 corte diagonal, 1 corte invertido, 2 estocada. Clicar em sequência troca o
 // golpe para o combo não virar o mesmo loop desenhado no ar.
 // Os valores são DELTAS sobre a guarda, com t=0 e t=1 valendo zero: é isso que torna o
 // começo e o fim do golpe contínuos. O envelope antigo partia de um pose engatilhada já no
 // frame zero, e a ponta saltava 32 m/s -- visível como um solavanco a cada clique.
 // Interpolação Catmull-Rom pelos checkpoints, que passa por eles com velocidade contínua:
 // suavizar cada trecho pararia o golpe justamente no frame do contato.
 function sample(keys,t){
  if(t<=keys[0][0])return keys[0][1];const n=keys.length-1;if(t>=keys[n][0])return keys[n][1];
  let i=0;while(i<n-1&&keys[i+1][0]<t)i++;
  if(!sample.m){sample.m=new Float64Array(keys.length);sample.d=new Float64Array(keys.length-1);}
  const m=sample.m,d=sample.d;
  for(let k=0;k<n;k++)d[k]=(keys[k+1][1]-keys[k][1])/(keys[k+1][0]-keys[k][0]);
  // Pontas com tangente zero: o golpe sai do repouso e volta a ele sem velocidade, então não
  // existe impulso no primeiro nem no último frame. Os checkpoints internos mantêm a tangente
  // que a curva precisa -- o contato não nasce parado, só o movimento começa e termina.
  m[0]=0;m[n]=0;
  // Fritsch-Carlson: Hermite monotônica. Os checkpoints do golpe são irregularmente
  // espaçados (.21/.50/.70/.88), e Catmull-Rom romaria acima do próprio valor nesses
  // degraus -- a ponta da espada saltava 70 m/s e nunca chegava à frente do corpo.
  // Aqui a curva passa por cada checkpoint sem ultrapassá-lo, com velocidade não nula
  // entre eles (o contato não pode nascer parado).
  for(let k=1;k<n;k++){
   if(d[k-1]*d[k]<=0)m[k]=0;
   else{const w1=2*keys[k+1][0]-keys[k][0],w2=2*keys[k][0]-keys[k-1][0];m[k]=3*(d[k-1]+d[k])/(w1/d[k-1]+w2/d[k]);}
  }
  const h=keys[i+1][0]-keys[i][0],x=(t-keys[i][0])/h,x2=x*x,x3=x2*x;
  return (2*x3-3*x2+1)*keys[i][1]+(x3-2*x2+x)*h*m[i]+(-2*x3+3*x2)*keys[i+1][1]+(x3-x2)*h*m[i+1];
 }
 const K=(...pairs)=>pairs;
 // Sinais medidos no esqueleto: +FLEX no braço e no antebraço leva o pulso para a FRENTE,
 // +X no braço traz o cotovelo para dentro (atravessa o corpo), +Y no quadril leva o ombro
 // direito para a frente, -Z na escápua projeta o ombro, +SNAP chibata a ponta para a frente.
 const CUT=[
  // Corte diagonal: engatilha alto e atras, o quadril gira primeiro, o tronco atrasa um passo,
  // a mao chega por ultimo. Contato em t=.40 (170 ms). Contato e continuacao vieram de busca
  // numerica: ajustam a ponta para terminar em (0.70, 0.46, -0.32) no espaco da raiz, partindo
  // de (1.07, 1.01, 0.41) na guarda -- abaixo e cruzando para a esquerda -- sob limites
  // articulares e com as pernas paradas. Sem limites, a mesma busca alcancava o alvo empurrando
  // o tronco 68 cm a frente: geometricamente certo, visualmente quebrado.
  {hipsYaw:K([0,0],[.21,-.07],[.40,.25],[.62,0.2725],[.86,0.066],[1,0]),
   torsoYaw:K([0,0],[.21,-.13],[.40,-.02],[.62,-0.015],[.86,-0.0055],[1,0]),
   lean:K([0,0],[.21,.03],[.40,.05],[.62,0.055],[.86,0.011],[1,0]),
   spineShift:K([0,0],[.21,-.004],[.40,.090],[.62,0.0862],[.86,0.0143],[1,0]),
   armFlex:K([0,0],[.21,.30],[.40,.14],[.62,0.185],[.86,0.0605],[1,0]),
   armAdd:K([0,0],[.21,-.52],[.40,.80],[.62,0.865],[.86,0.2035],[1,0]),
   elbow:K([0,0],[.21,.92],[.40,.10],[.62,0.06],[.86,0.165],[1,0]),
   snap:K([0,0],[.21,-.30],[.40,-.26],[.62,-0.3],[.86,-0.0825],[1,0]),
   twist:K([0,0],[.21,.26],[.40,.17],[.62,0.1475],[.86,0.033],[1,0]),
   shoulder:K([0,0],[.21,.10],[.40,.04],[.62,0.03],[.86,-0.011],[1,0]),
   offArm:K([0,0],[.21,-.16],[.40,-.60],[.62,-0.615],[.86,-0.1265],[1,0]),
   offElbow:K([0,0],[.21,.35],[.40,.82],[.62,0.835],[.86,0.1705],[1,0]),
   head:K([0,0],[.21,-.02],[.40,-.12],[.62,-0.1275],[.86,-0.0275],[1,0]),
   dip:K([0,0],[.21,.010],[.40,.026],[.62,0.0245],[.86,0.0044],[1,0]),
   sway:K([0,0],[.21,.028],[.40,-.050],[.62,-0.053],[.86,-0.0121],[1,0])},
  // Invertido: mesmo corpo, espelho nos bracos -- o corte volta por cima do ombro esquerdo.
  {hipsYaw:K([0,0],[.21,-.05],[.40,.25],[.62,0.27],[.86,0.066],[1,0]),
   torsoYaw:K([0,0],[.21,-.11],[.40,.18],[.62,0.1925],[.86,0.044],[1,0]),
   lean:K([0,0],[.21,.03],[.40,.05],[.62,0.055],[.86,0.011],[1,0]),
   spineShift:K([0,0],[.21,-.003],[.40,0],[.62,0.003],[.86,0.0028],[1,0]),
   armFlex:K([0,0],[.21,-.22],[.40,-.60],[.62,-0.64],[.86,-0.1485],[1,0]),
   armAdd:K([0,0],[.21,.86],[.40,-.34],[.62,-0.395],[.86,-0.11],[1,0]),
   elbow:K([0,0],[.21,1.05],[.40,.10],[.62,0.065],[.86,0.165],[1,0]),
   snap:K([0,0],[.21,-.40],[.40,-.82],[.62,-0.855],[.86,-0.1815],[1,0]),
   twist:K([0,0],[.21,-.34],[.40,.64],[.62,0.67],[.86,0.1485],[1,0]),
   shoulder:K([0,0],[.21,.14],[.40,-.30],[.62,-0.28],[.86,-0.044],[1,0]),
   offArm:K([0,0],[.21,-.24],[.40,-.54],[.62,-0.555],[.86,-0.121],[1,0]),
   offElbow:K([0,0],[.21,.40],[.40,.74],[.62,0.76],[.86,0.176],[1,0]),
   head:K([0,0],[.21,-.03],[.40,-.10],[.62,-0.1075],[.86,-0.022],[1,0]),
   dip:K([0,0],[.21,.010],[.40,.024],[.62,0.0225],[.86,0.0039],[1,0]),
   sway:K([0,0],[.21,-.026],[.40,.048],[.62,0.0505],[.86,0.011],[1,0])},
  // Estocada: nada de arco -- a escapula projeta, o cotovelo destrava (-.59 fecha o braco a
  // ~13 graus) e o tronco cai sobre a perna da frente. So a ponta projeta: as pernas
  // ficam plantadas, o corpo nao anda junto -- quem anda e o ombro e o braco.
  {hipsYaw:K([0,0],[.21,.02],[.40,.22],[.62,0.23],[.86,0.0495],[1,0]),
   torsoYaw:K([0,0],[.21,-.04],[.40,-.10],[.62,-0.09],[.86,-0.011],[1,0]),
   lean:K([0,0],[.21,.03],[.40,.05],[.62,0.0525],[.86,0.011],[1,0]),
   spineShift:K([0,0],[.21,.014],[.40,.060],[.62,0.0575],[.86,0.0099],[1,0]),
   armFlex:K([0,0],[.21,.14],[.40,.40],[.62,0.41],[.86,0.088],[1,0]),
   armAdd:K([0,0],[.21,.10],[.40,-.46],[.62,-0.475],[.86,-0.1045],[1,0]),
   elbow:K([0,0],[.21,.92],[.40,-.59],[.62,-0.6225],[.86,-0.11],[1,0]),
   snap:K([0,0],[.21,-.14],[.40,.16],[.62,0.145],[.86,0.0165],[1,0]),
   twist:K([0,0],[.21,.08],[.40,.62],[.62,0.635],[.86,0.132],[1,0]),
   shoulder:K([0,0],[.21,.06],[.40,-.58],[.62,-0.56],[.86,-0.1045],[1,0]),
   offArm:K([0,0],[.21,-.12],[.40,-.46],[.62,-0.475],[.86,-0.1045],[1,0]),
   offElbow:K([0,0],[.21,.30],[.40,.68],[.62,0.69],[.86,0.165],[1,0]),
   head:K([0,0],[.21,.02],[.40,-.06],[.62,-0.065],[.86,-0.0165],[1,0]),
   dip:K([0,0],[.21,.006],[.40,.012],[.62,0.0115],[.86,0.0022],[1,0]),
   sway:K([0,0],[.21,.012],[.40,-.020],[.62,-0.021],[.86,-0.0044],[1,0])}
 ]
 function attackPose(t){const set=CUT[Math.max(0,Math.min(2,variant))],out={};
  for(const k in set)out[k]=sample(set[k],t);return out;}
 const guardPose={hipsYaw:-.20,torsoYaw:.10,lean:.06,spineShift:.006,armFlex:.52,armAdd:.16,elbow:.82,
  snap:-.10,twist:.05,shoulder:-.10,offArm:.34,offElbow:.86,head:-.06,dip:.024,sway:.03};
 return {root,mixer,actions,sword,grip:frame,
  get isSwinging(){return attackTimer>0;},
  get guardActive(){return guardLevel>.05;},
  // Variante 0=corte diagonal, 1=invertido, 2=estocada. Sem argumento o golpe roda sozinho, que
  // é o que a cidade e o duelo usam; com argumento o chamador escolhe o movimento (a IA inimiga
  // e os testes precisam comparar um golpe fixo). O retorno continua sendo o booleano de sempre:
  // true só quando o cooldown deixa bater, e é isso que sword-battle.js usa para liberar o dano.
  // `aim` é o prumo (radianos, mesmo sentido do argumento dx/dz de update) para onde o corpo
  // deve apontar. Passado, o golpe mira: o corpo gira durante o engate e chega alinhado ao
  // contato, em vez de cortar no eixo em que por acaso estava virado. Sem o argumento o
  // contrato antigo continua valendo -- swing() devolve o booleano de sempre.
  swing(move,aim){if(attackCooldown>0)return false;attackTimer=ATTACK;attackCooldown=.52;
   variant=Number.isInteger(move)?((move%3)+3)%3:(variant+1)%3;guardHold=2.4;
   if(Number.isFinite(aim)){aimYaw=aim;aimOn=true;}
   return true;},
  setAim(yaw){if(Number.isFinite(yaw)){aimYaw=yaw;aimOn=true;}else aimOn=false;return aimOn;},
  get variant(){return variant;},
  set variant(v){if(Number.isInteger(v))variant=((v%3)+3)%3;return variant;},
  setGuard(on){guardOn=!!on;return guardOn;},
  update(dt,next,dx,dz){
   const rate=gaitRate(next,dt,dx,dz),moving=Math.hypot(dx,dz)>.0001;
   if(next!==state&&actions[next]){
    const prev=actions[state],incoming=actions[next];
    // Preserve gait-cycle phase across walking, running and shallow water.
    const phase=supportSpeed[state]&&supportSpeed[next]?(prev.time/prev.getClip().duration)%1:0;
    prev.fadeOut(.14);incoming.reset().setEffectiveTimeScale(rate).setEffectiveWeight(1);
    incoming.time=phase*incoming.getClip().duration;incoming.fadeIn(.14).play();state=next;
   }
   if(Math.hypot(dx,dz)>.0001){const target=Math.atan2(-dz,dx),delta=Math.atan2(Math.sin(target-root.rotation.y),Math.cos(target-root.rotation.y));root.rotation.y+=delta*Math.min(1,dt*12);}
   // Golpe mirado: parado, o corpo gira para o alvo recebido em swing(move,aim) e chega alinhado.
   // Com input de movimento quem manda é o jogador -- inverter isso faria o passo brigar com o
   // auto-mira e mudaria a direção de fuga no meio do duelo.
   else if(attackTimer>0&&aimOn){const dA=Math.atan2(Math.sin(aimYaw-root.rotation.y),Math.cos(aimYaw-root.rotation.y));root.rotation.y+=dA*Math.min(1,dt*16);}
   if(next==='swim')actions.swim.setEffectiveTimeScale(moving?1:.20);
   const swimming=next==='swim',airborne=next==='jump',attacking=attackTimer>0;
   // Golpe com os pés plantados: parado, o passo congela durante o ataque em vez de andar
   // no lugar enquanto ele corta. Em movimento não se congela -- aí o ciclo sustenta o peso
   // e travar as pernas escorregaria na tela.
   if(supportSpeed[state])actions[state].setEffectiveTimeScale(attacking&&!moving&&!swimming&&!airborne?0:rate);
   else actions[state]?.setEffectiveTimeScale?.(rate);
   if(attacking)guardHold=2.4;else guardHold=Math.max(0,guardHold-dt);
   const want=swimming||airborne?0:Math.min(1,guardHold+guardOn);
   guardLevel+=(want-guardLevel)*Math.min(1,dt*(want>guardLevel?9:3.4));
   if(guardLevel<.002)guardLevel=0;
   for(let i=0;i<posed.length;i++){posed[i].quaternion.copy(snapQ[i]);posed[i].position.copy(snapP[i]);}
   mixer.update(dt);
   for(let i=0;i<posed.length;i++){snapQ[i].copy(posed[i].quaternion);snapP[i].copy(posed[i].position);}
   // O tempo do golpe é lido antes do decremento: assim o primeiro frame vale 0 e o último
   // chega a 1, e como os deltas zeram nas duas pontas não existe degrau na entrada nem na saída.
   const P=attackPose(attacking?THREE.MathUtils.clamp(1-attackTimer/ATTACK,0,1):0);
   const A=attacking?1:0,G=guardLevel;
   if(attackTimer>0)attackTimer=Math.max(0,attackTimer-dt);
   if(attackCooldown>0)attackCooldown=Math.max(0,attackCooldown-dt);
   // A guarda é a pose base e o golpe um delta sobre ela, que zero nas duas bordas. Reduzir
   // a guarda durante o ataque (como se fazia aqui) dava um degrau de 0.3 para 1.0 no frame
   // em que o golpe acabava: a ponta saltava 174 m/s, visível como um estalo no fim do corte.
   const mix=k=>(guardPose[k]??0)*G+(P[k]??0)*A;
   const grounded=!swimming&&!airborne;
   const stance=.15*(A?Math.min(1,G+.6):G)*grounded,dip=mix('dip')*grounded;
   const y0=stance>.004||dip>.002?ankleY():0;
   twist(bones.Hips,YAXIS,mix('hipsYaw'));
   place(bones.Spine,mix('spineShift')*grounded,-dip,0);
   twist(bones.Spine,YAXIS,mix('torsoYaw')*.5);
   twist(bones.Spine1,YAXIS,mix('torsoYaw')*.3);
   twist(bones.Spine1,XAXIS,mix('lean')*.45);
   twist(bones.Spine2,YAXIS,mix('torsoYaw')*.25);
   twist(bones.Spine2,XAXIS,mix('lean')*.55);
   twist(bones.Neck,XAXIS,-mix('lean')*.45);
   twist(bones.Head,XAXIS,-mix('lean')*.35+mix('head'));
   if(grounded)place(bones.Hips,0,0,mix('sway'));
   // Guarda flexiona os joelhos: coxa adianta, perna recua e o tornozelo devolve a sola ao
   // chão. A altura do quadril é corrigida por medida no fim, não por constante chutada.
   for(const side of ['Left','Right']){
    twist(bones[side+'UpLeg'],XAXIS,.5*stance);
    twist(bones[side+'Leg'],XAXIS,-stance);
    twist(bones[side+'Foot'],XAXIS,.45*stance);
   }
   // Devolve os tornozelos à altura de antes, nas duas direções. É isso que faz o quadril
   // descer sozinho na guarda: dobrar o joelho com o tornozelo preso no lugar rebaixa a
   // pelve por geometria, sem constante de cócoras chutada.
   if(y0)place(bones.Hips,0,y0-ankleY(),0);
   twist(bones.RightShoulder,XAXIS,mix('shoulder')*.4);
   twist(bones.RightShoulder,ZAXIS,mix('shoulder'));
   twist(rightArm,FLEX,mix('armFlex'));
   twist(rightArm,XAXIS,mix('armAdd'));
   twist(rightArm,YAXIS,mix('twist'));
   twist(rightForeArm,FLEX,mix('elbow'));
   twist(rightHand,SNAP,mix('snap'));
   twist(bones.LeftArm,FLEX,mix('offArm'));
   twist(bones.LeftForeArm,FLEX,mix('offElbow'));
   // A mão do modelo fica semiaberta em todos os clipes -- sem fechar os dedos, a espada
   // aparenta estar equilibrada na palma em vez de empunhada. Os nós são filhos diretos do
   // pulso, então o eixo de enrolar é a própria linha dos nós, levado ao frame de cada
   // falange uma vez na montagem. O topo-up completa o ângulo que o clipe já tem, sem
   // dobrar duas vezes: se a animação já fecha o dedo, não se acrescenta nada.
   if(curlSetup.length)applyGrip(1);
   if(attacking&&frame){
    root.updateMatrixWorld(true);
    tipNode.getWorldPosition(tmp);const tipLocal=root.worldToLocal(tmp.clone());
    midNode.getWorldPosition(tmp2);const midLocal=root.worldToLocal(tmp2.clone());
    tipHistory.unshift({tip:tipLocal,mid:midLocal});if(tipHistory.length>TRAIL)tipHistory.pop();
   }else tipHistory.length=0;
   if(tipHistory.length>1){
    for(let i=0;i<TRAIL;i++){
     const h=tipHistory[Math.min(i,tipHistory.length-1)],k=Math.max(0,1-i/(TRAIL-1)),fade=k*k;
     ribbonPos[i*6]=h.mid.x;ribbonPos[i*6+1]=h.mid.y;ribbonPos[i*6+2]=h.mid.z;
     ribbonPos[i*6+3]=h.tip.x;ribbonPos[i*6+4]=h.tip.y;ribbonPos[i*6+5]=h.tip.z;
     for(const o of [0,1]){const b=(i*2+o)*4;ribbonCol[b]=1;ribbonCol[b+1]=.82;ribbonCol[b+2]=.42;ribbonCol[b+3]=fade*.8;}
    }
    ribbon.attributes.position.needsUpdate=true;ribbon.attributes.color.needsUpdate=true;
    ribbon.computeBoundingSphere();slashArc.visible=true;
   }else slashArc.visible=false;
  }
 };
}
export async function loadDaniel(url){return createDaniel(await new GLTFLoader().loadAsync(url));}
