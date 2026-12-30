// World data and logic (no graphics): decoding, road graph, ground height, walls, routing.
export const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const WALK=1.7,KERB=.13;
export class World{
 constructor(buf,buf2){
  const dv=new DataView(buf),n=dv.getUint32(0,true),d=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));
  this.d=d;[this.x0,this.z0,this.NX,this.NZ,this.C]=d.g;this.x1=this.x0+(this.NX-1)*this.C;this.z1=this.z0+(this.NZ-1)*this.C;
  const H=this.H=new Float32Array(this.NX*this.NZ);let a=0;for(let i=0,o=4+n;i<H.length;i++,o+=2){a+=dv.getInt16(o,true);H[i]=a/20}
  this.names=d.names;this.edges=d.edges.map((e,i)=>this.mkEdge(e,i));
  this.nodes=[];for(let i=0;i<d.nodes;i++)this.nodes.push({i,ends:[]});
  if(buf2)this.addOuter(buf2);
  for(const e of this.edges){this.nodes[e.a].ends.push({e,d:1});this.nodes[e.z].ends.push({e,d:-1})}
  for(const nd of this.nodes)if(nd.ends.length){const q=nd.ends[0],k=q.d>0?0:q.e.n-1;nd.x=q.e.X[k];nd.y=q.e.Y[k];nd.z=q.e.Z[k]}
  this.trim();this.centreHash();this.tri=new TriHash();this.walls=new WallHash();this.coast=d.coast.map(s=>s.map(v=>v/10));this.makeSDF();if(this.o)this.joinOuter();
 }
 // ---- the coast beyond Monaco: coarse real heights, a highway and four towns
 addOuter(buf){const dv=new DataView(buf),n=dv.getUint32(0,true),d=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n)));const o=this.o={d,cities:d.cities};[o.x0,o.z0,o.NX,o.NZ,o.C]=d.g;o.x1=o.x0+(o.NX-1)*o.C;o.z1=o.z0+(o.NZ-1)*o.C;const H=o.H=new Float32Array(o.NX*o.NZ),I=new Int32Array(o.NX*o.NZ);
  for(let j=0,q=4+n;j<o.NZ;j++)for(let i=0;i<o.NX;i++,q+=2){const k=j*o.NX+i;I[k]=dv.getInt16(q,true)+(j?I[k-o.NX]:0)}for(let j=0;j<o.NZ;j++){let a=0;for(let i=0;i<o.NX;i++){const k=j*o.NX+i;a+=I[k];H[k]=a/5}}
  const nb=this.nodes.length,ne=this.edges.length,nn=this.names.length;for(let i=0;i<d.nodes;i++)this.nodes.push({i:nb+i,ends:[]});this.names.push(...d.names);const id=v=>v<0?-v-1:v+nb;
  d.edges.forEach((e,i)=>{const E=this.mkEdge([id(e[0]),id(e[1]),e[2]+nn,...e.slice(3)],ne+i);E.o=true;E.hwy=!!(e[6]&4);this.edges.push(E)})}
 joinOuter(){const o=this.o;o.h=new Map;for(const e of this.edges)if(e.o){const q={};for(let s=0;;s+=5){const S=Math.min(s,e.L);this.at(e,S,q);const k=key(q.x,q.z,48);let l=o.h.get(k);if(!l)o.h.set(k,l=[]);l.push([q.x,q.z,q.y,e.hw+(e.hwy||e.t||e.b?0:1.7),e.t?1:e.b?2:0,q.tx,q.tz,e]);if(S>=e.L)break}}
  // tunnels, with a stretch in front of each mouth kept free of rock
  o.tp=new Map;const add=(x,z,y,tx,tz)=>{const k=key(x,z,48);let l=o.tp.get(k);if(!l)o.tp.set(k,l=[]);l.push([x,z,y,tx,tz])};for(const e of this.edges)if(e.o&&e.t){for(let s=0;s<=e.L;s+=5){const q=this.at(e,s,{});add(q.x,q.z,q.y,q.tx,q.tz)}for(const[id,s,k]of[[e.a,0,-1],[e.z,e.L,1]])if(this.nodes[id].ends.some(q=>!q.e.t)){const q=this.at(e,s,{});for(let d=4;d<=24;d+=4)add(q.x+q.tx*k*d,q.z+q.tz*k*d,q.y+q.g*k*d,q.tx,q.tz)}}
  // Monaco's own ground makes room where the highway leaves town
  for(const e of this.edges)if(e.o)for(let s=0;s<=e.L;s+=6){const q=this.at(e,s,{});if(q.x<this.x0-60||q.x>this.x1+60||q.z<this.z0-60||q.z>this.z1+60)continue;const R=5,ci=Math.round((q.x-this.x0)/this.C),cj=Math.round((q.z-this.z0)/this.C);for(let j=cj-R;j<=cj+R;j++)for(let i=ci-R;i<=ci+R;i++){if(i<0||j<0||i>=this.NX||j>=this.NZ)continue;const k=j*this.NX+i;(o.fix||=new Map).set(k,1)}}
  for(const k of o.fix?.keys()||[]){const i=k%this.NX,j=k/this.NX|0,x=this.x0+i*this.C,z=this.z0+j*this.C;if(this.nearRoad(x,z,14,p=>!p.e.o&&!p.e.t&&(p.x-x)**2+(p.z-z)**2<(p.e.hw+7)**2))continue;this.H[k]=this.hug(x,z,this.H[k])}
  // and never stands above any open street
  const C=this.C,q={};for(let pass=0;pass<2;pass++)for(const e of this.edges)if(!e.t)for(let s=0;s<=e.L;s+=3){this.at(e,s,q);if(q.x<this.x0-20||q.x>this.x1+20||q.z<this.z0-20||q.z>this.z1+20)continue;for(const f of[-1,-.5,0,.5,1]){const x=q.x+q.tz*f*e.hw,z=q.z-q.tx*f*e.hw,u=(x-this.x0)/C,v=(z-this.z0)/C;if(u<0||v<0||u>=this.NX-1||v>=this.NZ-1||this.inner(x,z)<q.y-.1)continue;const n=(v|0)*this.NX+(u|0),y=q.y-.3;for(const k of[n,n+1,n+this.NX,n+this.NX+1])if(this.H[k]>y)this.H[k]=y}}}
 // ground shaped around the nearest outer road
 near(x,z){const m=this.o.h,cx=Math.floor(x/48),cz=Math.floor(z/48);let b=null,bd=1e9;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=m.get((cx+i)*8192+cz+j);if(l)for(const p of l){const a=p[0]-x,c=p[1]-z,d=a*a+c*c;if(d<bd){bd=d;b=p}}}this.nd=Math.sqrt(bd);return b}
 tun(x,z){const m=this.o.tp,cx=Math.floor(x/48),cz=Math.floor(z/48);let b=null,bd=1600;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=m.get((cx+i)*8192+cz+j);if(l)for(const p of l){const d=(p[0]-x)**2+(p[1]-z)**2;if(d<bd){bd=d;b=p}}}return b}
 hug(x,z,b){const p=this.near(x,z);if(!p)return b;const d=this.nd-p[3],y=p[2];if(p[4]===1)return d<7?Math.max(b,y+7.5):b;if(p[4]===2)return d<6?Math.min(b,y-3):b;const S=10+Math.min(26,Math.abs(y-b)*1.7),t=clamp((d-3.5)/S,0,1);return lerp(y-.4,b,t*t*(3-2*t))}
 base(x,z){const o=this.o,u=clamp((x-o.x0)/o.C,0,o.NX-1.001),v=clamp((z-o.z0)/o.C,0,o.NZ-1.001),i=u|0,j=v|0,f=u-i,g=v-j,n=j*o.NX+i,H=o.H;return(H[n]*(1-f)+H[n+1]*f)*(1-g)+(H[n+o.NX]*(1-f)+H[n+o.NX+1]*f)*g}
 outer(x,z){let b=this.base(x,z);const e=Math.max(this.x0-x,x-this.x1,this.z0-z,z-this.z1);if(e<260){const cx=clamp(x,this.x0,this.x1),cz=clamp(z,this.z0,this.z1),t=clamp(e/260,0,1);b=lerp(this.shoreIn(clamp(cx,this.x0+4,this.x1-8),clamp(cz,this.z0+4,this.z1-8))<0?-6:this.inner(cx,cz),b,t*t*(3-2*t))}
  if(b>7)b+=(Math.sin(x*.041+Math.sin(z*.023)*2)*Math.sin(z*.037+Math.sin(x*.019)*2)*2.6+Math.sin(x*.113+z*.071)*.7)*clamp((b-7)/25,0,1);return this.hug(x,z,b)}
 mkEdge(e,id){
  const[a,z,nm,c,w,ow,f,q]=e;let P=[];for(let i=0;i<q.length;i+=3)P.push([q[i]/10,q[i+2]/10,q[i+1]/10]);
  const O=[];for(let i=0;i<P.length-1;i++){const p0=P[i-1]||P[i],p1=P[i],p2=P[i+1],p3=P[i+2]||p2;O.push(p1);
   const b=Math.abs(ang(p1,p2,p0,p1))+Math.abs(ang(p2,p3,p1,p2)),gk=Math.abs(gr(p1,p2)-gr(p0,p1))+Math.abs(gr(p2,p3)-gr(p1,p2)),k=b>.5?3:b>.12||gk>.02?2:1;
   for(let j=1;j<k;j++){const t=j/k;O.push([0,1,2].map(m=>.5*(2*p1[m]+(p2[m]-p0[m])*t+(2*p0[m]-5*p1[m]+4*p2[m]-p3[m])*t*t+(3*p1[m]-p0[m]-3*p2[m]+p3[m])*t*t*t)))}}
  O.push(P[P.length-1]);const n=O.length,E={id,a,z,name:nm,c,w:w/10,hw:w/20,ow,t:f&1,b:f&2,n,X:new Float32Array(n),Y:new Float32Array(n),Z:new Float32Array(n),S:new Float32Array(n)};
  O.forEach((p,i)=>{E.X[i]=p[0];E.Y[i]=p[1];E.Z[i]=p[2];if(i)E.S[i]=E.S[i-1]+Math.hypot(p[0]-O[i-1][0],p[2]-O[i-1][2])});E.L=E.S[n-1];return E}
 at(e,s,o={}){s=clamp(s,0,e.L);let l=0,h=e.n-1;while(h-l>1){const m=l+h>>1;e.S[m]<=s?l=m:h=m}
  const t=(s-e.S[l])/Math.max(1e-4,e.S[h]-e.S[l]);o.x=lerp(e.X[l],e.X[h],t);o.y=lerp(e.Y[l],e.Y[h],t);o.z=lerp(e.Z[l],e.Z[h],t);
  // smoothed tangent
  const T=i=>{const p=Math.max(0,i-1),q=Math.min(e.n-1,i+1),L=Math.hypot(e.X[q]-e.X[p],e.Z[q]-e.Z[p])||1;return[(e.X[q]-e.X[p])/L,(e.Z[q]-e.Z[p])/L,(e.Y[q]-e.Y[p])/L]},A=T(l),B=T(h);
  let tx=lerp(A[0],B[0],t),tz=lerp(A[1],B[1],t);const L=Math.hypot(tx,tz)||1;o.tx=tx/L;o.tz=tz/L;o.g=lerp(A[2],B[2],t);return o}
 dirOut(q){const e=q.e,s=Math.min(9,e.L*.5),a=this.at(e,q.d>0?0:e.L),b=this.at(e,q.d>0?s:e.L-s),x=b.x-a.x,z=b.z-a.z,L=Math.hypot(x,z)||1;return[x/L,z/L]}
 trim(){for(const nd of this.nodes){const E=nd.ends;E.forEach(q=>{q.o=this.dirOut(q);q.an=Math.atan2(q.o[1],q.o[0])});E.sort((a,b)=>a.an-b.an);
   for(const q of E){let t=E.length>1?.6:0;for(const r of E){if(r===q)continue;const c=q.o[0]*r.o[0]+q.o[1]*r.o[1],s=Math.sqrt(Math.max(0,1-c*c));if(c<-.97)continue;t=Math.max(t,Math.min(16,(r.e.hw+q.e.hw*Math.max(-1,c))/Math.max(.12,s)+.4))}
    q.t=Math.min(t,q.e.L*.44);if(q.d>0)q.e.ta=q.t;else q.e.tz=q.t}}}
 centreHash(){this.ch=new Map;for(const e of this.edges)for(let s=0;s<=e.L;s+=3){const p=this.at(e,s),k=key(p.x,p.z,16);let a=this.ch.get(k);if(!a)this.ch.set(k,a=[]);a.push({x:p.x,y:p.y,z:p.z,e,s,tx:p.tx,tz:p.tz})}}
 nearRoad(x,z,r,f){let b=null,bd=r*r;const R=Math.ceil(r/16),cx=Math.floor(x/16),cz=Math.floor(z/16);for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++){const a=this.ch.get((cx+i)*8192+cz+j);if(a)for(const p of a){const d=(p.x-x)**2+(p.z-z)**2;if(d<bd&&(!f||f(p))){bd=d;b=p}}}return b&&{...b,d:Math.sqrt(bd)}}
 inOther(x,y,z,e,m=.3){return this.nearRoad(x,z,14,p=>p.e!==e&&Math.abs(p.y-y)<3.2&&(p.x-x)**2+(p.z-z)**2<(p.e.hw+m)**2)}
 terrain(x,z){return this.o&&(x<this.x0||x>this.x1||z<this.z0||z>this.z1)?this.outer(x,z):this.inner(x,z)}
 inner(x,z){const u=clamp((x-this.x0)/this.C,0,this.NX-1.001),v=clamp((z-this.z0)/this.C,0,this.NZ-1.001),i=u|0,j=v|0,f=u-i,g=v-j,n=j*this.NX+i,H=this.H,a=H[n],b=H[n+1],c=H[n+this.NX],d=H[n+this.NX+1];
  return f+g<1?a+(b-a)*f+(c-a)*g:d+(c-d)*(1-f)+(b-d)*(1-g)}
 makeSDF(){const R=4,W=this.sw=Math.ceil((this.x1-this.x0)/R),Hh=this.sh=Math.ceil((this.z1-this.z0)/R),D=this.sd=new Float32Array(W*Hh).fill(1e9),K=new Float32Array(W*Hh);this.sr=R;const M=40;
  for(const[ax,az,bx,bz]of this.coast){const dx=bx-ax,dz=bz-az,L=dx*dx+dz*dz;if(L<1e-6)continue;const l=Math.sqrt(L),i0=Math.max(0,(Math.min(ax,bx)-M-this.x0)/R|0),i1=Math.min(W-1,(Math.max(ax,bx)+M-this.x0)/R|0),j0=Math.max(0,(Math.min(az,bz)-M-this.z0)/R|0),j1=Math.min(Hh-1,(Math.max(az,bz)+M-this.z0)/R|0);
   for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=this.x0+(i+.5)*R-ax,z=this.z0+(j+.5)*R-az,t=clamp((x*dx+z*dz)/L,0,1),d=Math.hypot(x-t*dx,z-t*dz);if(d>M)continue;const n=j*W+i,c=(dx*z-dz*x)/l,o=Math.abs(D[n]);if(d<o-.01||(d<o+.01&&Math.abs(c)>Math.abs(K[n]))){D[n]=c<0?d:-d;K[n]=c}}}
  // flood the sign outward from the shore band
  const q=[];for(let i=0;i<D.length;i++)if(D[i]<1e8)q.push(i);for(let h=0;h<q.length;h++){const n=q[h],i=n%W,j=n/W|0,v=D[n]>0?M:-M;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const x=i+a,y=j+b;if(x<0||y<0||x>=W||y>=Hh)continue;const m=y*W+x;if(D[m]>1e8){D[m]=v;q.push(m)}}}}
 shore(x,z){return this.o&&(x<this.x0+4||x>this.x1-8||z<this.z0+4||z>this.z1-8)?clamp(this.base(x,z)*6,-40,40):this.shoreIn(x,z)}
 shoreIn(x,z){const u=(x-this.x0)/this.sr-.5,v=(z-this.z0)/this.sr-.5;if(u<0||v<0||u>=this.sw-1||v>=this.sh-1)return x<this.x0?10:-40;const i=u|0,j=v|0,f=u-i,g=v-j,n=j*this.sw+i,D=this.sd,W=this.sw;return(D[n]*(1-f)+D[n+1]*f)*(1-g)+(D[n+W]*(1-f)+D[n+W+1]*f)*g}
 // highest street whose driving space (lanes, car height) is crossed by an upright panel; null when clear
 laneCut(ax,az,bx,bz,lo,hi,skip){const vx=bx-ax,vz=bz-az,R=7+Math.hypot(vx,vz)/2,mx=(ax+bx)/2,mz=(az+bz)/2;let best=null;for(let i=Math.floor((mx-R)/16);i<=Math.floor((mx+R)/16);i++)for(let j=Math.floor((mz-R)/16);j<=Math.floor((mz+R)/16);j++){const l=this.ch.get(i*8192+j);if(l)for(const p of l){if(p.y+.4>hi||p.y+2.2<lo||skip&&skip(p)||(p.x-mx)**2+(p.z-mz)**2>(R+2)**2)continue;for(const k of[-.82,-.4,0,.4,.82]){const ox=p.x+p.tz*k*p.e.hw-p.tx*.1,oz=p.z-p.tx*k*p.e.hw-p.tz*.1,ux=p.tx*3.3,uz=p.tz*3.3,d=ux*vz-uz*vx;if(Math.abs(d)<1e-6)continue;const t=((ax-ox)*vz-(az-oz)*vx)/d,u=((ax-ox)*uz-(az-oz)*ux)/d;if(t>=0&&t<=1&&u>=-.001&&u<=1.001){best=best===null?p.y:Math.max(best,p.y);break}}}}return best}
 // does a segment cut across the middle of any street at this height?
 cuts(ax,az,bx,bz,y){const R=8+Math.hypot(bx-ax,bz-az)/2,cx=Math.floor((ax+bx)/32),cz=Math.floor((az+bz)/32),n=Math.ceil(R/16);const q={},r={};for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const p of this.ch.get((cx+i)*8192+cz+j)||[]){if(Math.abs(p.y-y)>3)continue;this.at(p.e,p.s,q);this.at(p.e,p.s+3.1,r);const ux=r.x-q.x,uz=r.z-q.z,vx=bx-ax,vz=bz-az,d=ux*vz-uz*vx;if(Math.abs(d)<1e-6)continue;const t=((ax-q.x)*vz-(az-q.z)*vx)/d,u=((ax-q.x)*uz-(az-q.z)*ux)/d;if(t>=0&&t<=1&&u>=0&&u<=1)return true}return false}
 // highest surface that the wheel at height y can stand on
 ground(x,z,y,o){const r=this.tri.query(x,z,y+.9,o);const t=this.terrain(x,z);
  if(r&&(y<o.y+5.2||t>y+1.4||o.y>=t-.5))return o;
  if(!r&&t>y+3.5&&this.tri.query(x,z,y+6,o))return o;
  o.y=t;const e=1;let nx=this.terrain(x-e,z)-this.terrain(x+e,z),nz=this.terrain(x,z-e)-this.terrain(x,z+e);const l=Math.hypot(nx,2*e,nz);o.nx=nx/l;o.ny=2*e/l;o.nz=nz/l;o.k=2;o.e=null;return o}
 // ---- routing over real streets
 route(A,B,free=true,head,tail){ // A,B = {e,s}; returns list of {e,d}
  const Q=[],best=new Map,push=(e,d,g,p)=>{const k=e.id*2+(d>0),o=best.get(k);if(o&&o.g<=g)return;const n={e,d,g,p,k};best.set(k,n);Q.push(n)};
  for(const d of[1,-1])if(free||d>0||!A.e.ow)if(!head||head===d)push(A.e,d,d>0?A.e.L-A.s:A.s,null);
  while(Q.length){let bi=0;for(let i=1;i<Q.length;i++)if(Q[i].g<Q[bi].g)bi=i;const n=Q.splice(bi,1)[0];if(best.get(n.k)!==n)continue;if(n.e===B.e&&n.p&&(!tail||n.d===tail)){const r=[];for(let q=n;q;q=q.p)r.unshift({e:q.e,d:q.d});return r}
   const nd=this.nodes[n.d>0?n.e.z:n.e.a],me=nd.ends.find(q=>q.e===n.e&&q.d===-n.d);
   for(const q of nd.ends){if(q===me)continue;if(!free&&q.d<0&&q.e.ow)continue;const c=-(me.o[0]*q.o[0]+me.o[1]*q.o[1]);if(c<-.75)continue;push(q.e,q.d,n.g+q.e.L*(q.e.c===4?1.6:1)*(this.sky&&q.e.t?12:1)*(q.e.hw<3?1.8:1)+(1-c)*8,n)}}
  return null}
 path(list,s0,s1,loop){ // smooth poly-line through a chain of streets, cutting corners across junctions
  const P=[];list.forEach((q,i)=>{const e=q.e;let a=e.ta,b=e.L-e.tz;if(i===0&&s0!=null)q.d>0?a=s0:b=s0;if(i===list.length-1&&s1!=null)q.d>0?b=s1:a=s1;const n=Math.max(1,Math.round(Math.abs(b-a)/5));for(let k=0;k<=n;k++){const p=this.at(e,q.d>0?lerp(a,b,k/n):lerp(b,a,k/n));P.push({x:p.x,y:p.y,z:p.z,hw:e.hw,e})}});
  const O=[];const N=P.length;for(let i=0;i<N;i++){const a=P[i],b=P[i+1]||(loop?P[0]:null);O.push(a);if(b){const d=Math.hypot(b.x-a.x,b.z-a.z),k=Math.floor(d/5);for(let j=1;j<k;j++){const t=j/k,p0=P[i-1]||(loop?P[N-1]:a),p3=P[(i+2)%N]||b;const m=Math.min(d,12),dl=(u,v)=>{const l=Math.hypot(v.x-u.x,v.z-u.z)||1;return[(v.x-u.x)/l*m,(v.z-u.z)/l*m]},A=dl(p0,a),B=dl(b,p3),h=t*t*(3-2*t),h1=t*t*t-2*t*t+t,h2=t*t*t-t*t;O.push({x:lerp(a.x,b.x,h)+A[0]*h1+B[0]*h2,y:lerp(a.y,b.y,t),z:lerp(a.z,b.z,h)+A[1]*h1+B[1]*h2,hw:Math.min(a.hw,b.hw),e:a.e})}}}
  let s=0;const Q=O.filter((p,i)=>!i||Math.hypot(p.x-O[i-1].x,p.z-O[i-1].z)>.8);Q.forEach((p,i)=>{if(i)s+=Math.hypot(p.x-Q[i-1].x,p.z-Q[i-1].z);p.s=s});Q.L=s+(loop?Math.hypot(Q[0].x-Q[Q.length-1].x,Q[0].z-Q[Q.length-1].z):0);Q.loop=!!loop;
  // speed limit from curvature
  const n=Q.length,I=i=>loop?(i%n+n)%n:clamp(i,0,n-1);for(let i=0;i<n;i++){const a=Q[I(i-2)],b=Q[i],c=Q[I(i+2)];const h1=Math.atan2(b.x-a.x,b.z-a.z),h2=Math.atan2(c.x-b.x,c.z-b.z);let d=h2-h1;d=Math.atan2(Math.sin(d),Math.cos(d));b.k=d/Math.max(3,Math.hypot(c.x-a.x,c.z-a.z)/2)}
  for(let i=0;i<n;i++){let k=0;for(let j=-1;j<=1;j++)k+=Q[I(i+j)].k/3;Q[i].v=clamp(Math.sqrt(9/Math.max(.0016,Math.abs(k))),7,75)}
  for(let p=0;p<2;p++)for(let i=n-1;i>=0;i--){const b=Q[I(i+1)];if(b!==Q[i])Q[i].v=Math.min(Q[i].v,Math.sqrt(b.v*b.v+2*7*5))}
  for(let i=0;i<n;i++){const a=Q[I(i-1)],b=Q[I(i+1)],l=Math.hypot(b.x-a.x,b.z-a.z)||1;Q[i].tx=(b.x-a.x)/l;Q[i].tz=(b.z-a.z)/l;Q[i].h=Math.atan2(Q[i].tx,Q[i].tz)}
  return Q}
 tour(r){this.sky=r.id==='climb';const loop=r.loop,S=r.ids?r.ids.map(i=>({e:this.edges[i],s:this.edges[i].L/2})):r.xz.map(p=>this.nearRoad(p[0],p[1],250,q=>q.e.c<4&&!q.e.t));let out=[];const n=S.length,m=loop?n:n-1;let head,first;
  for(let i=0;i<m;i++){const r=this.route(S[i],S[(i+1)%n],true,head,loop&&i===m-1?first:0);if(!r)return null;first=first||r[0].d;head=r[r.length-1].d;if(out.length)r.shift();out.push(...r)}
  if(loop)out.pop();return this.path(out,loop?null:S[0].s,loop?null:S[n-1].s,loop)}
}
const gr=(a,b)=>{const d=Math.hypot(b[0]-a[0],b[2]-a[2]);return d<.1?0:(b[1]-a[1])/d};
function ang(a,b,c,d){const x=Math.atan2(b[0]-a[0],b[2]-a[2])-Math.atan2(d[0]-c[0],d[2]-c[2]);const r=Math.atan2(Math.sin(x),Math.cos(x));return isFinite(r)?r:0}
const key=(x,z,s)=>Math.floor(x/s)*8192+Math.floor(z/s);
class TriHash{constructor(){this.v=[];this.m=new Map;this.k=[];this.e=[]}
 add(a,b,c,k,e){if(this.mute)return;const i=this.k.length,q=6;this.v.push(...a,...b,...c);this.k.push(k);this.e.push(e);const x0=Math.floor(Math.min(a[0],b[0],c[0])/q),x1=Math.floor(Math.max(a[0],b[0],c[0])/q),z0=Math.floor(Math.min(a[2],b[2],c[2])/q),z1=Math.floor(Math.max(a[2],b[2],c[2])/q);for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const h=x*8192+z;let l=this.m.get(h);if(!l)this.m.set(h,l=[]);l.push(i)}}
 query(x,z,ym,o){const l=this.m.get(key(x,z,6));if(!l)return false;let by=-1e9,bi=-1;const v=this.v;for(const i of l){const n=i*9,ax=v[n],az=v[n+2],bx=v[n+3]-ax,bz=v[n+5]-az,cx=v[n+6]-ax,cz=v[n+8]-az,d=bx*cz-cx*bz;if(Math.abs(d)<1e-6)continue;const px=x-ax,pz=z-az,s=(px*cz-cx*pz)/d,t=(bx*pz-px*bz)/d;if(s<-.002||t<-.002||s+t>1.002)continue;const y=v[n+1]+(v[n+4]-v[n+1])*s+(v[n+7]-v[n+1])*t;if(y>by&&y<=ym){by=y;bi=n}}
  if(bi<0)return false;const n=bi,ux=v[n+3]-v[n],uy=v[n+4]-v[n+1],uz=v[n+5]-v[n+2],wx=v[n+6]-v[n],wy=v[n+7]-v[n+1],wz=v[n+8]-v[n+2];let nx=uy*wz-uz*wy,ny=uz*wx-ux*wz,nz=ux*wy-uy*wx;const L=Math.hypot(nx,ny,nz)*(ny<0?-1:1);o.y=by;o.nx=nx/L;o.ny=ny/L;o.nz=nz/L;o.k=this.k[n/9];o.e=this.e[n/9];return true}}
class WallHash{constructor(){this.w=[];this.m=new Map}
 add(ax,az,bx,bz,y0,y1,k=0){if(this.mute)return;const i=this.w.length;if(Math.hypot(bx-ax,bz-az)<.05)return;this.w.push([ax,az,bx,bz,y0,y1,k]);const q=8,n=Math.ceil(Math.hypot(bx-ax,bz-az)/4),s=new Set;for(let j=0;j<=n;j++)s.add(key(ax+(bx-ax)*j/n,az+(bz-az)*j/n,q));for(const h of s){let l=this.m.get(h);if(!l)this.m.set(h,l=[]);l.push(i)}}
 near(x,z,r,f){const q=8;const S=new Set;for(let i=Math.floor((x-r)/q);i<=Math.floor((x+r)/q);i++)for(let j=Math.floor((z-r)/q);j<=Math.floor((z+r)/q);j++){const l=this.m.get(i*8192+j);if(l)for(const w of l)if(!S.has(w)){S.add(w);f(this.w[w])}}}}
// Streets are listed by their id in the world file; gaps are filled by the router.
export const ROUTES=[
 {id:'harbour',name:'Harbour Circuit',loop:true,laps:2,ids:[594,383,624,48,510,72,76,154,104,125,27,28,29],about:'Up to the casino, down the hairpins, through the seafront tunnel'},
 {id:'coast',name:'Coast Sprint',loop:false,laps:1,xz:[[1150,-1450],[-1080,1380]],about:'One end of the principality to the other, flat out by the sea'},
 {id:'climb',name:'Corniche Climb',loop:false,laps:1,xz:[[-186,60],[-740,-60]],about:'From the quayside to the balcony roads above the city'},
 {id:'nice',name:'Monaco to Nice',loop:false,laps:1,xz:[[-1180,1090],[-12620,4650]],about:'The highway west: bridges, tunnels, then the seafront of Nice'},
 {id:'menton',name:'Monaco to Menton',loop:false,laps:1,xz:[[1150,-1450],[6020,-3925]],about:'A short blast along the coast to the last town in France'},
 {id:'sanremo',name:'Monaco to Sanremo',loop:false,laps:1,xz:[[1150,-1450],[28500,-8560]],about:'Thirty kilometres flat out, across the border into Italy'}];
