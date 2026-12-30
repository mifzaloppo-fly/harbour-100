"""Turns the credited vehicle models (see docs/play/models/CREDITS.md) into small game files.
usage: python3 tools/models.py SRC_DIR OUT_DIR [name ...]
Each file: gzip( u32 json length, json, arrays, webp atlas ). Vertices are 20 bytes, see src/models.js."""
import sys,os,json,struct,gzip,io,math,re,base64
import numpy as np
from PIL import Image
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class G:
    def __init__(s,p):
        s.dir=os.path.dirname(p);d=open(p,'rb').read()
        if d[:4]==b'glTF':
            n=struct.unpack('<I',d[12:16])[0];s.j=json.loads(d[20:20+n]);s.buf=[d[28+n:]]
        else:
            s.j=json.loads(d);s.buf=[]
            for b in s.j['buffers']:s.buf.append(base64.b64decode(b['uri'].split(',')[1]) if b['uri'].startswith('data:') else open(os.path.join(s.dir,b['uri']),'rb').read())
        s.im={}
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];t=np.dtype(CT[a['componentType']]);c=NC[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',0) or t.itemsize*c;n=a['count']
        r=np.lib.stride_tricks.as_strided(np.frombuffer(s.buf[v['buffer']],np.uint8,offset=o)[:st*(n-1)+t.itemsize*c],(n,t.itemsize*c),(st,1)) if st!=t.itemsize*c else np.frombuffer(s.buf[v['buffer']],np.uint8,t.itemsize*c*n,o).reshape(n,-1)
        r=np.ascontiguousarray(r).view(t).reshape(n,c)
        if a.get('normalized'):r=r.astype(np.float32)/np.iinfo(t).max
        return r
    def image(s,ti):
        k=s.j['textures'][ti];k=k.get('source',(k.get('extensions',{}).get('EXT_texture_webp') or {}).get('source'))
        if k not in s.im:
            i=s.j['images'][k]
            if 'uri' in i:d=open(os.path.join(s.dir,i['uri']),'rb').read() if not i['uri'].startswith('data:') else base64.b64decode(i['uri'].split(',')[1])
            else:v=s.j['bufferViews'][i['bufferView']];d=s.buf[v['buffer']][v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
            s.im[k]=Image.open(io.BytesIO(d)).convert('RGBA')
        return s.im[k],k
    def parts(s):
        out=[];N=s.j['nodes']
        def rec(i,M,path):
            n=N[i]
            if 'matrix' in n:L=np.array(n['matrix'],float).reshape(4,4).T
            else:
                q=n.get('rotation',[0,0,0,1]);x,y,z,w=q;R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]);L=np.eye(4);L[:3,:3]=R*np.array(n.get('scale',[1,1,1]));L[:3,3]=n.get('translation',[0,0,0])
            M=M@L;path=path+'/'+str(n.get('name',i))
            if 'mesh' in n:
                for p in s.j['meshes'][n['mesh']]['primitives']:
                    A=p['attributes'];P=s.acc(A['POSITION']).astype(float)@M[:3,:3].T+M[:3,3];Nn=s.acc(A['NORMAL']).astype(float)@np.linalg.inv(M[:3,:3]);Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-9
                    F=(s.acc(p['indices']).reshape(-1,3) if 'indices' in p else np.arange(len(P)).reshape(-1,3)).astype(np.int64)
                    if np.linalg.det(M[:3,:3])<0:F=F[:,::-1]
                    uv=s.acc(A['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in A else np.zeros((len(P),2));c=s.acc(A['COLOR_0']).astype(float) if 'COLOR_0' in A else np.ones((len(P),4))
                    if c.max()>1.01:c=c/255
                    m=s.j['materials'][p['material']] if 'material' in p else {'name':'none'}
                    out.append(dict(path=path,mat=m.get('name','none'),m=m,P=P,N=Nn,F=F,uv=uv,c=c[:,:3],g=s))
            for c in n.get('children',[]):rec(c,M,path)
        for r in s.j['scenes'][s.j.get('scene',0)]['nodes']:rec(r,np.eye(4),'')
        return out
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
# ---- atlas: every used picture becomes a tile
class Atlas:
    def __init__(s):s.t={}
    def add(s,im,key,size,paint=None):
        if key in s.t:return key
        im=im.convert('RGB') if im.mode!='RGBA' else im;a=np.asarray(im.convert('RGB').resize((min(size,im.width),min(size,im.height)),Image.LANCZOS)).astype(np.float32)/255;al=np.ones(a.shape[:2],np.float32)
        if paint is not None:
            ref=np.array(paint,np.float32);L=lambda q:q@np.array([.3,.59,.11],np.float32);l=L(a);lr=float(L(ref));ch=a/(l[...,None]+.04);cr=ref/(lr+.04);d=np.abs(ch-cr).sum(-1);sat=float(np.ptp(cr))
            m=np.clip(1.6-d/(.55 if sat>.5 else .14),0,1)*np.clip((l/lr-.32)*6,0,1)*np.clip((2.4-l/lr)*3,0,1);g=np.clip(l/lr,0,1.6)/1.6
            if key[2]=='hue':
                mx=a.max(-1);mn=a.min(-1);st=(mx-mn)/(mx+.02);u=np.stack([a[...,0]-(a[...,1]+a[...,2])/2,(a[...,1]-a[...,2])*.866],-1);rf=np.array([ref[0]-(ref[1]+ref[2])/2,(ref[1]-ref[2])*.866]);cs=(u@rf)/(np.linalg.norm(u,axis=-1)*np.linalg.norm(rf)+1e-4)
                m=np.clip((cs-.72)*8,0,1)*np.clip((st-.3)*6,0,1)*np.clip((mx-.07)*14,0,1);g=np.full_like(l,.625)
            elif key[2]=='dark':
                mx=a.max(-1);m=np.clip((mx-.006)*70,0,1)*np.clip((.3-mx)*12,0,1)*np.clip((.05-(mx-a.min(-1)))*40,0,1);g=np.full_like(l,.625)
            a=np.where(m[...,None]>.02,a*(1-m[...,None])+g[...,None]*m[...,None],a);al=1-m*.78
        s.t[key]=np.concatenate([a,al[...,None]],-1);return key
    def pack(s):
        if not s.t:return None,{}
        ks=sorted(s.t,key=lambda k:(-s.t[k].shape[0],-s.t[k].shape[1]));area=sum(s.t[k].shape[0]*s.t[k].shape[1] for k in ks)
        for W,H in[(256,256),(512,256),(512,512),(1024,512),(1024,1024),(2048,1024),(2048,2048),(4096,2048)]:
            if W*H<area:continue
            pos={};free=[(0,0,W,H)];ok=True
            for k in ks:
                h,w=s.t[k].shape[:2];f=next(((i,r) for i,r in enumerate(sorted(free,key=lambda r:r[2]*r[3])) if r[2]>=w and r[3]>=h),None)
                if not f:ok=False;break
                r=f[1];free.remove(r);pos[k]=(r[0],r[1],w,h);free+=[(r[0]+w,r[1],r[2]-w,h),(r[0],r[1]+h,r[2],r[3]-h)];free=[q for q in free if q[2]>0 and q[3]>0]
            if ok:break
        I=np.ones((H,W,4),np.float32)
        for k,(x,y,w,h) in pos.items():I[y:y+h,x:x+w]=s.t[k]
        return Image.fromarray((I*255+.5).astype(np.uint8),'RGBA'),{k:(x/W,y/H,w/W,h/H,W,H) for k,(x,y,w,h) in pos.items()}
def tiled(uv,F):
    t=uv[F];f=np.floor(t.min(1)+1e-4);t=t-f[:,None];return t,(t.max((1,2))>1.02)
PREF={};AT=[None]
# flatten parts into triangle soup with final material values
def soup(parts,cfg,at,rot):
    S=[]
    for p in parts:
        r=cfg['mat'](p)
        if r is None:continue
        code=r['code'];m=p['m'];pb=m.get('pbrMetallicRoughness',{});col=np.array(r.get('col',pb.get('baseColorFactor',[1,1,1,1])[:3]),float);F=p['F'];n=len(F);C=np.clip(np.broadcast_to(col,(len(p['P']),3))*(p['c'] if r.get('vc') else 1),0,1)[F];T=np.zeros((n,3,2));cd=np.full(n,code,float);tk=np.full(n,-1);bt=pb.get('baseColorTexture')
        ro=r.get('r',pb.get('roughnessFactor',1.) if 'metallicRoughnessTexture' not in pb else .5);me=r.get('m',pb.get('metallicFactor',1.) if 'metallicRoughnessTexture' not in pb else 0.)
        if bt and not r.get('notex'):
            im,k=p['g'].image(bt['index']);uv=p['uv']
            if r.get('paint')=='auto':
                key0=(id(p['g']),k)
                if key0 not in PREF:
                    H=np.zeros(4096);I8=np.asarray(im.convert('RGB').resize((512,512)))
                    for q in parts:
                        rq=cfg['mat'](q);bq=q['m'].get('pbrMetallicRoughness',{}).get('baseColorTexture')
                        if rq is None or rq.get('paint')!='auto' or not bq or q['g'] is not p['g'] or q['g'].image(bq['index'])[1]!=k:continue
                        T3=q['uv'][q['F']];ar=np.linalg.norm(np.cross(q['P'][q['F'][:,1]]-q['P'][q['F'][:,0]],q['P'][q['F'][:,2]]-q['P'][q['F'][:,0]]),axis=1);ct=T3.mean(1)%1;px=I8[(ct[:,1]*511).astype(int),(ct[:,0]*511).astype(int)].astype(int);b=(px[:,0]//16)*256+(px[:,1]//16)*16+px[:,2]//16;np.add.at(H,b,ar)
                    H[:1]*=.0;bb=H.argmax();ix=np.arange(4096);rg=np.stack([ix//256,ix//16%16,ix%16],1);st=np.ptp(rg,1);HS=np.where(st>=4,H,0);bb=HS.argmax() if rg[bb].max()<3 and HS.sum()>.3*H.sum() else bb;c=np.array([bb//256,bb//16%16,bb%16]);sel=I8.reshape(-1,3);sel=sel[((sel//16)==c).all(1)];PREF[key0]=tuple((sel.mean(0)/255).tolist());print('paint colour',cfg.get('name'),k,[round(v,2) for v in PREF[key0]],'share',round(H[bb]/H.sum(),2))
                r=dict(r,paint=PREF[key0])
            tr=bt.get('extensions',{}).get('KHR_texture_transform')
            if tr:uv=uv*np.array(tr.get('scale',[1,1]))+np.array(tr.get('offset',[0,0]))
            t,bad=tiled(uv,F);key=(id(p['g']),k,r.get('pm') or bool(r.get('paint')));avg=(np.asarray(im.convert('RGB').resize((1,1),Image.BOX))[0,0]/255.)
            if (~bad).any():at.add(im,key,r.get('size',512),r.get('paint'));T[~bad]=t[~bad];tk[~bad]=len(at.keys) if key not in at.keys else at.keys.index(key);at.keys.append(key) if key not in at.keys else 0
            sr=srgb(C);C2=sr.copy();C2[bad]=sr[bad]*avg;cS=C2;cd[~bad]=r.get('tcode',34)
        else:cS=srgb(C)
        P=p['P'][F];N=p['N'][F]
        if rot:P=P*np.array([-1,1,-1]);N=N*np.array([-1,1,-1])
        S.append(dict(P=P,N=N,C=cS,T=T,tk=tk,cd=cd,r=np.full(n,ro),m=np.full(n,me),k=np.full(n,r.get('keep',1.)),dec=np.full(n,r.get('dec',1.))))
    return {k:np.concatenate([s[k] for s in S]) for k in S[0]}
sub=lambda s,i:{k:v[i] for k,v in s.items()}
cat=lambda L:{k:np.concatenate([l[k] for l in L]) for k in L[0]}
def simplify(s,target,ang=38):
    n=len(s['P'])
    if n<=target*1.04:return s
    V=np.round(s['P'].reshape(-1,3),4);u,inv=np.unique(V,axis=0,return_inverse=True);inv=inv.reshape(-1);F=inv.reshape(-1,3);good=(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2]);s=sub(s,good);F=F[good];q=np.sort(F,1);_,ui=np.unique(q,axis=0,return_index=True);s=sub(s,ui);F=F[ui];n=len(F)
    me=bpy.data.meshes.new('m');me.from_pydata(u.tolist(),[],F.tolist())
    key=np.stack([s['cd'],s['tk'],np.round(s['r'],2),np.round(s['m'],2)]+[np.round(s['C'].mean(1)[:,i],2) for i in range(3)],1);mu,mi=np.unique(key,axis=0,return_inverse=True);mi=mi.reshape(-1)
    for i in range(min(len(mu),32000)):me.materials.append(None)
    me.polygons.foreach_set('material_index',mi.astype(np.int32));U=me.uv_layers.new(name='u');U.data.foreach_set('uv',s['T'].reshape(-1).astype(np.float32));A=me.color_attributes.new(name='c',type='FLOAT_COLOR',domain='CORNER');A.data.foreach_set('color',np.concatenate([s['C'].reshape(-1,3),np.ones((n*3,1))],1).reshape(-1).astype(np.float32))
    o=bpy.data.objects.new('o',me);bpy.context.collection.objects.link(o)
    d=o.modifiers.new('d','DECIMATE');d.ratio=target/n;d.use_collapse_triangulate=True
    me.polygons.foreach_set('use_smooth',np.ones(n,bool));bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.modifier_apply(modifier='d');bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang)) if hasattr(bpy.ops.object,'shade_smooth_by_angle') else 0
    me=o.data;me.calc_loop_triangles();k=len(me.polygons);vi=np.zeros(k*3,np.int32);me.loops.foreach_get('vertex_index',vi);co=np.zeros(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);co=co.reshape(-1,3);nn=np.zeros(k*9,np.float32);me.corner_normals.foreach_get('vector',nn);uv=np.zeros(k*6,np.float32);me.uv_layers['u'].data.foreach_get('uv',uv);cc=np.zeros(k*12,np.float32);me.color_attributes['c'].data.foreach_get('color',cc);mm=np.zeros(k,np.int32);me.polygons.foreach_get('material_index',mm);K=mu[mm]
    r=dict(P=co[vi].reshape(-1,3,3).astype(float),N=nn.reshape(-1,3,3).astype(float),C=cc.reshape(-1,3,4)[...,:3].astype(float),T=uv.reshape(-1,3,2).astype(float),tk=K[:,1].astype(int),cd=K[:,0],r=K[:,2],m=K[:,3],k=np.ones(k),dec=np.ones(k))
    bpy.data.objects.remove(o,do_unlink=True);bpy.data.meshes.remove(me);return r
def simplify_by(s,target):
    # fine parts nobody looks at (wipers, engine, cabin) are thinned first
    ds=np.unique(s['dec']);n=np.array([(s['dec']==d).sum() for d in ds],float);w=n/ds
    if n.sum()<=target:return s
    lo,hi=0,50.
    for _ in range(40):
        k=(lo+hi)/2;t=np.minimum(n,w*k).sum();lo,hi=(k,hi) if t<target else (lo,k)
    return cat([simplify(sub(s,s['dec']==d),int(min(a,b*lo))) for d,a,b in zip(ds,n,w)])
RAYS=[];_r=np.random.default_rng(4)
for i in range(40):
    z=(i+.5)/40;a=i*2.399963;RAYS.append((math.cos(a)*math.sqrt(1-z),math.sin(a)*math.sqrt(1-z),math.sqrt(z)))
def ao(s,occ,ground=True,rmax=1.2,nr=20,escape=False):
    """soft contact shading per corner; every corner is sampled a little inside its triangle and shared corners keep the lightest value"""
    B=BVHTree.FromPolygons(occ.reshape(-1,3).tolist(),np.arange(len(occ)*3).reshape(-1,3).tolist());P=s['P'];ce=P.mean(1,keepdims=True);S=(P*.68+ce*.32).reshape(-1,3);N=s['N'].reshape(-1,3);A=np.zeros(len(S));R=RAYS[::max(1,40//nr)]
    for i in range(len(S)):
        n=Vector(N[i])
        if n.length<.5:n=Vector((0,1,0))
        n.normalize();t=n.orthogonal().normalized();b=n.cross(t);o=Vector(S[i])+n*.006;h=0.
        for x,y,z in R:
            d=t*x+b*y+n*z;c=B.ray_cast(o,d,rmax)
            if c[0] is not None:h+=1 if escape else 1-.45*(c[3]/rmax)
            elif ground and d.y<-.05 and o.y/-d.y<rmax:h+=.75*(1-.45*(o.y/-d.y)/rmax)
        A[i]=1-h/len(R)
    if escape:return A.reshape(-1,3)
    ky=np.round(np.concatenate([P.reshape(-1,3)*400,N*3],1)).astype(int);_,inv=np.unique(ky,axis=0,return_inverse=True);inv=inv.reshape(-1);M=np.zeros(inv.max()+1);np.maximum.at(M,inv,A);return M[inv].reshape(-1,3)
def encode(s,at,uvm):
    n=len(s['P']);T=s['T'].copy()
    for i,k in enumerate(at.keys):
        if k in uvm:
            x,y,w,h,W,H=uvm[k];f=s['tk']==i;q=np.clip(T[f],1.2/(w*W),1-1.2/(w*W));T[f]=q*np.array([w,h])+np.array([x,y])
    V=np.concatenate([s['P'].reshape(-1,3),s['N'].reshape(-1,3),T.reshape(-1,2),s['C'].reshape(-1,3),np.repeat(s['cd'],3)[:,None],np.repeat(s['r'],3)[:,None],np.repeat(s['m'],3)[:,None],s['ao'].reshape(-1,1)],1)
    lo=V[:,:3].min(0);hi=V[:,:3].max(0);q=np.zeros((len(V),20),np.uint8)
    q[:,0:6]=np.round((V[:,:3]-lo)/np.maximum(hi-lo,1e-6)*65535).astype('<u2').view(np.uint8).reshape(-1,6);q[:,6]=V[:,11].astype(np.uint8);q[:,7]=np.round(np.clip(V[:,14],0,1)*255);nn=V[:,3:6]/(np.linalg.norm(V[:,3:6],axis=1,keepdims=True)+1e-9);q[:,8:11]=np.round(nn*127).astype(np.int8).view(np.uint8);q[:,11]=np.round(np.clip(V[:,12],0,1)*255);q[:,12:16]=np.round(np.clip(V[:,6:8],0,1)*65535).astype('<u2').view(np.uint8).reshape(-1,4);q[:,16:19]=np.round(np.clip(V[:,8:11],0,1)*255);q[:,19]=np.round(np.clip(V[:,13],0,1)*255)
    u,inv=np.unique(q,axis=0,return_inverse=True);inv=inv.reshape(-1);first=np.full(len(u),1<<40);np.minimum.at(first,inv,np.arange(len(inv)));od=np.argsort(first);rk=np.empty_like(od);rk[od]=np.arange(len(od));u=u[od];ix=rk[inv];wide=len(u)>65535;return u.T.copy().tobytes(),ix.astype('<u4' if wide else '<u2').tobytes(),dict(v=len(u),i=len(ix),w=int(wide),lo=lo.round(5).tolist(),hi=hi.round(5).tolist())
def build(name,cfg,out):
    bpy.ops.wm.read_factory_settings(use_empty=True);at=Atlas();at.keys=[];AT[0]=at;ps=cfg['parts']();rot=cfg.get('rot',0);wh=cfg['wheels'](ps);B=[p for p in ps if not any(p is q for w in wh.values() for q in w['p'])and cfg['mat'](p) is not None]
    body=soup(B,cfg,at,rot);W={}
    for k,w in wh.items():
        if w['p']:W[k]=(soup(w['p'],cfg,at,rot),w)
    R={};gy=cfg.get('gy',0.)
    for k,(s,w) in W.items():
        if 'c' in w:c=np.array(w['c'],float)
        else:q=s['P'].reshape(-1,3);c=(q.min(0)+q.max(0))/2
        if 'M' in w:s['P']=s['P']@w['M'];s['N']=s['N']@w['M']
        R[k]=dict(s=s,c=c,r=w.get('r') or float(np.ptp(s['P'].reshape(-1,3)[:,1])/2))
    if 'fix' in cfg:body,R=cfg['fix'](body,R)
    g=min(r['c'][1]-r['r'] for r in R.values());body['P'][...,1]-=g
    zf,zr=R['F']['c'][2],R['R']['c'][2];mid=(zf+zr)/2 if cfg.get('center') else 0;q=body['P'].reshape(-1,3);mz=(zf+zr)/2 if cfg.get('bike') else (q[:,2].min()+q[:,2].max())/2;body['P'][...,2]-=mz
    dims=dict(L=float(np.ptp(q[:,2])),W=float(2*np.percentile(np.abs(q[:,0]),99.2)),H=float(q[:,1].max()),zf=float(zf-mz),zr=float(zr-mz),wr=R['F']['r'],wrr=R['R']['r'],xf=float(abs(R['F']['c'][0])),xr=float(abs(R['R']['c'][0])))
    for k in 'FR':
        w=R[k]['s']['P'].reshape(-1,3);dims['tw'+k]=float(np.ptp(w[:,0])/2)
    gl_=body['P'][(body['cd']==27)|(body['cd']==2)].reshape(-1,3) if cfg.get('ws') is None else None
    if gl_ is not None and len(gl_) and not cfg.get('bike'):
        c=gl_[(np.abs(gl_[:,0])<.3)&(gl_[:,1]>.55)];zc=c[:,2].max();fr=c[c[:,2]>zc-1.5];top=fr[:,1].max();dims.update(zc=float(zc),cowl=float(fr[fr[:,2]>zc-.06][:,1].max()),zw=float(fr[fr[:,1]>top-.035][:,2].max()))
    elif cfg.get('ws'):dims.update(zc=cfg['ws'][0],cowl=cfg['ws'][1],zw=cfg['ws'][2])
    if cfg.get('bike'):dims['L']=dims['zf']-dims['zr']+dims['wr']*2
    bin=[];meta=dict(name=name,d={k:round(v,4) for k,v in dims.items()},g={});L=[]
    def put(k,s,occ,ground=True,nr=20):
        s['ao']=ao(s,occ,ground,nr=nr);L.append((k,s))
    glass=(body['cd']==27);inner=body['k']<1;solid=sub(body,~glass)
    out_s=simplify_by(solid,cfg.get('hi',42000));occ=out_s['P']
    out_s['ao']=ao(out_s,occ);vis=out_s['ao'].max(1)>.012;print(name,'solid',len(solid['P']),'->',len(out_s['P']),'visible',int(vis.sum()));out_s=sub(out_s,vis);L.append(('body',out_s))
    if glass.any():gl=simplify(sub(body,glass),2600);gl['ao']=np.ones((len(gl['P']),3));L.append(('glass',gl))
    for k,r in R.items():
        s=r['s'];s['P']=s['P']-(0 if 'M' in W[k][1] or r.get('loc') else r['c'])
        if r['c'][0]<0 and not r.get('loc') and not cfg.get('bike'):s['P']=s['P']*np.array([-1,1,1]);s['N']=s['N']*np.array([-1,1,1]);s={q:(v[:,::-1] if v.ndim==3 else v) for q,v in s.items()}
        w=simplify(s,cfg.get('wh',4200));put('w'+k,w,w['P'],False);r['low']=w
    if 'extra' in cfg:
        for k,s in cfg['extra'](body,R).items():s=simplify(s,12000);put(k,s,s['P'],False,20);R['F']['fork']=s
    # light version for traffic: no inside, opaque windows
    lowglass=sub(body,glass);lowglass['cd']=np.full(len(lowglass['cd']),2.) if len(lowglass['P']) else lowglass['cd'];keepi=body['k']>=1;base=sub(body,~glass&keepi);base=simplify_by(base,30000);e=ao(base,np.concatenate([base['P'],lowglass['P']]),False,9.,20,True);base=sub(base,e.mean(1)>cfg.get('esc',.17));lb=simplify(cat([base,lowglass]) if glass.any() else base,cfg.get('lo',4600),50);parts=[lb]
    for k,z,x in(('F',dims['zf'],dims['xf']),('R',dims['zr'],dims['xr'])):
        w=dict(R[k]['low']);w.pop('ao',0);r_=R[k]['r'];rad=np.linalg.norm(w['P'][...,1:],axis=2).max(1);rim=sub(w,rad<r_*.79);tw=float(np.ptp(w['P'][...,0])/2);cx=float((w['P'][...,0].max()+w['P'][...,0].min())/2);rim=simplify(rim,cfg.get('wlo',260)-110,60);Q=[]
        for i_ in range(16):
            for (x0,q0),(x1,q1) in(((.55,.72),(.98,.93)),((.98,.93),(.6,1.)),((.6,1.),(-.8,1.))):
                a0,a1=i_/16*6.28319,(i_+1)/16*6.28319;pt=lambda x,q,a:(cx+x*tw,math.sin(a)*q*r_,math.cos(a)*q*r_);A_,B_,C_,D_=pt(x0,q0,a0),pt(x1,q1,a0),pt(x1,q1,a1),pt(x0,q0,a1);Q+=[(A_,C_,B_),(A_,D_,C_)]
        ty=np.array(Q,float);n_=np.cross(ty[:,1]-ty[:,0],ty[:,2]-ty[:,0]);n_/=np.linalg.norm(n_,axis=1,keepdims=True)+1e-9;out_=np.einsum('ij,ij->i',n_,ty.mean(1)*[1,1,1]-[cx-tw*.3,0,0])<0;ty[out_]=ty[out_][:,::-1];n_[out_]*=-1;m_=len(ty)
        w=cat([rim,dict(P=ty,N=np.repeat(n_[:,None],3,1),C=np.full((m_,3,3),.12),T=np.zeros((m_,3,2)),tk=np.full(m_,-1),cd=np.full(m_,30.),r=np.full(m_,.85),m=np.zeros(m_),k=np.ones(m_),dec=np.ones(m_))])
        for sg in((1,-1) if not cfg.get('bike') else (1,)):
            q={a:v.copy() for a,v in w.items()};q['P']=q['P']*np.array([sg,1,1])+np.array([sg*x if not cfg.get('bike') else 0,R[k]['r'],z]);q['N']=q['N']*np.array([sg,1,1])
            if sg<0:q={a:(v[:,::-1] if v.ndim==3 else v) for a,v in q.items()}
            q.pop('ao',0);parts.append(q)
    if 'fork' in R['F']:
        q={a:v.copy() for a,v in R['F']['fork'].items() if a!='ao'};q=simplify(q,1500,55);q['P']=q['P']+np.array([0,dims['wr'],dims['zf']]);parts.append(q)
    lo=cat(parts);lo['ao']=ao(lo,lo['P'],nr=20);L.append(('low',lo))
    if not cfg.get('bike'):
        fa=lo.copy();fa.pop('ao');big=np.linalg.norm(np.cross(fa['P'][:,1]-fa['P'][:,0],fa['P'][:,2]-fa['P'][:,0]),axis=1)>1.5e-4;fa=simplify(sub(fa,big),1100,60);fa['ao']=ao(fa,fa['P'],nr=20);L.append(('far',fa))
    img,uvm=at.pack();off=0
    for k,s in L:
        a,b,m=encode(s,at,uvm);pad=(-len(a)-len(b))%4;m['o']=off;off+=len(a)+len(b)+pad;meta['g'][k]=m;bin.append(a+b+b'\0'*pad)
    im=b''
    if img:
        f=io.BytesIO();img.save(f,'WEBP',quality=cfg.get('q',82),alpha_quality=85,exact=True);im=f.getvalue();meta['img']=[off,len(im),img.width,img.height]
    J=json.dumps(meta,separators=(',',':')).encode();J+=b' '*((-len(J))%4);d=gzip.compress(struct.pack('<I',len(J))+J+b''.join(bin)+im,9,mtime=0);open(os.path.join(out,name+'.bin'),'wb').write(d);print(name,{k:m['i']//3 for k,m in meta['g'].items()},'atlas',img and img.size,round(len(d)/1e6,2),'MB',meta['d']);return meta
exec(open(os.path.join(os.path.dirname(__file__),'models_cfg.py')).read())
if __name__=='__main__':
    src,out=sys.argv[1:3];os.makedirs(out,exist_ok=True);C=configs(src);mp=os.path.join(out,'index.json');M=json.load(open(mp)) if os.path.exists(mp) else {}
    for n in sys.argv[3:] or C:M[n]=build(n,C[n],out)['d'];json.dump(M,open(mp,'w'),separators=(',',':'),sort_keys=True)
