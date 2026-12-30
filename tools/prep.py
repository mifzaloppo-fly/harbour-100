"""Turns the OpenStreetMap extract + NASA SRTM heights into the compact world file the game loads."""
import gzip,json,math,struct,random,collections,xml.etree.ElementTree as ET
import numpy as np, scipy.sparse as sp, scipy.sparse.linalg as sl
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,minimum_filter,map_coordinates
from matplotlib.path import Path
random.seed(7)
LAT0,LON0=43.7365,7.4235
KX=111320*math.cos(math.radians(LAT0));KZ=110574*1.0
def P(lat,lon): return ((lon-LON0)*KX,-(lat-LAT0)*KZ)
x0,z1=P(43.7205,7.4055);x1,z0=P(43.7535,7.4435)
CELL=8;x0=math.floor(x0/CELL)*CELL;z0=math.floor(z0/CELL)*CELL
NX=int((x1-x0)/CELL)+1;NZ=int((z1-z0)/CELL)+1
x1=x0+(NX-1)*CELL;z1=z0+(NZ-1)*CELL
print('grid',NX,NZ,x0,z0,x1,z1)
r=ET.parse(gzip.open('data/monaco.osm.gz')).getroot()
N={e.get('id'):P(float(e.get('lat')),float(e.get('lon'))) for e in r if e.tag=='node'}
ways=[]
for w in r:
    if w.tag!='way':continue
    ways.append(({t.get('k'):t.get('v') for t in w if t.tag=='tag'},[q.get('ref') for q in w if q.tag=='nd' and q.get('ref') in N]))
inb=lambda p,m=0:x0+m<=p[0]<=x1-m and z0+m<=p[1]<=z1-m
# ---------- coast
coast=[]
for t,ids in ways:
    if t.get('natural')=='coastline': coast+= [(N[a],N[b]) for a,b in zip(ids,ids[1:])]
coast=[s for s in coast if inb(s[0],-900) or inb(s[1],-900)]
CS=np.array([[*a,*b] for a,b in coast]);print('coast segs',len(CS))
def sdf(pts):
    out=np.empty(len(pts))
    for i in range(0,len(pts),4000):
        p=pts[i:i+4000,None,:];a=CS[None,:,:2];b=CS[None,:,2:];d=b-a
        L=(d**2).sum(-1);t=np.clip(((p-a)*d).sum(-1)/np.maximum(L,1e-9),0,1);v=p-(a+t[...,None]*d)
        D=(v**2).sum(-1);j=D.argmin(1);k=np.arange(len(j));dm=np.sqrt(D[k,j])
        # vertex ambiguity: among nearly-equal nearest, use the segment most perpendicular
        near=D<=D[k,j][:,None]+1e-3
        cr=(d[...,0]*(p-a)[...,1]-d[...,1]*(p-a)[...,0])/np.sqrt(np.maximum(L,1e-9))
        cr=np.where(near,cr,0);jj=np.abs(cr).argmax(1);s=cr[k,jj]
        out[i:i+4000]=np.where(s<0,dm,-dm)  # land is left of the coastline (z points south)
    return out
gx,gz=np.meshgrid(x0+np.arange(NX)*CELL,z0+np.arange(NZ)*CELL)
G=np.stack([gx.ravel(),gz.ravel()],1)
SD=sdf(G).reshape(NZ,NX);print('land share',(SD>0).mean())
# ---------- raw heights
H=np.frombuffer(open('data/N43E007.hgt','rb').read(),'>i2').reshape(1201,1201).astype(float)
def srtm(pts,F):
    lat=LAT0-pts[:,1]/KZ;lon=LON0+pts[:,0]/KX
    return map_coordinates(F,[(44-lat)*1200,(lon-7)*1200],order=1)
Hc=np.maximum(H,0);Hc=.55*Hc+.45*minimum_filter(Hc,3)
h0=srtm(G,Hc).reshape(NZ,NX);h0=gaussian_filter(h0,3)
h0=np.minimum(h0,2.4+np.maximum(SD,0)*1.6);h0=np.maximum(h0,2.4)
def samp(F,pts): return map_coordinates(F,[(pts[:,1]-z0)/CELL,(pts[:,0]-x0)/CELL],order=1,mode='nearest')
# ---------- roads -> graph
CLS={'primary':0,'secondary':1,'tertiary':2,'unclassified':3,'residential':3,'road':3,'service':4}
W=[10,9,8.4,7.6,5.6]
roads=[]
for t,ids in ways:
    h=t.get('highway','').replace('_link','')
    if h in CLS and t.get('area')!='yes' and len(ids)>1:
        lay=int(t.get('layer',0)); tun=t.get('tunnel') in('yes','building_passage');br='bridge' in t
        if tun and lay>=0:lay=-1
        if br and lay<=0:lay=1
        ow=t.get('oneway') in('yes','1','true') or t.get('junction')=='roundabout'
        ow=-1 if t.get('oneway')=='-1' else int(ow)
        if ow==-1: ids=ids[::-1];ow=1
        w=W[CLS[h]]*(0.72 if '_link' in t['highway'] else 1)
        if ow and h!='service': w=max(6.2,w*.8)
        roads.append(dict(ids=ids,c=CLS[h],n=t.get('name',''),lay=lay,t=tun,b=br,ow=ow,w=w,link='_link' in t['highway']))
use=collections.Counter()
for q in roads:
    for k,i in enumerate(q['ids']): use[i]+= 1 if k in(0,len(q['ids'])-1) else 2
edges=[]
for q in roads:
    s=0;ids=q['ids']
    for k in range(1,len(ids)):
        if k==len(ids)-1 or use[ids[k]]>2:
            seg=ids[s:k+1];s=k
            if all(inb(N[i],12) for i in seg): edges.append(dict(q,ids=seg))
# merge degree 2 chains with same character
ch=True
while ch:
    ch=False;inc=collections.defaultdict(list)
    for i,e in enumerate(edges): inc[e['ids'][0]].append(i);inc[e['ids'][-1]].append(i)
    dead=set()
    for nd,L in inc.items():
        if len(L)!=2 or L[0]==L[1] or L[0] in dead or L[1] in dead:continue
        a,b=edges[L[0]],edges[L[1]]
        if any(a[k]!=b[k] for k in('t','b','ow','c','lay','link')):continue
        A,B=a['ids'],b['ids']
        if a['ow']:
            if A[-1]==nd and B[0]==nd:pass
            elif B[-1]==nd and A[0]==nd:a,b,A,B=b,a,B,A;L=L[::-1]
            else:continue
        else:
            if A[-1]!=nd:A=A[::-1]
            if B[0]!=nd:B=B[::-1]
        if A[0]==B[-1]:continue
        nm=a['n'] if len(A)>=len(B) else b['n']
        edges[L[0]]=dict(a,ids=A+B[1:],n=nm or a['n'] or b['n'],w=max(a['w'],b['w']));dead.add(L[1]);dead.add(L[0]);edges[L[1]]=None;ch=True
    edges=[e for e in edges if e]
# keep the big connected component
adj=collections.defaultdict(set)
for e in edges: adj[e['ids'][0]].add(e['ids'][-1]);adj[e['ids'][-1]].add(e['ids'][0])
seen={};
for s in adj:
    if s in seen:continue
    st=[s];seen[s]=s
    while st:
        u=st.pop()
        for v in adj[u]:
            if v not in seen:seen[v]=s;st.append(v)
best=collections.Counter(seen.values()).most_common(3);print('components',best)
edges=[e for e in edges if seen[e['ids'][0]]==best[0][0]]
# ---------- buildings
B=[]
for t,ids in ways:
    if 'building' in t and len(ids)>3:
        p=[N[i] for i in ids[:-1]] if ids[0]==ids[-1] else [N[i] for i in ids]
        if all(inb(q,10) for q in p):
            B.append(dict(p=p,k='casino' if t.get('amenity')=='casino' or 'asino' in t.get('name','') else 'church' if t['building']=='church' or t.get('amenity')=='place_of_worship' else '',n=t.get('name','')))
print('buildings',len(B),[b['n'] for b in B if b['n']][:60])
def dens(p,step,closed=False):
    out=[];q=list(p)+([p[0]] if closed else [])
    for a,b in zip(q,q[1:]):
        L=math.hypot(b[0]-a[0],b[1]-a[1]);k=max(1,round(L/step))
        out+=[(a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k) for i in range(k)]
    out.append(q[-1]);return out
# ---------- resample road centre lines with a gentle spline-ish smoothing
def resample(p,step=6):
    p=np.array(p);d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))];keep=np.r_[True,np.diff(d)>1e-6];p,d=p[keep],d[keep]
    n=max(1,int(round(d[-1]/2)));s=np.linspace(0,d[-1],n+1);q=np.stack([np.interp(s,d,p[:,0]),np.interp(s,d,p[:,1])],1)
    for _ in range(14):
        if len(q)>2:q[1:-1]=.5*q[1:-1]+.25*(q[:-2]+q[2:])
    n=max(1,int(round(d[-1]/step)));s2=np.linspace(0,1,n+1)*(len(q)-1);k=np.arange(len(q))
    return np.stack([np.interp(s2,k,q[:,0]),np.interp(s2,k,q[:,1])],1)
nid={};npos=[]
def node(i):
    if i not in nid:nid[i]=len(npos);npos.append(N[i])
    return nid[i]
for e in edges:
    e['a']=node(e['ids'][0]);e['z']=node(e['ids'][-1]);e['p']=resample([N[i] for i in e['ids']])
edges=[e for e in edges if np.hypot(*np.diff(e['p'],axis=0).T).sum()>3]
# drop buildings a surface road runs straight through; fit widths to what is left
def clear():
    pts=[];own=[]
    for i,b in enumerate(B):
        d=dens(b['p'],1.5,True);pts+=d;own+=[i]*len(d)
    return cKDTree(pts),own
drop=set()
for i,b in enumerate(B):
    pa=Path(b['p']);bb=np.array(b['p']);lo,hi=bb.min(0),bb.max(0)
    for e in edges:
        if e['t']:continue
        q=np.array(dens(e['p'],1.5));m=((q>lo)&(q<hi)).all(1)
        if m.any() and pa.contains_points(q[m]).sum()>=2:drop.add(i);break
B=[b for i,b in enumerate(B) if i not in drop];print('dropped',len(drop))
T,own=clear()
for e in edges:
    if e['t']:e['w']=max(e['w'],7.4 if e['c']<4 else 5.6);continue
    d=T.query(np.array(dens(e['p'],2)))[0];m=np.percentile(d,4)
    e['w']=float(np.clip(min(e['w'],2*m-1.2),4.6,12))
# ---------- height solve
idx=len(npos);pos=[tuple(p) for p in npos];
for e in edges:
    k=len(e['p']);e['i']=[e['a']]+list(range(idx,idx+k-2))+[e['z']];idx+=k-2;pos+=[tuple(q) for q in e['p'][1:-1]]
pos=np.array(pos);M=len(pos);base=samp(h0,pos);w0=np.zeros(M)
for e in edges:
    if not(e['t'] or e['b']):
        for i in e['i']:w0[i]=.02
ANCH=[(43.7352,7.4212,3.4),(43.7337,7.4217,3.4),(43.7371,7.4232,4.2),(43.7374,7.4270,5),(43.7362,7.4207,5.5),(43.7392,7.4281,40),(43.7400,7.4268,45),(43.7405,7.4290,26),(43.7410,7.4297,14),(43.7404,7.4300,7),(43.7440,7.4312,5),(43.7480,7.4350,6),(43.7313,7.4235,58),(43.7325,7.4260,56),(43.7276,7.4150,5),(43.7290,7.4190,4)]
for la,lo,h in ANCH:
    p=P(la,lo);d=np.hypot(*(pos-p).T);j=d.argmin();s=d<max(30,d[j]+8)
    s&=w0>0;base[s]=h;w0[s]=.4
rows=[]
def seglen(i,j):return max(1.,math.hypot(*(pos[i]-pos[j])))
sec=[];fir=[]
for e in edges:
    I=e['i']
    for a,b in zip(I,I[1:]):fir.append((a,b,seglen(a,b)))
    for a,b,c in zip(I,I[1:],I[2:]):sec.append((a,b,c))
inc=collections.defaultdict(list)
for e in edges:inc[e['a']].append(e['i'][1]);inc[e['z']].append(e['i'][-2])
for nd,L in inc.items():
    for i in range(len(L)):
        for j in range(i):
            u=pos[L[i]]-pos[nd];v=pos[L[j]]-pos[nd]
            if u@v<-.35*np.hypot(*u)*np.hypot(*v):sec.append((L[i],nd,L[j]))
# crossings and neighbours
segs=[];
for ei,e in enumerate(edges):
    for a,b in zip(e['i'],e['i'][1:]):segs.append((ei,a,b))
mid=np.array([(pos[a]+pos[b])/2 for _,a,b in segs]);KT=cKDTree(mid);cross=[];near=[]
nb=collections.defaultdict(set)
for e in edges:
    for a,b in zip(e['i'],e['i'][1:]):nb[a].add(b);nb[b].add(a)
def hops(a,n=4):
    s={a};f={a}
    for _ in range(n):f={v for u in f for v in nb[u]}-s;s|=f
    return s
for i,j in KT.query_pairs(14):
    ea,a,b=segs[i];eb,c,d=segs[j]
    if ea==eb:continue
    A,Bb=edges[ea],edges[eb]
    if {a,b}&{c,d}:continue
    la=A['lay']-(.5 if A['t'] else 0);lb=Bb['lay']-(.5 if Bb['t'] else 0)
    dm=math.hypot(*(mid[i]-mid[j]));hw=(A['w']+Bb['w'])/2
    if la!=lb:
        if dm<hw*.8+2 and not(hops(a,6)&{c,d}): cross.append((i,j) if la>lb else (j,i))
    elif dm<hw+2.5 and A['t']==Bb['t']: near.append((a,c,1.) )
hh=base.copy();g=np.zeros(len(fir));cw=np.zeros(len(cross))
for it in range(40):
    R=[];C=[];V=[];b=[];k=0
    def row(ix,co,rhs,w):
        global k
        for i,c in zip(ix,co):R.append(k);C.append(i);V.append(c*w)
        b.append(rhs*w);k+=1
    for i in range(M):
        if w0[i]:row([i],[1],base[i],math.sqrt(w0[i]))
        else:row([i],[1],base[i],1e-3)
    for a,m,c in sec:row([a,m,c],[1,-2,1],0,9)
    for q,(a,c,L) in enumerate(fir):
        gr=(hh[c]-hh[a])/L
        if abs(gr)>.105:g[q]=min(g[q]+.5,8)
        if g[q]:row([c,a],[1,-1],math.copysign(min(abs(gr),.1)*L,gr),g[q])
        else:row([c,a],[1,-1],0,.05)
    for a,c,_ in near:row([a,c],[1,-1],0,1.2)
    for q,(i,j) in enumerate(cross):
        _,a,b2=segs[i];_,c,d=segs[j];df=(hh[a]+hh[b2]-hh[c]-hh[d])/2
        if df<6.6:cw[q]=min(cw[q]+.5,5)
        if cw[q]:row([a,b2,c,d],[.5,.5,-.5,-.5],max(df,6.7),cw[q])
    A=sp.csr_matrix((V,(R,C)),shape=(k,M));hh=sl.spsolve((A.T@A).tocsc(),A.T@np.array(b))
    hh=np.maximum(hh,1.9) if it<39 else np.maximum(hh,1.6)
gr=np.array([(hh[c]-hh[a])/L for a,c,L in fir]);cu=np.array([abs((hh[c]-hh[m])/seglen(m,c)-(hh[m]-hh[a])/seglen(a,m))/((seglen(a,m)+seglen(m,c))/2) for a,m,c in sec]);print('curvature p50/p95/p99',np.percentile(cu,[50,95,99]).round(4));print('nodes',M,'grade p50/p95/max',np.percentile(abs(gr),[50,95,100]).round(3))
cd=[(hh[segs[i][1]]+hh[segs[i][2]]-hh[segs[j][1]]-hh[segs[j][2]])/2 for i,j in cross];print('crossings',len(cd),'min clearance',np.percentile(cd,[0,5,50]).round(1) if cd else '')
for la,lo,h in ANCH:
    d=np.hypot(*(pos-P(la,lo)).T);j=d.argmin();print(h,round(hh[j],1),round(d[j]),end=' | ')
# ---------- infill houses on the unmapped French hillside (invented, placed on real streets)
RP=[];RW=[];
for e in edges:
    if e['t']:continue
    q=dens(e['p'],3);RP+=q;RW+=[e['w']/2]*len(q)
RT=cKDTree(RP);RW=np.array(RW);allp=[];
for b in B:allp+=dens(b['p'],3,True)
parks=[[N[i] for i in ids] for t,ids in ways if t.get('leisure') in('park','garden','pitch') or t.get('landuse')=='cemetery']
parks=[p for p in parks if len(p)>3 and all(inb(q) for q in p)]
stad=[[N[i] for i in ids[:-1]] for t,ids in ways if t.get('leisure')=='stadium']
PP=[Path(p) for p in parks+stad]
grid=collections.defaultdict(list)
def gadd(q):grid[(int(q[0]//20),int(q[1]//20))].append(q)
for q in allp:gadd(q)
BP=[Path(b['p']) for b in B];BC=cKDTree([np.mean(b['p'],0) for b in B]);inf=0
sl_=np.hypot(*np.gradient(h0,CELL))
for _ in range(26000):
    c=np.array([random.uniform(x0+30,x1-30),random.uniform(z0+30,z1-30)]);ps=c[None]
    h=samp(h0,ps)[0]
    if samp(SD,ps)[0]<14 or h>330 or samp(sl_,ps)[0]>.75:continue
    d,j=RT.query(c)
    if d>(150 if h<220 else 60) or (d>45 and random.random()<.8):continue
    w,l=random.uniform(9,15),random.uniform(10,20);rad=math.hypot(w,l)/2
    if d<RW[j]+3+min(w,l)/2:continue
    j2=RT.query(c,2)[1];t=np.array(RP[j2[0]])-np.array(RP[j2[1]]);an=math.atan2(t[1],t[0]);ca,sa=math.cos(an),math.sin(an)
    rect=[(c[0]+u*ca-v*sa,c[1]+u*sa+v*ca) for u,v in((-l/2,-w/2),(l/2,-w/2),(l/2,w/2),(-l/2,w/2))]
    dn=dens(rect,3,True);dd,jj=RT.query(dn)
    if (dd<RW[jj]+3).any():continue
    if any((q[0]-c[0])**2+(q[1]-c[1])**2<(rad+4)**2 for i in(-1,0,1) for k in(-1,0,1) for q in grid[(int(c[0]//20)+i,int(c[1]//20)+k)]):continue
    if any(p.contains_point(c) for p in PP) or any(BP[i].contains_point(c) for i in BC.query(c,4)[1]):continue
    B.append(dict(p=rect,k='v',n=''));inf+=1
    for q in dn:gadd(q)
print('\ninfill',inf)
# ---------- terrain that hugs the roads
fix=np.full(NX*NZ,np.inf)
GT=cKDTree(G)
for e in edges:
    if e['t'] or e['b']:continue
    q=np.array(dens(np.c_[e['p']],1.5));hq=np.interp(np.linspace(0,1,len(q)),np.linspace(0,1,len(e['i'])),hh[e['i']])
    t=cKDTree(q);R=e['w']/2+2.4+CELL*1.3
    lo,hi=q.min(0)-R,q.max(0)+R;m=np.where((G>lo).all(1)&(G<hi).all(1))[0]
    if len(m):
        d,j=t.query(G[m]);o=d<R;fix[m[o]]=np.minimum(fix[m[o]],hq[j[o]]-.35)
F=np.isfinite(fix);print('fixed',F.mean())
n=NX*NZ;I=np.arange(n).reshape(NZ,NX);ii=[];jj=[]
for a,b in((I[:,1:],I[:,:-1]),(I[1:],I[:-1])):ii+=[a.ravel(),b.ravel()];jj+=[b.ravel(),a.ravel()]
ii=np.concatenate(ii);jj=np.concatenate(jj);Ad=sp.csr_matrix((np.ones(len(ii)),(ii,jj)),shape=(n,n))
L=sp.diags(np.asarray(Ad.sum(1)).ravel())-Ad
wF=np.where(F,1e4,.012*(SD.ravel()>0)+1e-4)
# solve for the correction to the measured terrain, so natural relief is kept
tgt=np.where(F,np.where(F,fix,0)-h0.ravel(),0)
cor,info=sl.cg(L+sp.diags(wF),wF*tgt,rtol=1e-6,maxiter=4000);TH=h0.ravel()+cor
TH=np.maximum(TH,1.4)
# relief detail on wild slopes
rng=np.random.default_rng(3);ns=sum(gaussian_filter(rng.normal(size=(NZ,NX)),s)*s*a for s,a in((1.2,2.),(3,3.),(7,5.)))
D=cKDTree(RP).query(G)[0];TH+=(ns.ravel()*np.clip((D-25)/60,0,1)*np.clip(sl_.ravel()*1.6,0,1))*(SD.ravel()>0)
# cover over tunnels
for e in edges:
    if not e['t']:continue
    q=e['p'];hq=hh[e['i']]
    q2=np.array(dens(q,2));h2=np.interp(np.linspace(0,1,len(q2)),np.linspace(0,1,len(hq)),hq);t=cKDTree(q2);R=e['w']/2+CELL
    lo,hi=q2.min(0)-R,q2.max(0)+R;m=np.where((G>lo).all(1)&(G<hi).all(1))[0]
    d,j=t.query(G[m]);o=(d<R)&~F[m]&(SD.ravel()[m]>-3);TH[m[o]]=np.maximum(TH[m[o]],h2[j[o]]+7)
TH=TH.reshape(NZ,NX)
# ---------- building heights (estimated: the map has footprints only)
def area(p):return abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(p,p[1:]+p[:1])))/2
rock=np.array(P(43.7313,7.4245));out=[]
for b in B:
    p=b['p']
    if sum(a[0]*c[1]-c[0]*a[1] for a,c in zip(p,p[1:]+p[:1]))<0:p=p[::-1]
    a=area(p);c=np.mean(p,0);g=samp(TH,np.array(dens(p,4,True)));gmin,gm=g.min(),np.median(g);rnd=random.random()
    if a<12:continue
    if b['k']=='v':f=random.choice([2,2,3,3,4,5]);ty=0
    elif b['k']=='casino':f=4;ty=4
    elif b['k']=='church':f=5;ty=3
    elif math.hypot(*(c-rock))<330 and gm>35:f=random.choice([3,4,4,5]);ty=0
    elif a<140:f=random.choice([2,3,4,5]);ty=0
    elif c[1]>650:f=random.choice([6,7,8,9,10]);ty=1 if rnd<.7 else 2
    else:
        f=int(random.triangular(5,20 if a>420 else 12,7));ty=(1 if rnd<.72 else 2) if f>9 else (0 if rnd<.62 else 1)
        if a>4500:f=random.choice([4,5,6])
    if a>600 and rnd<.09 and b['k']=='' and c[1]<200:f=random.randint(20,30);ty=1
    out.append(dict(p=p,y0=gmin-1.5,g=gm,f=f,t=ty))
# ---------- pack
def rle(v):return [int(round(q)) for q in v]
E_=[]
names=sorted({e['n'] for e in edges})
deg=collections.Counter()
for e in edges:deg[e['a']]+=1;deg[e['z']]+=1
for e in edges:
    E_.append([e['a'],e['z'],names.index(e['n']),e['c'],round(e['w']*10),e['ow'],int(e['t'])+2*int(e['b']),[int(round(v*10)) for i in e['i'] for v in(pos[i][0],pos[i][1],hh[i])]])
far=np.zeros((120,120))
fx=np.linspace(-9000,9000,120);FX,FZ=np.meshgrid(fx,fx);fp=np.stack([FX.ravel(),FZ.ravel()],1)
lonm=LON0+fp[:,0]/KX;far=np.where(lonm>7.0005,srtm(fp,gaussian_filter(np.maximum(H,0),1)),0)
W_=dict(o=[LAT0,LON0],g=[x0,z0,NX,NZ,CELL],names=names,nodes=len(npos),edges=E_,
 b=[[rle(np.array(b['p']).ravel()*10),round(b['y0'],1),round(b['g'],1),b['f'],b['t']] for b in out],
 coast=[rle(np.array(s).ravel()*10) for s in coast],
 parks=[rle(np.array(p).ravel()*10) for p in parks],stad=[rle(np.array(p).ravel()*10) for p in stad],
 piers=[rle(np.array([N[i] for i in ids]).ravel()*10) for t,ids in ways if t.get('man_made')=='pier' and all(inb(N[i]) for i in ids)],
 far=[120,18000,rle(far)])
js=json.dumps(W_,separators=(',',':')).encode();th=np.round(TH*20).astype('<u2')
dl=np.diff(th.ravel().astype(np.int32),prepend=0).astype('<i2').tobytes()
blob=struct.pack('<I',len(js))+js+dl;z=gzip.compress(blob,9);open('src/world.bin.gz','wb').write(z)
print('edges',len(E_),'nodes',len(npos),'names',len(names),'buildings',len(out),'km',round(sum(np.hypot(*np.diff(e['p'],axis=0).T).sum() for e in edges)/1000,1),'bytes',len(z))
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
f,a=plt.subplots(figsize=(15,17));a.imshow(np.where(SD>0,TH,np.nan),extent=(x0,x1,z1,z0),cmap='terrain')
for b in out:a.fill(*zip(*b['p']),color='#999',lw=0)
for e in edges:
    q=pos[e['i']];a.scatter(q[:,0],q[:,1],c=hh[e['i']],s=5,cmap='jet',vmin=0,vmax=120)
plt.tight_layout();plt.savefig('/tmp/map2.png',dpi=60)
