"""Keep the supplied model/skin/idle; retarget the prior movement library.
Usage: python tools/replace_daniel.py new-standing.glb old-daniel.glb output.glb
The new GLB's native +Z rig is normalized and rotated +90° for the game's +X convention.
"""
from prepare_noblewoman import read,array,hierarchy
from scipy.spatial.transform import Rotation as R,Slerp
import numpy as np,json,struct,sys
from pathlib import Path
new,old,out=sys.argv[1:]
d,db=read(new);s,sb=read(old)
dp,dq,dt,world=hierarchy(d);sp,sq,st,sworld=hierarchy(s)
dr,sr=world(),sworld()
def ir(a):return R.from_matrix(a[:3,:3]/np.linalg.norm(a[:3,:3],axis=0))
drq=[ir(x) for x in dr];srq=[ir(x) for x in sr]
dn={n['name']:i for i,n in enumerate(d['nodes'])};sn={n['name']:i for i,n in enumerate(s['nodes'])}
match={i:sn[name] for name,i in dn.items() if name.startswith('mixamorig:') and name in sn}
assert len(match)>=35
hip=dn['mixamorig:Hips'];sh=sn['mixamorig:Hips'];head=dn['mixamorig:Head'];shd=sn['mixamorig:Head']
# Old +X -> new +Z. Root normalization/rotation is applied only after retargeting.
C=R.from_rotvec([0,-np.pi/2,0]);ci=C.inv()
def geometry(doc,buf):
 j=doc['skins'][0]['joints'];ib=array(doc,buf,doc['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
 at=doc['meshes'][0]['primitives'][0]['attributes'];v=array(doc,buf,at['POSITION']);ji=array(doc,buf,at['JOINTS_0']).astype(int);w=array(doc,buf,at['WEIGHTS_0']).astype(float);w/=np.maximum(w.sum(axis=1,keepdims=True),1e-9)
 idx=np.where(v[:,1]<v[:,1].min()+.22*np.ptp(v[:,1]))[0];vh=np.c_[v[idx],np.ones(len(idx))];fj=ji[idx];fw=w[idx]
 def sole(m):
  mats=m[j]@ib;xyz=np.einsum('nvij,nj->nvi',mats[fj],vh)
  return np.sum(xyz[:,:,1]*fw,axis=1).min()
 return sole,np.ptp(v[:,1])
sole,height=geometry(d,db);ss,source_height=geometry(s,sb);base=sole(dr);sbase=ss(sr);ratio=height/source_height
print('rest floors',base,sbase,'height ratio',ratio)
blob=bytearray(db)
def acc(values,kind):
 a=np.asarray(values,dtype='<f4');blob.extend(b'\0'*((-len(blob))%4));idx=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':a.nbytes});blob.extend(a.tobytes())
 o={'bufferView':idx,'componentType':5126,'count':len(a),'type':kind}
 if kind=='SCALAR':o.update(min=[float(a.min())],max=[float(a.max())])
 d['accessors'].append(o);return len(d['accessors'])-1
# Original idle is retained bit-for-bit, including the original keyframes.
d['animations'][0]['name']='idle'
for clip in s['animations']:
 name=clip['name']
 if name not in ('walk','run','jump','swim'):continue
 rot={}; trans={}
 for c in clip['channels']:
  sm=clip['samplers'][c['sampler']];ts=array(s,sb,sm['input']).ravel();v=array(s,sb,sm['output']);i=c['target']['node']
  if c['target']['path']=='rotation':
   if len(ts)>1:rot[i]=(ts,Slerp(ts,R.from_quat(v)))
   else:rot[i]=(ts,R.from_quat(v[0]))
  elif c['target']['path']=='translation':trans[i]=(ts,v)
 duration=max(ts[-1] for ts,_ in rot.values());times=np.linspace(0,duration,max(2,round(duration*40)+1));tracks={i:[] for i in d['skins'][0]['joints']};hips=[]
 for t in times:
  pose=sq.copy();p=st.copy()
  for i,(ts,interp) in rot.items():pose[i]=interp(np.clip(t,ts[0],ts[-1])) if len(ts)>1 else interp
  for i,(ts,v) in trans.items():p[i]=[np.interp(t,ts,v[:,j]) for j in range(3)]
  actual=sworld(pose,p)
  # Fast Run.fbx was authored with bind shoulders along +Y (Blender),
  # but its animation shoulders face +X. The prior retarget incorrectly used
  # one basis for both; resolve the 90-degree rest/animated basis difference.
  correction=R.from_rotvec([0,np.pi/2,0]) if name=='run' else R.identity()
  desired={i:C*ir(actual[k])*srq[k].inv()*ci*correction*drq[i] for i,k in match.items()}
  if name=='run':
   # A long tunic needs a narrower range than the soldier's trousers.
   # Keep the torso/arms as authored but reduce the leg extremes so the skirt
   # does not collapse between crossed thighs in a sprint.
   for side in ('Left','Right'):
    for part,weight in [('UpLeg',.76),('Leg',.80),('Foot',.86),('ToeBase',.86)]:
     i=dn['mixamorig:'+side+part]
     desired[i]=Slerp([0,1],R.concatenate([drq[i],desired[i]]))(weight)
  q=dq.copy();cache={}
  def resolve(i):
   if i in cache:return cache[i]
   parent=resolve(dp[i]) if i in dp else R.identity()
   if i in desired:q[i]=parent.inv()*desired[i]
   cache[i]=parent*q[i];return cache[i]
  for i in range(len(q)):resolve(i)
  pos=dt.copy();m=world(q,pos)
  if name=='swim':
   pos[hip,1]+=base+(actual[shd,1,3]-sbase)*ratio-m[head,1,3]
  else:
   flight=max(0,ss(actual)-sbase)*ratio if name=='run' else 0
   pos[hip,1]+=base-sole(m)+flight
  for i in tracks:
   v=q[i].as_quat()
   if tracks[i] and np.dot(tracks[i][-1],v)<0:v=-v
   tracks[i].append(v)
  hips.append(pos[hip].copy())
 # Source idle, run and swim are looping; walk seam is blended for a short fraction.
 if name in ('walk','run','swim'):
  tail=max(2,round(len(times)*.08))
  for k in range(tail):
   i=len(times)-tail+k;f=(k+1)/tail;f=f*f*(3-2*f)
   for v in tracks.values():
    v[i]=Slerp([0,1],R.from_quat([v[i],v[0]]))(f).as_quat()
    if np.dot(v[i-1],v[i])<0:v[i]=-v[i]
   hips[i]=(1-f)*hips[i]+f*hips[0]
 t=acc(times,'SCALAR');a={'name':name,'samplers':[],'channels':[]}
 def add(i,path,out):
  a['channels'].append({'sampler':len(a['samplers']),'target':{'node':i,'path':path}});a['samplers'].append({'input':t,'output':out,'interpolation':'LINEAR'})
 for i,v in tracks.items():add(i,'rotation',acc(v,'VEC4'))
 add(hip,'translation',acc(hips,'VEC3'));d['animations'].append(a)
 print(name,'frames',len(times),'hip height',np.min(hips,axis=0)[1],np.max(hips,axis=0)[1])
root=d['nodes'][d['scenes'][d.get('scene',0)]['nodes'][0]]
root.pop('matrix',None);root['rotation']=[0,float(np.sqrt(.5)),0,float(np.sqrt(.5))];root['scale']=[1,1,1]
blob.extend(b'\0'*((-len(blob))%4));d['buffers'][0]['byteLength']=len(blob)
raw=json.dumps(d,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
Path(out).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(raw)+len(blob))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print('new model',len(d['skins'][0]['joints']),'skin joints',len(match),'matched')
