// GNM-derived original citizen assets. No external runtime generation services.
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {loadCitizenSurfaces,attachCitizenSurfaces} from './citizen-surfaces.js';
export const citizens=[
 ['date-merchant','adult',1.72,'Mercador de tâmaras',false],['weaver','adult',1.61,'Tecelã',true],
 ['potter','adult',1.77,'Oleiro',false],['grandfather','elder',1.65,'Ancião',false],
 ['grandmother','elder',1.53,'Anciã',true],['apprentice','teen',1.53,'Aprendiz de escriba',false],
 ['young-girl','teen',1.49,'Jovem moradora',true],['boy','child',1.17,'Menino',false],
 ['girl','child',1.13,'Menina',true],['porter','adult',1.85,'Carregador',false],
 ['water-carrier','adult',1.65,'Carregadora de água',true],['watchman','adult',1.80,'Vigia da cidade',false]
].map(([id,age,height,role,female])=>({id,age,height,role,female}));
export const citizenById=Object.fromEntries(citizens.map(c=>[c.id,c]));
export const citizenFor=(index,role)=>citizenById[({merchant:['date-merchant','potter','weaver'][index%3],watch:'watchman',porter:'porter',woman:index%2?'water-carrier':'weaver',scribe:'apprentice',noble:'grandfather'})[role]]||citizens[index%citizens.length];
export const marketCitizen=index=>citizenById[['date-merchant','potter','weaver','grandfather','grandmother','apprentice','young-girl','boy','girl','watchman','porter','water-carrier'][index%12]];
const names={'date-merchant':'Nabû-etir',weaver:'Belesunu',potter:'Bel-iddin',grandfather:'Shuma',grandmother:'Amat-Shamash',apprentice:'Iddin','young-girl':'Tabni-Ishtar',boy:'Nadin',girl:'Amat-Nabû',porter:'Arad','water-carrier':'Shamash-etirat',watchman:'Zikir'};
export function ageProfile(profile,c){
 const who=profile.id.startsWith('market-')?names[c.id]:profile.name;
 if(profile.kind==='merchant')return {...profile,name:who,female:c.female};
 const extras=c.age==='child'?{call:'Olá! Você também está passeando pela cidade?',life:'Estou voltando para casa. Minha família mora perto do mercado.',topic:'Gosto de ver os barcos no rio e os pássaros nos pátios.'}:c.age==='elder'?{call:'Paz, viajante. Já conhece as ruas de Babilônia?',life:'Conheço estas ruas há muitos anos. Os jovens sempre me perguntam sobre os tempos antigos.',topic:'Caminhe pela Via Processional para encontrar os portões e o mercado.'}:c.age==='teen'?{call:'Saudações! Está procurando a praça?',life:'Ainda estou aprendendo o ofício da minha família. Hoje vim ajudar no mercado.',topic:'As oficinas e os comerciantes ficam próximos à avenida.'}:{};
 return {...profile,name:who,role:c.role,female:c.female,...extras};
}
let loading;
export function loadCitizens(){
 if(!loading){const loader=new GLTFLoader(),surfaces=loadCitizenSurfaces();loading=Promise.allSettled(citizens.map(async c=>{const gltf=await loader.loadAsync('./assets/citizens/'+c.id+'.glb');return {c,gltf:attachCitizenSurfaces(gltf,await surfaces)};})).then(rows=>rows.filter(r=>r.status==='fulfilled').map(r=>r.value));}
 return loading;
}
