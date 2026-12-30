# how each source model is read: which parts are wheels, paint, glass, lamps, cabin
def has(p,*k):t=(p['path']+'|'+p['mat']).lower();return any(re.search(q,t) for q in k)
R_=lambda code,**k:dict(code=code,**k)
def configs(src):
    C={};f=lambda n:os.path.join(src,n);L=lambda *n:(lambda:sum([G(f(x)).parts() for x in n],[]))
    GL=lambda k=1:R_(27,col=[.01,.012,.014],r=.03,notex=1,m=0.)
    INT=lambda **k:R_(30,**{**dict(keep=.5,dec=1.9),**k})
    # --- concept coupe (Khronos / Unity Fan)
    def m(p):
        M=p['mat']
        if has(p,'wipersbase'):return R_(30,dec=2)
        if has(p,'windshieldwipers'):return R_(30,dec=26)
        if has(p,'/engine','axles','brakepad'):return None
        if M=='Glass':return GL()
        if M=='Paint 1 Carmine':return R_(0)
        if M=='Paint 2 Carmine':return R_(12)
        if M=='Headlight':return R_(4)
        if M=='Brakelight':return R_(5)
        if M=='Signallight':return R_(10)
        if M=='Mirror':return R_(3)
        if M in('License',):return R_(8.4,notex=1)
        if M=='Rim2':return R_(30,col=[.62,.62,.64],r=.18,m=1)
        if M=='Rim1':return R_(30,col=[.012,.012,.013],r=.3,m=.4)
        if M=='Tiretread':return R_(22,notex=1)
        if M=='Tireside':return R_(30,tcode=34,size=512,r=.75)
        if M=='Disc':return R_(30,col=[.45,.44,.43],r=.3,m=1,notex=1)
        if has(p,'interior','floormat','dashboard'):return INT(notex=1)
        return R_(30,notex=1)
    w=lambda ps:{'F':dict(p=[p for p in ps if has(p,'wheelrearl') and not has(p,'brakepad')]),'R':dict(p=[p for p in ps if has(p,'wheelrearl/') and not has(p,'brakepad')])}
    def fixc(b,R):R['F']=dict(s={k:v.copy() for k,v in R['R']['s'].items()},c=np.array([.935,R['R']['c'][1],1.488]),r=R['R']['r'],loc=1);R['F']['s']['P']=R['F']['s']['P']-R['R']['c'];return b,R
    C['concept']=dict(parts=L('cars/car.glb'),mat=m,wheels=w,fix=fixc)
    # --- V12 Goblin
    def m(p):
        M=p['mat']
        return {'car_paint':R_(0),'car_body':R_(30,vc=1,r=.42,dec=1.3),'car_mirror':R_(3),'car_metal':R_(30,vc=1,r=.2,m=1),'car_headlights':R_(4),'car_taillights':R_(5),'car_glass':GL(),'metal':R_(30,vc=1,r=.22,m=1),'tire':R_(22,notex=1)}[M]
    sw=lambda gx,x,y,z:dict(M=np.diag([gx,1.,abs(gx)]),c=[x,y,z])
    def whl(names,F,Rr,r):
        def w(ps):
            i=[p for p in ps if p['path'].startswith('/')and p.get('tag')=='F'];k=[p for p in ps if p.get('tag')=='R'];return{'F':dict(p=i,c=F,M=np.eye(3),r=r[0]),'R':dict(p=k,c=Rr,M=np.eye(3),r=r[1])}
        return w
    def tag(a,b,*rest):
        def g():
            o=sum([G(f(x)).parts() for x in rest],[])
            for n,t in((a,'F'),(b,'R')):
                for p in G(f(n)).parts():p['tag']=t;o.append(p)
            return o
        return g
    C['goblin']=dict(parts=tag('goblin/goblin_wheel.gltf','goblin/goblin_rear_wheel.gltf','goblin/goblin_chassis.gltf','goblin/goblin_windows.gltf'),mat=m,wheels=whl(0,[.95,.02,1.3],[.95,.02,-1.4],(.356,.356)))
    # --- Concept Car 050
    def m(p):
        M=p['mat']
        if M=='glass':return R_(2)
        if M=='body':return R_(0)
        if M=='lights':return R_(4)
        if M=='taillights':return R_(5)
        if M=='red_deco':return R_(28)
        if M=='rubber_tires':return R_(22,notex=1)
        if M=='rims':return R_(30,col=[.03,.03,.032],r=.32,m=.7)
        if M=='chrome':return R_(30,col=[.5,.5,.52],r=.2,m=1)
        if M=='tire_protector':return R_(30,col=[.016]*3,r=.8)
        return R_(30,col=[.012,.012,.013],r=.5,notex=1)
    C['volt']=dict(parts=tag('cc_050/concept_car_wheel.gltf','cc_050/concept_car_wheel.gltf','cc_050/concept_car_chassis.gltf'),mat=m,wheels=whl(0,[.97,.0,1.3],[.97,.0,-1.58],(.382,.382)),hi=40000)
    # --- Tokii Abyss GT.7
    def m(p):
        M=p['mat'];S={'CarPaintMain':R_(0),'CarPaintSecondary':R_(9),'Glass':GL(),'Chrome':R_(3),'Mirror':R_(3),'Headlight':R_(4),'TailLight':R_(5),'ReverseLight':R_(30,col=[.7]*3,r=.3),'RedTintGlass':R_(5),'TireTread':R_(22,notex=1),'RimMain':R_(30,col=[.6]*3,r=.2,m=1),'CarbonFibreChassis':R_(15),'Black_Rubber':R_(30,r=.9,m=0),'RimAccent':R_(30,col=[.03]*3,r=.35,m=.6),'BlackPlastic':R_(30,r=.7,m=0,col=[.01]*3),'Radiator':R_(30,col=[.02]*3,r=.6,notex=1),'EngineMetal':R_(30,dec=5,r=.4,m=.8,col=[.3]*3),'DarkMetal':R_(30,dec=5,m=.7),'EngineCover':R_(30,dec=3),'Aluminum':R_(30,dec=4,r=.35,m=.8,col=[.2]*3)}
        if M in S:return S[M]
        if M in('InteriorFabric','InteriorFabricAccent','SteeringWheelScreen','AluminumInterior'):return INT(m=0,r=.7)
        if M in('StickerLabels','SuspensionSpring'):return None
        return R_(30)
    C['abyss']=dict(parts=tag('tokii_abyss/tokii_abyss_front_wheel.gltf','tokii_abyss/tokii_abyss_rear_wheel.gltf','tokii_abyss/tokii_abyss_chassis.gltf','tokii_abyss/tokii_abyss_windows.gltf'),mat=m,wheels=whl(0,[.93,.05,1.5],[.98,.076,-1.5],(.363,.389)),hi=46000)
    # --- coupe
    def m(p):
        M=p['mat']
        if has(p,'mechanics','icosphere','brake-caliper'):return None
        if has(p,'headlight-lens'):return R_(27,col=[.5,.5,.5],r=.03)
        if has(p,'headlight-drl','_glass - clear - bumps'):return R_(4,notex=1)
        if has(p,'headlight-indicator'):return R_(10)
        if has(p,'taillight-01_glass - red','taillight-led'):return R_(5)
        if has(p,'ridged - uv'):return R_(5)
        if M.startswith('Glass_ext'):return GL()
        if M=='car-body':return R_(30,tcode=31,paint='auto',size=1024,r=.45)
        if M=='interior':return INT(tcode=34,size=512,r=.7,m=0)
        if M=='media':return INT(tcode=34,size=256,r=.3,m=0)
        if M=='mirror':return R_(3)
        if M=='front-grille-texture':return R_(23,notex=1)
        if M=='wheel-brake-disc':return R_(30,tcode=34,size=512,r=.28,m=.9)
        if M=='tire-low.001':return R_(30,tcode=34,size=512,r=.85,m=0)
        return R_(30,r=.55,m=0,dec=2.5 if has(p,'wiper') else 1)
    ws=lambda F,Rr:(lambda ps:{'F':dict(p=[p for p in ps if has(p,*F)]),'R':dict(p=[p for p in ps if has(p,*Rr)])})
    C['coupe']=dict(parts=L('v/coupe.glb'),mat=m,wheels=ws(('/tire-low/','/wheel-full/','/brake-disc/'),('/tire-low.001/','/wheel-full.001/','/brake-disc.001/')))
    # --- sedan
    def m(p):
        M=p['mat']
        if has(p,'engine','suspension','car-bottom','shock-','spring','brake-caliper','escape','radiator','wheel-fender'):return None
        if has(p,'headlights-cover'):return R_(27,col=[.5,.5,.5],r=.03)
        if has(p,'headlights-(drl|led)[-.](l|r|0)'):return R_(4)
        if has(p,'taillight-lens','taillight-led-l','taillight-led-r','taillight-trim'):return R_(5)
        if M.startswith('Glass_ext'):return GL()
        if M.startswith('Car_Paint'):return R_(30,tcode=31,paint='auto',size=1024,r=.45)
        if M=='interior':return INT(tcode=34,size=512,r=.7,m=0)
        if M.startswith('honeycomb'):return R_(23,notex=1)
        if M=='tire-low':return R_(30,tcode=34,size=512,r=.85,m=0)
        if 'Chrome' in M or 'Stainless' in M:return R_(30,col=[.55,.55,.57],r=.24,m=1,notex=1)
        if has(p,'wiper'):return R_(30,dec=9)
        return R_(30)
    def wsed(ps):
        i=[p for p in ps if has(p,'wheel\\.bk\\.l')]+[p for p in ps if has(p,'brake-disc-rear-l')];
        for p in i:
            if has(p,'brake-disc'):p['m']=dict(name='disc',pbrMetallicRoughness=dict(baseColorFactor=[.35,.35,.35,1],metallicFactor=1,roughnessFactor=.3));p['mat']='disc';p['path']='/wheel'
        return{'F':dict(p=i),'R':dict(p=i)}
    def fixs(b,R):
        c=R['R']['c'].copy();c[0]=.83;R['F']['s']['P']=R['F']['s']['P']-R['F']['c'];R['F'].update(c=np.array([.83,c[1],1.575]),loc=1);R['R']['c']=c;return b,R
    C['sedan']=dict(esc=.24,parts=L('v/sedan.glb'),mat=m,wheels=wsed,fix=fixs)
    # --- 60s classic
    def m(p):
        M=p['mat']
        if M=='glass':return GL()
        if M=='LensHead':return R_(4,notex=1)
        if M in('LensTail','LensBrake'):return R_(5,notex=1)
        if M=='LensSignal':return R_(10,notex=1)
        return R_(30,tcode=31,paint='auto',size=1024,r=.4)
    spin=lambda ps:{'F':dict(p=[p for p in ps if has(p,'spinfr')]),'R':dict(p=[p for p in ps if has(p,'spinrr')])}
    spinL=lambda ps:{'F':dict(p=[p for p in ps if has(p,'spinfl')]),'R':dict(p=[p for p in ps if has(p,'spinrl')])}
    C['classic']=dict(parts=L('v/classic.glb'),mat=m,wheels=spin,rot=1)
    def m(p):
        M=p['mat']
        if 'Glass' in M:return GL()
        if 'Headlens' in M:return R_(4,notex=1)
        if M=='LensTail':return R_(5,notex=1)
        if M=='LensTurn' or 'Signal' in M:return R_(10,notex=1)
        if 'Body' in M:return R_(30,tcode=31,paint='auto',size=1024,r=.4)
        if 'Cabin' in M:return INT(tcode=34,size=512,r=.7,m=0,dec=3.)
        if 'Trim' in M:return R_(30,tcode=34,size=512,r=.25,m=.85)
        if 'Drive' in M:return R_(30,tcode=34,size=512,r=.5,m=.4,dec=6)
        return R_(30,tcode=34,size=512,r=.45,m=.4)
    C['muscle']=dict(esc=.24,parts=L('v/muscle.glb'),mat=m,wheels=spin,rot=1,hi=46000)
    def m(p):
        M=p['mat']
        if M.startswith('LensHead'):return R_(4,notex=1)
        if M in('LensTail','LensBrake'):return R_(5,notex=1)
        if M=='LensTurn':return R_(10,notex=1)
        if M=='Bake':return R_(30,tcode=34,size=1024,r=.45,m=.3)
        return R_(30,tcode=31,paint='auto',size=1024,r=.4)
    C['outlaw']=dict(ws=(.78,.99,.05),parts=L('v/muscle2.glb'),mat=m,wheels=spin,rot=1)
    # --- the everyday pack: each car stands at an angle on a round plate
    def pack(body,wk,flip,pm='hue',ref='auto'):
        def parts():
            A=G(f('cars/generic_passenger_cars.glb')).parts();B=[p for p in A if re.search('/'+body+'/',p['path'])];W=[p for p in A if re.search(wk,p['path'])];q=np.concatenate([p['P'] for p in B]);lo,hi=q.min(0)-.05,q.max(0)+.05;W=[p for p in W if ((p['P'].mean(0)>lo)&(p['P'].mean(0)<hi)).all()];cs=np.array([(p['P'].min(0)+p['P'].max(0))/2 for p in W]);seen=[]
            for c in cs:
                if not any(np.linalg.norm(c-s)<.3 for s in seen):seen.append(c)
            cs=np.array(seen);c0=cs.mean(0);D=[(np.linalg.norm(a-b),a-b) for i,a in enumerate(cs) for b in cs[i+1:]];D=sorted(D,key=lambda d:d[0]);d=D[2][1];d=d/np.linalg.norm(d)*(-1 if flip else 1);z=np.array([d[0],0,d[2]]);z/=np.linalg.norm(z);y=np.array([0,1.,0]);x=np.cross(y,z);M=np.stack([x,y,z],1);c0[1]=0
            for p in B+W:p['P']=(p['P']-c0)@M;p['N']=p['N']@M
            for p in W:
                q=(p['P'].min(0)+p['P'].max(0))/2;p['tag']=('F' if q[2]>0 else 'R')+('l' if q[0]>0 else 'r')
            return B+W
        def m(p):
            M=p['mat']
            if M.startswith('Glass'):return R_(2)
            if M.startswith('Optics'):return R_(30,tcode=32,size=512,r=.1,m=0)
            if M.startswith('Whee'):return R_(30,tcode=34,size=256,r=.4,m=.5)
            return R_(30,tcode=31 if not p.get('tag') else 34,paint=ref if not p.get('tag') else None,pm=pm if not p.get('tag') else None,size=1024 if not p.get('tag') else 128,r=.45,m=0)
        return dict(parts=parts,mat=m,wheels=lambda ps:{'F':dict(p=[p for p in ps if p.get('tag')=='Fl']),'R':dict(p=[p for p in ps if p.get('tag')=='Rl'])},lo=5200,wlo=220,esc=.04)
    for n,b,k,fl in[('compact','Compact Body','/Wheel_C(00\\d)?/',1),('pcoupe','Coupe Body','/Wheel_F(00\\d)?/',1),('hatch','Hatchback Body','/Wheel_B(00\\d)?/',0),('minivan','minivan body','/Wheel_D(00\\d)?/',0),('offroad','Offroad Body','/Wheel_G(00\\d)?/',0),('pickup','Pickup Body','/Wheel_E(00\\d)?/',0),('saloon','Sedan Body','/Wheel_A(00\\d)?/',0),('psport','Sport body','/Wheel_H(00\\d)?/',0),('suv','SUV Body','/Wheel_E(00\\d)?/',0),('wagon','Wagon Body','/Wheel_A(00\\d)?/',0)]:C[n]=pack(b,k,fl,**{'suv':dict(pm='dark'),'offroad':dict(ref=(.2,.27,.04)),'pickup':dict(ref=(.05,.4,.18))}.get(n,{}))
    return C
_configs=configs
def configs(src):
    C=_configs(src);s=.78
    def isl(p):
        V=np.round(p['P'],4);u,inv=np.unique(V,axis=0,return_inverse=True);inv=inv.reshape(-1);F=inv[p['F']];par=np.arange(len(u))
        while True:
            m=np.minimum.reduce([par[F[:,0]],par[F[:,1]],par[F[:,2]]]);q=par.copy()
            for i in range(3):np.minimum.at(q,F[:,i],m)
            q=q[q]
            if (q==par).all():return par[F[:,0]]
            par=q
    def parts():
        out=[]
        for p in G(os.path.join(src,'v/motorbike.glb')).parts():
            p['P']=p['P']*[-s,s,-s];p['N']=p['N']*[-1,1,-1];I=isl(p)
            for i in np.unique(I):
                F=p['F'][I==i];q=p['P'][F].reshape(-1,3);lo,hi=q.min(0),q.max(0);c=(lo+hi)/2;y,z=c[1],c[2]
                ax=.875-(y-.32)*.50 # steering line
                d=lambda a,b:math.hypot(y-a,z-b);w=max(hi[1]-lo[1],hi[2]-lo[2])
                if d(.32,.875)<.05 and w>.2:t='F'
                elif d(.32,-.605)<.06 and w>.2 and abs(c[0])<.02:t='R'
                elif (lo[2]>.36 and lo[1]>.95) or lo[2]>.45 or (z>.55 and abs(z-ax)<.3) or (y>.95 and z>.4) or p['mat'] in('acelerador_0','retrovizor_0','painel_0','farol_0'):t='fork'
                else:t='body'
                k=np.unique(F);r=np.zeros(len(p['P']),int);r[k]=np.arange(len(k));out.append(dict(p,P=p['P'][k],N=p['N'][k],uv=p['uv'][k],c=p['c'][k],F=r[F],tag=t))
        return out
    def m(p):
        if p['tag']=='fork' and not m.fork:return None
        M=p['mat'];t=p['tag']
        if M=='tanque_0':return R_(30,tcode=31,paint=(.7,0,.03),pm='hue',size=512,r=.35)
        if M=='plastico_preto_0':return R_(30,tcode=31,paint=(.65,0,0),pm='hue',size=1024,r=.42)
        if M=='banco_0':return R_(13)
        if M=='luzes_de_tras_0':return R_(30,tcode=32,size=256,r=.2)
        if M=='pneu_0':return R_(22,notex=1)
        if M=='metal_claro_0':
            if t in'FR':return R_(30,col=[.34,.33,.33],r=.28,m=1,notex=1)
            q=p['P'];return R_(17 if t=='body' and np.ptp(q[:,1])<.05 or (t=='body' and q[:,1].mean()>.5 and q[:,2].mean()<0) else 19,notex=1)
        if M=='motor_0':return R_(24,notex=1)
        if M=='farol_0':return R_(4,notex=1)
        if M=='painel_0':return R_(1,notex=1)
        if M=='retrovizor_0':return R_(3,notex=1)
        return R_(14)
    m.fork=False
    def wheels(ps):
        return{'F':dict(p=[p for p in ps if p['tag']=='F'],c=[0,.32,.875],r=.32),'R':dict(p=[p for p in ps if p['tag']=='R'],c=[0,.32,-.605],r=.32)}
    P=[None]
    def pp():P[0]=parts();return P[0]
    def fix(b,R):return b,R
    def extra(b,R):
        m.fork=True;s_=soup([p for p in P[0] if p['tag']=='fork'],cfg,AT[0],0);m.fork=False;s_['P']=s_['P']-np.array([0,.32,.875]);return{'fork':s_}
    cfg=dict(parts=pp,mat=m,wheels=wheels,bike=1,hi=26000,wh=6000,lo=3000,wlo=240,esc=.03,extra=extra);C['alpha']=cfg;return C
