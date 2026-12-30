// The car's music: original songs, the official Kamin video, and songs the player adds (kept on their own device).
const base=/^https?:$/.test(location.protocol)?'music/':'https://harbour-100.web.app/play/music/';
const S=(id,title,dur)=>({id,title,artist:'Harbour FM',dur,src:base+id+'.m4a'});
export const KAMIN='nOeJuoFs6sM';
export class Music{constructor(o){this.o=o;this.a=new Audio;this.a.preload='none';this.v=.8;this.cur=null;this.on=false;this.sh=false;this.uid='guest';
  this.lists=[{id:'kamin',name:'Kamin',sub:'For everyone',c:['#ff1f8a','#ff8a3c'],t:[{id:'yt1',title:'Kamin',artist:'EMIN, JONY',yt:KAMIN,rate:1,dur:185},{id:'yt2',title:'Kamin (slowed)',artist:'EMIN, JONY',yt:KAMIN,rate:.75,dur:185},S('ember-road','Ember Road',101),S('grey-morning','Grey Morning Drive',106),S('neon-harbour','Neon Harbour',95),S('salt-and-sunset','Salt and Sunset',107),S('corniche-nights','Corniche Nights',89),S('casino-lights','Casino Lights',83),S('tunnel-run','Tunnel Run',76),S('hundred-horses','Hundred Horses',79)]},{id:'mine',name:'Your One',sub:'Your own songs',c:['#5b2bff','#19b8ff'],t:[]}];
  this.a.onended=()=>this.next(1);this.a.onerror=()=>{if(this.cur&&!this.cur.yt&&this.on){this.on=false;o.toast('That song could not play');this.change()}};this.a.onplay=this.a.onpause=()=>{if(!this.cur?.yt){this.on=!this.a.paused;this.change()}}}
 change(){this.o.change?.()}
 find(id){for(const l of this.lists){const i=l.t.findIndex(t=>t.id===id);if(i>=0)return[l,i]}return null}
 async play(t){this.stopAll();this.cur=t;this.on=true;this.o.saved?.(t.id);if(t.yt){this.change();return this.tube(t)}if(this.url)URL.revokeObjectURL(this.url);this.url=null;let src=t.src;if(!src){const r=await this.db('get',t.id);if(!r){this.o.toast('That song is no longer on this device');this.on=false;this.change();return}src=this.url=URL.createObjectURL(r.blob)}if(this.cur!==t)return;this.a.src=src;this.vol(this.v);this.a.play().catch(()=>{});this.change()}
 stopAll(){this.a.pause();try{this.yt?.stopVideo?.()}catch{}this.o.video(false)}
 toggle(){if(!this.cur){this.play(this.lists[0].t[2]);return}if(this.cur.yt){if(!this.yt?.playVideo){this.play(this.cur);return}this.on=!this.on;if(this.on)this.o.video(true);this.on?this.yt.playVideo():this.yt.pauseVideo()}else if(!this.a.src)this.play(this.cur);else this.a.paused?this.a.play().catch(()=>{}):this.a.pause();this.change()}
 pause(){if(this.on)this.toggle()}
 next(d){const f=this.cur&&this.find(this.cur.id);if(!f){this.play(this.lists[0].t[2]);return}const[l,i]=f,n=l.t.length;if(d<0&&this.time()>4){this.seek(0);return}let j=(i+d+n)%n;if(this.sh&&n>2)do{j=Math.random()*n|0}while(j===i);this.play(l.t[j])}
 time(){try{return this.cur?.yt?this.yt?.getCurrentTime?.()||0:this.a.currentTime||0}catch{return 0}}
 len(){try{return(this.cur?.yt?this.yt?.getDuration?.():isFinite(this.a.duration)&&this.a.duration)||this.cur?.dur||0}catch{return 0}}
 seek(k){const t=k*this.len();if(this.cur?.yt)this.yt?.seekTo?.(t,true);else if(this.a.src)this.a.currentTime=t;this.change()}
 vol(v){this.v=Math.max(0,Math.min(1,v));this.a.volume=this.v*(this.duck??1);try{this.yt?.setVolume?.(this.v*100)}catch{}}
 // YouTube's own player, always visible while it plays
 async tube(t){this.o.video(true);const bad=()=>{this.on=false;this.o.video(false);this.o.toast('Kamin needs internet and YouTube. Playing the next song');const l=this.lists[0].t;if(this.cur===t)this.play(l[2])};
  if(!window.YT?.Player){const ok=await new Promise(r=>{const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>r(false);window.onYouTubeIframeAPIReady=()=>r(true);setTimeout(()=>r(!!window.YT?.Player),12000);document.head.append(s)});if(!ok)return bad()}
  if(this.cur!==t||!this.on)return;const go=()=>{this.yt.setVolume(this.v*100);this.yt.loadVideoById(this.cur.yt);this.yt.setPlaybackRate(this.cur.rate||1)};if(this.yt?.loadVideoById)return go();
  this.yt=new YT.Player('ytp',{width:'100%',height:'100%',videoId:t.yt,playerVars:{autoplay:1,playsinline:1,rel:0,origin:location.origin},events:{onReady:()=>{if(this.cur?.yt)go()},onStateChange:e=>{if(!this.cur?.yt)return;if(e.data===1){this.yt.setPlaybackRate(this.cur.rate||1);this.on=true}else if(e.data===2)this.on=false;else if(e.data===0)return this.next(1);this.change()},onError:()=>{if(this.cur?.yt)bad()}}})}
 closeVideo(){try{this.yt?.stopVideo?.()}catch{}this.o.video(false);if(this.cur?.yt){this.on=false;this.change()}}
 // ---- the player's own songs, stored in this browser
 open(){return this._d||=new Promise((r,j)=>{const q=indexedDB.open('h100',1);q.onupgradeneeded=()=>q.result.createObjectStore('songs',{keyPath:'id'}).createIndex('uid','uid');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)})}
 async db(op,arg){const d=await this.open(),rw=op==='get'||op==='all';return new Promise((r,j)=>{const x=d.transaction('songs',rw?'readonly':'readwrite'),s=x.objectStore('songs'),q=op==='all'?s.index('uid').getAll(arg):s[op](arg);q.onsuccess=()=>rw&&r(q.result);x.oncomplete=()=>r(q.result);x.onerror=x.onabort=()=>j(x.error||q.error)})}
 async user(uid){this.uid=uid;const L=this.lists[1];if(this.cur&&L.t.includes(this.cur)){this.stopAll();this.a.removeAttribute('src');this.cur=null;this.on=false}try{L.t=(await this.db('all',uid)).sort((a,b)=>a.at-b.at).map(r=>({id:r.id,title:r.title,artist:'Your song',dur:r.dur}))}catch{L.t=[]}this.change()}
 async add(files){let n=0;for(const f of files){if(!/^(audio|video)\//.test(f.type)&&!/\.(mp3|m4a|aac|wav|ogg|opus|flac|mp4|webm)$/i.test(f.name)){this.o.toast(f.name.slice(0,30)+' is not a song file');continue}if(f.size>120e6){this.o.toast('That file is over 120 MB');continue}
   const u=URL.createObjectURL(f),dur=await new Promise(r=>{const a=new Audio;a.preload='metadata';a.onloadedmetadata=()=>r(isFinite(a.duration)?a.duration:0);a.onerror=()=>r(-1);setTimeout(()=>r(0),6000);a.src=u});URL.revokeObjectURL(u);if(dur<0){this.o.toast('This browser cannot play '+f.name.slice(0,30));continue}
   let t=f.name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').trim().slice(0,60);if(/^Screen Recording/i.test(t))t='My recording '+(this.lists[1].t.length+1);const r={id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),uid:this.uid,title:t||'Song',dur,at:Date.now()+n,blob:f};try{await this.db('put',r);n++;this.lists[1].t.push({id:r.id,title:r.title,artist:'Your song',dur})}catch{this.o.toast('There is no space left on this device for that song');break}}
  if(n){navigator.storage?.persist?.();this.o.toast(n===1?'Song added to Your One':n+' songs added to Your One')}this.change()}
 async rename(id,t){t=t.trim().slice(0,60);const r=await this.db('get',id);if(!r||!t)return;r.title=t;await this.db('put',r);const q=this.lists[1].t.find(x=>x.id===id);if(q)q.title=t;this.change()}
 async del(id){const L=this.lists[1];if(this.cur?.id===id){this.stopAll();this.a.removeAttribute('src');this.cur=null;this.on=false}await this.db('delete',id);L.t=L.t.filter(t=>t.id!==id);this.change()}
 async wipe(uid){for(const r of await this.db('all',uid))await this.db('delete',r.id)}}
export const mmss=s=>{s=Math.max(0,Math.round(s||0));return(s/60|0)+':'+String(s%60).padStart(2,'0')};
