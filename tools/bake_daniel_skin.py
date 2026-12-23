"""Apply Humanoit's original procedural relief tile to the user's Daniel GLB.
Usage: python tools/bake_daniel_skin.py INPUT.glb OUTPUT.glb
Uses only Humanoit's MIT code; no distributed character assets or reference photos.
Preserves original albedo, geometry, rig and animation data, adjusts existing normal/ORM maps.
"""
from pathlib import Path
import sys,struct,json,io,tempfile,subprocess
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
root=Path(__file__).resolve().parent
source,dest=map(Path,sys.argv[1:])
b=source.read_bytes();size=struct.unpack_from('<I',b,12)[0];doc=json.loads(b[20:20+size]);blob=bytearray(b[28+size:])
def image(i):
 v=doc['bufferViews'][doc['images'][i]['bufferView']];return Image.open(io.BytesIO(blob[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB')
if doc.get('extras',{}).get('humanoitMicrorelief'):raise SystemExit('Already baked; use the original GLB.')
normal=image(0);w,h=normal.size
with tempfile.TemporaryDirectory() as tmp:
 raw=Path(tmp)/'skin.rgba'
 js=f"import {{reliefTile}} from {json.dumps((root/'third_party/humanoit/relief-tile.mjs').as_uri())};import {{writeFileSync}} from 'node:fs';writeFileSync({json.dumps(str(raw))},reliefTile(2,512));"
 subprocess.run(['node','--input-type=module','-e',js],check=True)
 tile=np.frombuffer(raw.read_bytes(),dtype=np.uint8).reshape(512,512,4)
# Mask the warm skin patches in Daniel's original textured atlas rather than applying skin pores to clothing.
a=np.asarray(image(1).resize((w,h),Image.Resampling.LANCZOS),dtype=np.float32)/255
r,g,b=a.transpose(2,0,1)
def smooth(x,lo,hi):
 x=np.clip((x-lo)/(hi-lo),0,1);return x*x*(3-2*x)
mask=smooth(r-g,.045,.12)*smooth(r-b,.075,.18)*smooth(r,.20,.37)*(1-smooth(g-b,.16,.30))
mask=gaussian_filter(mask,.85)
# Reoriented tangent normals, preserve the original large surface normals.
t=tile[np.arange(h)[:,None]%512,np.arange(w)[None,:]%512]
slope=(t[:,:,:2].astype('float32')-128)/254
detail=np.concatenate((-slope*mask[...,None]*.62,np.ones((h,w,1),np.float32)),axis=2)
detail/=np.linalg.norm(detail,axis=2,keepdims=True)
base=np.asarray(normal,dtype=np.float32)/127.5-1
base/=np.maximum(1e-6,np.linalg.norm(base,axis=2,keepdims=True))
p=base.copy();p[:,:,2]+=1;q=detail.copy();q[:,:,:2]*=-1
out=p*(np.sum(p*q,axis=2,keepdims=True)/np.maximum(.001,p[:,:,2:3]))-q
out/=np.maximum(1e-6,np.linalg.norm(out,axis=2,keepdims=True))
normal_out=Image.fromarray(np.clip((out*.5+.5)*255+.5,0,255).astype('uint8'))
orm=image(2);mw,mh=orm.size
m=np.asarray(Image.fromarray((mask*255).astype('uint8')).resize((mw,mh),Image.Resampling.BILINEAR),dtype=np.float32)/255
o=np.asarray(orm,dtype=np.float32)/255
c=np.asarray(Image.fromarray(t[:,:,2]).resize((mw,mh)),dtype=np.float32)/255
rough=np.clip(.59+.12*(c-.32),.48,.72)
o[:,:,1]=o[:,:,1]*(1-m*.82)+rough*m*.82
o[:,:,2]*=1-m*.94
orm_out=Image.fromarray((np.clip(o,0,1)*255+.5).astype('uint8'))
def update_view(i,im,fmt,**opts):
 global blob
 vid=doc['images'][i]['bufferView'];v=doc['bufferViews'][vid];offset=v.get('byteOffset',0);old=v['byteLength'];end=offset+old;aligned=(end+3)//4*4
 buff=io.BytesIO();im.save(buff,format=fmt,**opts);data=buff.getvalue()
 padded=data+b'\0'*((-len(data))%4)
 blob=blob[:offset]+padded+blob[aligned:]
 delta=len(padded)-(aligned-offset);v['byteLength']=len(data)
 for k,x in enumerate(doc['bufferViews']):
  if k!=vid and x.get('byteOffset',0)>=aligned:x['byteOffset']=x.get('byteOffset',0)+delta
update_view(0,normal_out,'PNG',optimize=True)
update_view(2,orm_out,'JPEG',quality=91,subsampling=0,optimize=True)
doc.setdefault('extras',{})['humanoitMicrorelief']={'generator':'Humanoit reliefTile(index=2,size=512)','sourceCommit':'7c9c8984a696cb7cc65d9bc0a5bf421b79cc6da4','masked':True}
doc['buffers'][0]['byteLength']=len(blob)
j=json.dumps(doc,separators=(',',':')).encode();j+=b' '*((-len(j))%4);blob+=b'\0'*((-len(blob))%4)
dest.write_bytes(struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(blob))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(blob),0x004e4942)+blob)
print('Skin coverage mean',round(float(mask.mean()),3),'GLB bytes',dest.stat().st_size)
