import {clamp,lerp} from './wd.js';
const g=9.81,D=a=>Math.sin(1.42*Math.atan(9.5*a));
export class Vehicle{constructor(S,w){this.set(S);this.w=w;this.o=[{},{},{},{}];this.reset(0,0,0,0)}
 set(S){this.S=S;const n=S.gears,vt=S.top/3.6*1.05,v1=Math.min(vt*.45,n===1?vt:17+S.hp/90);this.vg=[];for(let i=0;i<n;i++)this.vg.push(n===1?vt:v1*Math.pow(vt/v1,i/(n-1)));this.P=S.hp*745.7*.86;this.roll=S.mass*g*.013;this.k=(this.P*.95/(S.top/3.6)-this.roll)/((S.top/3.6)**2);this.a=S.wb*(S.mid?.56:.5);this.b=S.wb-this.a;this.Iz=S.mass*(S.wb*S.wb*.27+.35)}
 reset(x,y,z,h){Object.assign(this,{x,y,z,h,vx:0,vz:0,vy:0,r:0,steer:0,gear:0,rpm:900,pitch:0,rol:0,bp:0,br:0,bpv:0,brv:0,vf:0,vl:0,ax:0,ay:0,spin:0,spinR:0,slipF:0,slipR:0,air:0,shift:0,hit:0,surf:0,rev:false,thr:0,brk:0,nx:0,ny:1,nz:0,edge:null});this.y=this.w.ground(x,z,y,this.o[0]).y}
 step(dt,I){const S=this.S,w=this.w,m=S.mass,sh=Math.sin(this.h),ch=Math.cos(this.h);let vf=this.vx*sh+this.vz*ch,vl=this.vx*ch-this.vz*sh;const av=Math.abs(vf);
  // ---- wheels on the ground
  const tr=S.W*.42;let ys=[0,0,0,0],i=0;for(const[l,f]of[[tr,S.zf],[-tr,S.zf],[tr,S.zr],[-tr,S.zr]]){const o=w.ground(this.x+ch*l+sh*f,this.z-sh*l+ch*f,this.y+f*Math.sin(this.pitch)*-1,this.o[i]);ys[i++]=o.y}
  const F=(ys[0]+ys[1])/2,B=(ys[2]+ys[3])/2,Lf=(ys[0]+ys[2])/2,R=(ys[1]+ys[3])/2,gy=B+(F-B)*(-S.zr/S.wb),sp=clamp((F-B)/S.wb,-1.4,1.4),sr=clamp((Lf-R)/(tr*2),-1.2,1.2);const o0=this.o[0];this.surf=o0.k;this.edge=o0.e||this.o[3].e;this.nx=o0.nx;this.ny=o0.ny;this.nz=o0.nz;
  // vertical motion: follow the road; take off only when it really drops away beneath the car
  const vyG=clamp(sp*vf,-14,14);this.vy-=g*dt;const yf=this.y+this.vy*dt;
  if(yf>gy+(this.air>0?.0:.05)&&(av>7||this.air>0||yf>gy+.4)){this.air+=dt;this.y=yf}
  else{if(this.air>.15)this.land=clamp((vyG-this.vy)/9,.1,1);if(this.air>.15)this.bpv+=.4*this.land;this.air=0;this.vy=vyG;this.y=this.y<gy?Math.max(gy-.14,lerp(this.y,gy,Math.min(1,dt*26))):lerp(this.y,gy,Math.min(1,dt*30))}
  const gr=this.air===0,tp=-Math.atan(sp),trl=Math.atan(sr);const kr=gr?14:1.2;this.pitch+=(tp-this.pitch)*Math.min(1,dt*kr);this.rol+=(trl-this.rol)*Math.min(1,dt*kr);
  // ---- controls
  const wet=1-.2*(this.wet||0)*(this.surf===2?1.2:1),off=this.surf===2?.68:1,mu=S.grip*wet*off,lim=clamp(Math.atan(S.wb*mu*g*1.12/Math.max(20,vf*vf))+.045+(Math.abs(vl)>2?.12:0),.05,.62);
  const st=I.steer*lim+(vf>6?clamp(Math.atan2(vl,av)*.62,-.38,.38):0);const rate=I.analog?9:lerp(3.6,1.1,clamp(av/45,0,1));this.steer+=clamp(clamp(st,-.65,.65)-this.steer,-rate*dt,rate*dt);
  let thr=I.thr,brk=I.brk;if(vf<1.2&&I.brk>.1&&I.thr<.1&&!I.park)this.rev=true;if(I.thr>.1&&vf>-1.2)this.rev=false;if(this.rev){thr=I.brk;brk=I.thr}this.thr=thr;this.brk=brk;
  // ---- gearbox
  let G=this.gear,vg=this.rev?this.vg[0]*.8:this.vg[G],x=av/vg;this.shift=Math.max(0,this.shift-dt);if(!this.rev&&S.gears>1&&!this.shift){if(x>.955&&G<S.gears-1){this.gear++;this.shift=S.hp>400?.09:.2;this.shifted=1}else if(G>0&&av/this.vg[G-1]<(thr>.8?.78:.55)){this.gear--;this.shift=.08;this.shifted=-1}}if(this.rev)this.gear=0;
  G=this.gear;vg=this.rev?this.vg[0]*.8:this.vg[G];x=av/vg;const tq=u=>S.ev?Math.min(9,.9/Math.max(.02,u)):.64+1.0*u-.72*u*u;const xs=S.ev?Math.max(x,.03):Math.max(x,thr*.42*(av<8?1:0)+.1);let Fe=x>1.01?0:this.P*tq(xs)/(.88*(S.ev?1:tq(.88))*vg)*thr*(this.shift>0?.15:1);if(S.ev)Fe=Math.min(Fe,this.P/Math.max(av,8));
  const rt=S.ev?x*S.red:Math.max(850+thr*400,xs*S.red);this.rpm+=(Math.min(rt,S.red*1.02)-this.rpm)*Math.min(1,dt*(this.shift?22:16));
  // ---- loads and tyre forces
  const W=m*g,df=(S.k==='hyper'?.55:S.k==='super'?.4:S.wing?.3:.12)*vf*vf*1.6,tf=clamp(this.ax*m*.5/S.wb,-W*.28,W*.28),Nf=Math.max(W*.12,W*(this.b/S.wb)+df*.45-tf),Nr=Math.max(W*.12,W*(this.a/S.wb)+df*.55+tf);
  let xr=0,xf=0;const dir=this.rev?-1:1,fr=S.dr==='F'?1:S.dr==='A'?.42:0;xf+=Fe*fr*dir;xr+=Fe*(1-fr)*dir;const as=this.assist!==false,cR=mu*Nr*(as?.93:1.25),cF=mu*Nf*(as?.93:1.2);let spinning=Math.abs(xr)>mu*Nr*1.02;xr=clamp(xr,-cR,cR);xf=clamp(xf,-cF,cF);
  const vs=Math.sign(vf)*Math.min(1,av/.6),bf=brk*S.brake*m*wet*off;xf-=Math.min(bf*.64,mu*Nf*.95)*vs;xr-=Math.min(bf*.36,mu*Nr*.95)*vs;let hb=I.hand;if(hb)xr=-mu*Nr*.72*vs;
  let aF=Math.atan2(vl+this.a*this.r,Math.max(av,1.5))-this.steer*(vf<-.5?-1:1),aR=Math.atan2(vl-this.b*this.r,Math.max(av,1.5));const eR=Math.sqrt(Math.max(.12,1-(xr/(mu*Nr*1.02))**2)),eF=Math.sqrt(Math.max(.16,1-(xf/(mu*Nf*1.02))**2));
  let yF=-mu*1.02*Nf*D(aF)*eF,yR=-mu*1.07*Nr*D(aR)*eR*(hb?.45:1);this.slipF=Math.abs(aF)*Math.min(1,av/6);this.slipR=Math.max(Math.abs(aR)*Math.min(1,av/6),spinning&&av<22?.32:0,hb&&av>3?.35:0);
  if(!gr){xf=xr=yF=yR=0}
  const cs=Math.cos(this.steer),sn=Math.sin(this.steer);const drag=(this.k*vf*av)+this.roll*vs*(this.surf===2?6:1)+(thr<.05&&!S.ev?m*.35*vs:S.ev&&thr<.05?m*1.1*vs:0);
  let fx=xr+xf*cs-yF*sn-(gr?drag:this.k*vf*av),fy=yR+yF*cs+xf*sn;const gn=gr?1:0;let ax=fx/m-g*Math.sin(Math.atan(sp))*gn,ay=fy/m-g*Math.sin(Math.atan(sr))*gn*.85;let ra=(this.a*(yF*cs+xf*sn)-this.b*yR)/this.Iz;
  if(as&&gr&&!hb){const want=clamp(vf*Math.tan(this.steer)/S.wb,-mu*g/Math.max(4,av),mu*g/Math.max(4,av));ra+=(want-this.r)*6.5;if(av>7&&Math.abs(vl)>av*.13)vl-=(vl-Math.sign(vl)*av*.13)*Math.min(1,dt*3.2)}
  this.ax=lerp(this.ax,ax,.12);this.ay=lerp(this.ay,ay,.12);this.r+=ra*dt;this.r*=1-Math.min(1,dt*(gr?.5:.1));vf+=(ax+vl*this.r*0)*dt;vl+=ay*dt;
  if(gr&&av<5){const t=clamp(1-av/5,0,1);this.r=lerp(this.r,vf*Math.tan(this.steer)/S.wb,Math.min(1,t*dt*18));vl*=1-Math.min(1,t*dt*12);if(av<.35&&thr<.05){vf*=1-Math.min(1,dt*(brk>.1||hb?22:7))}}
  this.vx=sh*vf+ch*vl;this.vz=ch*vf-sh*vl;this.h+=this.r*dt;this.x+=this.vx*dt;this.z+=this.vz*dt;this.vf=vf;this.vl=vl;this.spin+=vf/S.wr*dt;this.spinR+=(hb?0:vf+(spinning?6:0)*dir)/S.wr*dt;
  // body lean on springs
  const kp=70,cp=9;this.bpv+=((-ax*.0042-this.bp)*kp-this.bpv*cp)*dt;this.bp+=this.bpv*dt;this.brv+=((ay*.0052-this.br)*kp-this.brv*cp)*dt;this.br+=this.brv*dt;
  this.collide()}
 circles(){const S=this.S,r=S.W*.5,q=S.L/2-r,s=Math.sin(this.h),c=Math.cos(this.h);return[[this.x+s*q,this.z+c*q,r],[this.x,this.z,r],[this.x-s*q,this.z-c*q,r]]}
 push(px,pz,nx,nz,pen,ox=0,oz=0,e=.22,share=1){this.x+=nx*pen;this.z+=nz*pen;const rx=px-this.x,rz=pz-this.z;const vx=this.vx+this.r*rz-ox,vz=this.vz-this.r*rx-oz,vn=vx*nx+vz*nz;if(vn>=0)return 0;const m=this.S.mass,rn=rz*nx-rx*nz,j=-(1+e)*vn/(1/m+rn*rn/this.Iz)*share;const tx=-nz,tz=nx,vt=vx*tx+vz*tz,jt=clamp(-vt*m*.3,-j*.22,j*.22);const fx=nx*j+tx*jt,fz=nz*j+tz*jt;this.vx+=fx/m;this.vz+=fz/m;this.r=clamp(this.r+(rz*fx-rx*fz)/this.Iz*.4,-2.5,2.5);this.hit=Math.max(this.hit,-vn);this.hx=px;this.hz=pz;return -vn}
 collide(){for(const c of this.circles())this.w.walls.near(c[0],c[1],c[2]+.3,s=>{if(this.y+.35<s[4]||this.y+.25>s[5]||s[6]===0&&this.edge&&this.edge.t&&this.surf!==2)return;const dx=s[2]-s[0],dz=s[3]-s[1],t=clamp(((c[0]-s[0])*dx+(c[1]-s[1])*dz)/(dx*dx+dz*dz),0,1),qx=s[0]+dx*t,qz=s[1]+dz*t;let nx=c[0]-qx,nz=c[1]-qz;const d=Math.hypot(nx,nz);if(d>=c[2]||d<1e-4)return;nx/=d;nz/=d;this.push(qx,qz,nx,nz,c[2]-d)});
  const w=this.w;this.x=clamp(this.x,w.x0+8,w.x1-8);this.z=clamp(this.z,w.z0+8,w.z1-8)}
}
