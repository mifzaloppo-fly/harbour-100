"""Ground and foliage pictures. Sources: Poly Haven (aerial_grass_rock, gravel_ground_01, rock_face_03, fir_tree_01) and ambientCG (LeafSet, Bark), all CC0.
usage: python3 tools/nature.py SRC_DIR OUT_DIR"""
import sys,numpy as np
from PIL import Image,ImageFilter,ImageDraw
S,O=sys.argv[1:3];N=512
def im(n,s=N):return np.asarray(Image.open(f'{S}/{n}').convert('RGB').resize((s,s),Image.LANCZOS)).astype(np.float32)/255
lum=lambda a:(a@np.array([.3,.59,.11],np.float32))[...,None]
def tone(a,mean,sat=1.,con=1.):
    l=lum(a);a=l+(a-l)*sat;m=a.mean((0,1));return np.clip((a-m)*con*(np.array(mean)/m).mean()+np.array(mean),0,1)
g,gr,rk=im('aerial_grass_rock_diff.jpg'),im('gravel_ground_01_diff.jpg'),im('rock_face_03_diff.jpg')
rng=np.random.default_rng(5)
def blades(base,n,cols,L):
    # short strokes give the turf a direction and a fine grain; wraps at the edges
    from PIL import ImageDraw
    B=Image.fromarray((base*255).astype(np.uint8)).resize((N*2,N*2));d=ImageDraw.Draw(B)
    for _ in range(n):
        x,y=rng.random(2)*N*2;a=rng.normal(-1.57,.7);l=L*(.5+rng.random());c=np.array(cols[rng.integers(len(cols))])*(.6+.6*rng.random());c=tuple(int(min(255,v*255)) for v in c)
        for ox in(-N*2,0,N*2):
            for oy in(-N*2,0,N*2):
                if -40<x+ox<N*2+40 and -40<y+oy<N*2+40:d.line([x+ox,y+oy,x+ox+np.cos(a)*l,y+oy+np.sin(a)*l],fill=c,width=2)
    return np.asarray(B.resize((N,N),Image.LANCZOS)).astype(np.float32)/255
turf=blades(tone(g,[.29,.32,.15],.85,.8),30000,[(.32,.40,.15),(.25,.34,.11),(.42,.44,.2),(.2,.28,.09),(.5,.47,.27)],17)
mud=tone(gr,[.36,.275,.19],.8,1.1)
rock=tone(rk,[.5,.455,.39],.45,1.1)
floor=blades(tone(g,[.30,.225,.14],.75,.8),15000,[(.38,.25,.12),(.3,.19,.1),(.45,.33,.18),(.2,.22,.08)],11)
L=[turf,mud,rock,floor];Image.fromarray((np.concatenate(L)*255).astype(np.uint8)).save(f'{O}/ground.webp',quality=84,method=6)
def nm(h,k):
    dx=(np.roll(h,1,1)-np.roll(h,-1,1))*k;dy=(np.roll(h,1,0)-np.roll(h,-1,0))*k;return np.stack([dx,dy],-1)
out=[]
for i,(d,nn,r) in enumerate([(turf,'aerial_grass_rock_nor_gl.jpg','aerial_grass_rock_rough.jpg'),(mud,'gravel_ground_01_nor_gl.jpg','gravel_ground_01_rough.jpg'),(rock,'rock_face_03_nor_gl.jpg','rock_face_03_rough.jpg'),(floor,'aerial_grass_rock_nor_gl.jpg','aerial_grass_rock_rough.jpg')]):
    n=im(nn)*2-1;h=lum(d)[...,0];xy=n[...,:2]*1.25;xy[...,1]*=-1;xy=xy+nm(h,[1.6,.8,.9,1.8][i]);out.append(np.concatenate([np.clip(xy*.5+.5,0,1),im(r)[...,:1]],-1))
Image.fromarray((np.concatenate(out)*255).astype(np.uint8)).save(f'{O}/groundn.webp',quality=86,method=6)
# leaves: 4x4 cells of 256
A=np.zeros((1024,1024,4),np.float32);lv=np.asarray(Image.open(f'{S}/leaves.webp').convert('RGBA').resize((1024,1024),Image.LANCZOS)).astype(np.float32)/255;fir=np.asarray(Image.open(f'{S}/Fir.png').convert('RGBA')).astype(np.float32)/255
A[:768]=lv[:768]
# broad leaves: gather many small twigs into one leafy branch so the leaves are the right size on a tree
def branch(k,n=15,sc=.44,sat=.72,val=.8):
    cx,cy=k%4,k//4;t=Image.fromarray((lv[cy*256:cy*256+256,cx*256:cx*256+256]*255).astype(np.uint8));o=Image.new('RGBA',(256,256),(0,0,0,0));d=ImageDraw.Draw(o);P=[]
    for i in range(n):
        u=(i+.5)/n;y=236-u*150;s=(-1)**i;x=128+s*(1-abs(u-.45)*1.1)*62*(.35+.65*rng.random());P.append((x,y,s*(1.25-u)*52+rng.normal(0,14)))
    d.line([128,255,128,70],fill=(70,52,38,255),width=4)
    for x,y,a in P:d.line([128,min(250,y+26),x,y],fill=(74,56,40,255),width=2)
    for x,y,a in P+[(128,84,0)]:
        w=int(256*sc*(.85+.3*rng.random()));q=t.resize((w,w),Image.LANCZOS);c=np.asarray(q).astype(np.float32);c[...,:3]*=.68+.5*rng.random();q=Image.fromarray(np.clip(c,0,255).astype(np.uint8));b=Image.new('RGBA',(2*w,2*w),(0,0,0,0));b.paste(q,(w//2,0));b=b.rotate(-a,resample=Image.BICUBIC);o.alpha_composite(b,(max(0,int(x-w)),max(0,int(y-w)))) if x-w>=0 and y-w>=0 else o.alpha_composite(b,(max(0,int(x-w)),max(0,int(y-w))),(max(0,int(w-x)),max(0,int(w-y))))
    r=np.asarray(o).astype(np.float32)/255;l=lum(r[...,:3]);r=np.concatenate([np.clip((l+(r[...,:3]-l)*sat)*val*np.array([1.05,1.,.95]),0,1),r[...,3:]],-1);e=np.minimum(np.minimum(np.arange(256),255-np.arange(256))/3,1.);r[...,3]*=e[None,:];r[...,3]*=np.minimum(np.arange(256)/3,1.)[:,None];A[cy*256:cy*256+256,cx*256:cx*256+256]=r
for k in(0,1,2,3,4,5,6,7,10,11):branch(k)
def cell(src,x0,y0,x1,y1,cx,cy):
    p=Image.fromarray((fir[y0:y1,x0:x1]*255).astype(np.uint8));k=min(244/p.width,250/p.height);p=p.resize((int(p.width*k),int(p.height*k)),Image.LANCZOS);q=np.asarray(p).astype(np.float32)/255;X=cx*256+(256-p.width)//2;Y=cy*256+256-p.height;A[Y:Y+p.height,X:X+p.width]=q
cell(fir,315,408,660,800,0,3);cell(fir,650,460,975,855,1,3)
# grass tuft
t=Image.new('RGBA',(512,512),(0,0,0,0))
from PIL import ImageDraw
d=ImageDraw.Draw(t)
for i in range(120):
    x=256+rng.normal(0,70);h=150+rng.random()*330;b=rng.normal(0,.45);w=3+rng.random()*4;c=np.array([[.36,.44,.16],[.27,.37,.12],[.5,.5,.24],[.2,.3,.09]][rng.integers(4)])*(.7+.5*rng.random());P=[]
    for s in range(9):u=s/8;P.append((x+b*h*.7*u*u,512-h*u,w*(1-u)+.6))
    for a,e in zip(P,P[1:]):d.line([a[0],a[1],e[0],e[1]],fill=tuple(int(min(255,v*255)) for v in c)+(255,),width=max(1,int(a[2])))
A[768:1024,512:768]=np.asarray(t.resize((256,256),Image.LANCZOS)).astype(np.float32)/255
bk=np.asarray(Image.open(f'{S}/bark.webp').convert('RGB').resize((768,256),Image.LANCZOS)).astype(np.float32)/255
A[768:1024,768:896,:3]=np.asarray(Image.fromarray((bk[:,0:128]*255).astype(np.uint8)))/255.;A[768:1024,896:1024,:3]=np.clip((lum(bk[:,512:640])*.62+bk[:,512:640]*.38)*np.array([.86,.74,.64]),0,1);A[768:1024,768:,3]=1
# spread leaf colour into the clear parts so edges stay clean when small
c=A[...,:3]*A[...,3:];w=A[...,3:].copy()
for _ in range(9):
    k=ImageFilter.GaussianBlur(2+_*2);q=np.stack([np.asarray(Image.fromarray(c[...,i]).filter(k)) if 0 else np.asarray(Image.fromarray((np.clip(c[...,i],0,1)*255).astype(np.uint8)).filter(k)).astype(np.float32)/255 for i in range(3)],-1);qw=np.asarray(Image.fromarray((np.clip(w[...,0],0,1)*255).astype(np.uint8)).filter(k)).astype(np.float32)[...,None]/255;m=w<.05;c=np.where(m,q,c);w=np.where(m,qw,w)
col=np.where(w>.004,c/np.maximum(w,.004),np.array([.2,.28,.12]))
Image.fromarray((np.concatenate([np.clip(col,0,1),A[...,3:]],-1)*255).astype(np.uint8),'RGBA').save(f'{O}/leaves.webp',quality=84,alpha_quality=90,exact=True,method=6)
