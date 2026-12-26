// Verificador estático: pega referencias a `THREE.` em arquivos que NAO
// importam o namespace THREE (o bug do carregamento eterno de 2026-12-25:
// city.js usa `import * as T`, e um `THREE.RepeatWrapping` solto derrubava o
// motor na inicializacao, deixando o menu preso em "Carregando motor grafico").
// Uso: node tools/check-dist-names.mjs  -- sai 1 se achar violacao.
import fs from 'fs';
import path from 'path';

const root='dist';
let bad=[];
for(const f of fs.readdirSync(root)){
 if(!f.endsWith('.js'))continue;
 const src=fs.readFileSync(path.join(root,f),'utf8');
 const importsTHREE=/(import\s+[\s\S]*?as\s+THREE\b)|(from\s+['"][^'"]*three[^'"]*['"])/.test(src);
 const uses=/\bTHREE\s*\./.test(src);
 if(uses&&!importsTHREE)bad.push(f);
}
if(bad.length){console.error('FALHOU — `THREE.` sem import do namespace:',bad.join(', '));process.exit(1);}
console.log('check-dist-names: ok (nenhum THREE. solto)');
