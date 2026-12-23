// Servidor local do pacote exportado. Não altera arquivos do jogo.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, 'dist');
const port = Number(process.argv[2] || 8080);
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.gltf':'model/gltf+json','.glb':'model/gltf-binary','.bin':'application/octet-stream','.wasm':'application/wasm','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.txt':'text/plain; charset=utf-8','.ply':'application/octet-stream','.woff2':'font/woff2'};
if (!Number.isInteger(port) || port < 1 || port > 65535) {console.error('Porta invalida.');process.exit(1);}
const server = http.createServer((req,res) => {
  if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405,{Allow:'GET, HEAD'});return res.end();}
  let file;
  try {
    const url = new URL(req.url,'http://localhost');
    const route = decodeURIComponent(url.pathname).replace(/^[/\\]+/,'');
    file = path.resolve(root,route || 'index.html');
    const relative = path.relative(root,file);
    if(relative === '..' || relative.startsWith('..'+path.sep) || path.isAbsolute(relative)) {
      res.writeHead(403);return res.end('Forbidden');
    }
  } catch {res.writeHead(400);return res.end('Bad request');}
  fs.stat(file,(err,stat) => {
    if(err || !stat.isFile()) {res.writeHead(404);return res.end('Not found');}
    const headers={'Content-Type':types[path.extname(file).toLowerCase()]||'application/octet-stream','Accept-Ranges':'bytes','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
    let start=0,end=stat.size-1,status=200;
    if(req.headers.range) {
      const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
      if(!match || (!match[1]&&!match[2])) {res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end();}
      if(match[1]){start=Number(match[1]);if(match[2]) end=Math.min(Number(match[2]),end);}
      else start=Math.max(stat.size-Number(match[2]),0);
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=stat.size) {res.writeHead(416,{'Content-Range':'bytes */'+stat.size});return res.end();}
      status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+stat.size;
    }
    headers['Content-Length']=Math.max(0,end-start+1);
    res.writeHead(status,headers);
    if(req.method==='HEAD'||stat.size===0) return res.end();
    const stream=fs.createReadStream(file,{start,end});
    stream.on('error',()=>res.destroy());stream.pipe(res);
  });
});
server.on('error',err=>{console.error('Falha ao iniciar: '+err.message+'\nTente outra porta: node iniciar-local.cjs 8081');process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log('BABILONIA - Edicao 4.1\nAbra http://127.0.0.1:'+port+'\nPara encerrar, pressione Ctrl+C.'));
