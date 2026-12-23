// Original fictional dialogue trees and proximity director; deterministic, local,
// with no network or generative API. Positions come from live NPCs, not POI markers.
const merchants={
 0:{name:'Nabû-etir',role:'Mercador de frutas',item:'Tâmaras',price:2,call:'Viajante! Prove as tâmaras doces do sul!',detail:'As tâmaras vieram dos pomares nas margens do rio. São boas para uma longa caminhada.'},
 1:{name:'Bel-iddin',role:'Oleiro',item:'Jarro de cerâmica',price:4,call:'Venha ver meus jarros de barro!',detail:'Cada jarro é moldado à mão e cozido no forno. Serve para guardar água e grãos.'},
 2:{name:'Marduk-nasir',role:'Mercador de tecidos',item:'Tecido de linho',price:5,call:'Tenho linho e lã de boa qualidade! Aproxime-se!',detail:'Os artesãos desta rua tecem linho e lã. As peças mais finas seguem para o palácio.'},
 3:{name:'Shuma',role:'Mercador de grãos',item:'Saco de cevada',price:3,call:'Boa cevada para a sua casa, viajante!',detail:'A cevada sustenta muitas famílias. Os barqueiros trazem sacos do outro lado do Eufrates.'},
 10:{name:'Nabu-ahu',role:'Mercador de vasilhas',item:'Vaso de barro',price:4,call:'Veja minhas vasilhas, rapaz!',detail:'As vasilhas guardam alimentos e perfumes. Escolha uma que lhe agrade.'},
 11:{name:'Bel-ushallim',role:'Cesteiro',item:'Cesto de junco',price:3,call:'Cestos resistentes! Venha olhar!',detail:'Trançamos o junco colhido junto às águas. Um cesto é útil para levar mercadorias.'}
};
const citizens=[
 {name:'Iddin',call:'Paz a você! Está procurando algum lugar?',life:'Trabalho com meu irmão nos depósitos de cevada. A cidade nunca fica quieta durante o dia.',topic:'O mercado fica junto à Via Processional. Siga pelas ruas largas e procure a saída sinalizada.'},
 {name:'Arad',call:'Viajante, de onde vem?',life:'Minha família vive de transportar grãos em barcos de junco. O rio é nosso caminho todos os dias.',topic:'Moro próximo ao rio. Hoje trouxe mercadorias para os comerciantes.'},
 {name:'Nabû-shum',call:'Bom dia! Já viu os jardins reais?',life:'Cuido de tamareiras com meu pai. Quando acaba o trabalho, descansamos à sombra das árvores.',topic:'Dizem que os terraços dos jardins são belos. Procure a entrada na cidade.'},
 {name:'Bel-eter',call:'Venha, amigo. Precisa de orientação?',life:'Sou aprendiz de escriba. Registro as entregas de mercadorias em pequenas tábuas de argila.',topic:'A Via Processional leva aos principais monumentos. O mapa da cidade pode guiá-lo.'},
 {name:'Shamash',call:'Que a paz acompanhe seus passos!',life:'Minha família vende pão de cevada pela manhã. À tarde venho buscar azeite e tâmaras.',topic:'Ao cair da noite, os moradores recolhem-se e as tochas iluminam as ruas.'},
 {name:'Zikir',call:'Ei, viajante! Conhece o palácio?',life:'Ajudo os pedreiros nas obras da cidade. As muralhas exigem muitos braços.',topic:'O grande salão real fica além do pátio e do portão cerimonial.'}
];
export const nobleProfile={id:'palace-noble',name:'Amat-Bel',role:'Nobre do palácio',kind:'noble',female:true,call:'Paz a você, Daniel! Venha conversar comigo.'};
export const noblemanProfile={id:"palace-nobleman",name:"Bel-Usur",role:"Conselheiro da corte",kind:"citizen",call:"Daniel, venha cá! Quero lhe mostrar algo do palácio.",life:"Sirvo à corte e acompanho os escribas nas audiências do rei.",topic:"O salão de audiências fica ao longo do tapete central. Depois, visite os jardins reais."};
export function marketProfile(index,merchant){
 const p=merchant?merchants[index]:citizens[Math.max(0,index-4)%citizens.length];
 return {id:'market-'+index,kind:merchant?'merchant':'citizen',role:merchant?p?.role:'Habitante da cidade',...p};
}
const cityNames=['Nabû-eriba','Bel-iddin','Nadin','Amat-Shamash','Arad-Nabû','Shuma','Marduk-zer','Bel-etir','Tabni','Nabû-ahhe','Iddin','Kudur','Nabû-mukin','Belesunu','Shamash-nasir','Zikir','Nabû-etir','Itti-Marduk','Arad-Bel','Nergal-usur'];
const womanNames=['Amat-Nabû','Belesunu','Tabni-Ishtar','Amat-Bel','Shamash-etirat','Nanaia','Ereshti','Zabibatu'];
const surnames=['do Eufrates','da Via Processional','do Bairro Norte','da Praça','do Porto','dos Jardins','do Bairro Oeste','da Ponte'];
export function cityProfile(index,role,female=false){
 const name=(female?womanNames[index%womanNames.length]:cityNames[index%cityNames.length])+' '+surnames[Math.floor(index/(female?womanNames.length:cityNames.length))%surnames.length];
 const base={id:'city-'+index,name,female,kind:'citizen'};
 const profiles={
  merchant:{kind:'merchant',role:'Vendedor de rua',item:index%2?'Tâmaras':'Jarro de cerâmica',price:index%2?2:4,call:'Daniel, venha ver minhas mercadorias!',detail:'Trago meus produtos do mercado da Via Processional. Escolha algo para a sua jornada.'},
  porter:{role:'Carregador',call:'Paz a você! Está indo para a ponte?',life:'Levo cestos e jarros entre o porto e o mercado durante o dia.',topic:'A ponte real liga as duas margens. Os armazéns ficam perto do rio.'},
  watch:{role:'Vigia da cidade',call:'Paz, viajante. Mantenha o caminho livre.',life:'Vigio a passagem e ajudo os viajantes. Ao anoitecer continuo nas ruas.',topic:'Siga a Via Processional para o palácio. O mercado fica no lado oeste.'},
  scribe:{role:'Escriba',call:'Você conhece as tábuas de argila, Daniel?',life:'Registro entregas e tributos para os administradores da cidade.',topic:'O arquivo dos escribas está em preparação no bairro ao norte.'},
  noble:{role:'Membro da corte',call:'Daniel! Já esteve no salão real?',life:'Minha família serve à corte. O palácio recebe pessoas de muitos lugares.',topic:'O portão do palácio está no lado leste da Via Processional.'},
  woman:{role:'Moradora de Babilônia',call:'Que a paz esteja com você, Daniel!',life:'Busco água, tecidos e alimentos para minha família. Gosto dos jardins ao fim da tarde.',topic:'Os jardins ficam ao leste, perto do grande portão azul.'},
  bridge:{role:'Viajante',call:'Bonita vista do Eufrates, não acha?',life:'Atravessei o rio para visitar parentes e levar produtos ao mercado.',topic:'Siga pela ponte e atravesse o Portão de Ishtar para entrar na cidade.'},
  river:{role:'Trabalhador do porto',call:'Paz, viajante! Hoje o rio está tranquilo.',life:'Ajudo os barqueiros a levar mercadorias pelas margens do Eufrates.',topic:'A ponte leva ao Portão de Ishtar. O mercado fica ao norte.'},
  avenue:{role:'Habitante da cidade',call:'Paz, Daniel! Conhece nossa cidade?',life:'Todas as manhãs passo pela Via Processional para trabalhar.',topic:'O mercado está a oeste e o palácio a leste da avenida.'},
  district:{role:'Morador do bairro',call:'Seja bem-vindo ao nosso bairro, viajante!',life:'Minha família trabalha nas oficinas e nos pátios próximos. À noite regressamos para casa.',topic:'As ruas transversais levam à Via Processional e aos portões.'}
 };
 return {...base,...(profiles[role]||profiles.district)};
}
const option=(id,label)=>({id,label});
export function dialogueFor(p,topic='start',{silver=20,purchased=0,visits=0}={}){
 const back=option('start','Conversar mais'),bye=option('leave','Até logo');
 if(p.kind==='noble'){
  if(topic==='start')return {text:visits>1?'Que bom revê-lo, Daniel. Deseja saber mais sobre o palácio?':'Seja bem-vindo, Daniel. É sua primeira visita ao salão de audiências?',options:[option('invite','Gostaria de conhecer o salão'),option('identity','Quem é você?'),option('city','Conte-me sobre Babilônia'),bye]};
  if(topic==='invite')return {text:'Com prazer! Siga pelo tapete até o fundo do salão. O trono de Nabucodonosor está sobre três degraus. Convido você a conhecer esse lugar.',options:[option('accept','Aceito o convite'),back,bye]};
  if(topic==='identity')return {text:'Sou Amat-Bel, de uma família que frequenta a corte. Venho ao salão para acompanhar as audiências do rei.',options:[back,option('invite','Mostre-me o salão'),bye]};
  if(topic==='city')return {text:'Babilônia reúne mercadores, escribas e artesãos. Não deixe de visitar o mercado e os jardins suspensos.',options:[back,bye]};
  if(topic==='accept')return {text:'Excelente! Vá até o trono, no extremo do salão. Que sua visita seja agradável.',options:[option('leave','Vou até lá')],objective:'Visite o trono de Nabucodonosor'};
 }
 if(p.kind==='merchant'){
  if(topic==='start')return {text:purchased?('Voltou, viajante! Tenho mais '+p.item.toLowerCase()+' por '+p.price+' siclos. Deseja outra unidade?'):'Paz a você! Tenho '+p.item.toLowerCase()+' por '+p.price+' siclos. Quer comprar ou conhecer a mercadoria?',options:[option('offer','Ver oferta'),option('detail','Conte-me sobre o produto'),bye]};
  if(topic==='offer')return {text:'Por '+p.price+' siclos de prata, levo a mercadoria até você. Seu saldo é '+silver+' siclos.',offer:{item:p.item,price:p.price},options:[option('detail','Sobre o produto'),back,bye]};
  if(topic==='detail')return {text:p.detail,options:[option('offer','Quero ver o preço'),back,bye]};
  if(topic==='bought')return {text:'Obrigado pela compra, viajante! Que lhe seja útil. Ainda tenho mercadorias, se desejar.',options:[option('offer','Comprar outra unidade'),bye]};
  if(topic==='poor')return {text:'Parece que ainda falta um pouco de prata. Volte quando puder, viajante.',options:[back,bye]};
 }
 if(p.kind==='citizen'){
  if(topic==='start')return {text:p.call+' Gostaria de conversar?',options:[option('directions','Estou explorando. Pode me orientar?'),option('life','Como é a vida por aqui?'),bye]};
  if(topic==='directions'||topic==='life')return {text:topic==='life'?p.life:p.topic,options:[back,bye]};
 }
 return {text:'Que a paz o acompanhe, viajante.',options:[bye]};
}
function distance(n,player){const p=n.root.position;return Math.abs((p.y||0)-(player.y||0))>1.5?Infinity:Math.hypot(p.x-player.x,p.z-player.z);}
export function createSocialDirector(){
 const states=new Map();let active=null;
 function state(n){if(!states.has(n.profile.id))states.set(n.profile.id,{visits:0});return states.get(n.profile.id);}
 function nearest(list,player,range=2.5,forward=null){
  let best=null,bestDistance=range;
  for(const n of list){if(!n.profile||n.root.visible===false)continue;const d=distance(n,player);if(d>bestDistance)continue;
   const p=n.root.position;if(forward&&d>.05&&((p.x-player.x)*forward.x+(p.z-player.z)*forward.z)/d<.85)continue;
   best=n;bestDistance=d;
  }return best;
 }
 function begin(n,now){active=n;const s=state(n);s.visits++;return {type:'open',npc:n,visits:s.visits};}
 function scan(){return null;}
 function end(){active=null;}
 return {scan,nearest,begin,end,get active(){return active;},visits:n=>state(n).visits};
}

export function purchaseOffer(offer,silver,inventory){
 if(!offer?.item||!Number.isFinite(offer.price)||offer.price<=0||silver<offer.price)return {ok:false,silver};
 inventory.set(offer.item,(inventory.get(offer.item)||0)+1);
 return {ok:true,silver:silver-offer.price,item:offer.item};
}
