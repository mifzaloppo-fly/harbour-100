"""Composes the car radio's original songs from scratch (no samples, no recordings) and writes docs/play/music/*.m4a"""
import numpy as np,subprocess,os,sys
from scipy.signal import butter,sosfilt,fftconvolve
SR=44100;OUT='docs/play/music';os.makedirs(OUT,exist_ok=True)
f=lambda m:440*2**((m-69)/12)
def filt(x,fc,k='low',o=2):return sosfilt(butter(o,np.clip(np.array(fc)/(SR/2),1e-4,.98),k,output='sos'),x,axis=0)
def saw(fr,n,ph=0,vib=0):
    t=np.arange(n)/SR;dt=fr/SR;p=(ph+fr*t+(vib*np.sin(2*np.pi*5.2*t)*np.clip(t*2-.4,0,1) if vib else 0))%1;y=2*p-1
    a=p<dt;u=p[a]/dt;y[a]-=u+u-u*u-1;b=p>1-dt;u=(p[b]-1)/dt;y[b]-=u*u+u+u+1;return y
def env(n,a,d,s,r,g):
    e=np.ones(n)*s;A=max(1,int(a*SR));D=max(1,int(d*SR));e[:min(A,n)]=np.linspace(0,1,A)[:n];m=min(n,A+D)
    if m>A:e[A:m]=np.linspace(1,s,D)[:m-A]
    G=int(g*SR)
    if G<n:e[G:]=e[min(G,n-1)]*np.exp(-np.arange(n-G)/(r*SR/4))
    return e
class Song:
    def __init__(s,bpm,bars,seed):s.b=60/bpm;s.bars=bars;s.N=int((bars*4*s.b+3)*SR);s.t={};s.r=np.random.default_rng(seed);s.k=[]
    def add(s,name,at,x,g=1,pan=0):
        T=s.t.setdefault(name,np.zeros((s.N,2)));i=int(at*s.b*SR);x=x[:max(0,s.N-i)]
        if x.ndim==1:x=np.stack([x*np.cos((pan+1)*np.pi/4),x*np.sin((pan+1)*np.pi/4)],1)*1.3
        T[i:i+len(x)]+=x*g
    def kick(s,at,g=1):
        n=int(.42*SR);t=np.arange(n)/SR;x=np.sin(2*np.pi*(47*t+ (150/28)*(1-np.exp(-28*t))))*np.exp(-t*8.5)+.25*s.r.normal(size=n)*np.exp(-t*380);s.add('kick',at,np.tanh(x*1.7),g*.9);s.k.append(at)
    def snare(s,at,g=1,gate=.2):
        n=int(.55*SR);t=np.arange(n)/SR;nz=filt(s.r.normal(size=(n,2)),[700,9000],'band');e=np.exp(-t*16)+.5*(t<gate)*np.exp(-t*3.5);x=nz*e[:,None]*.75+(np.sin(2*np.pi*(185*t+4*(1-np.exp(-30*t))))*np.exp(-t*20))[:,None]*.6;s.add('snare',at,x,g*.62)
    def hat(s,at,g=1,op=False):
        n=int((.3 if op else .06)*SR);t=np.arange(n)/SR;s.add('hat',at,filt(s.r.normal(size=n),8500,'high')*np.exp(-t*(13 if op else 75)),g*.2,s.r.uniform(-.35,.35))
    def tom(s,at,p,g=1):
        n=int(.4*SR);t=np.arange(n)/SR;s.add('tom',at,np.sin(2*np.pi*(f(p)*t+2.2*(1-np.exp(-18*t))))*np.exp(-t*8),g*.6,(p-45)/22)
    def bass(s,at,m,l,g=1,br=900):
        n=int((l*s.b+.08)*SR);x=saw(f(m),n)*.6+saw(f(m)*1.005,n,.3)*.4+np.sin(2*np.pi*f(m-12 if m>40 else m)*np.arange(n)/SR)*.7;t=np.arange(n)/SR;lo=filt(x,br*.35);hi=filt(x,br*2.2);w=np.exp(-t*9);s.add('bass',at,np.tanh((lo*(1-w)+hi*w)*1.1)*env(n,.004,.1,.75,.05,l*s.b*.88),g*.42)
    def pad(s,at,ch,l,g=1,fc=1500):
        n=int((l*s.b+1.2)*SR);L=np.zeros((n,2))
        for m in ch:
            for d,p in((-.09,-.8),(-.04,.5),(.05,-.4),(.1,.85)):
                y=saw(f(m+d),n,s.r.random());L[:,0]+=y*(1-p)/2;L[:,1]+=y*(1+p)/2
        s.add('pad',at,filt(L,fc)*env(n,.45,.4,.85,1.1,l*s.b)[:,None],g*.055)
    def pluck(s,at,m,l=.25,g=1,pan=0,fc=3200):
        n=int(.7*SR);t=np.arange(n)/SR;x=saw(f(m),n)+saw(f(m)*1.004,n,.4);w=np.exp(-t*13);s.add('arp',at,(filt(x,fc)*w+filt(x,fc*.28)*(1-w))*np.exp(-t*5.5),g*.16,pan)
    def lead(s,at,m,l,g=1,kind='saw'):
        n=int((l*s.b+.35)*SR);t=np.arange(n)/SR
        if kind=='bell':x=np.sin(2*np.pi*f(m)*t+2.4*np.exp(-t*5)*np.sin(2*np.pi*f(m)*2*t))*np.exp(-t*2.1)*1.4;e=env(n,.004,.1,1,.4,l*s.b)
        elif kind=='keys':x=(np.sin(2*np.pi*f(m)*t)+.5*np.sin(4*np.pi*f(m)*t)*np.exp(-t*3)+.22*np.sin(6*np.pi*f(m)*t)*np.exp(-t*5))*np.exp(-t*1.5)*1.3;e=env(n,.006,.1,1,.35,l*s.b)
        else:x=filt(saw(f(m),n,0,.55)+saw(f(m)*1.006,n,.5,.55)+.4*saw(f(m)/2,n),2600)*.55;e=env(n,.03,.2,.8,.22,l*s.b)
        s.add('lead',at,x*e,g*.2)
    def mix(s,name,title,w):
        ir=np.random.default_rng(1).normal(size=(int(2.6*SR),2))*np.exp(-np.arange(int(2.6*SR))/SR*2.6)[:,None];ir=filt(filt(ir,300,'high'),6500);ir/=np.sqrt((ir**2).sum(0))
        sc=np.ones(s.N);n=int(.34*SR);c=1-.62*np.exp(-np.linspace(0,5,n))
        for a in s.k:
            i=int(a*s.b*SR);sc[i:i+n]=np.minimum(sc[i:i+n],c[:max(0,min(n,s.N-i))])
        M=np.zeros((s.N,2));send=np.zeros((s.N,2));R={'pad':.5,'arp':.35,'lead':.42,'snare':.22,'tom':.3,'hat':.05}
        for k,T in s.t.items():
            if k in('pad','bass','arp'):T=T*sc[:,None]
            if k in('arp','lead'):
                d=int(.75*s.b*SR);E=T.copy()
                for i,q in enumerate((.34,.16,.07),1):E[d*i:]+=T[:-d*i][:,::-1 if i%2 else 1]*q
                T=E
            M+=T;send+=T*R.get(k,0)
        M+=np.stack([fftconvolve(send[:,c],ir[:,c])[:s.N] for c in(0,1)],1)*.62;M=filt(M,32,'high');M=np.tanh(M/np.percentile(np.abs(M),99.6)*.95)*.86;e=int(2.8*SR);M[-e:]*=np.linspace(1,0,e)[:,None]**1.5
        M/=max(1e-6,np.abs(M).max())/.92;raw=(M*32767).astype('<i2').tobytes();p=subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(SR),'-ac','2','-i','-','-c:a','aac','-b:a','112k','-movflags','+faststart','-metadata',f'title={title}','-metadata','artist=Harbour FM',f'{OUT}/{name}.m4a'],input=raw);assert p.returncode==0
        rms=20*np.log10(np.sqrt((M**2).mean()));print(name,round(s.N/SR),'s rms',round(rms,1),'dB',os.path.getsize(f'{OUT}/{name}.m4a')//1024,'KB')
MIN=[0,2,3,5,7,8,10];MAJ=[0,2,4,5,7,9,11]
def make(name,title,bpm,key,scale,prog,motif,style,seed,lead='saw',bars=40):
    s=Song(bpm,bars,seed);deg=lambda d,o=0:key+12*(d//7+o)+scale[d%7];r=s.r
    # bars 0-3 intro, 4-11 verse, 12-19 chorus, 20-23 break, 24-35 chorus, 36-39 outro
    for b in range(bars):
        c=prog[b%len(prog)];ch=[deg(c),deg(c+2),deg(c+4),deg(c+6) if style in('chill','sad','house') else deg(c+7)];x=b*4;intro=b<4;verse=4<=b<12;ch_=12<=b<20 or 24<=b<36;brk=20<=b<24;out=b>=36;full=ch_;dr=verse or ch_
        s.pad(x,[m+12 if m<key+4 else m for m in ch],4,1 if not verse else .7,2100 if ch_ else 1100 if not intro else 700+b*150)
        root=deg(c,-2);root+=12 if root<30 else 0
        if style in('outrun','drive'):
            if not intro and not brk:
                for i in range(8):s.bass(x+i*.5,root+(12 if i%2 and style=='outrun' else 0),.5,.95 if i%2 else 1.1,1100 if ch_ else 750)
            elif brk:s.bass(x,root,3.8,.8,400)
            if dr:
                for i in range(4):s.kick(x+i) if style=='drive' or i%2==0 else None
                if style=='outrun' and b%2:s.kick(x+2.5,.8)
                s.snare(x+1);s.snare(x+3)
                for i in range(16 if ch_ else 8):s.hat(x+i*(.25 if ch_ else .5),.9 if i%2==0 else .55,ch_ and i%8==6)
        elif style=='house':
            if not intro and not brk:
                for i in(.5,1.5,2.5,3.25,3.5):s.bass(x+i,root+(12 if i==3.25 else 0),.4,1.1,1000)
            if dr or b>=2 and intro:
                for i in range(4):s.kick(x+i)
            if dr:
                s.snare(x+1,.7,.08);s.snare(x+3,.7,.08)
                for i in range(4):s.hat(x+i+.5,1.1,True)
                for i in range(16):s.hat(x+i*.25,.4)
        else:
            if not intro:s.bass(x,root,1.4,1,600);s.bass(x+2.5,root+(7 if b%4==3 else 0),1.3,.8,600)
            if dr:
                s.kick(x);s.kick(x+2.5,.8);s.snare(x+2 if style=='sad' else x+1,.8,.12)
                if style!='sad':s.snare(x+3,.8,.12)
                for i in range(8):s.hat(x+i*.5+(.06 if i%2 else 0),.8 if i%2==0 else .5)
        if dr and b%8==3+4*(b%16>8):
            for i,p in enumerate((52,52,48,45)):s.tom(x+3+i*.25,p,.8)
        # arpeggio
        if verse or ch_ or brk or b>=2 and intro or out:
            P=[0,1,2,3,2,1,2,3] if style!='house' else [0,2,3,1,3,2,1,3]
            for i in range(16 if style in('outrun','drive') else 8):
                q=P[i%8];s.pluck(x+i*(4/(16 if style in('outrun','drive') else 8)),ch[q]+12+(12 if ch_ and i%16>=8 and style!='sad' else 0),.25,(.75 if i%4 else 1)*(.65 if intro or out else .9),(-.6,.6)[i%2],3400 if ch_ else 2000)
        # melody: a phrase answered by a variation, anchored to the harmony
        if ch_ or (verse and b%2==0 and style in('sad','chill')) or brk or (style=='sad' and intro and b>1):
            ph=motif[(b%4)];o=1 if lead!='saw' else 1
            for at,d,l in ph:
                n=deg(c+d,o) if at%1==0 else deg(c+d,o);n=n-12 if n>key+31 else n
                s.lead(x+at,n,l,1 if ch_ else .75,lead)
                if ch_ and b>=28 and lead=='saw':s.lead(x+at,n-12+(12 if n<60 else 0)-0,l,.35,'bell')
    s.mix(name,title,None)
M1=[[(0,4,1.5),(1.5,2,.5),(2,3,1),(3,2,1)],[(0,1,2.5),(2.5,2,.5),(3,4,1)],[(0,4,1.5),(1.5,5,.5),(2,4,1),(3,2,1)],[(0,0,3),(3,1,1)]]
M2=[[(0,2,1),(1,4,1),(2,4,.5),(2.5,3,.5),(3,2,1)],[(0,2,1.5),(1.5,1,.5),(2,0,2)],[(0,2,1),(1,4,1),(2,7,1),(3,6,1)],[(0,4,3.5)]]
M3=[[(0,0,.5),(.75,2,.5),(1.5,4,1),(3,2,.5),(3.5,4,.5)],[(0,2,.5),(.75,1,.5),(1.5,0,2)],[(0,0,.5),(.75,2,.5),(1.5,4,1),(3,7,1)],[(0,6,1),(1,4,1),(2,2,2)]]
M4=[[(0,4,2),(2,2,1),(3,1,1)],[(0,2,3),(3,1,1)],[(0,4,2),(2,7,1),(3,6,1)],[(0,4,1),(1,2,3)]]
T=[('neon-harbour','Neon Harbour',104,45,MIN,[0,5,2,6],M1,'outrun',1),('casino-lights','Casino Lights',120,50,MIN,[0,3,5,4],M3,'house',2,'bell'),('tunnel-run','Tunnel Run',132,40,MIN,[0,0,5,6],M3,'drive',3),('salt-and-sunset','Salt and Sunset',92,48,MAJ,[0,4,5,3],M2,'chill',4,'keys'),('corniche-nights','Corniche Nights',112,47,MIN,[0,6,5,6],M4,'outrun',5),('hundred-horses','Hundred Horses',126,43,MIN,[5,6,0,0],M1,'drive',6),('ember-road','Ember Road',78,45,MIN,[0,5,3,4],M4,'sad',7,'keys',32),('grey-morning','Grey Morning Drive',84,50,MIN,[0,2,5,6],M2,'sad',8,'bell',36)]
for a in T:
    if len(sys.argv)<2 or a[0] in sys.argv[1:]:make(*a)
