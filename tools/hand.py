"""Poses the WebXR generic hand (MIT licence, @webxr-input-profiles/assets) around a handlebar grip and packs it for the game."""
import json,struct,base64,sys
import numpy as np
b=open(sys.argv[1],'rb').read();l=struct.unpack('<I',b[12:16])[0];J=json.loads(b[20:20+l]);B=b[28+l:]
def acc(i):
    a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];t={5126:'<f4',5123:'<u2',5121:'u1',5125:'<u4'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];s=v.get('byteStride');o=v.get('byteOffset',0)+a.get('byteOffset',0);it=np.dtype(t).itemsize*n
    if s and s!=it:return np.stack([np.frombuffer(B,t,n,o+k*s) for k in range(a['count'])])
    return np.frombuffer(B,t,n*a['count'],o).reshape(-1,n)
p=J['meshes'][0]['primitives'][0];A=p['attributes'];V=acc(A['POSITION']).astype(float);W=acc(A['WEIGHTS_0']).astype(float);JT=acc(A['JOINTS_0']).astype(int);I=acc(p['indices']).ravel()
sk=J['skins'][0];names=[J['nodes'][j]['name'] for j in sk['joints']];ib=[m.reshape(4,4).T for m in acc(sk['inverseBindMatrices']).astype(float)];rest={n:np.linalg.inv(m) for n,m in zip(names,ib)};IB=dict(zip(names,ib))
W/=W.sum(1,keepdims=True)
def R(ax,a):
    c,s=np.cos(a),np.sin(a);m=np.eye(4)
    m[:3,:3]={'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax];return m
d=np.pi/180;pose={'wrist':rest['wrist']}
def chain(js,rot):
    par='wrist'
    for j,r in zip(js,rot):
        loc=np.linalg.inv(rest[par])@rest[j]
        for ax,a in r:loc=loc@R(ax,a*d)
        pose[j]=pose[par]@loc;par=j
curl={'index':(-34,-46,-22),'middle':(-48,-68,-34),'ring':(-62,-76,-42),'pinky':(-66,-72,-42)};spread={'index':3,'middle':1,'ring':-1,'pinky':-4}
for f,(a,b_,c) in curl.items():chain([f'{f}-finger-metacarpal',f'{f}-finger-phalanx-proximal',f'{f}-finger-phalanx-intermediate',f'{f}-finger-phalanx-distal',f'{f}-finger-tip'],[[],[('y',spread[f]),('x',a)],[('x',b_)],[('x',c)],[]])
chain(['thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip'],[[('x',-22),('y',-16),('z',-12)],[('x',-26)],[('x',-34)],[]])
M=np.stack([pose[n]@IB[n] for n in names]);Vh=np.c_[V,np.ones(len(V))];P=np.einsum('vk,vkij,vj->vi',W,M[JT],Vh)[:,[2,0,1]] # x right, y back of the hand, -z towards the fingertips
P0=lambda n:pose[n][[2,0,1],3]
# the grip runs through the fist: circle through ring and middle finger joints
pts=np.array([P0(f'{f}-finger-{q}') for f in('middle','ring','pinky') for q in('phalanx-proximal','phalanx-intermediate','phalanx-distal','tip')])[:,1:];X=np.c_[2*pts,np.ones(len(pts))];s=np.linalg.lstsq(X,(pts**2).sum(1),rcond=None)[0];cy,cz=s[:2];rad=np.sqrt(s[2]+cy*cy+cz*cz);cx=(P0('middle-finger-phalanx-proximal')[0]+P0('ring-finger-phalanx-proximal')[0])/2
print('grip centre',cx,cy,cz,'joint radius',rad,'wrist',P0('wrist'),'size',P.min(0),P.max(0))
c=np.array([cx,cy,cz]);Q=P-c;dom=JT[np.arange(len(V)),W.argmax(1)]
part=np.array([0 if 'wrist' in names[k] or 'metacarpal' in names[k] and 'thumb' not in names[k] else 1 if 'proximal' in names[k] or 'metacarpal' in names[k] else 2 for k in dom])
# weld seams, smooth normals
key=np.round(V,6);u,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel();q=np.zeros((len(u),3));q[inv]=Q;pt=np.zeros(len(u),int);pt[inv]=part;F=inv[I].reshape(-1,3)
F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
# one round of Loop-style smoothing: more triangles, rounder fingers
from collections import defaultdict
E={};nbr=defaultdict(set);opp=defaultdict(list)
for t in F:
    for a,b_,k in((0,1,2),(1,2,0),(2,0,1)):
        e=tuple(sorted((t[a],t[b_])));opp[e].append(t[k]);nbr[t[a]].add(t[b_]);nbr[t[b_]].add(t[a])
new=list(q);np_=list(pt)
for e,o in opp.items():
    E[e]=len(new);new.append((q[e[0]]+q[e[1]])*3/8+(q[o[0]]+q[o[1]])/8 if len(o)==2 else (q[e[0]]+q[e[1]])/2);np_.append(max(pt[e[0]],pt[e[1]]) if pt[e[0]]==pt[e[1]] else min(pt[e[0]],pt[e[1]]))
bd={v for e,o in opp.items() if len(o)<2 for v in e}
for v in range(len(q)):
    n=nbr[v];k=len(n)
    if k and v not in bd:
        be=3/(8*k) if k>3 else 3/16;new[v]=q[v]*(1-k*be)+be*sum(q[x] for x in n)
G=[]
for t in F:
    a,b_,c_=t;x,y,z=E[tuple(sorted((a,b_)))],E[tuple(sorted((b_,c_)))],E[tuple(sorted((c_,a)))];G+=[(a,x,z),(x,b_,y),(z,y,c_),(x,y,z)]
q=np.array(new);G=np.array(G);pt=np.array(np_);tp=np.sort(pt[G],1)[:,1]
wr=P0('wrist')-c;print('verts',len(q),'tris',len(G),'wrist from grip',wr)
o=dict(n=len(q),t=len(G),w=[round(float(v),4) for v in wr],p=base64.b64encode(np.round(q*1e5).astype('<i2').tobytes()).decode(),i=base64.b64encode(G.astype('<u2').tobytes()).decode(),m=base64.b64encode(tp.astype('u1').tobytes()).decode())
open('src/hand.js','w').write('// Right hand closed around a grip (origin = grip centre, fingers forward = -z, thumb = -x).\n// Shape: WebXR generic hand, MIT licence, (c) Amazon and contributors, posed by tools/hand.py\nexport default '+json.dumps(o)+';\n')
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
f=plt.figure(figsize=(15,5))
for k,(el,az) in enumerate([(20,-60),(5,0),(60,90)]):
    ax=f.add_subplot(1,3,k+1,projection='3d');Z=q[:,[0,2,1]];tr=Z[G];n=np.cross(tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-9;ax.add_collection3d(Poly3DCollection(tr,facecolors=plt.cm.copper(.3+.6*np.abs(n@np.array([.4,.3,.85])))));th=np.linspace(0,6.28,20);[ax.plot([x]*20,.0175*np.cos(th),.0175*np.sin(th),'b') for x in(-.05,0,.05)];ax.set_xlim(-.08,.08);ax.set_ylim(-.06,.1);ax.set_zlim(-.08,.08);ax.view_init(el,az)
plt.savefig('/tmp/hand.png',dpi=60)
