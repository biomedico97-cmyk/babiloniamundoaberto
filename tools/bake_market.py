"""Original weaving texture and garment-only palette variations from the supplied Daniel GLB."""
import struct,json,io
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[1]/'dist/assets'
with (root/'daniel.glb').open('rb') as f:
 f.read(12);n,_=struct.unpack('<II',f.read(8));g=json.loads(f.read(n));n,_=struct.unpack('<II',f.read(8));b=f.read(n)
i=g['textures'][g['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
v=g['bufferViews'][g['images'][i]['bufferView']]
im=Image.open(io.BytesIO(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
a=np.asarray(im,dtype=np.float32)/255;mx=a.max(2);mn=a.min(2);sat=(mx-mn)/(mx+.001)
mask=np.clip((.24-sat)/.13,0,1)*np.clip((mx-.35)/.20,0,1)
for i,c in enumerate([[.76,.51,.36],[.44,.63,.68],[.82,.70,.46],[.55,.64,.43],[.67,.52,.62]]):
 tint=.23+.77*np.array(c);out=a*(1-mask[:,:,None])+a*tint*mask[:,:,None];Image.fromarray(np.uint8(np.clip(out,0,1)*255)).save(root/f'market-garment-{i}.webp',quality=83)
rng=np.random.default_rng(137);y,x=np.mgrid[:256,:256];w=0.9+0.04*np.sin(x*np.pi/2)+0.035*np.sin(y*np.pi/2)+0.025*np.cos((x+y)*np.pi)+rng.normal(0,.022,x.shape)
Image.fromarray(np.uint8(np.clip(w[:,:,None]*np.array([230,217,192]),0,255))).save(root/'market-weave.webp',quality=85)
