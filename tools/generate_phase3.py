"""Deterministic original low-poly game assets, metres, Y-up, +Z front.
Run: python tools/generate_phase3.py (numpy, trimesh). No Blender required.
"""
from pathlib import Path
import json, math, numpy as np, trimesh as tm
from trimesh.transformations import rotation_matrix
ROOT=Path(__file__).resolve().parents[1]; OUT=ROOT/'assets/models/phase3'; OUT.mkdir(parents=True,exist_ok=True)
PI=math.pi

def rgb(h):
    c=np.array([int(h[i:i+2],16) for i in (0,2,4)])/255
    return np.r_[np.rint(np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)*255).astype('uint8'),255].astype('uint8')
class Model:
    def __init__(self):self.parts=[]
    def add(self,m,c):
        m.visual.vertex_colors=np.tile(rgb(c),(len(m.vertices),1));self.parts.append(m)
    def box(self,p,s,c,rx=0,ry=0,rz=0):
        m=tm.creation.box(s);m.apply_transform(rotation_matrix(ry,[0,1,0])@rotation_matrix(rx,[1,0,0])@rotation_matrix(rz,[0,0,1]));m.apply_translation(p);self.add(m,c)
    def rod(self,a,b,r,c,sections=8,r2=None):
        a,b=np.array(a),np.array(b); v=b-a; L=np.linalg.norm(v)
        if r2 is None:m=tm.creation.cylinder(radius=r,height=L,sections=sections)
        else:
            ang=np.arange(sections)*2*PI/sections
            vs=np.vstack([np.c_[r*np.cos(ang),r*np.sin(ang),np.full(sections,-L/2)],np.c_[r2*np.cos(ang),r2*np.sin(ang),np.full(sections,L/2)],[[0,0,-L/2],[0,0,L/2]]]);fs=[]
            for i in range(sections):
                j=(i+1)%sections;fs.extend([[i,j,j+sections],[i,j+sections,i+sections],[2*sections,j,i],[2*sections+1,i+sections,j+sections]])
            m=tm.Trimesh(vs,fs,process=False)
        m.apply_transform(tm.geometry.align_vectors([0,0,1],v/L));m.apply_translation((a+b)/2);self.add(m,c)
    def ell(self,p,s,c,sub=1):
        m=tm.creation.icosphere(subdivisions=sub,radius=1);m.apply_scale(s);m.apply_translation(p);self.add(m,c)
    def wheel(self,p,r,t,c,axis='x'):
        m=tm.creation.torus(major_radius=r,minor_radius=t,major_sections=20,minor_sections=8)
        if axis=='x':m.apply_transform(rotation_matrix(PI/2,[0,1,0]))
        m.apply_translation(p);self.add(m,c)
    def leaf(self,a,b,width,c):
        a,b=np.array(a,float),np.array(b,float);v=b-a; side=np.cross(v,[0,1,0]);side/=np.linalg.norm(side);verts=[]
        for i in range(9):
            t=i/8;mid=a+t*v+np.array([0,.28*math.sin(PI*t),0]);w=width*math.sin(PI*t)**.65
            verts.extend([mid-side*w/2+[0,-w*.11,0],mid+[0,w*.10,0],mid+side*w/2+[0,-w*.11,0]])
        faces=[]
        for i in range(8):
            for j in range(2):
                k=i*3+j;faces.extend([[k,k+3,k+1],[k+1,k+3,k+4]])
        m=tm.Trimesh(verts,faces,process=False); m.update_faces(m.nondegenerate_faces());self.add(m,c)
        self.rod(a,b,.009,'88924a',5)
    def finish(self):return tm.util.concatenate(self.parts)

def facade():
    # Modular additions only, no windows or doors obscured. Unit width=6, height=3.
    m=Model();m.box((0,2.48,.015),(6,.13,.10),'ada397');m.box((0,.48,.016),(6,.10,.09),'797065')
    for x in [-2.92,2.92]:
        m.box((x,1.48,.045),(.12,2.32,.12),'c8bdb0');m.box((x,.55,.07),(.17,.14,.15),'7a7066')
    # High vent band: above existing glazing (upper edge 2.225m).
    for x in [-1.8,1.8]:
        for i in range(5):
            xx=x+(i-2)*.12;m.box((xx,2.65,.014),(.09,.10,.035),'403d36')
        m.box((x,2.75,.032),(.68,.045,.07),'a79a87')
    # roofline gutter (front wall, not outer veranda)
    m.box((0,2.91,.025),(6,.075,.11),'77746c')
    return m

def pos():
    m=Model(); wood='735139'; trim='a2835c'; dark='4e3627'
    # Same elevated 4.4x2.7 platform and roof envelope as v0.2.
    for i in range(21):m.box((-2.1+i*.21,.55,0),(.205,.12,2.7),['8b6947','96744f','806142'][i%3])
    for x in [-2.1,2.1]:
        for z in [-1.25,1.25]:
            m.box((x,1.35,z),(.15,2.7,.15),wood);m.box((x,.19,z),(.24,.38,.24),'77736b')
            m.rod((x,2.12,z),(x*.77,2.57,z),.045,trim,4)
    for i in range(16):m.box((-2.08+i*.277,1.1,-1.3),(.269,1,.065),[wood,trim,'98754f'][i%3])
    for i in range(10):m.box((-2.2,1.1,-1.17+i*.26),(.065,1,.252),[trim,wood][i%2])
    for z in [-1.3,1.3]:m.box((0,2.68,z),(4.5,.16,.14),dark)
    for z in [-1,1]:
        for row in range(6):
            zz=z*(.12+row*.29);yy=3.42-abs(zz)*.48
            m.box((0,yy,zz),(5,.065,.32),'805044',rx=z*.45)
            for i in range(15):m.box((-2.33+i*.333,yy+.039,zz),(.055,.035,.32),'a36750',rx=z*.45)
    m.rod((-2.5,3.46,0),(2.5,3.46,0),.08,'935b48',8)
    m.box((0,.79,-.93),(3.7,.10,.38),trim)
    for x in [-1.55,1.55]:m.box((x,.68,-.93),(.11,.27,.30),dark)
    m.rod((2.1,1.37,1.42),(2.1,2.12,1.42),.12,'895a36',12);m.box((2.1,1.75,1.54),(.035,.5,.04),'1c1712')
    m.rod((-.8,.61,.2),(-.8,.91,.2),.08,'a94436',12);m.rod((-.8,.91,.2),(-.8,.95,.2),.065,'333330',10)
    m.rod((-.5,.61,.3),(-.5,.71,.3),.04,'777b76',10)
    return m

def scooter():
    m=Model();rub='252525';metal='85898b';body='546c78';black='383739'
    for z in [-.62,.62]:
        m.wheel((0,.32,z),.255,.065,rub)
        m.rod((-.085,.32,z),(.085,.32,z),.10,metal,12)
        for i in range(6):
            a=i*PI/3;m.rod((0,.32,z),(0,.32+.23*math.cos(a),z+.23*math.sin(a)),.013,metal,5)
    m.ell((0,.60,-.32),(.20,.24,.47),body,2);m.ell((0,.69,.43),(.18,.30,.20),body,2)
    m.box((0,.42,.03),(.30,.08,.52),black);m.ell((0,.83,-.18),(.18,.075,.41),black,2)
    for x in [-.10,.10]:m.rod((x,.32,.62),(x,.93,.39),.028,metal,8)
    m.rod((0,.84,.39),(0,1.10,.49),.038,metal);m.rod((-.34,1.10,.49),(.34,1.10,.49),.027,black)
    for x in [-.32,.32]:
        m.rod((x,1.10,.49),(x,1.26,.52),.013,metal);m.ell((x,1.27,.52),(.085,.035,.035),'727f82')
    m.ell((0,.98,.57),(.13,.09,.04),'d4d9d6');m.ell((0,.68,-.74),(.12,.055,.04),'9f2e25')
    m.ell((.14,.36,-.27),(.055,.055,.35),'777774');m.box((0,.54,-.79),(.20,.09,.025),'2b2a29')
    return m

def chair():
    m=Model();c='9c3934';dark='71302e'
    m.box((0,.44,0),(.46,.055,.44),c);m.box((0,.78,-.22),(.44,.10,.055),c,rx=-.1)
    for x in [-.20,.20]:
        for z in [-.19,.19]:m.rod((x*1.14,.015,z*1.08),(x,.45,z),.023,dark,6)
        m.rod((x,.43,-.20),(x,.85,-.23),.025,c,6);m.rod((x,.64,-.20),(x,.62,.18),.022,c,6);m.rod((x,.45,.17),(x,.62,.18),.022,c,6)
    for x in [-.135,-.045,.045,.135]:m.box((x,.67,-.22),(.045,.30,.038),c,rx=-.1)
    return m

def cart():
    m=Model();c='315c75';trim='a18a5d';steel='a2a7a5'
    m.box((0,.75,0),(1.4,.7,.7),c)
    for x in [-.64,.64]:
        for z in [-.31,.31]:m.box((x,1.37,z),(.045,.6,.045),trim)
    for y in [1.10,1.63]:m.box((0,y,0),(1.42,.055,.72),trim)
    # Open framed display; translucent glass deferred rather than opaque placeholder.
    for x in [-.41,-.14,.13,.40]:m.ell((x,1.23,.05),(.09,.06,.09),'d3bb88')
    m.rod((.4,1.64,0),(.4,1.96,0),.20,steel,16);m.rod((.4,1.96,0),(.4,2.0,0),.21,'777d7c',16)
    for z in [-.40,.40]:
        m.wheel((-.2,.35,z),.31,.045,'222222',axis='z');m.rod((-.2,.35,z-.045),(-.2,.35,z+.045),.065,steel,10)
        for i in range(8):
            a=i*PI/4;m.rod((-.2,.35,z),(-.2+.29*math.cos(a),.35+.29*math.sin(a),z),.01,steel,5)
    for z in [-.30,.30]:m.box((1.2,.75,z),(1.2,.05,.05),trim)
    m.box((.61,.18,0),(.075,.35,.075),trim)
    return m

def banana():
    m=Model();m.rod((0,0,0),(.05,2.65,0),.16,'7c8247',10,r2=.09)
    for i in range(8):
        y=.30+i*.28;m.rod((.02,y,0),(.02,y+.045,0),.14-i*.006,'555d35',10)
    for i in range(8):
        a=i*2*PI/8;L=1.45+(i%3)*.19;m.leaf((.05,2.59,0),(.05+L*math.cos(a),2.37+(i%2)*.45,L*math.sin(a)),.48,['4b7237','587b3b','385c2f'][i%3])
    m.leaf((.05,2.58,0),(.23,3.31,.12),.26,'718c48')
    return m

def fruit():
    m=Model();m.rod((0,0,0),(0,3.4,0),.22,'66513d',10,r2=.11)
    rng=np.random.default_rng(31)
    for i in range(6):
        a=i*PI/3;tip=(math.cos(a)*1.15,3.55+(i%2)*.45,math.sin(a)*1.15);m.rod((0,2.3+(i%3)*.23,0),tip,.10,'705a43',7,r2=.045)
        for j in range(3):
            p=np.array(tip)+rng.uniform(-.55,.55,3);m.ell(p,(.85,.63,.82),['3a5a2a','496932','2c4725'][(i+j)%3],1)
    m.ell((0,4.2,0),(1.05,.80,1.0),'4c6935',1)
    return m

MODELS={'house_facade':facade,'pos_ronda':pos,'scooter':scooter,'plastic_chair':chair,'bakso_cart':cart,'banana_tree':banana,'fruit_tree':fruit}
def generate():
    manifest={}
    for name,fn in MODELS.items():
        m=fn().finish();m.update_faces(m.nondegenerate_faces());m.remove_unreferenced_vertices();path=OUT/f'{name}.glb';path.write_bytes(tm.exchange.gltf.export_glb(tm.Scene(m),include_normals=True));manifest[name]={'file':path.relative_to(ROOT).as_posix(),'triangles':len(m.faces),'bounds_m':np.round(m.bounds,3).tolist(),'bytes':path.stat().st_size}
    (OUT/'manifest.json').write_text(json.dumps(manifest,indent=2));print(json.dumps(manifest,indent=2))
if __name__=='__main__':generate()
