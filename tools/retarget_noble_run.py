"""Transfer the new Daniel run to the differently proportioned noblewoman.
Usage: python tools/retarget_noble_run.py dist/assets/daniel.glb dist/assets/noblewoman.glb
Geometry and existing idle/walk remain unchanged.
"""
from prepare_noblewoman import read,array,hierarchy
import numpy as np,struct,json,sys
from scipy.spatial.transform import Rotation as R,Slerp
from pathlib import Path
source,target=sys.argv[1:]
s,sb=read(source);d,db=read(target)
dp,dq,dt,world=hierarchy(d);sp,sq,st,sworld=hierarchy(s)
dr=world();sr=sworld()
def ir(a):return R.from_matrix(a[:3,:3]/np.linalg.norm(a[:3,:3],axis=0))
drq=[ir(x) for x in dr];srq=[ir(x) for x in sr]
names={n.get('name','').split(':')[-1]:i for i,n in enumerate(s['nodes'])}
tn={n['name']:i for i,n in enumerate(d['nodes'])}
labels={'Spine02':'Spine','Spine01':'Spine1','Spine':'Spine2','neck':'Neck'}
match={i:names[labels.get(n,n)] for n,i in tn.items() if labels.get(n,n) in names}
assert len(match)>=20
C=R.from_rotvec([0,-np.pi/2,0]);ci=C.inv()
clip=next(a for a in s['animations'] if a['name']=='run')
channels={};pos_channel=None
for c in clip['channels']:
 sm=clip['samplers'][c['sampler']];t=array(s,sb,sm['input']).ravel();v=array(s,sb,sm['output'])
 if c['target']['path']=='rotation':channels[c['target']['node']]=(t,Slerp(t,R.from_quat(v)))
 elif c['target']['path']=='translation' and c['target']['node']==names['Hips']:pos_channel=(t,v)
times=next(iter(channels.values()))[0]
def sole_fn(doc,buf):
 joints=doc['skins'][0]['joints'];ib=array(doc,buf,doc['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
 at=doc['meshes'][0]['primitives'][0]['attributes'];v=array(doc,buf,at['POSITION']);j=array(doc,buf,at['JOINTS_0']).astype(int);w=array(doc,buf,at['WEIGHTS_0']).astype(float);w/=np.maximum(w.sum(axis=1,keepdims=True),1e-9)
 idx=np.where(v[:,1]<v[:,1].min()+.22*np.ptp(v[:,1]))[0];vh=np.c_[v[idx],np.ones(len(idx))];fj=j[idx];fw=w[idx]
 def sole(m):
  mats=m[joints]@ib;xyz=np.einsum('nvij,nj->nvi',mats[fj],vh)
  return np.sum(xyz[:,:,1]*fw,axis=1).min()
 return sole
sole=sole_fn(d,db);ss=sole_fn(s,sb);base=sole(dr);src_base=ss(sr)
hip=tn['Hips'];scale=np.linalg.norm(dr[dp[hip]][:3,1]);tracks={i:[] for i in d['skins'][0]['joints']};hips=[]
for t in times:
 pose=sq.copy()
 for i,(ts,interp) in channels.items():pose[i]=interp(np.clip(t,ts[0],ts[-1]))
 p=st.copy();ts,v=pos_channel;p[names['Hips']]=[np.interp(t,ts,v[:,j]) for j in range(3)]
 actual=sworld(pose,p)
 desired={i:C*ir(actual[k])*srq[k].inv()*ci*drq[i] for i,k in match.items()}
 q=dq.copy();cache={}
 def resolve(i):
  if i in cache:return cache[i]
  parent=resolve(dp[i]) if i in dp else R.identity()
  if i in desired:q[i]=parent.inv()*desired[i]
  cache[i]=parent*q[i];return cache[i]
 for i in range(len(q)):resolve(i)
 pos=dt.copy();pos[hip,1]+=(base-sole(world(q,pos))+max(0,ss(actual)-src_base)*1.6)/scale
 for i in tracks:
  v=q[i].as_quat()
  if tracks[i] and np.dot(tracks[i][-1],v)<0:v=-v
  tracks[i].append(v)
 hips.append(pos[hip])
blob=bytearray(db)
def acc(values,kind):
 a=np.asarray(values,dtype='<f4');blob.extend(b'\0'*((-len(blob))%4));idx=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':a.nbytes});blob.extend(a.tobytes())
 o={'bufferView':idx,'componentType':5126,'count':len(a),'type':kind}
 if kind=='SCALAR':o.update(min=[float(a.min())],max=[float(a.max())])
 d['accessors'].append(o);return len(d['accessors'])-1
t=acc(times,'SCALAR');a={'name':'run','samplers':[],'channels':[]}
def add(i,path,out):
 a['channels'].append({'sampler':len(a['samplers']),'target':{'node':i,'path':path}});a['samplers'].append({'input':t,'output':out,'interpolation':'LINEAR'})
for i,v in tracks.items():add(i,'rotation',acc(v,'VEC4'))
add(hip,'translation',acc(hips,'VEC3'))
d['animations']=[x for x in d['animations'] if x['name']!='run']+[a]
blob.extend(b'\0'*((-len(blob))%4));d['buffers'][0]['byteLength']=len(blob)
raw=json.dumps(d,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
Path(target).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(raw)+len(blob))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print('Noblewoman run:',len(match),'mapped joints,',len(times),'frames')
