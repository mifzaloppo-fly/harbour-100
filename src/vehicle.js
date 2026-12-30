import {clamp,lerp} from './wd.js';
const g=9.81,D=a=>Math.sin(1.42*Math.atan(9.5*a));
export class Vehicle{constructor(S,w){this.set(S);this.w=w;this.o=[{},{},{},{}];this.reset(0,0,0,0)}
 set(S){this.S=S;const n=S.gears,vt=S.top/3.6*1.05,v1=Math.min(vt*.45,n===1?vt:17+S.hp/90);this.vg=[];for(let i=0;i<n;i++)this.vg.push(n===1?vt:v1*Math.pow(vt/v1,i/(n-1)));this.P=S.hp*745.7*.86;this.roll=S.mass*g*.013;this.k=(this.P*.95/(S.top/3.6)-this.roll)/((S.top/3.6)**2);this.a=S.wb*(S.mid?.56:.5);this.b=S.wb-this.a;this.Iz=S.mass*(S.wb*S.wb*.27+.35)}
 // suspension, masses and wheels derived from the car's own figures
 build(){const S=this.S,m=S.mass,f=S.k==='hyper'||S.k==='super'?2.5:S.k==='sport'||S.wing?2.15:S.k==='gt'||S.k==='hot'||S.k==='muscle'?1.8:S.k==='suv'?1.45:1.5,w2=(6.283*f)**2;this.cg=S.zf-this.a;this.hcg=S.bike?.3:S.H*(S.k==='suv'?.4:.36);const tr=S.bike?.6:S.W*.42,mf=m*this.b/S.wb/2,mr=m*this.a/S.wb/2;
  this.wh=[[tr,S.zf,mf],[-tr,S.zf,mf],[tr,S.zr,mr],[-tr,S.zr,mr]].map(([l,z,q],i)=>({l,f:z-this.cg,z,m0:q,N0:q*g,k:q*w2,d:.72*q*Math.sqrt(w2),sag:g/w2,g:0,gv:0,om:0,off:0,N:q*g,sl:0,ka:0,front:i<2,ang:0}));this.arb=m*w2*.16;this.Ip=m*(S.wb*S.wb*.27+.1);this.Ir=m*((S.bike?2.6:S.W*S.W)*.13+.06);this.Iw=S.bike?.45:.55+S.wr*S.wr*9;this.drop=Math.min(.12,g/w2+.04)}
 reset(x,y,z,h){if(this.bS!==this.S){this.bS=this.S;this.build()}Object.assign(this,{x,y,z,h,vx:0,vz:0,vy:0,r:0,steer:0,gear:0,rpm:900,th:0,thv:0,ph:0,phv:0,pitch:0,rol:0,bp:0,br:0,vf:0,vl:0,ax:0,ay:0,spin:0,spinR:0,slipF:0,slipR:0,air:0,shift:0,hit:0,surf:0,rev:false,thr:0,brk:0,nx:0,ny:1,nz:0,edge:null,hold:0});const sh=Math.sin(h),ch=Math.cos(h);this.wh.forEach((q,i)=>{q.g=this.w.ground(x+ch*q.l+sh*q.z,z-sh*q.l+ch*q.z,y+.3,this.o[i]).y;q.gv=q.om=q.off=0});const G=this.wh.map(q=>q.g);this.th=Math.atan((G[0]+G[1]-G[2]-G[3])/2/this.S.wb);this.ph=Math.atan((G[0]+G[2]-G[1]-G[3])/2/(2*this.wh[0].l));this.y=(G[0]+G[1]+G[2]+G[3])/4-Math.sin(this.th)*(this.S.zf+this.S.zr)/2;this.pitch=-this.th;this.rol=this.ph}
 step(dt,I){if(this.bS!==this.S)this.reset(this.x,this.y,this.z,this.h);const S=this.S,w=this.w,m=S.mass,W=this.wh,sh=Math.sin(this.h),ch=Math.cos(this.h),R=S.wr,as=this.assist!==false;
  // ---- what is under each tyre
  const av0=Math.abs(this.vf),vmax=2.4+Math.abs(this.spg||0)*av0*1.6;W.forEach((q,i)=>{const hc=this.y+Math.sin(this.th)*q.z+Math.sin(this.ph)*q.l,o=w.ground(this.x+ch*q.l+sh*q.z,this.z-sh*q.l+ch*q.z,hc+q.off+.05,this.o[i]);let d=o.y-q.g;if(Math.abs(d)>1.2||this.air>.1&&d<0){q.g=o.y;d=0}const mv=clamp(d,-vmax*dt*2.5,vmax*dt);q.gv=mv/dt;q.mu=o.k===2?.66:1});
  const o0=this.o[0];this.surf=o0.k;this.edge=o0.e||this.o[3].e;this.nx=o0.nx;this.ny=o0.ny;this.nz=o0.nz;const wet=1-.24*(this.wet||0);
  // ---- driver
  let vf=this.vx*sh+this.vz*ch,vl=this.vx*ch-this.vz*sh;const av=Math.abs(vf),mu0=S.grip*wet*(this.surf===2?.66:1);
  const lim=clamp(Math.atan(S.wb*mu0*g*1.3/Math.max(20,vf*vf))+.055+(Math.abs(vl)>2?.12:0),.06,.62),st=I.steer*lim+(vf>6?clamp(Math.atan2(vl,av)*.62,-.38,.38):0),rate=I.analog?7:lerp(3.6,1.1,clamp(av/45,0,1));this.steer+=clamp(clamp(st,-.65,.65)-this.steer,-rate*dt,rate*dt);
  let thr=I.thr,brk=I.brk;if(vf<1.2&&I.brk>.1&&I.thr<.1&&!I.park)this.rev=true;if(I.thr>.1&&vf>-1.2)this.rev=false;if(this.rev){thr=I.brk;brk=I.thr}this.thr=thr;this.brk=brk;const hb=I.hand;
  // ---- engine, clutch and gearbox (revs come from the driven wheels, so they flare when tyres spin)
  const dF=S.dr==='F'?1:S.dr==='A'?.42:0,omF=(W[0].om+W[1].om)/2,omR=(W[2].om+W[3].om)/2,wv=Math.abs(omF*dF+omR*(1-dF))*R;let G=this.gear;this.shift=Math.max(0,this.shift-dt);
  if(!this.rev&&S.gears>1&&!this.shift&&!this.air){if(wv/this.vg[G]>.955&&G<S.gears-1&&av>this.vg[G]*.6){this.gear++;this.shift=S.hp>400?.09:.22}else if(G>0&&wv/this.vg[G-1]<(thr>.8?.78:.55)){this.gear--;this.shift=.08}}if(this.rev)this.gear=0;
  G=this.gear;const vg=this.rev?this.vg[0]*.8:this.vg[G],x=wv/vg,tq=u=>S.ev?Math.min(9,.9/Math.max(.02,u)):.64+1.0*u-.72*u*u,xs=S.ev?Math.max(x,.03):Math.max(x,thr*.42*(wv<8?1:0)+.1);let Fe=x>1.01?0:this.P*tq(xs)/(.88*(S.ev?1:tq(.88))*vg)*thr*(this.shift>0?.12:1);if(S.ev)Fe=Math.min(Fe,this.P/Math.max(wv,8));if(thr<.05)Fe=-m*(S.ev?1.1:.25+.45*x)*clamp(wv/2,0,1);
  const rt=S.ev?x*S.red:Math.max(850+thr*400,xs*S.red);this.rpm+=(Math.min(rt,S.red*1.02)-this.rpm)*Math.min(1,dt*(this.shift?22:16));const dir=this.rev?-1:1;
  // ---- integrate the body and wheels in small steps
  const H=3,h=dt/H,aero=(S.k==='hyper'?.55:S.k==='super'?.4:S.wing?.3:.1)*vf*vf*1.6;let sF=0,sR=0,axs=0,ays=0,touch=0;const cs=Math.cos(this.steer),sn=Math.sin(this.steer);
  for(let n=0;n<H;n++){let Fy_=0,Fx_=0,Mz=0,Mp=0,Mr=0,Fv=0;touch=0;const sth=Math.sin(this.th),sph=Math.sin(this.ph);
   for(const q of W){q.g+=q.gv*h;const hc=this.y+sth*q.z+sph*q.l,hv=this.vy+this.thv*q.z+this.phv*q.l;q.c=q.sag+q.g-hc;q.cv=q.gv-hv;q.off=clamp(q.g-hc,-this.drop,.1)}
   for(let i=0;i<4;i++){const q=W[i],p=W[i^1];let N=0;if(q.c>0){N=q.k*q.c+q.d*q.cv+this.arb*.25*(clamp(q.c,0,.3)-clamp(p.c,0,.3));const b=q.c-q.sag-.07;if(b>0)N+=q.k*9*b;N=clamp(N,0,q.N0*5)}q.N=N;if(N>0)touch++;const Nt=Math.min(N,q.N0*2.6),dr=(q.front?dF:1-dF)/2;
    // contact patch speed, slip ratio and slip angle
    let u=vf-this.r*q.l,v=vl+this.r*q.f;if(q.front){const a=u*cs+v*sn;v=-u*sn+v*cs;u=a}const den=Math.max(Math.abs(u),2.6),mu=S.grip*wet*q.mu*(q.front?1:1.045)*clamp(1.05-.06*(Nt/q.N0-1),.85,1.1);
    let T=Fe*dr*dir*R;const mate=W[i^1];T+=clamp((mate.om-q.om)*(q.front?25:60),-Math.abs(T)*.45-30,Math.abs(T)*.45+30)*(dr>0?1:0);if(as&&Math.abs(q.ka)>.1&&T*q.ka>0)T*=clamp(1-(Math.abs(q.ka)-.1)*9,.05,1);
    let Tb=brk*S.brake*wet*m*R*(q.front?.32:.18)*1.08;if(as&&q.ka<-.13&&av>3||as&&q.ka>.13&&vf<-3)Tb*=.22;if(hb&&!q.front)Tb=Math.max(Tb,m*g*R*.5);
    const K=mu*Nt*13.5*1.2*R/den,A=this.Iw/h;const F0=(om=>{const k=(om*R-u)/den*1.2,t=v/den,s=Math.hypot(k,t);return s<1e-6?0:mu*Nt*D(s)*k/s})(q.om);let om=q.om+(T-F0*R)/(A+K*R);const db=Tb/(A+K*R);om=Math.abs(om)<=db?0:om-Math.sign(om)*db;q.om=om;q.ang+=om*h;
    const k=(om*R-u)/den*1.2,t=v/den,s=Math.hypot(k,t);q.ka=k/1.2;let fx=0,fy=0;if(s>1e-6){const F=mu*Nt*D(s)/s;fx=F*k;fy=-F*t}fx-=Nt*(q.mu<1?.07:.012)*clamp(u,-1,1);
    q.sl=N>0?s*Math.min(1,Math.max(av,Math.abs(om*R))/5):0;if(q.front)sF=Math.max(sF,q.sl);else sR=Math.max(sR,q.sl);
    let bx=fx,by=fy;if(q.front){bx=fx*cs-fy*sn;by=fx*sn+fy*cs}Fx_+=bx;Fy_+=by;Mz+=q.f*by-q.l*bx;Fv+=N;Mp+=N*q.f;Mr+=N*q.l}
   const gr=touch>0?1:0,sp=(W[0].g+W[1].g-W[2].g-W[3].g)/2/S.wb,sr=(W[0].g+W[2].g-W[1].g-W[3].g)/2/(2*W[0].l),drag=this.k*vf*Math.abs(vf);this.spg=clamp(sp,-.5,.5);
   const ax=(Fx_-drag)/m-g*clamp(sp,-1,1)/Math.hypot(1,sp)*gr,ay=Fy_/m-g*clamp(sr,-1,1)/Math.hypot(1,sr)*gr;axs+=Fx_/m/H;ays+=Fy_/m/H;let ra=Mz/this.Iz;
   if(as&&touch>2&&!hb){const lm=mu0*g/Math.max(4,av),want=clamp(vf*Math.tan(this.steer)/S.wb/(1+vf*vf*.0003),-lm,lm);ra+=(want-this.r)*6}
   // turning frame: velocity is stored in world axes, so rotate as we go
   vf+=(ax+vl*this.r)*h;vl+=(ay-vf*this.r)*h;this.r+=ra*h;this.r*=1-h*.12;this.h+=this.r*h;
   this.vy+=((Fv-aero*gr)/m-g)*h;this.y+=this.vy*h;this.thv+=((Mp+Fx_*this.hcg-aero*gr*.1)/this.Ip)*h;this.phv+=((Mr+Fy_*this.hcg)/this.Ir)*h;this.thv*=1-h*.6;this.phv*=1-h*.6;this.th=clamp(this.th+this.thv*h,-1.1,1.1);this.ph=clamp(this.ph+this.phv*h,-1.1,1.1)}
  if(as&&touch>2&&av>7&&Math.abs(vl)>av*.16&&!hb)vl-=(vl-Math.sign(vl)*av*.16)*Math.min(1,dt*2.4);
  // parked: tyres hold the car still on a slope
  if(touch>2&&Math.abs(vf)<.35&&Math.abs(vl)<.4&&thr<.05&&(brk>.05||hb||Math.abs(vf)<.08)){vf*=.6;vl*=.6;this.r*=.6;for(const q of W)q.om*=.6}
  const h1=this.h,s1=Math.sin(h1),c1=Math.cos(h1);this.vx=s1*vf+c1*vl;this.vz=c1*vf-s1*vl;this.x+=this.vx*dt+this.cg*(sh-s1);this.z+=this.vz*dt+this.cg*(ch-c1);this.vf=vf;this.vl=vl;
  if(!touch)this.air+=dt;else{if(this.air>.15)this.land=clamp(-this.lastVy/8,.1,1);this.air=0}this.lastVy=touch?0:this.vy;
  // never let the shell sink through the road
  const low=Math.min(...W.map(q=>q.g-(this.y+Math.sin(this.th)*q.z+Math.sin(this.ph)*q.l)));if(low>.16){this.y+=low-.16;this.vy=Math.max(this.vy,0)}
  this.ax=lerp(this.ax,axs,.15);this.ay=lerp(this.ay,ays,.15);this.slipF=Math.max(0,sF-.05);this.slipR=Math.max(0,sR-.05);this.spin=W[0].ang;this.spinR=(W[2].ang+W[3].ang)/2;this.pitch=-this.th;this.rol=this.ph;
  this.collide()}
 circles(){const S=this.S,r=S.W*.5,q=S.L/2-r,s=Math.sin(this.h),c=Math.cos(this.h);return[[this.x+s*q,this.z+c*q,r],[this.x,this.z,r],[this.x-s*q,this.z-c*q,r]]}
 push(px,pz,nx,nz,pen,ox=0,oz=0,e=.22,share=1){this.x+=nx*pen;this.z+=nz*pen;const rx=px-this.x,rz=pz-this.z;const vx=this.vx+this.r*rz-ox,vz=this.vz-this.r*rx-oz,vn=vx*nx+vz*nz;if(vn>=0)return 0;const m=this.S.mass,rn=rz*nx-rx*nz,j=-(1+e)*vn/(1/m+rn*rn/this.Iz)*share;const tx=-nz,tz=nx,vt=vx*tx+vz*tz,jt=clamp(-vt*m*.3,-j*.22,j*.22);const fx=nx*j+tx*jt,fz=nz*j+tz*jt;this.vx+=fx/m;this.vz+=fz/m;this.r=clamp(this.r+(rz*fx-rx*fz)/this.Iz*.4,-2.5,2.5);this.hit=Math.max(this.hit,-vn);const kl=(fx*Math.cos(this.h)-fz*Math.sin(this.h))/m,kf=(fx*Math.sin(this.h)+fz*Math.cos(this.h))/m;this.phv=clamp(this.phv-kl*.22,-2.5,2.5);this.thv=clamp(this.thv-kf*.1,-1.5,1.5);this.hx=px;this.hz=pz;return -vn}
 collide(){for(const c of this.circles())this.w.walls.near(c[0],c[1],c[2]+.3,s=>{if(this.y+.35<s[4]||this.y+.25>s[5]||s[6]===0&&this.edge&&this.edge.t&&this.surf!==2)return;const dx=s[2]-s[0],dz=s[3]-s[1],t=clamp(((c[0]-s[0])*dx+(c[1]-s[1])*dz)/(dx*dx+dz*dz),0,1),qx=s[0]+dx*t,qz=s[1]+dz*t;let nx=c[0]-qx,nz=c[1]-qz;const d=Math.hypot(nx,nz);if(d>=c[2]||d<1e-4)return;nx/=d;nz/=d;this.push(qx,qz,nx,nz,c[2]-d)});
  const w=this.w;const o=w.o||w;this.x=clamp(this.x,o.x0+300,o.x1-300);this.z=clamp(this.z,o.z0+300,o.z1-300)}
}
// timed run on a flat pad, so the garage shows what the car really does
export function sprint(S){if(S.run)return S.run;const f={ground:(x,z,y,o)=>Object.assign(o,{y:0,nx:0,ny:1,nz:0,k:0,e:null}),walls:{near(){}},x0:-1e6,x1:1e6,z0:-1e6,z1:1e6},v=new Vehicle(S,f),I={thr:1,brk:0,steer:0,hand:false};let t=0;while(v.vf<27.78&&t<40){v.step(1/120,I);t+=1/120}return S.run=t}
