"""Offline texture-based preview (not a Three.js or gameplay screenshot). Requires Pillow/numpy."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np
ROOT=Path(__file__).resolve().parents[1]; M=ROOT/'assets/materials'; OUT=ROOT/'previews';OUT.mkdir(exist_ok=True)
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
F=lambda n:ImageFont.truetype(font,n); B=lambda n:ImageFont.truetype(bold,n)
# Material swatches: reproduce real basecolor, normal and roughness under moving-light approximation.
ids=[('ENV-001_asphalt_dry','Aspal kering'),('ENV-002_asphalt_damp','Aspal lembap'),('ENV-003_paving','Paving'),('ENV-004_plaster_worn','Semen kusam'),('ENV-005_plaster_damp','Semen lembap'),('ENV-007_roof_terracotta','Genteng'),('ENV-008_wood_aged','Kayu tua'),('ENV-009_wood_painted','Kayu cat terkelupas')]
def read(id,name):return np.asarray(Image.open(M/id/name).convert('RGB'),dtype=np.float32)/255
canvas=Image.new('RGB',(1440,900),(18,21,23));d=ImageDraw.Draw(canvas);d.text((35,23),'RONDA / PBR MATERIAL TEST',font=B(34),fill='#f1eadd');d.text((35,72),'v0.2  •  Actual Pack 1 textures | offline lighting approximation',font=F(19),fill='#a5b6b4')
for i,(id,label) in enumerate(ids):
    x=35+i%4*350;y=118+i//4*376
    base=read(id,'basecolor.webp')**2.2;n=read(id,'normal.png')*2-1;r=read(id,'roughness.png')[...,0]
    yy,xx=np.mgrid[0:512,0:512]/511;L=np.stack([.35-xx,.35-yy,np.ones_like(xx)*.65],axis=-1);L/=np.linalg.norm(L,axis=-1,keepdims=True)
    N=n*np.array([.65,.65,1]);N/=np.linalg.norm(N,axis=-1,keepdims=True)
    nd=np.clip(np.sum(N*L,axis=-1),0,1);H=L+np.array([0,0,1]);H/=np.linalg.norm(H,axis=-1,keepdims=True);spec=np.maximum(np.sum(N*H,axis=-1),0)**(4+70*(1-r));lit=base*(.25+.92*nd[...,None])+spec[...,None]*(1-r[...,None])*.13
    img=Image.fromarray(np.uint8(np.clip(lit,0,1)**(1/2.2)*255)).resize((326,300));canvas.paste(img,(x,y));d.text((x,y+310),label,font=B(20),fill='#f1eadd');d.text((x,y+338),id[:7]+'  /  512 px',font=F(15),fill='#a5b6b4')
canvas.save(OUT/'RONDA_v0.2_Material_Sample.jpg',quality=95)
# A separate illustrative alley geometry, actual maps sampled at metric tiling.
W,H=1200,700; yy,xx=np.mgrid[0:H,0:W]; origin=np.array([0,1.62,-4.]);ray=np.stack([(xx-W/2)/W*1.4,(H/2-yy)/W*1.4-.065,np.ones_like(xx)],-1);ray/=np.linalg.norm(ray,axis=-1,keepdims=True)
D=np.full((H,W),80.,dtype=np.float32); N=np.zeros((H,W,3)); U=np.zeros((H,W,2)); I=np.full((H,W),-1,int); tint=np.ones((H,W,3));
# plane and ray/box intersection; only render preview geometry, no gameplay.
def plane(axis,coord,lo,hi,mat,normal,uvaxes,scale,t=(1,1,1)):
    den=ray[...,axis];dist=(coord-origin[axis])/np.where(abs(den)>1e-8,den,1e-8);p=origin+ray*dist[...,None];valid=(dist>.04)&(dist<D)
    for ax in range(3):
        if ax!=axis:valid &= (p[...,ax]>=lo[ax])&(p[...,ax]<=hi[ax])
    if not np.any(valid):return
    D[valid]=dist[valid];N[valid]=normal;I[valid]=mat;U[valid,0]=p[...,uvaxes[0]][valid]/scale;U[valid,1]=p[...,uvaxes[1]][valid]/scale;tint[valid]=t

def box(lo,hi,mat,scale,t=(1,1,1)):
    for ax in range(3):
        axes=[k for k in range(3) if k!=ax];uv=tuple(axes)
        for side,c in [(-1,lo[ax]),(1,hi[ax])]:
            n=np.zeros(3);n[ax]=side;plane(ax,c,lo,hi,mat,n,uv,scale,t)
plane(1,0,[-100,0,-100],[100,0,100],1,[0,1,0],(0,2),2)
for side in [-1,1]:
    for j in range(5):
        z=0+j*7.6; x1,x2=sorted([side*2.55,side*7.0]); color=(.85,.95,.9) if j%2 else (.96,.91,.8)
        box([x1,0,z],[x2,3.05,z+6.5],4 if j%2==0 else 3,2,color)
        box([x1-.2,3.05,z-.2],[x2+.2,3.22,z+6.7],5,2)
        face=side*2.54; a,b=sorted([face,face-side*.09]);box([a,0,z+2.5],[b,2.15,z+3.6],7 if j%2 else 6,1.4)
        # dark window panel + wooden surround
        box([a,1.2,z+.7],[b,2.3,z+1.8],6,1.4,(.65,.65,.65))
        a,b=sorted([face-side*.095,face-side*.11]);box([a,1.33,z+.82],[b,2.17,z+1.68],8,1,(1,1,1))
# side strips of paving
for s in [-1,1]:
    a,b=sorted([s*2.02,s*2.55]);box([a,0,-20],[b,.055,45],2,1.6)
# actual textures sampled for all surfaces
base=np.zeros((H,W,3));rough=np.ones((H,W));normal=N.copy()
for i,(id,_) in enumerate(ids):
    mask=I==i; u=(U[mask,0]%1*512).astype(int);v=((1-U[mask,1])%1*512).astype(int)
    base[mask]=(read(id,'basecolor.webp')[v,u]**2.2)*tint[mask];rough[mask]=read(id,'roughness.png')[v,u,0]
    nm=read(id,'normal.png')[v,u]*2-1; ns=N[mask]; tangent=np.where(abs(ns[:,0:1])>.5,np.array([0,0,1]),np.array([1,0,0]));bit=np.cross(ns,tangent);nn=ns*nm[:,2:3]+.65*(tangent*nm[:,0:1]+bit*nm[:,1:2]);normal[mask]=nn/np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-6)
base[I==8]=[.07,.055,.037]; rough[I==8]=.6
p=origin+ray*D[...,None]; ambient=np.array([.085,.11,.19]);light=np.broadcast_to(ambient,(H,W,3)).copy();view=-ray;specular=np.zeros((H,W,3));
for loc,cl,power,spot in [(origin+np.array([.2,-.18,.04]),np.array([1.,.83,.63]),20,True),(np.array([-1.5,5,8]),np.array([1,.57,.26]),55,False),(np.array([1.5,5,23]),np.array([.9,.63,.39]),45,False)]:
    delta=loc-p;dist=np.linalg.norm(delta,axis=-1);lv=delta/np.maximum(dist[...,None],.001);nd=np.maximum(np.sum(normal*lv,axis=-1),0);att=power/(dist*dist+2.8);cone=np.clip((ray[...,2]-.86)/.10,0,1)**2 if spot else 1;att=att*cone;light+=nd[...,None]*att[...,None]*cl
    half=lv+view;half/=np.maximum(np.linalg.norm(half,axis=-1,keepdims=True),.0001);spec=np.maximum(np.sum(half*normal,axis=-1),0)**(5+60*(1-rough));specular+=spec[...,None]*(1-rough[...,None])*.08*att[...,None]*cl
c=base*light+specular;fog=1-np.exp(-(.025*D)**2);sky=np.array([.004,.006,.013]);c=c*(1-fog[...,None])+sky*fog[...,None];c[I<0]=sky;c=(c/(1+c))**(1/2.2);vig=np.clip(1-((xx-W/2)/(W*.73))**2-((yy-H/2)/(H*.85))**2,.35,1);c*=vig[...,None]
im=Image.fromarray(np.uint8(np.clip(c,0,1)*255));panel=Image.new('RGB',(W,H+84),(18,21,23));panel.paste(im,(0,0));d=ImageDraw.Draw(panel);d.text((25,H+12),'RONDA / ALLEY MATERIAL STUDY',font=B(25),fill='#f1eadd');d.text((25,H+45),'Offline sample • actual Pack 1 textures • illustrative geometry, not an in-game screenshot',font=F(17),fill='#a5b6b4');panel.save(OUT/'RONDA_v0.2_Alley_Sample.jpg',quality=95)
