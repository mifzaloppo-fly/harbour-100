// Multiplayer: browser-to-browser over WebRTC. One player hosts a room and relays; no game server needed.
import {Peer} from 'peerjs';
const PRE='harbour100-v1-',MAX=12;const num=(v,a,b)=>typeof v==='number'&&isFinite(v)?Math.min(b,Math.max(a,v)):0;
export const cleanName=s=>String(s??'').replace(/[^\p{L}\p{N} _.\-]/gu,'').trim().slice(0,14)||'Driver';
export const SAY=['Hello!','Follow me','Race?','Nice car!','Sorry!','Good race'];
export class Net{constructor(o){this.o=o;this.players=new Map;this.on=false;this.host=false;this.id='';this.conns=new Map;this.gen=0}
 opts(){return window.__peer||{}}
 async open(){for(let i=1;i<=6;i++){const r=await this.join('OPEN'+i,true,true);if(r!=='full')return r}return'All open rooms are full. Try a private room.'}
 // join a room, or become its host when nobody is there
 async join(code,canHost,pub){this.leave(true);const G=++this.gen;this.code=code;this.pub=pub;
  for(let k=0;k<3;k++){const r=await this.tryJoin(PRE+code,G);if(G!==this.gen)return'cancelled';if(r==='ok'||r==='full')return r;if(r!=='none')return r;if(!canHost)return'No room with that code is open right now.';const h=await this.tryHost(PRE+code,G);if(G!==this.gen)return'cancelled';if(h==='ok'||h!=='taken')return h;await new Promise(f=>setTimeout(f,300+Math.random()*900))}return'Could not reach that room. Try again.'}
 err(e){return/network|server|socket|webrtc|browser/.test(e.type||'')?'Could not reach the matchmaking service. Check the internet connection.':'Connection problem: '+(e.type||'unknown')}
 tryJoin(id,G){return new Promise(res=>{const p=new Peer(this.opts());let done=false;const fin=r=>{if(done)return;done=true;clearTimeout(t);if(r!=='ok')p.destroy();res(r)};const t=setTimeout(()=>fin(p.open?'none':'Could not reach the matchmaking service. Check the internet connection.'),9000);
   p.on('error',e=>fin(e.type==='peer-unavailable'?'none':this.err(e)));p.on('open',()=>{const c=p.connect(id,{reliable:false,serialization:'json'});c.on('open',()=>c.send({t:'hi',...this.o.me()}));
    c.on('data',m=>{if(G!==this.gen||!m||typeof m!=='object')return;if(m.t==='full')return fin('full');if(m.t==='wel'){this.peer=p;this.up=c;this.on=true;this.host=false;this.id=String(m.id);for(const q of(m.ps||[]).slice(0,MAX))this.add(q);fin('ok');this.o.change();return}if(done)this.recv(m,null)});
    c.on('close',()=>{if(G===this.gen&&this.on)this.lost()})})})}
 tryHost(id,G){return new Promise(res=>{const p=new Peer(id,this.opts());let done=false;const fin=r=>{if(done)return;done=true;clearTimeout(t);if(r!=='ok')p.destroy();res(r)};const t=setTimeout(()=>fin('Could not reach the matchmaking service. Check the internet connection.'),9000);p.on('error',e=>{fin(e.type==='unavailable-id'?'taken':this.err(e))});
   p.on('open',()=>{this.peer=p;this.on=true;this.host=true;this.id='0';this.n=1;fin('ok');this.o.change()});p.on('disconnected',()=>{if(G===this.gen&&!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch{}},2000)});
   p.on('connection',c=>{let pid=null;c.on('data',m=>{if(G!==this.gen||!m||typeof m!=='object')return;if(m.t==='hi'&&!pid){if(this.players.size>=MAX-1){c.send({t:'full'});setTimeout(()=>c.close(),500);return}pid=String(this.n++);const me={...this.o.me(),id:'0'};c.send({t:'wel',id:pid,ps:[me,...[...this.players.values()].map(q=>({id:q.id,name:q.name,car:q.car,paint:q.paint}))]});this.conns.set(pid,c);const q={t:'join',id:pid,name:m.name,car:m.car,paint:m.paint};this.cast(q,pid);this.add(q);this.o.say(`${cleanName(m.name)} joined`);this.o.change();return}if(pid){m.id=pid;if(m.t==='race'||m.t==='join'||m.t==='left')return;this.recv(m,pid)}});c.on('close',()=>{if(pid&&this.conns.delete(pid)){this.recv({t:'left',id:pid},pid)}})})})}
 lost(){const c=this.code,p=this.pub;this.leave(true);this.o.say('Host left. Reconnecting…');const G=this.gen;setTimeout(()=>{if(G===this.gen)this.join(c,true,p).then(r=>{if(r!=='ok'&&r!=='cancelled')this.o.say(r);this.o.change()})},400+Math.random()*2500)}
 add(q){const id=String(q.id);if(id===this.id)return;const p={id,name:cleanName(q.name),car:Math.floor(num(q.car,0,1099)),paint:/^#[0-9a-f]{6}$/i.test(q.paint)?q.paint:'#c4121a',buf:[],s:null};this.players.set(id,p);this.o.join(p)}
 recv(m,from){const p=this.players.get(String(m.id));switch(m.t){
   case's':if(p&&Array.isArray(m.d)&&m.d.length>=11){const d=m.d.map(v=>num(v,-1e6,1e6));p.buf.push({t:performance.now(),d});if(p.buf.length>12)p.buf.shift()}break;
   case'join':this.add(m);this.o.say(`${cleanName(m.name)} joined`);this.o.change();break;
   case'left':if(p){this.players.delete(p.id);this.o.leave(p);this.o.say(`${p.name} left`);this.o.change()}break;
   case'car':if(p){p.car=Math.floor(num(m.car,0,1099));p.paint=/^#[0-9a-f]{6}$/i.test(m.paint)?m.paint:p.paint;p.name=cleanName(m.name);this.o.recar(p);this.o.change()}break;
   case'say':if(p&&SAY[m.k])this.o.say(`${p.name}: ${SAY[m.k]}`);break;
   case'race':if(!from)this.o.race(m);break;case'fin':if(p)this.o.fin(p,num(m.time,0,36000));break}
  if(this.host&&from)this.cast(m,from)}
 cast(m,ex){for(const[id,c]of this.conns)if(id!==ex&&c.open)c.send(m)}
 send(m){if(!this.on)return;if(this.host){m.id='0';this.cast(m)}else if(this.up?.open)this.up.send(m)}
 leave(q){this.gen++;this.on=false;for(const p of this.players.values())this.o.leave(p);this.players.clear();this.conns.clear();this.up=null;if(this.peer){try{this.peer.destroy()}catch{}this.peer=null}this.host=false;if(!q)this.o.change()}
}
