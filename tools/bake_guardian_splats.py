"""Convert the user's textured Tripo guardian GLB into a procedural 3DGS pilot.
No photogrammetry or trained view-dependent SH; deterministic area sampling."""
from pathlib import Path
import io, json, struct
import numpy as np
from PIL import Image
ROOT = Path(__file__).resolve().parents[1]
raw = (ROOT / 'dist/assets/babylon_winged_lion.glb').read_bytes()
n = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20+n]); binary=memoryview(raw)[28+n:]
def view(i):
    v=doc['bufferViews'][i]; start=v.get('byteOffset',0)
    return binary[start:start+v['byteLength']]
def attr(i):
    a=doc['accessors'][i]; dtype={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']]
    k={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
    return np.frombuffer(view(a['bufferView']), dtype=dtype, count=a['count']*k, offset=a.get('byteOffset',0)).reshape(-1,k)
prim=doc['meshes'][0]['primitives'][0]
p=attr(prim['attributes']['POSITION']); normals=attr(prim['attributes']['NORMAL']); uv=attr(prim['attributes']['TEXCOORD_0'])
tri=attr(prim['indices']).reshape(-1,3)
tp=p[tri].astype(np.float64)
area=np.linalg.norm(np.cross(tp[:,1]-tp[:,0],tp[:,2]-tp[:,0]),axis=1)*.5
rng=np.random.default_rng(1838); count=60000
sel=rng.choice(len(tri),count,p=area/area.sum()); v=tri[sel]
r=np.sqrt(rng.random(count)); t=rng.random(count)
weights=np.stack([1-r,r*(1-t),r*t],axis=1)
def interp(a):return (a[v]*weights[...,None]).sum(axis=1)
xyz=interp(p); norm=interp(normals); norm/=np.maximum(np.linalg.norm(norm,axis=1,keepdims=True),1e-8)
texindex=doc['materials'][prim['material']]['pbrMetallicRoughness']['baseColorTexture']['index']
im=doc['images'][doc['textures'][texindex]['source']]
tex=np.asarray(Image.open(io.BytesIO(view(im['bufferView']))).convert('RGB'),dtype=np.float32)/255
U=interp(uv); xx=np.clip(U[:,0]*(tex.shape[1]-1),0,tex.shape[1]-1); yy=np.clip(U[:,1]*(tex.shape[0]-1),0,tex.shape[0]-1)
x0=xx.astype(int); y0=yy.astype(int); x1=np.minimum(x0+1,tex.shape[1]-1); y1=np.minimum(y0+1,tex.shape[0]-1)
fx=(xx-x0)[:,None]; fy=(yy-y0)[:,None]
color=(tex[y0,x0]*(1-fx)+tex[y0,x1]*fx)*(1-fy)+(tex[y1,x0]*(1-fx)+tex[y1,x1]*fx)*fy
# Mild fixed ambient shading; the splat data does not implement PBR lighting.
light=np.array([-.45,.8,.4]); light/=np.linalg.norm(light)
color=np.clip(color*(.78+.22*np.maximum(norm@light,0))[:,None],0,1)
sigma=np.sqrt(area.sum()/count)*.82
# Quaternion takes local Z to interpolated normal (w,x,y,z PLY convention).
quat=np.stack([1+norm[:,2],-norm[:,1],norm[:,0],np.zeros(count)],axis=1)
bad=np.linalg.norm(quat,axis=1)<1e-7; quat[bad]=[0,1,0,0]
quat/=np.linalg.norm(quat,axis=1,keepdims=True)
# DC SH coefficient maps back to sRGB; opacity and scales use standard 3DGS parameterization.
dc=(color-.5)/.28209479177387814
props=['x','y','z','nx','ny','nz','f_dc_0','f_dc_1','f_dc_2','opacity','scale_0','scale_1','scale_2','rot_0','rot_1','rot_2','rot_3']
data=np.column_stack([xyz,norm,dc,np.full(count,2.2),np.tile(np.log([sigma,sigma,sigma*.20]),(count,1)),quat]).astype('<f4')
assert data.shape==(count,len(props)) and np.isfinite(data).all()
out=ROOT/'dist/assets/splats/guardian.ply'
header='ply\nformat binary_little_endian 1.0\ncomment Procedural surface samples from user Tripo GLB\nelement vertex '+str(count)+'\n'+''.join('property float '+x+'\n' for x in props)+'end_header\n'
out.write_bytes(header.encode('ascii')+data.tobytes())
print(f'{count:,} Gaussian splats, {out.stat().st_size:,} bytes, sigma {sigma:.5f}, surface area {area.sum():.3f}')
