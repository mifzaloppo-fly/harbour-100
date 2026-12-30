// 100 invented cars. Bodies are lofted from side/plan/section curves, then lamps, grilles, seams etc. are projected on.
import * as T from 'three';
import {rng,clamp,lerp} from './wd.js';import {BIKES} from './bikes.js';import {assign} from './models.js';
export const CLASSES={
 city:{n:'City',L:3.85,W:1.72,H:1.5,wb:2.48,fo:.74,gc:.17,wr:.31,nose:.74,cowl:.99,belt:.98,deck:.98,tail:.95,c:[1.02,.42,-1.35,-1.78],cy:0,p:[55,115],m:[950,1200],v:[158,195],dr:'F'},
 hot:{n:'Hot hatch',L:4.25,W:1.82,H:1.42,wb:2.62,fo:.82,gc:.14,wr:.335,nose:.72,cowl:.96,belt:.96,deck:.99,tail:.96,c:[1.1,.4,-1.35,-1.95],p:[150,310],m:[1200,1450],v:[225,275],dr:'F'},
 sedan:{n:'Saloon',L:4.8,W:1.86,H:1.44,wb:2.88,fo:.83,gc:.14,wr:.34,nose:.73,cowl:.97,belt:.97,deck:1.03,tail:1.0,c:[1.22,.45,-.95,-1.72],p:[110,330],m:[1450,1850],v:[205,275],dr:'R'},
 gt:{n:'Grand tourer',L:4.7,W:1.95,H:1.3,wb:2.75,fo:.88,gc:.12,wr:.36,nose:.64,cowl:.9,belt:.9,deck:.92,tail:.88,c:[.78,-.06,-.95,-1.95],fb:.05,p:[330,560],m:[1500,1800],v:[285,335],dr:'R'},
 sport:{n:'Sports',L:4.35,W:1.86,H:1.25,wb:2.5,fo:.88,gc:.12,wr:.34,nose:.6,cowl:.85,belt:.86,deck:.9,tail:.86,c:[.88,.12,-.6,-1.75],fb:.07,p:[210,400],m:[1100,1450],v:[250,305],dr:'R'},
 super:{n:'Supercar',L:4.55,W:2.0,H:1.17,wb:2.66,fo:1.0,gc:.1,wr:.355,nose:.5,cowl:.78,belt:.84,deck:.94,tail:.9,c:[1.28,.28,-.35,-1.7],fb:.1,mid:1,p:[420,640],m:[1280,1500],v:[315,350],dr:'R'},
 hyper:{n:'Hypercar',L:4.7,W:2.05,H:1.12,wb:2.72,fo:1.02,gc:.09,wr:.365,nose:.46,cowl:.74,belt:.82,deck:.93,tail:.9,c:[1.4,.36,-.3,-1.85],fb:.13,mid:1,p:[750,1250],m:[1250,1600],v:[365,430],dr:'A'},
 muscle:{n:'Muscle',L:4.85,W:1.94,H:1.35,wb:2.76,fo:.92,gc:.13,wr:.36,nose:.82,cowl:.97,belt:.97,deck:1.02,tail:1.0,c:[.72,.0,-.85,-1.7],fb:.03,p:[300,620],m:[1550,1850],v:[250,320],dr:'R'},
 suv:{n:'SUV and pickup',L:4.75,W:1.96,H:1.74,wb:2.82,fo:.84,gc:.22,wr:.385,nose:.98,cowl:1.16,belt:1.14,deck:1.16,tail:1.12,c:[1.2,.52,-1.72,-2.18],p:[140,480],m:[1650,2300],v:[190,285],dr:'A'},
 classic:{n:'Classic',L:4.2,W:1.64,H:1.32,wb:2.42,fo:.74,gc:.15,wr:.32,nose:.7,cowl:.88,belt:.86,deck:.86,tail:.72,c:[.62,.14,-.6,-1.3],fb:.08,p:[60,240],m:[800,1250],v:[150,245],dr:'R'}};
const NAMES={
 city:['Pipit 1.0','Calder Minnow','Lumen Dot','Hoshira Kobu','Serpa Uno Due','Norrvik Lill','Pipit Cross','Lumen Dot E','Hoshira Kobu RS','Calder Sprat'],
 hot:['Hoshira Tanto','Calder Pike HS','Brandvoss H3','Serpa Vespro','Norrvik Rask','Hoshira Tanto Type-K','Calder Pike 4x4','Brandvoss H3 Kompakt S','Serpa Vespro Corsa','Lumen Volt Hatch'],
 sedan:['Brandvoss Linie 20','Norrvik Stad','Hoshira Asagi','Calder Senator','Lumen Current','Brandvoss Linie V8','Norrvik Stad Polar','Hoshira Asagi Turbo','Serpa Milano Lunga','Lumen Current Dual'],
 gt:['Aurelio Granturismo','Brandvoss Kurier','Calder Heron','Serpa Notturno','Norrvik Fjord GT','Aurelio Granturismo S','Calder Heron V12','Hoshira Kaze GT','Brandvoss Kurier Schwarz','Serpa Notturno Spider'],
 sport:['Hoshira Suzume','Aurelio Piccola','Calder Kingfisher','Serpa Scatto','Brandvoss R2','Hoshira Suzume Touge','Aurelio Piccola Club','Calder Kingfisher Cup','Lumen Arc','Serpa Scatto Trofeo'],
 super:['Aurelio Falce','Serpa Tempesta','Brandvoss K1','Calder Osprey','Hoshira Raijin','Aurelio Falce Nera','Serpa Tempesta LP','Norrvik Isbrytare','Calder Osprey Longtail','Lumen Quanta'],
 hyper:['Aurelio Zenith','Norrvik Noll','Serpa Assoluta','Lumen Plasma','Calder Peregrine','Brandvoss Null Eins','Hoshira Susanoo','Aurelio Zenith Pista','Norrvik Noll Ett','Lumen Plasma X'],
 muscle:['Ridgeback 350','Ridgeback 430','Dunmore Outlaw','Dunmore Outlaw R','Ridgeback Nightrun','Dunmore Sheriff','Ridgeback 502 Drag','Dunmore Outlaw Widebody','Ridgeback Heritage','Dunmore Thunderline'],
 suv:['Norrvik Berg','Ridgeback Hauler','Brandvoss G-Feld','Calder Moor','Hoshira Yama','Lumen Summit','Aurelio Alta','Ridgeback Hauler Dune','Norrvik Berg Expedition','Dunmore Ranchero'],
 classic:['Aurelio 1962 Berlinetta','Calder 1959 Roadhouse','Serpa 1967 Coda','Brandvoss 1955 Käferling','Hoshira 1969 Fuji','Pipit 1961 Wren','Serpa 1971 Rally','Aurelio 1965 Le Rocher','Calder 1963 Lightweight','Norrvik 1966 Coupé']};
export const PAINTS=['#c4121a','#f2f2ee','#0c0d10','#1c3f8f','#e8a400','#7f868c','#0f5a3c','#d9541e','#5a1f6e','#28a3c7','#a9b0b4','#3b0f14','#d8d23a','#24303a','#e6dfcf','#0a2a55'];
export const CARS=[];
{let id=0;const make=(k,name,i,var_)=>{const C=CLASSES[k],r=rng(id*977+13),t=i/9,s=()=>r()*2-1,S={...C,k,id,name,cls:C.n,seed:id};
  S.L+=s()*.14;S.W+=s()*.035;S.H+=s()*.035;S.wb+=s()*.05;S.nose+=s()*.035;S.cowl+=s()*.02;S.belt=S.cowl+(C.belt-C.cowl)+s()*.015;S.deck+=s()*.025;S.tail+=s()*.025;S.wr+=s()*.01;S.c=C.c.map(v=>v+s()*.07);
  if(var_)var_(S,r,s);
  S.fascia=(id*7+i)%6;S.lamp=(id*5+i*3)%6;S.rear=(id*3+i)%5;S.rim=(id*11+i)%7;S.paint=PAINTS[(id*7+(id/10|0)*3)%16];S.wing=0;S.stripe=0;S.duo=r()<.2;
  const hot=/RS|Type|Corsa|Touge|Cup|Trofeo|LP|Longtail|Pista|Ett| X$|Rally|Widebody|Drag|Nera|Lightweight|Club/.test(name);
  if(hot||k==='hyper'&&i%2)S.wing=k==='hyper'||k==='super'?2:/Rally|Type|Touge|Trofeo/.test(name)?2:1;
  if(k==='muscle'&&i%2===0||/Rally|430|Cup|Corsa|Pista|Heritage/.test(name))S.stripe=1+(i%2);
  S.ev=/Lumen/.test(name);
  if(/Hauler|Ranchero/.test(name)){S.body='pickup';S.L+=.55;S.wb+=.4;S.c=[1.3,.62,-.55,-.72];S.H+=.06}
  if(k==='sedan'&&i%4===1){S.body='wagon';S.c[2]=-1.7;S.c[3]=-2.2;S.H+=.02}
  if(/Coda|Le Rocher|Kaze|Piccola/.test(name)){S.c[3]-=.2}
  if(/Käferling|Wren/.test(name)){S.L=k==='classic'?3.55:S.L;S.wb=2.2;S.H=1.4;S.fo=.62;S.c=[.72,.36,-.7,-1.42];S.nose=.72}
  if(k==='suv'&&(i===2||i===8)){S.c=[1.12,.82,-1.95,-2.12];S.H+=.12;S.boxy=1}
  if(k==='suv'&&!S.body)S.c[3]=Math.max(S.c[3],-S.L/2+.22);
  const q=clamp((i%5)/4*.7+r()*.3+(i>4?.12:0),0,1);S.hp=Math.round(lerp(C.p[0],C.p[1],q)/5)*5;S.mass=Math.round(lerp(C.m[1],C.m[0],hot?.95:r())/10)*10+(S.ev?160:0);S.top=Math.round(lerp(C.v[0],C.v[1],q*.85+.1));
  if(S.ev||/4x4|Polar|Kaze|Isbry|Raijin|Null/.test(name))S.dr='A';
  S.grip=({city:.92,hot:1.03,sedan:.98,gt:1.08,sport:1.12,super:1.22,hyper:1.34,muscle:1.0,suv:.93,classic:.86})[k]+(hot?.07:0)+s()*.02;
  S.brake=S.grip*10.2;const kw=S.hp*745.7;S.a100=(()=>{let v=0,t=0;const mu=S.grip*9.81*(S.dr==='A'?.98:.62);while(v<27.78&&t<30){v+=Math.min(mu,kw*.84/Math.max(v,4)/S.mass)*.01;t+=.01}return t})();
  S.zf=S.L/2-S.fo;S.zr=S.zf-S.wb;S.gears=S.ev?1:k==='classic'?4:k==='city'?5:k==='hyper'?8:6;S.red=S.ev?14000:({super:8600,hyper:8800,sport:7800,hot:7000,muscle:6300,suv:5800}[k]||6400);S.cyl=S.ev?0:({city:3,hot:4,sedan:4,gt:12,sport:6,super:10,hyper:12,muscle:8,suv:6,classic:4}[k]);
  CARS.push(S);id++};for(const k in CLASSES)NAMES[k].forEach((n,i)=>make(k,n,i));
 // six hundred more cars: invented makers and models, each with its own proportions, trim and power
 const R=rng(2027),pick=a=>a[R()*a.length|0],used=new Set(CARS.map(c=>c.name)),W=['Arvo','Belmar','Corsino','Delfa','Eska','Farro','Galvan','Hexa','Ilmar','Jarro','Kestra','Lirio','Mistra','Nerio','Ostra','Pavo','Quillon','Rivo','Sorrel','Tamar','Ursa','Velio','Wexley','Xanto','Yarrow','Zelar','Alcor','Brisa','Cinder','Dorado','Ember','Fennec','Glint','Harrow','Isola','Juno','Karst','Lumo','Marlin','Nocturne','Onda','Pinion','Quarry','Rook','Solene','Tarn','Umbra','Vireo','Wold','Zircon'],
  MK={city:['Pipit','Lumen','Hoshira','Zephra','Marlowe'],hot:['Calder','Hoshira','Brandvoss','Tavro','Zephra'],sedan:['Brandvoss','Norrvik','Castellan','Marlowe','Lumen'],gt:['Aurelio','Castellan','Calder','Veloria','Serpa'],sport:['Hoshira','Tavro','Serpa','Veloria','Calder'],super:['Aurelio','Serpa','Tavro','Veloria','Kestane'],hyper:['Kestane','Aurelio','Norrvik','Veloria','Lumen'],muscle:['Ridgeback','Dunmore','Bergfell','Ironvale','Marlowe'],suv:['Bergfell','Norrvik','Ridgeback','Dunmore','Castellan'],classic:['Calder','Pipit','Serpa','Aurelio','Marlowe']},
  SX={city:['','1.2','Mini','Plus','Cross'],hot:['RS','Sprint','Turbo','Club','Type-Z'],sedan:['','Estate','Limousine','V6','Executive'],gt:['GT','GTS','V12','Coupe','S'],sport:['R','Cup','Spyder','S','Track'],super:['LP','Evo','R','SV-R','Tecnica'],hyper:['One','X','Apex','Volt','Omega'],muscle:['427','R/S','500','Night','Drag'],suv:['','Pickup','Trail','Van','Sport'],classic:['1955','1961','1964','1968','1972']};
 for(let n=0;n<60;n++)for(const k in CLASSES){let nm,sx;do{sx=pick(SX[k]);nm=`${pick(MK[k])} ${pick(W)} ${sx}`.trim()}while(used.has(nm));used.add(nm);const i=R()*10|0;make(k,nm,i,(S,r,s)=>{S.L+=s()*.16;S.W+=s()*.03;S.H+=s()*.045;S.wb+=s()*.07;S.nose+=s()*.03;S.wr+=s()*.012;S.c=S.c.map(v=>v+s()*.06);
   if(sx==='Limousine'){S.L+=1.1;S.wb+=1.1;S.c=[S.c[0]+.5,S.c[1]+.5,S.c[2]-.55,S.c[3]-.5]}if(sx==='Estate'){S.body='wagon';S.c[2]=-1.7;S.c[3]=-2.2}if(sx==='Pickup'){S.body='pickup';S.L+=.55;S.wb+=.4;S.c=[1.3,.62,-.55,-.72];S.H+=.06}if(sx==='Van'){S.c=[1.35,1.0,-1.98,-2.14];S.H+=.24;S.boxy=1}if(sx==='Trail'){S.boxy=1;S.H+=.1;S.c=[1.12,.82,-1.95,-2.12]}});
  const S=CARS.at(-1);if(R()<.3)S.stripe=1;if(R()<.18&&['hot','sport','super','muscle'].includes(k))S.wing=1+(R()*2|0);S.rim=R()*7|0;S.lamp=R()*6|0;S.paint=PAINTS[R()*16|0]}
 // four hundred motorcycles
 const BM={sportbike:['Raiko','Corvara','Tavro','Kurogane'],naked:['Halden','Raiko','Corvara','Brandvoss'],cruiser:['Ironvale','Ridgeback','Dunmore','Stormbird'],touring:['Halden','Bergfell','Brandvoss','Norrvik'],scooter:['Pipit','Zephra','Lirio','Hoshira'],cafe:['Calder','Marlowe','Stormbird','Corvara'],dirt:['Kurogane','Bergfell','Tavro','Halden'],ebike:['Lumen','Zephra','Kestane','Volta-9']},BW=['Shrike','Viento','Talon','Vagrant','Drifter','Wasp','Comet','Rapide','Mantis','Lynx','Falchion','Breeze','Outrider','Tempest','Pilgrim','Vandal','Martlet','Gecko','Longhaul','Specter','Dune','Cinder','Arrow','Badger'],BS=['125','250','400','500','650','750','900','1000','1200','R','S','Custom'];
 for(let n=0;n<50;n++)for(const k in BIKES){const Q=BIKES[k];let nm,cc;const q=clamp(n/49*.8+R()*.2,0,1);do{cc=k==='ebike'?pick(['E1','E2','E-R','Plus','Pro','S']):k==='scooter'||k==='dirt'?pick(['125','150','250','300','350','450']):pick(BS.slice(2));nm=`${pick(BM[k])} ${pick(BW)} ${cc}`}while(used.has(nm));used.add(nm);
  const L=(a,b=q)=>lerp(a[0],a[1],b),hp=Math.round(L(Q.hp)),S={id,name:nm,cls:Q.n,k,seed:id,bike:k,L:Q.wb+Q.wr*2+.06,W:.78,H:Q.bar[0]+.45,wb:Q.wb,wr:Q.wr,gc:.14,zf:Q.wb/2+.02,zr:-Q.wb/2+.02,c:[.3,.1,-.3,-.5],belt:.8,cowl:.8,nose:.7,deck:.8,tail:.8,rim:R()*7|0,paint:PAINTS[R()*16|0],stripe:R()<.4?1:0,wing:0,fascia:0,lamp:0,rear:0,duo:0,hp,mass:Math.round(L(Q.m,1-q*.5+R()*.3)),top:Math.round(L(Q.v)),ev:k==='ebike',dr:'R',grip:L(Q.g)};S.gears=S.ev||k==='scooter'?1:6;S.red=Math.round(L(Q.red)/100)*100;S.cyl=S.ev?0:Q.cyl[R()*Q.cyl.length|0];if(k==='sportbike'&&hp>130)S.cyl=4;S.brake=S.grip*9.4;S.a100=5;if(id===700)Object.assign(S,{name:'Raiko Ember 990 RR',paint:'#ff5a00',hp:198,mass:268,top:299,grip:1.24,cyl:4,red:13800,stripe:1,brake:11.7});CARS.push(S);id++}}
CARS.forEach(assign);
export const stat=S=>({speed:clamp((S.top-120)/310,0,1),accel:clamp(1-(S.a100-2)/13,.04,1),grip:clamp((S.grip-.75)/.68,0,1),brake:clamp((S.brake-7.5)/6.8,0,1)});
// smooth curve through points (monotone cubic)
function curve(P){P=P.slice().sort((a,b)=>a[0]-b[0]);const n=P.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((P[i+1][1]-P[i][1])/Math.max(1e-4,P[i+1][0]-P[i][0]));for(let i=0;i<n;i++)m.push(i===0?d[0]:i===n-1?d[n-2]:d[i-1]*d[i]<=0?0:2/(1/d[i-1]+1/d[i]));
 return x=>{if(x<=P[0][0])return P[0][1];if(x>=P[n-1][0])return P[n-1][1];let i=0;while(x>P[i+1][0])i++;const h=P[i+1][0]-P[i][0],t=(x-P[i][0])/h,a=t*t*(3-2*t);return P[i][1]*(1-a)+P[i+1][1]*a+h*(m[i]*(t*t*t-2*t*t+t)+m[i+1]*(t*t*t-t*t))}}
const bell=(x,w)=>Math.exp(-(x*x)/(w*w));
// material codes used by the car shader
export const M={paint:0,black:1,glass:2,chrome:3,head:4,tail:5,metal:6,tyre:7,plate:8,paint2:9,amber:10,red:11,gloss:12};
class Geo{constructor(){this.p=[];this.n=[];this.m=[];this.w=null}
 tri(a,b,c,m,na,nb,nc){if(!na){if(this.w){a=this.w(a);b=this.w(b);c=this.w(c)}const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=Math.hypot(x,y,z)||1;na=nb=nc=[x/l,y/l,z/l]}this.p.push(...a,...b,...c);this.n.push(...na,...nb,...nc);this.m.push(m,m,m)}
 quad(a,b,c,d,m,N){if(N){this.tri(a,b,c,m,N[0],N[1],N[2]);this.tri(a,c,d,m,N[0],N[2],N[3])}else{this.tri(a,b,c,m);this.tri(a,c,d,m)}}
 // grid of points[i][j]; mat(i,j); flip for mirrored side
 grid(P,mat,flip){if(this.w)P=P.map(r=>r.map(this.w));const I=P.length,J=P[0].length,N=[];for(let i=0;i<I;i++){N.push([]);for(let j=0;j<J;j++){const a=P[Math.min(I-1,i+1)][j],b=P[Math.max(0,i-1)][j],c=P[i][Math.min(J-1,j+1)],d=P[i][Math.max(0,j-1)];const ux=a[0]-b[0],uy=a[1]-b[1],uz=a[2]-b[2],vx=c[0]-d[0],vy=c[1]-d[1],vz=c[2]-d[2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=(Math.hypot(x,y,z)||1)*(flip?-1:1);N[i].push([x/l,y/l,z/l])}}
  for(let i=0;i<I-1;i++)for(let j=0;j<J-1;j++){const pl=Array.isArray(mat),m=pl?8:typeof mat==='function'?mat(i,j):mat;if(m<0)continue;const q=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]];if(flip)q.reverse();const k0=this.m.length;this.quad(...q.map(([a,b])=>P[a][b]),m,q.map(([a,b])=>N[a][b]));if(pl){const v=k=>lerp(mat[0],mat[1],q[k][1]/(J-1));[0,1,2,0,2,3].forEach((k,z)=>this.m[k0+z]=v(k))}}}
 box(x0,x1,y0,y1,z0,z1,m){const p=(a,b,c)=>[a?x1:x0,b?y1:y0,c?z1:z0];this.quad(p(0,0,1),p(1,0,1),p(1,1,1),p(0,1,1),m);this.quad(p(1,0,0),p(0,0,0),p(0,1,0),p(1,1,0),m);this.quad(p(1,0,1),p(1,0,0),p(1,1,0),p(1,1,1),m);this.quad(p(0,0,0),p(0,0,1),p(0,1,1),p(0,1,0),m);this.quad(p(0,1,1),p(1,1,1),p(1,1,0),p(0,1,0),m);this.quad(p(0,0,0),p(1,0,0),p(1,0,1),p(0,0,1),m)}
 cyl(x,y,z,r,len,m,n=10,ax='z'){for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,f=(t,l)=>ax==='z'?[x+Math.cos(t)*r,y+Math.sin(t)*r,z+l]:[x+l,y+Math.sin(t)*r,z+Math.cos(t)*r];this.quad(f(a,0),f(b,0),f(b,len),f(a,len),m);this.tri(f(a,len*.6),f(b,len*.6),ax==='z'?[x,y,z+len*.6]:[x+len*.6,y,z],M.black)}}
 done(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));g.setAttribute('aM',new T.Float32BufferAttribute(this.m,1));g.computeBoundingSphere();return g}}
// keep only the vehicles used most recently, so browsing the garage never fills the memory
const cache={},hits=new Map();function keep(ck,v){cache[ck]=v;touch(ck);const h=ck.endsWith('h'),K=[...hits.keys()].filter(k=>k.endsWith('h')===h);for(let i=0;i<K.length-(h?8:64);i++){const o=cache[K[i]];for(const g of o.isBufferGeometry?[o]:Object.values(o))g.dispose?.();delete cache[K[i]];hits.delete(K[i])}return v}
function touch(ck){hits.delete(ck);hits.set(ck,1);return cache[ck]}
export function carGeometry(S,hi=true){const ck=S.id+(hi?'h':'l');if(cache[ck])return touch(ck);
 const g=new Geo,{L,W,wb,zf,zr,gc,wr}=S,E=L/2,R=wr*1.12,sport=!!S.fb,mid=S.mid,[zc,zw,ze,zb]=S.c,pick=S.body==='pickup';
 // bumpers push out, lamps sit back, the tail kicks up into a lip
 const bump=(y,s)=>{const u=clamp((y-gc)/((s>0?S.nose:S.tail)-gc),0,1.15),h=(c,w)=>Math.exp(-(((u-c)/w)**2));return cl0?.0:s>0?.13*Math.pow(clamp(u-.35,0,1)/.65,1.5)*(S.boxy?.4:1)+.05*h(0,.14)-.035*h(.3,.13):.075*h(.68,.2)+.13*h(0,.16)-.045*h(.34,.12)-(sport?.05:.025)*h(1.02,.1)};
 const cl0=S.k==='classic';g.w=p=>{const d=Math.abs(p[2])-(E-.42);if(d<=0)return p;const t=Math.min(1,d/.42),k=t*t*(3-2*t);return[p[0],p[1],p[2]-Math.sign(p[2])*bump(p[1],p[2])*k]};
 const sill=gc+(S.k==='suv'?.05:.02),round=S.boxy?.12:S.k==='classic'?.42:.26;
 const top=curve(pick?[[-E,S.tail],[zb-.1,S.belt+.01],[zb,S.belt],[zc,S.cowl],[zf+.1,lerp(S.cowl,S.nose,S.boxy?.25:.42)],[E,S.nose]]:[[-E,S.tail],[-E+.35,S.deck],[Math.max(zb,-E+.45),lerp(S.deck,S.belt,.3)],[(zc+zb)/2,S.belt],[zc,S.cowl],[zf+.12,lerp(S.cowl,S.nose,S.boxy?.2:.45)],[E,S.nose]]);
 const end=z=>{const a=Math.max(0,(Math.abs(z)-(E-round))/round);return Math.sqrt(Math.max(0,1-a*a))};
 const hw=z=>{const t=z/E,c=end(z);let w=W/2*(1-(t>0?(S.boxy?.03:.1):(S.boxy?.02:.06))*Math.pow(Math.abs(t),3));w*=.84+.16*c;w-=.022*(1-bell(z-zf,.5)-bell(z-zr,.55))*(sport?1.8:1);return w};
 const yt=z=>{const c=end(z),y=top(z);return y-(1-c)*(z>0?.13:.1)*(S.boxy?.5:1)};
 const arch=z=>{for(const q of[zf,zr]){const d=z-q;if(Math.abs(d)<R)return wr+Math.sqrt(R*R-d*d)}return 0};
 const yb=z=>{const c=end(z),d=z>0?z-zf-R:zr-R-z,o=d>0?d*.12*(sport?.7:1):0;return Math.max(sill+o+(1-c)*.07,arch(z))};
 const NV=hi?20:7;const secs=new Map;
 const section=z=>{let s=secs.get(z);if(s)return s;const w=hw(z),b=yb(z),t=yt(z),fb=(S.fb||0)*(bell(z-zf,.42)+(mid?1.0:.7)*bell(z-zr,.5)),dr=.11+(sport?.03:0),ys=Math.max(t-dr+fb,b+.02),h=ys-b,cr=S.boxy?.01:.025;
  const P=[[w*.93,b],[w*.985,b+h*.12],[w*.99,b+h*.42],[w*.985,b+h*.62],[w*1.0,b+h*.76],[w*.985,ys],[w*.93,ys+(t-ys)*.55+fb*.35],[w*.8,t+fb*.55],[w*.55,t+cr*.4],[0,t+cr]];
  const n=P.length-1;s=[];for(let j=0;j<=NV;j++){const u=j/NV*n,i=Math.min(n-1,u|0),f=u-i,p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(n,i+2)],q=k=>.5*(2*p1[k]+(p2[k]-p0[k])*f+(2*p0[k]-5*p1[k]+4*p2[k]-p3[k])*f*f+(3*p1[k]-p0[k]-3*p2[k]+p3[k])*f*f*f);s.push([Math.max(0,q(0)),q(1),z])}s[NV][0]=0;secs.set(z,s);return s};
 // stations: dense at arches and ends
 let Z=[];const add=(a,b,n)=>{for(let i=0;i<=n;i++)Z.push(lerp(a,b,i/n))};const an=hi?16:5;for(const q of[zf,zr])for(let i=0;i<=an;i++)Z.push(q-R*.9995*Math.cos(i/an*Math.PI));
 Z.push(zf+R+.004,zf-R-.004,zr+R+.004,zr-R-.004);add(-E,-E+round,hi?8:3);add(E-round,E,hi?8:3);add(-E+round,zr-R,hi?3:1);add(zr+R,zf-R,hi?12:4);add(zf+R,E-round,hi?4:1);
 Z=[...new Set(Z.map(v=>+v.toFixed(4)))].filter(z=>z>=-E&&z<=E).sort((a,b)=>a-b).filter((z,i,a)=>!i||z-a[i-1]>.003);
 const P=Z.map(z=>section(z)),mir=P=>P.map(r=>r.map(p=>[-p[0],p[1],p[2]]));
 const low=(i,j)=>{const z=(Z[i]+Z[Math.min(i+1,Z.length-1)])/2;return j<NV*.1&&(S.k==='suv'||S.duo)?M.black:S.stripe===1&&j>=NV-Math.max(1,NV*.12)&&z?M.paint2:M.paint};
 g.grid(P,low,true);g.grid(mir(P),low,false);
 for(const[e,s]of[[0,-1],[P.length-1,1]]){const c=P[e],y=(c[0][1]+c[NV][1])/2,z=c[0][2]+s*.02;for(let j=0;j<NV;j++)for(const k of[1,-1]){const a=[c[j][0]*k,c[j][1],c[j][2]],b=[c[j+1][0]*k,c[j+1][1],c[j+1][2]];s*k>0?g.tri(a,b,[0,y,z],M.paint):g.tri(b,a,[0,y,z],M.paint)}const a=[c[0][0],c[0][1],c[0][2]],b=[-c[0][0],c[0][1],c[0][2]];s>0?g.tri(b,a,[0,y,z],M.black):g.tri(a,b,[0,y,z],M.black)}
 // floor and wheel wells
 g.box(-W/2*.9,W/2*.9,sill+.01,sill+.05,zr+R,zf-R,M.black);g.box(-W/2*.5,W/2*.5,sill+.03,sill+.3,-E+.12,E-.12,M.black);
 for(const q of[zf,zr])for(const s of[1,-1]){const n=hi?12:6,x1=W/2*.95*s,x0=(W/2-.36)*s;for(let i=0;i<n;i++){const a=i/n*Math.PI,b=(i+1)/n*Math.PI,f=(t,x)=>[x,wr+Math.sin(t)*R*.995,q+Math.cos(t)*R*.995];const u=[f(a,x0),f(b,x0),f(b,x1),f(a,x1)];s>0?u.reverse():0;g.quad(...u,M.black);const c=[x0,wr,q];s>0?g.tri(f(a,x0),f(b,x0),c,M.black):g.tri(f(b,x0),f(a,x0),c,M.black)}}
 // ---- greenhouse
 const Q=S.H-S.belt,roofW=W/2*({suv:.74,city:.72,classic:.7}[S.k]||.66)*(S.boxy?1.08:1);
 const zEnd=Math.max(zb,-E+.1),rf=curve([[zEnd,yt(zEnd)-.01],[ze-(ze-zEnd)*(S.boxy?.12:.45),lerp(yt(zEnd),S.H,S.boxy?.75:.62)],[ze,S.H-.045],[(ze+zw)/2,S.H],[zw,S.H-.03],[lerp(zw,zc,.5),lerp(S.H,S.cowl,.42)],[zc,yt(zc)-.01]]);
 let zz=[];const nz=hi?[10,9,10]:[3,2,3];for(const[a,b,n]of[[zEnd,ze,nz[0]],[ze,zw,nz[1]],[zw,zc,nz[2]]])for(let i=0;i<=n;i++)zz.push(lerp(a,b,i/n));const pB=(zw+ze)/2-.02;for(const v of[pB-.045,pB+.045,zw+.05,ze-.06])zz.push(v);zz=[...new Set(zz.map(v=>+v.toFixed(3)))].sort((a,b)=>a-b);
 const ns=hi?7:3,nt=hi?8:3;const cab=zz.map(z=>{const B=yt(z)-.03,Tt=Math.max(rf(z),B+.004),q=Tt-B,bw=hw(z)*(sport?.84:.88)*(z<0&&sport?lerp(1,.8,clamp(-z/E,0,1)):1),X=f=>bw-(bw-roofW)*Math.min(1,f*q/Q),r=[];for(let j=0;j<=ns;j++){const f=j/ns*.86;r.push([X(f),B+f*q,z])}const xe=X(.86);for(let j=1;j<=nt;j++){const t=j/nt,a=t*Math.PI/2;r.push([xe*Math.pow(Math.cos(a),.62)*(j===nt?0:1),B+q*(.86+.14*Math.pow(Math.sin(a),.62)),z])}return r});
 const pano=S.ev||S.seed%4===1,sideGlassEnd=S.body==='wagon'||S.k==='suv'&&!pick?ze-.25:lerp(ze,zEnd,sport?.2:.38);
 const cm=(i,j)=>{const z=(zz[i]+zz[i+1])/2;if(j<ns){const f=(j+.5)/ns;if(z<zw+(zc-zw)*.62&&z>sideGlassEnd&&f<.97&&Math.abs(z-pB)>.04)return M.glass;return z>zw||z<ze&&!S.boxy?(sport||S.duo?M.gloss:M.paint):Math.abs(z-pB)<=.05?M.gloss:M.paint}
  if(z>zw+.03)return j<ns+1?(S.duo||sport?M.gloss:M.paint):M.glass;if(z<ze-.05)return pick||j<ns+1?M.paint:mid&&S.seed%2?((i%2)?M.black:M.gloss):M.glass;return S.stripe===1&&j>=ns+nt-1?M.paint2:pano&&z<zw-.12&&z>ze+.1&&j>ns?M.glass:S.duo?M.gloss:M.paint};
 g.grid(cab,cm,true);g.grid(mir(cab),cm,false);
 // ---- projection helpers
 const X=(z,y)=>{const s=section(z);if(y<s[0][1])return y>s[0][1]-.03?s[0][0]:-1;let m=-1;for(let j=0;j<NV;j++){const a=s[j],b=s[j+1],lo=Math.min(a[1],b[1]),hi=Math.max(a[1],b[1]);if(y>=lo&&y<=hi)m=Math.max(m,lerp(a[0],b[0],(y-a[1])/((b[1]-a[1])||1)))}return m};
 const ZF=(x,y,s)=>{x=Math.abs(x);let a=0;for(let d=0;d<.6;d+=.03){const z=+(s*(E-d)).toFixed(4);if(X(z,y)>=x){let lo=Math.max(0,d-.03),h=d;for(let k=0;k<4;k++){const m=(lo+h)/2;X(+(s*(E-m)).toFixed(4),y)>=x?h=m:lo=m}a=h;return s*(E-a)}}return s*(E-.6)};
 // patch in front/rear view: corner points (x,y) x4, nx ny
 const face=(s,c,m,o=.012,nx=4,ny=2,both=true)=>{if(!hi){nx=Math.min(nx,2);ny=1}for(const k of both?[1,-1]:[1]){const G=[];for(let i=0;i<=nx;i++){G.push([]);for(let j=0;j<=ny;j++){const u=i/nx,v=j/ny,x=lerp(lerp(c[0][0],c[1][0],u),lerp(c[3][0],c[2][0],u),v),y=lerp(lerp(c[0][1],c[1][1],u),lerp(c[3][1],c[2][1],u),v);G[i].push([x*k,y,ZF(x,y,s)+s*o])}}g.grid(G,m,s*k<0)}};
 const side=(z0,z1,y0,y1,m,o=.006,nz=6,sk=0)=>{if(!hi)nz=2;for(const k of[1,-1]){const G=[];for(let i=0;i<=nz;i++){const z=lerp(z0,z1,i/nz);G.push([0,1].map(j=>{const y=j?(typeof y1==='function'?y1(z):y1):(typeof y0==='function'?y0(z):y0),zq=+(z+sk*j).toFixed(4);return[(Math.max(.1,X(zq,y))+o)*k,y,zq]}))}g.grid(G,m,k>0)}};
 const w2=W/2,yN=yt(E-.02),yT=yt(-E+.02),bF=yb(E-.02),bR=yb(-E+.02);
 // ---- front
 const lh=lerp(bF,yN,S.k==='suv'?.76:.8),cl=S.k==='classic',Lm=S.lamp;
 if(cl||Lm===5&&S.k!=='hyper'){for(const k of[1,-1]){const r=cl?.095:.075,x=w2*.7,z=ZF(x,lh,1);for(const o of cl?[0]:[0,-.19]){const n=hi?16:8,xx=(x+o)*k,zq=ZF(x+o,lh,1)+.02;for(let i=0;i<n;i++){const a=i/n*6.283,b=(i+1)/n*6.283,p=(t,q,zz)=>[xx+Math.cos(t)*q,lh+Math.sin(t)*q,zz];g.quad(p(a,r*1.16,zq-.05),p(b,r*1.16,zq-.05),p(b,r,zq+.012),p(a,r,zq+.012),M.chrome);g.tri(p(a,r,zq+.012),p(b,r,zq+.012),[xx,lh,zq+.035],M.head)}}}}
 else{const a=w2*.42,b=w2*.88,h=[.1,.07,.05,.085,.06,.07][Lm]*(S.k==='suv'?1.25:1),sl=[.03,.05,.055,-.01,.02,.03][Lm]+(sport?.02:0),lo=lh-h*.5;
  face(1,[[a,lo-.012],[b,lo+sl-.012],[b,lo+h+sl*1.5+.012],[a,lo+h*.8+.012]],M.gloss,.012,8,3);
  const n=[1,2,3,4,1,2][Lm];for(let i=0;i<n;i++){const u=(i+.12)/n,v=(i+.88)/n,x0=lerp(a,b,u*.92),x1=lerp(a,b,v*.92),d=t=>lo+sl*t;face(1,[[x0,d(u)+h*.22],[x1,d(v)+h*.22],[x1,d(v)+h*(Lm===1?.45:.78)+sl*.3],[x0,d(u)+h*(Lm===1?.45:.74)]],M.head,.02,3,1)}
  if(Lm%2===0)face(1,[[a+.02,lo-.004],[b*.98,lo+sl-.004],[b*.98,lo+sl+.012],[a+.02,lo+.012]],M.head,.024,6,1);if(S.ev)face(1,[[0,lh],[a,lh],[a,lh+.014],[0,lh+.014]],M.head,.014,4,1)}
 const gy=lerp(bF,yN,.42),fs=S.fascia;
 if(cl){face(1,[[0,gy-.09],[w2*(fs%2?.46:.3),gy-.05],[w2*(fs%2?.46:.3),gy+.05],[0,gy+.09]],M.black,.01,4,2);for(let i=0;i<4;i++)face(1,[[0,gy-.07+i*.045],[w2*.3,gy-.055+i*.04],[w2*.3,gy-.047+i*.04],[0,gy-.06+i*.045]],M.chrome,.018,3,1);g.box(-w2*.86,w2*.86,bF+.06,bF+.11,E-.06,E+.035,M.chrome);g.box(-w2*.86,w2*.86,bR+.08,bR+.13,-E-.035,-E+.06,M.chrome)}
 else{const gh=S.k==='suv'?.2:S.ev?.05:mid?.11:.15,gw=w2*[.5,.62,.4,.56,.7,.36][fs],up=S.k==='suv'?.1:.03;
  const y0=gy-gh*.45+up,y1=y0+gh;if(!mid||fs%2)face(1,[[0,y0],[gw*.86,y0+.01],[gw,y1-.01],[0,y1]],M.black,.01,5,2);
  if(!S.ev&&hi&&(!mid||fs%2)){const n=fs%3===0?0:4;for(let i=1;i<=n;i++){const y=lerp(y0,y1,i/(n+1));face(1,[[0,y-.004],[gw*.86,y-.004],[gw*.86,y+.004],[0,y+.004]],fs%2?M.chrome:M.gloss,.017,4,1)}if(!n)for(let i=0;i<7;i++){const x=gw*(i+.5)/8;face(1,[[x-.006,y0+.01],[x+.006,y0+.01],[x+.006,y1-.012],[x-.006,y1-.012]],M.chrome,.017,1,2)}}
  // outer intakes, lower lip
  face(1,[[w2*.56,bF+.07],[w2*.8,bF+.09],[w2*.8,bF+(mid?.24:.19)],[w2*.62,bF+(mid?.2:.16)]],M.black,.01,5,2);face(1,[[0,bF+.03],[w2*.56,bF+.04],[w2*.52,bF+.1],[0,bF+.1]],M.black,.009,5,1);
  face(1,[[w2*.6,bF+.2],[w2*.8,bF+.215],[w2*.8,bF+.228],[w2*.6,bF+.212]],Lm%2?M.head:M.amber,.02,3,1);
  if(sport||S.wing)g.box(-w2*.9,w2*.9,bF-.01,bF+.012,E-.4,E+.045,M.gloss)}
 face(1,[[0,bF+.1],[.26,bF+.1],[.26,bF+.2],[0,bF+.2]],[7.6,8.4],.03,2,1);
 // ---- rear
 const ty=lerp(bR,yT,cl?.62:.74),rs=S.rear;
 if(cl||rs===4){for(const k of[1,-1])for(const x of cl?[w2*.72]:[w2*.78,w2*.56]){const r=cl?.05:.07,z=ZF(x,ty,-1)-.015,n=hi?14:7;for(let i=0;i<n;i++){const a=i/n*6.283,b=(i+1)/n*6.283,p=(t,q,zz)=>[x*k+Math.cos(t)*q,ty+Math.sin(t)*q,zz];g.quad(p(b,r*1.15,z+.05),p(a,r*1.15,z+.05),p(a,r,z-.012),p(b,r,z-.012),M.chrome);g.tri(p(b,r,z-.012),p(a,r,z-.012),[x*k,ty,z-.03],M.tail)}}}
 else{const h=[.1,.05,.085,.035][rs]*(S.k==='suv'?1.3:1),a=rs===3||rs===1?0:w2*.46;face(-1,[[a,ty-h*.6],[w2*.9,ty-h*.4],[w2*.9,ty+h*.75],[a,ty+h*.6]],M.gloss,.012,8,2);
  const n=rs===2?3:1;for(let i=0;i<n;i++){const u=lerp(Math.max(a,.01),w2*.88,(i+.08)/n),v=lerp(a,w2*.88,(i+.92)/n);face(-1,[[u,ty-h*.36],[v,ty-h*.25],[v,ty+h*.5],[u,ty+h*.36]],M.tail,.02,n>1?2:7,1)}}
 face(-1,[[0,bR+.03],[w2*.72,bR+.05],[w2*.66,bR+.17],[0,bR+.17]],M.black,.012,6,1);face(-1,[[0,lerp(bR,yT,.42)],[.26,lerp(bR,yT,.42)],[.26,lerp(bR,yT,.42)+.105],[0,lerp(bR,yT,.42)+.105]],[7.6,8.4],.02,2,1);
 if(sport&&hi&&!cl)for(let i=0;i<4;i++){const x=.08+i*.15;for(const k of[1,-1])g.box(x*k-.007,x*k+.007,bR-.02,bR+.13,-E+.02,-E-.05+.0,M.gloss)}
 if(!S.ev){const c=mid&&S.seed%2;for(const x of c?[-.07,.07]:sport||S.k==='muscle'?[-w2*.62,-w2*.5,w2*.5,w2*.62]:S.hp>160?[-w2*.58,w2*.58]:[w2*.55])g.cyl(x,c?bR+.24:bR+.09,-E+.1,.042,-.15,M.chrome,hi?14:7)}
 // ---- flanks: doors, handles, mirrors, skirts, vents
 const yS=z=>section(+z.toFixed(4))[Math.round(NV*.5)][1];
 if(hi){const d0=Math.min(zw+.42,zf-R-.06),two=S.k==='sedan'||S.k==='suv'||S.k==='city'&&S.seed%2,d1=two?pB:pB-.28;
  const seam=(z,sk)=>side(z-.004,z+.004,sill+.1,q=>yS(z),M.black,.003,1,sk);seam(d0,0);seam(d1,-.03);if(two)seam(Math.max(ze+.1,zr+R*.75),-.05);side(d1,d0,sill+.1,sill+.107,M.black,.003,6);
  const hy=z=>lerp(sill,S.belt,.78);for(const z of two?[d1+.14,Math.max(ze+.1,zr+R*.75)+.16]:[d1+.14])side(z-.08,z+.08,hy(z),hy(z)+.024,cl?M.chrome:M.paint,.022,2);
  if(mid||S.k==='gt'&&S.seed%2)side(mid?zr+R+.05:zf-R-.3,mid?zr+R+.3:zf-R-.12,sill+.28,z=>sill+(mid?.46:.38),M.black,.006,4,mid?.12:.06);
  if(!cl){side(zr+R+.02,zf-R-.02,sill-.005,sill+.05,M.gloss,.02,6)}
  if(S.k==='sedan'&&S.seed%2||cl){for(const k of[1,-1]){const G=[];for(let i=0;i<=8;i++){const z=lerp(sideGlassEnd,zw+(zc-zw)*.6,i/8),x=(hw(z)*(sport?.84:.88)+.008)*k,y=yt(z);G.push([[x,y-.022,z],[x,y-.008,z]])}g.grid(G,M.chrome,k>0)}}
  // hood shut lines, wipers
  if(!sport)for(const k of[1,-1]){const G=[];for(let i=0;i<=6;i++){const z=lerp(zc+.05,E-.18,i/6),x=W/2*lerp(.72,.6,i/6),s=section(+z.toFixed(4));let y=0;for(let j=0;j<NV;j++)if(s[j][0]>=x&&s[j+1][0]<=x&&j>NV*.5)y=lerp(s[j][1],s[j+1][1],(s[j][0]-x)/((s[j][0]-s[j+1][0])||1));if(y)G.push([[x*k,y+.003,z],[(x-.007)*k,y+.003,z]])}if(G.length>1)g.grid(G,M.black,k>0)}
  for(const x of[-.35,.12]){const z=zc-.02,y=yt(zc)+.02;g.box(x,x+.42,y,y+.012,z-.03,z-.01,M.black)}}
 for(const k of[1,-1]){const z=zw+(zc-zw)*.62,x=hw(z)*.9,y=yt(z)+.05;g.box(Math.min(x*k,(x+.12)*k),Math.max(x*k,(x+.12)*k),y-.02,y+.015,z-.03,z+.02,M.black);
  const G=[],mw=.19,mh=.12;for(let i=0;i<=4;i++){const a=i/4*Math.PI;G.push([0,1,2,3,4].map(j=>{const b=j/4*Math.PI*2;return[(x+.1+mw/2-Math.cos(a)*mw/2)*k,y+.045+Math.sin(a)*Math.sin(b)*mh/2+.01,z+Math.sin(a)*Math.cos(b)*.07]}))}g.grid(G,cl?M.chrome:S.duo?M.gloss:M.paint,k<0)}
 // ---- hood extras, wings, stripes
 if(S.k==='muscle'){const z=zf-.1,y=yt(z);g.box(-.26,.26,y,y+.075,z-.35,z+.3,S.stripe?M.paint2:M.gloss);g.box(-.23,.23,y+.012,y+.06,z+.3,z+.305,M.black)}
 if(S.stripe===2)for(const k of[1,-1])for(const[a,b]of[[zc+.06,E-.1],[-E+.1,zEnd-.02]]){const G=[];for(let i=0;i<=10;i++){const z=lerp(a,b,i/10),y=yt(z)+.03;G.push([[.24*k,y-.001,z],[.08*k,y+.002,z]])}g.grid(G,M.paint2,k>0)}
 if(S.wing){const y=(S.wing===2?S.H+(mid?.02:-.04):yt(-E+.2)+.07),z=-E+(S.wing===2?.12:.14),w=w2*(S.wing===2?.92:.82),G=[],B=[];for(let i=0;i<=8;i++){const x=lerp(-w,w,i/8),c=.02*(1-(x/w)**2);G.push([[x,y+.045+c,z-.15],[x,y+.02+c,z],[x,y+c,z+.15]]);B.push([[x,y+.025+c,z-.15],[x,y+c,z],[x,y-.004+c,z+.15]])}g.grid(G,S.wing===2?M.gloss:M.paint,false);g.grid(B,M.black,true);
  if(S.wing===2)for(const k of[1,-1]){g.box(k*w-.008,k*w+.008,y-.07,y+.055,z-.14,z+.15,M.gloss);g.box(k*w*.55-.012,k*w*.55+.012,yt(z)-.02,y+.01,z-.06,z+.08,M.gloss)}else for(const k of[1,-1])g.box(k*w*.7-.02,k*w*.7+.02,yt(z)-.02,y+.01,z-.05,z+.05,M.paint)}
 else if(sport&&!cl)face(-1,[[0,yT-.02],[w2*.86,yT-.03],[w2*.86,yT-.012],[0,yT]],M.gloss,.05,6,1);
 if(S.k==='suv'&&!pick&&hi)for(const k of[1,-1])g.box(k*roofW*.88-.018,k*roofW*.88+.018,S.H-.03,S.H+.03,ze+.05,zw-.05,M.chrome);
 if(pick){const z0=-E+.1,z1=zb-.06,y=S.belt+.03;g.box(-w2*.76,w2*.76,y-.04,y+.012,z0,z1,M.black);if(/Dune/.test(S.name))for(const k of[1,-1]){g.box(k*w2*.7-.03,k*w2*.7+.03,y,S.H-.05,z1-.25,z1-.17,M.chrome)}if(/Dune/.test(S.name)){g.box(-w2*.72,w2*.72,S.H-.09,S.H-.03,z1-.25,z1-.17,M.chrome);for(let i=0;i<4;i++)g.cyl(-.5+i*.33,S.H+.03,z1-.22,.07,.06,M.head,10)}}
 if(/Expedition|Rally/.test(S.name)){for(let i=0;i<4;i++){const cy=S.k==='suv'?S.H+.06:yN+.03;g.cyl(-.42+i*.28,cy,S.k==='suv'?zw-.02:E-.06,.075,.07,M.head,12)}if(S.k==='suv')g.box(-w2*.62,w2*.62,S.H+.03,S.H+.06,ze+.1,zw-.1,M.black)}
 return keep(ck,g.done())}
const wc={};
export function wheelGeometry(S,hi=true){const st=S.rim,ck=st+'_'+S.wr.toFixed(2)+(hi?'h':'l')+(S.k==='suv'?'s':S.fb?'p':'n');if(wc[ck])return wc[ck];const g=new Geo,R=S.wr,w=(S.k==='super'||S.k==='hyper'?.3:S.fb?.26:S.k==='classic'?.18:.23)/2,n=hi?32:10,rr=R*(S.k==='suv'?.66:S.k==='classic'?.64:.735);
 const prof=[[rr,-w*.92],[rr*1.03,-w],[R*.95,-w*.98],[R*.99,-w*.8],[R,-w*.5],[R,w*.5],[R*.99,w*.8],[R*.95,w*.98],[rr*1.03,w],[rr,w*.92]];if(!hi)prof.splice(0,10,[rr,-w*.9],[R*.99,-w*.85],[R*.99,w*.85],[rr,w*.9]);const G=[];for(let i=0;i<=n;i++){const a=i/n*6.28319;G.push(prof.map(p=>[p[1],Math.sin(a)*p[0],Math.cos(a)*p[0]]))}g.grid(G,M.tyre,true);
 const ring=(r0,x0,r1,x1,m)=>{const Q=[];for(let i=0;i<=n;i++){const a=i/n*6.28319;Q.push([[x0,Math.sin(a)*r0,Math.cos(a)*r0],[x1,Math.sin(a)*r1,Math.cos(a)*r1]])}g.grid(Q,m,false)};
 if(!hi){const m=st===3||st===6?M.gloss:M.metal,q=(r0,x0,r1,x1,k)=>{const Q=[];for(let i=0;i<=n;i++){const a=i/n*6.28319;Q.push([[x0,Math.sin(a)*r0,Math.cos(a)*r0],[x1,Math.sin(a)*r1,Math.cos(a)*r1]])}g.grid(Q,k,false)};q(rr,w*.86,.001,w*.6,M.black);for(let i=0;i<5;i++){const a=i/5*6.283,f=(r,t)=>[w*.8,Math.sin(t)*r,Math.cos(t)*r];g.quad(f(rr*.95,a+.16),f(rr*.95,a-.16),f(rr*.12,a-.6),f(rr*.12,a+.6),m)}return wc[ck]=g.done()}
 const rm=st===3||st===6?M.gloss:st===1?M.metal:M.chrome;ring(rr*1.01,w*.94,rr*.9,w*.86,rm);ring(rr*.9,w*.86,rr*.88,-w*.4,M.metal);ring(rr*.88,-w*.4,0.001,-w*.4,M.black);ring(rr*1.01,-w*.94,.001,-w*.9,M.black);
 ring(rr*.72,w*.02,.001,w*.02,M.metal);if(hi)ring(rr*.74,-w*.1,rr*.72,w*.02,M.metal);
 if(hi){const c=[];for(let i=0;i<=5;i++){const a=.35+i/5*.9;c.push([[w*.3,Math.sin(a)*rr*.5,Math.cos(a)*rr*.5],[w*.3,Math.sin(a)*rr*.8,Math.cos(a)*rr*.8]])}g.grid(c,M.red,false)}
 const sp=[5,10,6,7,12,5,9][st],tw=st===1||st===5;for(let i=0;i<sp;i++){const a0=i/sp*6.28319;for(const o of tw?[-.13,.13]:[0]){const f=(r,t,x)=>[x,Math.sin(t)*r,Math.cos(t)*r],a=a0,wi=(tw?.035:.5/sp)*1.1,wo=(tw?.035:.36/sp),b=a0+o,i0=wi/.22,rI=rr*.14,rO=rr*.92,x0=w*.62,x1=w*.88;const A=f(rI,a+o*.6-i0*.6,x0),B=f(rI,a+o*.6+i0*.6,x0),C=f(rO,b+wo,x1),D=f(rO,b-wo,x1);g.quad(D,C,B,A,rm);if(hi){const dn=p=>[p[0]-w*.32,p[1],p[2]];g.quad(A,dn(A),dn(D),D,rm);g.quad(C,dn(C),dn(B),B,rm)}}}
 const h=[];for(let i=0;i<=12;i++){const a=i/12*6.28319;h.push([[w*.74,0,0],[w*.72,Math.sin(a)*rr*.15,Math.cos(a)*rr*.15],[w*.5,Math.sin(a)*rr*.18,Math.cos(a)*rr*.18]])}g.grid(h,rm,true);
 return wc[ck]=g.done()}
