"""Offline orthographic preview from the exported GLBs. Not a game screenshot."""
from pathlib import Path
import numpy as np, trimesh as tm, cv2
from PIL import Image, ImageDraw, ImageFont
from generate_phase3 import Model
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'previews'; OUT.mkdir(exist_ok=True)
D=ROOT/'assets/models/phase3'; fonts='/usr/share/fonts/truetype/dejavu/'
def font(n,b=False):return ImageFont.truetype(fonts+('DejaVuSans-Bold.ttf' if b else 'DejaVuSans.ttf'),n)
def load(n):return tm.load(D/(n+'.glb'),force='scene').to_geometry()
def srgb(a):return np.where(a<=.0031308,a*12.92,1.055*np.maximum(a,0)**(1/2.4)-.055)
def render(m,w,h,view=(6,3.6,8)):
    scale=2; W,H=w*scale,h*scale
    canvas=np.zeros((H,W,3),np.uint8);canvas[:]=[25,31,34]
    for y in range(H):canvas[y,:,:]=np.array([25,31,34])+(y/H)*np.array([11,12,10])
    v=np.array(view,float);v/=np.linalg.norm(v);r=np.cross([0,1,0],v);r/=np.linalg.norm(r);u=np.cross(v,r)
    verts=m.vertices;center=(verts.max(0)+verts.min(0))/2;p=(verts-center)@np.stack([r,u,v],axis=1)
    pxy=p[:,:2]; span=np.maximum(pxy.max(0)-pxy.min(0),.01);s=min(W*.80/span[0],H*.76/span[1]);off=(pxy.max(0)+pxy.min(0))/2
    coords=np.c_[(pxy[:,0]-off[0])*s+W/2,-(pxy[:,1]-off[1])*s+H/2]
    # contact shadow under model
    shadow=np.zeros((H,W),np.uint8);ground=np.array([center[0],verts.min(0)[1],center[2]])-center;g=ground@np.stack([r,u,v],axis=1);gc=(int((g[0]-off[0])*s+W/2),int(-(g[1]-off[1])*s+H/2));cv2.ellipse(shadow,gc,(max(8,int(span[0]*s*.34)),max(5,int(span[0]*s*.09))),0,0,360,150,-1);shadow=cv2.GaussianBlur(shadow,(0,0),12);canvas=(canvas*(1-shadow[:,:,None]/255*.55)).astype('uint8')
    faces=m.faces;depth=p[faces,2].mean(1);normal=m.face_normals;light=np.array([-.5,.9,.55]);light/=np.linalg.norm(light);dot=normal@light;back=normal@v<0;dot[back]*=-1
    shade=.42+.65*np.maximum(dot,0);col=np.asarray(m.visual.vertex_colors)[faces,:3].mean(1)/255
    colors=np.rint(np.clip(srgb(col*shade[:,None])*255,0,255)).astype('uint8')
    for i in np.argsort(depth):cv2.fillConvexPoly(canvas,np.rint(coords[faces[i]]).astype('int32'),tuple(map(int,colors[i])),lineType=cv2.LINE_AA)
    return Image.fromarray(canvas).resize((w,h),Image.Resampling.LANCZOS)

def house():
    # A simple context mockup for the facade add-on. Only the facade is the actual GLB.
    m=Model();m.box((0,1.5,-1.65),(6,3,3.3),'b4ba9f');m.box((0,.23,-1.65),(6.05,.45,3.35),'73766d')
    for x in [-1.8,1.8]:
        m.box((x,1.6,.06),(1.15,1.25,.08),'594739');m.box((x,1.6,.11),(.95,1.05,.04),'39474a')
        for k in [-.3,0,.3]:m.box((x+k,1.6,.15),(.025,1.05,.025),'373631')
    m.box((0,1,.055),(.9,2,.11),'71553b')
    for z in [-1,1]:m.box((0,3.40,-1.65+z*.88),(6.6,.13,2.1),'8e5847',rx=z*.46)
    m.box((0,.08,.75),(6,.16,1.5),'a29e91');m.box((0,2.5,.9),(6.2,.08,1.8),'878985',rx=.12)
    for x in [-2.9,2.9]:m.box((x,1.25,1.6),(.12,2.5,.12),'c6c6b7')
    return tm.util.concatenate([m.finish(),load('house_facade')])

items=[('pos_ronda','01 / POS RONDA','Kentongan, atap genteng, bangku kayu'),('scooter','02 / MOTOR','Roda, spion, lampu dan bodi'),('bakso_cart','03 / GEROBAK BAKSO','Rangka etalase, panci dan roda'),('house_facade','04 / FASAD RUMAH','Modul lis, ventilasi dan trim'),('plastic_chair','05 / KURSI PLASTIK','Sandaran berlubang dan armrest'),('banana_tree','06 / POHON PISANG','Daun melengkung dan pelepah'),('fruit_tree','07 / POHON BUAH','Cabang dan tajuk berlapis')]
W,H=1600,1300;img=Image.new('RGB',(W,H),'#121719');d=ImageDraw.Draw(img);d.text((42,31),'RONDA / GANG TERAKHIR',font=font(23,True),fill='#b1c0b5');d.text((42,68),'Phase 3  •  Model asset showcase',font=font(42,True),fill='#f1eee7');d.text((44,126),'Actual exported GLB geometry  /  Offline render  /  Not a game screenshot',font=font(19),fill='#b3b8b6')
for i,(n,t,desc) in enumerate(items):
    x=40+(i%3)*515;y=175+(i//3)*362;ww=492;hh=275
    m=house() if n=='house_facade' else load(n);pic=render(m,ww,hh,view=(6,3.6,8) if n!='scooter' else (8,3.3,5));img.paste(pic,(x,y));d.text((x+7,y+hh+9),t,font=font(21,True),fill='#eee9df');d.text((x+7,y+hh+38),desc,font=font(16),fill='#b5c0b9')
# notes in final row next to tree
x=555;y=930;d.text((x,y),'7 original low-poly GLB models',font=font(29,True),fill='#eee9df');d.text((x,y+48),'Model rumah ditampilkan bersama mockup rumah dasar.',font=font(19),fill='#b5c0b9');d.text((x,y+80),'Warna dan geometri asli; pencahayaan preview terpisah.',font=font(19),fill='#b5c0b9');d.text((x,y+112),'Model belum diverifikasi di runtime Three.js.',font=font(19),fill='#b5c0b9')
img.save(OUT/'RONDA_v0.3_Model_Showcase.jpg',quality=94)
