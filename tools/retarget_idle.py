"""Import the user's original Standing Idle GLB motion onto the current Daniel.
Usage: python tools/retarget_idle.py "Standing Idle.glb" dist/assets/daniel.glb
Only animation accessors are added. Existing meshes, textures, and clips are preserved.
"""
from prepare_noblewoman import read,array,hierarchy
from scipy.spatial.transform import Rotation as R,Slerp
import numpy as np,json,struct,sys
from pathlib import Path
source,target=sys.argv[1:]
s,sb=read(source); d,db=read(target)
sp,sq,st,sworld=hierarchy(s); dp,dq,dt,world=hierarchy(d)
# Source root matrix is uniform .01. The common scale cancels in rotation deltas;
# coordinates are deliberately kept in the normalized skeleton's local units.
sr,dr=sworld(),world()
def ir(a):return R.from_matrix(a[:3,:3]/np.linalg.norm(a[:3,:3],axis=0))
srq=[ir(x) for x in sr]; drq=[ir(x) for x in dr]
sn={n['name']:i for i,n in enumerate(s['nodes'])};dn={n['name']:i for i,n in enumerate(d['nodes'])}
match={i:sn[name] for name,i in dn.items() if name.startswith('mixamorig:') and name in sn}
assert len(match)>=35
# Source +Z, Daniel +X. Map the facing direction and skeleton's left/right.
C=R.from_rotvec([0,np.pi/2,0]);ci=C.inv()
clip=s['animations'][0]; rotations={}; translations={}
for c in clip['channels']:
 a=clip['samplers'][c['sampler']];times=array(s,sb,a['input']).ravel();v=array(s,sb,a['output']);i=c['target']['node']
 if c['target']['path']=='rotation':rotations[i]=(times,Slerp(times,R.from_quat(v)))
 elif c['target']['path']=='translation':translations[i]=(times,v)
duration=max(t[-1] for t,_ in rotations.values()); times=np.linspace(0,duration,round(duration*30)+1)
hip=dn['mixamorig:Hips'];sh=sn['mixamorig:Hips'];root_start=translations[sh][1][0];ratio=dt[hip][1]/st[sh][1]
# Compute floor correction on actual skinned vertices, not just ankle pivots.
joints=d['skins'][0]['joints'];ib=array(d,db,d['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
at=d['meshes'][0]['primitives'][0]['attributes'];v=array(d,db,at['POSITION']);j=array(d,db,at['JOINTS_0']).astype(int);w=array(d,db,at['WEIGHTS_0']).astype(float);w/=np.maximum(w.sum(axis=1,keepdims=True),1e-9)
idx=np.where(v[:,1]<v[:,1].min()+.22*np.ptp(v[:,1]))[0];vh=np.c_[v[idx],np.ones(len(idx))];fj=j[idx];fw=w[idx]
def sole(m):
 mats=m[joints]@ib;xyz=np.einsum('nvij,nj->nvi',mats[fj],vh)
 return np.sum(xyz[:,:,1]*fw,axis=1).min()
base=sole(dr);tracks={i:[] for i in joints};hips=[]
for t in times:
 pose=sq.copy();p=st.copy()
 for i,(ts,interp) in rotations.items():pose[i]=interp(np.clip(t,ts[0],ts[-1]))
 for i,(ts,v) in translations.items():p[i]=[np.interp(t,ts,v[:,j]) for j in range(3)]
 actual=sworld(pose,p); desired={i:C*ir(actual[k])*srq[k].inv()*ci*drq[i] for i,k in match.items()}
 q=dq.copy();cache={}
 def resolve(i):
  if i in cache:return cache[i]
  parent=resolve(dp[i]) if i in dp else R.identity()
  if i in desired:q[i]=parent.inv()*desired[i]
  cache[i]=parent*q[i];return cache[i]
 for i in range(len(q)):resolve(i)
 pos=dt.copy();shift=C.apply((p[sh]-root_start)*ratio);pos[hip,[0,2]]+=np.clip(shift[[0,2]],-.018,.018)
 pos[hip,1]+=base-sole(world(q,pos))
 for i in tracks:
  v=q[i].as_quat()
  if tracks[i] and np.dot(tracks[i][-1],v)<0:v=-v
  tracks[i].append(v)
 hips.append(pos[hip].copy())
# Original endpoints match; remove only floating point difference.
for v in tracks.values():v[-1]=v[0] if np.dot(v[-2],v[0])>=0 else -v[0]
hips[-1]=hips[0]
blob=bytearray(db)
def acc(values,kind):
 a=np.asarray(values,dtype='<f4');blob.extend(b'\0'*((-len(blob))%4));idx=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':a.nbytes});blob.extend(a.tobytes())
 o={'bufferView':idx,'componentType':5126,'count':len(a),'type':kind}
 if kind=='SCALAR':o.update(min=[float(a.min())],max=[float(a.max())])
 d['accessors'].append(o);return len(d['accessors'])-1
t=acc(times,'SCALAR');a={'name':'idle','samplers':[],'channels':[]}
def add(i,path,out):
 a['channels'].append({'sampler':len(a['samplers']),'target':{'node':i,'path':path}});a['samplers'].append({'input':t,'output':out,'interpolation':'LINEAR'})
for i,v in tracks.items():add(i,'rotation',acc(v,'VEC4'))
add(hip,'translation',acc(hips,'VEC3'))
d['animations']=[x for x in d['animations'] if x['name']!='idle']+[a]
blob.extend(b'\0'*((-len(blob))%4));d['buffers'][0]['byteLength']=len(blob)
raw=json.dumps(d,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
Path(target).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(raw)+len(blob))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print('Idle:',len(match),'mapped joints,',len(tracks),'target joints,',duration,'seconds',len(times),'samples')
