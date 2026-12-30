"""The coast beyond Monaco: real NASA heights from Nice to Sanremo, a highway solved over them, and four cities (invented streets on the real sites)."""
import gzip,json,math,struct,random,heapq
import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sl
from scipy.ndimage import gaussian_filter,map_coordinates,distance_transform_edt,minimum_filter
random.seed(5);LAT0,LON0=43.7365,7.4235
KX=111320*math.cos(math.radians(LAT0));KZ=110574.
P=lambda la,lo:((lo-LON0)*KX,-(la-LAT0)*KZ)
C=50.;X0,Z0,X1,Z1=-18000.,-13500.,30500.,9500.;NX=int((X1-X0)/C)+1;NZ=int((Z1-Z0)/C)+1
H=np.frombuffer(open('data/N43E007.hgt','rb').read(),'>i2').reshape(1201,1201).astype(float);H=np.where(H<-50,0,H);H=np.maximum(H,0)
sea=gaussian_filter((H<=.5).astype(float),.7);land=H>.5
lab=H.copy();lab=.6*lab+.4*minimum_filter(lab,3);lab=gaussian_filter(lab,.8)
gx,gz=np.meshgrid(X0+np.arange(NX)*C,Z0+np.arange(NZ)*C)
def S(F,x,z,o=1):return map_coordinates(F,[(44-(LAT0-np.asarray(z)/KZ))*1200,((LON0+np.asarray(x)/KX)-7)*1200],order=o,mode='nearest')
sm=S(sea,gx,gz);isea=sm>.5
# only the open sea counts as water: flood from the south
from scipy.ndimage import label
L,_=label(isea);keep=L==L[-1,NX//2];isea=keep
dl=distance_transform_edt(~isea)*C;ds=distance_transform_edt(isea)*C
h=S(lab,gx,gz,3);h=np.where(isea,-np.minimum(12,1.2+ds*.05),np.maximum(h,np.minimum(2.2,.4+dl*.03)));h=np.where(isea,h,np.minimum(h,2.5+dl*.9));h=gaussian_filter(h,.6)
print('grid',NX,NZ,'land',(~isea).mean())
def at(F,x,z):
    r=map_coordinates(F,[(np.atleast_1d(z)-Z0)/C,(np.atleast_1d(x)-X0)/C],order=1,mode='nearest');return r if np.ndim(x) else float(r[0])
# ---------- cities: centre, heading of the sea front, blocks along and inland
CITY=[dict(n='Nice',c=P(43.6985,7.2660),a=None,nu=11,nv=7,fl=(4,7)),dict(n='Menton',c=P(43.7745,7.4960),nu=8,nv=4,fl=(3,6)),dict(n='Ventimiglia',c=P(43.7915,7.6065),nu=8,nv=5,fl=(3,6)),dict(n='Sanremo',c=P(43.8170,7.7770),nu=10,nv=5,fl=(4,7))]
nodes=[];npos=[];E=[];names=['Riviera Highway','Promenade'];B=[];meta=[]
def node(x,z,y=None):npos.append([x,z,y]);return len(npos)-1
def name(s):
    if s not in names:names.append(s)
    return names.index(s)
SN={'Nice':['Avenue du Soleil','Rue des Palmiers','Rue de la Mer','Boulevard des Oliviers','Rue du Marché','Rue des Citronniers','Avenue de la Gare','Rue du Port'],'Menton':['Rue des Citrons','Avenue du Jardin','Rue de la Mer','Rue des Lauriers'],'Ventimiglia':['Via del Mare','Via Aurelia','Via dei Fiori','Corso Italia','Via Roma'],'Sanremo':['Corso dei Fiori','Via del Mare','Via Roma','Corso Italia','Via delle Palme']}
hc=h.copy();GX=[]
for ci,c in enumerate(CITY):
    cx,cz=c['c']
    # nearest shore and its direction
    m=np.hypot(gx-cx,gz-cz)<900;gyy,gxx=np.gradient(gaussian_filter((~isea).astype(float),6));vx,vz=gxx[m].sum(),gyy[m].sum();l=math.hypot(vx,vz);inx,inz=vx/l,vz/l;ux,uz=-inz,inx
    # slide to the water's edge
    for k in range(200):
        if at(dl,cx,cz)<70:break
        cx-=inx*10;cz-=inz*10
    du,dv=92,74;nu,nv=c['nu'],c['nv'];ID={};pts={}
    for i in range(nu):
        for j in range(nv):
            u=(i-(nu-1)/2)*du*(1+.05*math.sin(i*2.1))+6*math.sin(j*1.7+i);v=j*dv+5*math.sin(i*1.3+ci)
            x=cx+ux*u+inx*(v+18);z=cz+uz*u+inz*(v+18)
            pts[i,j]=(x,z)
    # pull the promenade inland where the shore bends
    for i in range(nu):
        s=0
        while s<240 and float(at(dl,*pts[i,0]))<34:
            s+=6;pts[i,0]=(pts[i,0][0]+inx*6,pts[i,0][1]+inz*6)
        for j in range(1,nv):
            f=s*max(0,1-j/4.);pts[i,j]=(pts[i,j][0]+inx*f,pts[i,j][1]+inz*f)
    base=gaussian_filter(np.maximum(h,0),4)
    ok={k:float(at(dl,*p))>26 and float(at(base,*p))<75 for k,p in pts.items()}
    # height: gentle rise from the sea that follows the ground
    def yy(p):return 3.4+min(26.,max(0,float(at(base,*p))-3)*.42)
    for k in pts:
        if ok[k]:ID[k]=node(*pts[k],yy(pts[k]))
    c.update(ID=ID,pts=pts,cx=cx,cz=cz,inn=(inx,inz),u=(ux,uz));sn=SN[c['n']]
    skip=lambda i,j,d:random.random()<.1 and j>0 and 0<i<nu-1
    for (i,j),q in ID.items():
        for di,dj in((1,0),(0,1)):
            k=(i+di,j+dj)
            if k not in ID or(skip(i,j,di)):continue
            wide=j==0 and di;mid=di and j==2
            E.append(dict(a=q,z=ID[k],n=name('Promenade des Palmiers' if wide and ci<2 else 'Lungomare' if wide else sn[(j if di else i+3)%len(sn)]),c=1 if wide or mid else 3,w=11 if wide else 10 if mid else 8,ow=0,f=0,p=None,ci=ci))
    print(c['n'],round(cx),round(cz),'streets',len(ID),'y',min(npos[q][2] for q in ID.values()),max(npos[q][2] for q in ID.values()))
# drop dangling city nodes
deg={}
for e in E:deg[e['a']]=deg.get(e['a'],0)+1;deg[e['z']]=deg.get(e['z'],0)+1
# ---------- highway route: least cost over the real relief
CC=100.;hx=h[::2,::2];sx=isea[::2,::2];dx=dl[::2,::2];nz,nx=hx.shape
MX0,MZ0,MX1,MZ1=-1448,-1880,1608,1768
cost=1+np.abs(hx-55)/110+np.clip(hx-170,0,None)/45+np.where(sx,16,0)+np.where(dx<130,2.5,0);gy_,gx_=np.gradient(hx,CC);cost+=np.hypot(gx_,gy_)*2.2
ggx,ggz=gx[::2,::2],gz[::2,::2];cost=np.where((ggx>MX0-60)&(ggx<MX1+60)&(ggz>MZ0-60)&(ggz<MZ1+60),400,cost)
for c in CITY: # pass behind the towns
    ix,iz=c['inn'];d=np.hypot(ggx-(c['cx']+ix*c['nv']*37),ggz-(c['cz']+iz*c['nv']*37));cost=np.where(d<max(c['nu']*46,c['nv']*37)*.85,cost+30,cost)
def astar(a,b):
    ia=(round((a[1]-Z0)/CC),round((a[0]-X0)/CC));ib=(round((b[1]-Z0)/CC),round((b[0]-X0)/CC));D={ia:0};Pn={};Q=[(0,ia)]
    while Q:
        d,u=heapq.heappop(Q)
        if u==ib:break
        if d>D[u]:continue
        for dj,di in((0,1),(1,0),(0,-1),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1),(1,2),(2,1),(-1,2),(-2,1),(1,-2),(2,-1),(-1,-2),(-2,-1)):
            v=(u[0]+dj,u[1]+di)
            if not(0<=v[0]<nz and 0<=v[1]<nx):continue
            q=d+math.hypot(di,dj)*((cost[u]+cost[v])/2+abs(hx[u]-hx[v])*.018)
            if q<D.get(v,1e18):D[v]=q;Pn[v]=u;heapq.heappush(Q,(q,v))
    r=[ib]
    while r[-1]!=ia:r.append(Pn[r[-1]])
    return [(X0+j*CC,Z0+i*CC) for i,j in r[::-1]]
def smooth(p,step,n,fixdir=None):
    p=np.array(p,float);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];m=int(d[-1]/20);s=np.linspace(0,d[-1],m+1);q=np.stack([np.interp(s,d,p[:,k]) for k in(0,1)],1);lock=q.copy()
    for _ in range(n):q[1:-1]=.5*q[1:-1]+.25*(q[:-2]+q[2:])
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))];m=max(2,int(round(d[-1]/step)));s=np.linspace(0,d[-1],m+1);return np.stack([np.interp(s,d,q[:,k]) for k in(0,1)],1)
def gate(c,side,inland): # a node on the edge of the town grid where the link road joins
    ix,iz=c['inn'];ux,uz=c['u'];best=None
    for k,q in c['ID'].items():
        if deg.get(q,0)<2:continue
        x,z=c['pts'][k];s=((x-c['cx'])*ux+(z-c['cz'])*uz)*side+((x-c['cx'])*ix+(z-c['cz'])*iz)*inland
        if best is None or s>best[0]:best=(s,q,k)
    return best[1]
W_END=dict(id=420,x=-1263,z=1178,y=85.0,d=(-.24,.97));E_END=dict(id=288,x=1269,z=-1519,y=4.9,d=(.81,-.59))
def town_dir(c,to):
    ux,uz=c['u'];return 1 if (to[0]-c['cx'])*ux+(to[1]-c['cz'])*uz>0 else -1
NI,ME,VE,SA=CITY
def ring(c,off):
    ix,iz=c['inn'];d=c['nv']*74+off;return(c['cx']+ix*d,c['cz']+iz*d)
hw=[];links=[]
def bez(a,da,b,k):return [tuple(np.array(a)+np.array(da)*k*t) for t in(0,.5,1)]
ga=gate(NI,town_dir(NI,(0,0)),.4);A=npos[ga][:2]
off=(W_END['x']+W_END['d'][0]*50-120,W_END['z']+W_END['d'][1]*50+60);off2=(-1640,1420)
west=[(W_END['x'],W_END['z']),off]+astar(off2,A)+[tuple(A)]
off=(1269+.81*140,-1519-.59*140);off2=(1700,-1850)
mE=ring(ME,170);vE=ring(VE,170);gs=gate(SA,town_dir(SA,(0,0)),.4);SB=npos[gs][:2]
e1=[(1269,-1519),off]+astar(off2,mE);e2=astar(mE,vE);e3=astar(vE,SB)+[tuple(SB)]
def base_at(q):return at(h,q[:,0],q[:,1])
def lay(q,y0,y1,w,ends=(True,True)):
    # profile: follow the ground, limited grade, smooth
    n=len(q);L=np.hypot(*np.diff(q,axis=0).T);b=np.maximum(base_at(q),7.);b=np.convolve(np.pad(b,20,mode='edge'),np.hanning(41)/np.hanning(41).sum(),'valid')
    y=b.copy();g=np.zeros(n-1)
    for it in range(60):
        R=[];Cc=[];V=[];r=[];k=0
        def row(I,co,rhs,w_):
            nonlocal k
            for i,c in zip(I,co):R.append(k);Cc.append(i);V.append(c*w_)
            r.append(rhs*w_);k+=1
        for i in range(n):row([i],[1],b[i],.03)
        for i in range(1,n-1):row([i-1,i,i+1],[1,-2,1],0,14)
        for i in range(n-1):
            gr=(y[i+1]-y[i])/L[i]
            if abs(gr)>.058:g[i]=min(g[i]+.4,8)
            if g[i]:row([i+1,i],[1,-1],math.copysign(min(abs(gr),.055)*L[i],gr),g[i])
        if y0 is not None:row([0],[1],y0,60)
        if y1 is not None:row([n-1],[1],y1,60)
        A_=sp.csr_matrix((V,(R,Cc)),shape=(k,n));y=sl.spsolve((A_.T@A_).tocsc(),A_.T@np.array(r))
    return y
ST=12.
qw=smooth(west,ST,150);yw=lay(qw,W_END['y'],npos[ga][2],22)
full=smooth(e1+e2[1:]+e3[1:],ST,150);ye=lay(full,E_END['y'],npos[gs][2],22)
def flags(q,y):
    b=base_at(q);x,z=q.T;d=b-y;t=d>13;br=d<-8
    def clean(m,mn,gap):
        m=m.copy();i=0;n=len(m);runs=[]
        while i<n:
            j=i
            while j<n and m[j]==m[i]:j+=1
            runs.append([i,j,m[i]]);i=j
        for a,b_,v in runs:
            if not v and b_-a<gap and a>0 and b_<n:m[a:b_]=True
        i=0
        while i<n:
            j=i
            while j<n and m[j]==m[i]:j+=1
            if m[i] and j-i<mn:m[i:j]=False
            i=j
        return m
    t=clean(t,8,7);br=clean(br&~t,4,5)&~t;t[:14]=False;t[-14:]=False;return t,br
def cut(q,y,na,zb,stops):
    """split the line into pieces: at stops (junction nodes), at tunnel/bridge changes and at most about 600 m"""
    t,br=flags(q,y);kind=t*1+br*2;n=len(q);cuts={0,n-1}|set(stops);last=0
    for i in range(1,n-1):
        if kind[i]!=kind[i-1]:cuts.add(i);last=i
        elif i in cuts:last=i
        elif i-last>=50 and all(abs(i-c)>14 for c in stops):cuts.add(i);last=i
    cu=sorted(cuts);ids=[na]+[stops.get(i) if i in stops and stops[i] is not None else node(q[i][0],q[i][1],y[i]) for i in cu[1:-1]]+[zb]
    for a,b_,u,v in zip(cu,cu[1:],ids,ids[1:]):
        E.append(dict(a=u,z=v,n=0,c=0,w=22,ow=0,f=4|int(kind[(a+b_)//2]),p=np.c_[q[a:b_+1],y[a:b_+1]],ci=-1))
    return dict(zip(cu,ids))
print('west km',np.hypot(*np.diff(qw,axis=0).T).sum()/1e3,'max grade',np.abs(np.diff(yw)/np.hypot(*np.diff(qw,axis=0).T)).max(),'y',yw.min(),yw.max())
print('east km',np.hypot(*np.diff(full,axis=0).T).sum()/1e3,'max grade',np.abs(np.diff(ye)/np.hypot(*np.diff(full,axis=0).T)).max(),'y',ye.min(),ye.max())
cut(qw,yw,-W_END['id']-1,ga,{})
stops={};lk=[]
for c in(ME,VE):
    t,br=flags(full,ye)
    for sd in(-1,1):
        g=gate(c,sd,.7);G=np.array(npos[g][:2]);d=np.hypot(*(full-G).T);bad=np.convolve((t|br).astype(float),np.ones(17),'same')>0;d2=np.where(bad,1e9,d)+np.abs(ye-npos[g][2])*3
        i=int(d2.argmin())
        if any(abs(i-k)<30 for k in stops) or d2[i]>1500:print('no link',c['n'],sd,d2[i]);continue
        stops[i]=None;lk.append((i,g))
ids=cut(full,ye,-E_END['id']-1,gs,stops)
for i,g in lk:
    a=np.array(full[i]);b=np.array(npos[g][:2]);tn=full[min(i+1,len(full)-1)]-full[max(0,i-1)];tn/=np.hypot(*tn);nn=np.array([-tn[1],tn[0]]);nn*=np.sign(nn@(b-a)) or 1
    pl=[a,a+nn*45,b-(b-a)/np.hypot(*(b-a))*25,b];q=smooth(pl,8,40);y=np.interp(np.linspace(0,1,len(q)),[0,.12,.9,1],[ye[i],ye[i],npos[g][2],npos[g][2]]);L=np.hypot(*(b-a));print('link',round(L),'grade',round(abs(ye[i]-npos[g][2])/L,3))
    E.append(dict(a=ids[i],z=g,n=name('Highway link'),c=1,w=10,ow=0,f=0,p=np.c_[q,y],ci=-1))
# ---------- city street lines
for e in E:
    if e['p'] is None:
        a,b=npos[e['a']],npos[e['z']];L=math.hypot(b[0]-a[0],b[1]-a[1]);k=max(2,round(L/10));e['p']=np.array([[a[j]+(b[j]-a[j])*i/k for j in(0,1,2)] for i in range(k+1)])
used={i for e in E for i in(e['a'],e['z']) if i>=0};
# ---------- town buildings along the streets
occ=set();R=3.
def rast(x,z,ux,uz,l,w,m=0):
    out=[];nl=max(2,int((l+2*m)/2.4)+1);nw=max(2,int((w+2*m)/2.4)+1)
    for i in range(nl):
        for j in range(nw):
            s=-l/2-m+(l+2*m)*i/(nl-1);t=-w/2-m+(w+2*m)*j/(nw-1);out.append((round((x+ux*s-uz*t)/R),round((z+uz*s+ux*t)/R)))
    return out
for e in E:
    p=e['p']
    for a,b in zip(p,p[1:]):
        L=math.hypot(b[0]-a[0],b[1]-a[1]);
        if L<.01:continue
        ux,uz=(b[0]-a[0])/L,(b[1]-a[1])/L;occ.update(rast((a[0]+b[0])/2,(a[1]+b[1])/2,ux,uz,L,e['w'],.3 if not e['f']&4 else 4))
nb=[0]*4
for e in sorted(E,key=lambda e:-e['w']):
    if e['ci']<0:continue
    c=CITY[e['ci']];p=e['p'];a,b=p[0],p[-1];L=math.hypot(b[0]-a[0],b[1]-a[1]);ux,uz=(b[0]-a[0])/L,(b[1]-a[1])/L
    for sd in(1,-1):
        s=9.
        while s<L-14:
            l=random.uniform(15,27);l=min(l,L-9-s)
            if l<11:break
            w=random.uniform(12,17);o=e['w']/2+1.7+1.2+w/2;t=s+l/2;x=a[0]+ux*t-uz*o*sd;z=a[1]+uz*t+ux*o*sd;s+=l+(.6 if random.random()<.75 else 5)
            if float(at(dl,x,z))<30 or random.random()<.05:continue
            cells=rast(x,z,ux,uz,l,w,-1.2)
            if any(q in occ for q in cells):continue
            occ.update(rast(x,z,ux,uz,l,w,-.6));y=a[2]+(b[2]-a[2])*t/L;front=e['c']==1 and e['w']==11;f=random.randint(*c['fl'])+(2 if front else 0);ty=0
            r=random.random()
            if front and r<.45:ty=1;f+=random.randint(1,3)
            elif r<.12:ty=1;f=random.randint(7,11)
            elif r<.16 and not front:ty=2;f=random.randint(6,10)
            po=[(x+ux*i*l/2-uz*j*w/2,z+uz*i*l/2+ux*j*w/2) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]
            B.append([[int(round(v*10)) for q in po for v in q],round(y-2.5,1),round(y+.15,1),f,ty]);nb[e['ci']]+=1
print('buildings',nb)
for e in E: # farmhouses and villas scattered by the highway
    if not e['f']&4 or e['f']&3:continue
    p=e['p']
    for i in range(6,len(p)-6,5):
        if random.random()<.55:continue
        sd=random.choice((1,-1));o=random.uniform(34,110);tx,tz=p[i+1][0]-p[i][0],p[i+1][1]-p[i][1];l=math.hypot(tx,tz);x=p[i][0]-tz/l*o*sd;z=p[i][1]+tx/l*o*sd;g=float(at(h,x,z))
        if float(at(dl,x,z))<40 or MX0-20<x<MX1+20 and MZ0-20<z<MZ1+20:continue
        an=random.random()*3.14;ux,uz=math.cos(an),math.sin(an);L_,w=random.uniform(12,18),random.uniform(9,12);cells=rast(x,z,ux,uz,L_,w,3)
        if any(q in occ for q in cells):continue
        occ.update(cells);hs=[float(at(h,x+a*8,z+b*8)) for a in(-1,1) for b in(-1,1)]
        if max(hs)-min(hs)>7:continue
        f=random.choice((2,2,3));po=[(x+ux*i*L_/2-uz*j*w/2,z+uz*i*L_/2+ux*j*w/2) for i,j in((-1,-1),(1,-1),(1,1),(-1,1))];B.append([[int(round(v*10)) for q in po for v in q],-1,'g',f,0]);nb[0]+=0
print('all buildings',len(B),'edges',len(E),'tunnel km',sum(np.hypot(*np.diff(e['p'][:,:2],axis=0).T).sum() for e in E if e['f']&1)/1e3,'bridge km',sum(np.hypot(*np.diff(e['p'][:,:2],axis=0).T).sum() for e in E if e['f']&2)/1e3)
# ---------- pack: renumber nodes; negative ids are Monaco's own
order=sorted(used);rn={o:i for i,o in enumerate(order)}
def lp(p):return[int(round(v*10)) for q in p for v in q]
J=dict(g=[X0,Z0,NX,NZ,C],names=names,nodes=len(order),b=B,cities=[dict(n=c['n'],x=round(c['cx']+c['inn'][0]*140),z=round(c['cz']+c['inn'][1]*140),r=round(max(c['nu']*46,c['nv']*74)),node=rn[ga] if c is NI else None) for c in CITY],edges=[[rn[e['a']] if e['a']>=0 else e['a'],rn[e['z']] if e['z']>=0 else e['z'],e['n'],e['c'],int(e['w']*10),0,e['f'],lp(e['p'])] for e in E])
js=json.dumps(J,separators=(',',':')).encode();q=np.round(h*5).astype(np.int32);d=np.diff(q,axis=1,prepend=0);d[1:]=np.diff(d,axis=0)
blob=struct.pack('<I',len(js))+js+np.clip(d,-32768,32767).astype('<i2').tobytes();z=gzip.compress(blob,9);open('src/outer.bin.gz','wb').write(z);print('bytes',len(z))
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
f,a=plt.subplots(figsize=(24,12));a.imshow(np.where(isea,np.nan,h),extent=(X0,X1,Z1,Z0),cmap='terrain',vmax=700)
for e in E:a.plot(e['p'][:,0],e['p'][:,1],c={0:'k',1:'r',2:'b'}[e['f']&3] if e['f']&4 else 'm',lw=2 if e['f']&4 else .6)
a.add_patch(plt.Rectangle((MX0,MZ0),MX1-MX0,MZ1-MZ0,fill=False));plt.tight_layout();plt.savefig('/tmp/outer.png',dpi=65)
f,a=plt.subplots(len(CITY),1,figsize=(12,30))
for c,x in zip(CITY,a):
    for b in B:
        v=np.array(b[0]).reshape(-1,2)/10
        if abs(v[0,0]-c['cx'])<800 and abs(v[0,1]-c['cz'])<800:x.fill(v[:,0],v[:,1],c='#999')
    for e in E:
        if abs(e['p'][0,0]-c['cx'])<1200 and abs(e['p'][0,1]-c['cz'])<1200:x.plot(e['p'][:,0],e['p'][:,1],c='k' if e['f']&4 else 'm',lw=1)
    x.contourf(gx,gz,isea.astype(float),levels=[.5,2],colors=['#9cf']);x.set_xlim(c['cx']-800,c['cx']+800);x.set_ylim(c['cz']+700,c['cz']-800);x.set_title(c['n'])
plt.tight_layout();plt.savefig('/tmp/cities.png',dpi=50)
f,a=plt.subplots(2,1,figsize=(22,8))
for q,y,x in((qw,yw,a[0]),(full,ye,a[1])):x.plot(base_at(q),c='g');x.plot(y,c='k')
plt.tight_layout();plt.savefig('/tmp/prof.png',dpi=50)
