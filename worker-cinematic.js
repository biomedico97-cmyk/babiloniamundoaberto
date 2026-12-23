export default {async fetch(req,env){const u=new URL(req.url);return env.ASSETS.fetch(req);}};
export class Room {
  constructor(ctx){this.ctx=ctx;}
  async fetch(){if(this.ctx.getWebSockets().length>=4)return new Response('Sala cheia',{status:409});const [client,server]=Object.values(new WebSocketPair());this.ctx.acceptWebSocket(server);const id=crypto.randomUUID();server.serializeAttachment({id,last:0});server.send(JSON.stringify({type:'welcome',id}));for(const s of this.ctx.getWebSockets()){const a=s.deserializeAttachment();if(a?.state)server.send(JSON.stringify(a.state));}return new Response(null,{status:101,webSocket:client});}
  broadcast(data,except){const msg=JSON.stringify(data);for(const s of this.ctx.getWebSockets())if(s!==except)try{s.send(msg);}catch{}}
  webSocketMessage(s,raw){if(typeof raw!=='string'||raw.length>1000)return;let m;try{m=JSON.parse(raw);}catch{return;}const a=s.deserializeAttachment();const now=Date.now();if(!a||now-a.last<80||!m||m.type!=='state')return;if(!['palace','city','market','gardens'].includes(m.zone)||!['idle','walk','run','jump','swim','wade'].includes(m.anim)||![m.x,m.y,m.z,m.rot].every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<10000))return;const state={type:'state',id:a.id,name:String(m.name||'Jogador').slice(0,24),zone:m.zone,anim:m.anim,x:m.x,y:m.y,z:m.z,rot:m.rot};s.serializeAttachment({id:a.id,last:now,state});this.broadcast(state,s);}
  webSocketClose(s){this.broadcast({type:'leave',id:s.deserializeAttachment()?.id},s);try{s.close(1000,'Saída');}catch{}}
  webSocketError(s){this.webSocketClose(s);}
}
