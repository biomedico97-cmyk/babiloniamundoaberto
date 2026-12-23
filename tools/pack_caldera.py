"""Pack Caldera baked data for Babylon's renderer. Requires Pillow, OpenCV, NumPy.
Run: python tools/pack_caldera.py /path/to/caldera
Source commit fdb4531883a0b3e6bc83e0d16bfedba756676626 (MIT)."""
from pathlib import Path
import sys,cv2,numpy as np
from PIL import Image
root=Path(sys.argv[1]);out=Path('dist/assets/caldera');out.mkdir(exist_ok=True,parents=True)
N=512
def read(p,name):
 a=cv2.imread(str(p/(name+'.png')),cv2.IMREAD_UNCHANGED)
 if a is None: raise ValueError(name)
 if a.ndim==3:a=a[:,:,::-1]
 a=a.astype('float32')/(65535 if a.dtype==np.uint16 else 255)
 return cv2.resize(a,(N,N),interpolation=cv2.INTER_AREA)
def save(name,a,lossless=False):
 Image.fromarray(np.uint8(np.clip(a,0,1)*255+.5)).save(out/name,'WEBP',quality=86,lossless=lossless,method=6)
def normal(n):
 return (n/np.maximum(np.linalg.norm(n,axis=2,keepdims=True),.001)+1)/2
def pack(slug,folder,tint=(1,1,1),color=None):
 p=root/folder
 b=read(p,'BaseColor');n=read(p,'Normal')*2-1;r=read(p,'Roughness');m=read(p,'Metallic');ao=read(p,'AO')
 if color is not None:b=color
 b=b*np.array(tint)*(.86+.14*ao[:,:,None])
 save(slug+'-base.webp',b)
 save(slug+'-normal.webp',normal(n),True)
 save(slug+'-orm.webp',np.stack([ao,r,m],axis=-1),True)
pack('ceramic','draft/04-tile',(0.84,.78,1.28))
pack('cedar','draft/06-cedar',(1.48,1.26,1.08))
pack('brass','draft/07-brass',(.94,.87,.70))
pack('hammer','materials/02-hammer',(.98,1.12,.76))
# Stone keeps the original Babylon masonry colors and joints. Caldera's
# plaster adds subtle roughness and surface normals, without changing the brick pattern.
p=root/'draft/05-plaster';a=Image.open('dist/assets/material-atlas.webp').convert('RGB');w,h=a.size
b=np.asarray(a.crop((w//2+3,3,w-3,h//2-3)).resize((N,N),Image.Resampling.LANCZOS)).astype('float32')/255
pn=read(p,'Normal')*2-1;pr=read(p,'Roughness');ao=read(p,'AO');pl=read(p,'BaseColor').mean(axis=-1)
l=b@np.array([.21,.72,.07]);l=cv2.GaussianBlur(l,(3,3),.7)
dx=(np.roll(l,-1,axis=1)-np.roll(l,1,axis=1))*2.2;dy=(np.roll(l,-1,axis=0)-np.roll(l,1,axis=0))*2.2
n=np.stack([-dx+pn[:,:,0]*.32,dy+pn[:,:,1]*.32,np.ones_like(l)],axis=-1)
b*=np.clip(1+(pl-pl.mean())*.30,.88,1.12)[:,:,None]
save('stone-base.webp',b);save('stone-normal.webp',normal(n),True)
save('stone-orm.webp',np.stack([ao,np.clip(.72+pr*.2,.0,1),np.zeros_like(ao)],axis=-1),True)
print('Created',sum(x.stat().st_size for x in out.glob('*.webp')),'bytes of PBR maps')
