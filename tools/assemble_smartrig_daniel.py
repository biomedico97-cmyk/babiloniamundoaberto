"""Assemble the user-provided SmartRig character and its exact native walking clip.
Usage: python tools/assemble_smartrig_daniel.py Character_output.glb Animation_Walking_withSkin.glb previous.glb output.glb
Original mesh, skin and UVs retained; textures compressed offline for mobile.
"""
from prepare_noblewoman import read,array,hierarchy
from scipy.spatial.transform import Rotation as R,Slerp
import numpy as np,json,struct,sys,io
from PIL import Image
from pathlib import Path
new,walking,old,out=sys.argv[1:]
d,db=read(new);s,sb=read(old);walk,wb=read(walking)
dp,dq,dt,world=hierarchy(d);sp,sq,st,sworld=hierarchy(s)
dr,sr=world(),sworld()
def ir(a):return R.from_matrix(a[:3,:3]/np.linalg.norm(a[:3,:3],axis=0))
drq=[ir(x) for x in dr];srq=[ir(x) for x in sr]
dn={n['name']:i for i,n in enumerate(d['nodes'])};sn={n['name']:i for i,n in enumerate(s['nodes'])}
match={i:sn[name] for name,i in dn.items() if name.startswith('mixamorig:') and name in sn}
assert len(match)>=30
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
# Repack existing views without changing accessor geometry or inverse binds.
blob=bytearray()
for i,view in enumerate(d['bufferViews']):
 data=db[view.get('byteOffset',0):view.get('byteOffset',0)+view['byteLength']]
 image=next((im for im in d.get('images',[]) if im.get('bufferView')==i),None)
 if image:
  kind=d['images'].index(image);im=Image.open(io.BytesIO(data)).convert('RGB')
  im.thumbnail((2048,2048) if kind==1 else (1024,1024),Image.Resampling.LANCZOS)
  output=io.BytesIO()
  if kind==1:im.save(output,'JPEG',quality=93,subsampling=0,optimize=True);image['mimeType']='image/jpeg'
  else:im.save(output,'PNG',optimize=True);image['mimeType']='image/png'
  data=output.getvalue();print('texture',kind,im.size,len(data))
 blob.extend(b'\0'*((-len(blob))%4));view.update(buffer=0,byteOffset=len(blob),byteLength=len(data));blob.extend(data)
def acc(values,kind):
 a=np.asarray(values,dtype='<f4');blob.extend(b'\0'*((-len(blob))%4));idx=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':a.nbytes});blob.extend(a.tobytes())
 o={'bufferView':idx,'componentType':5126,'count':len(a),'type':kind}
 if kind=='SCALAR':o.update(min=[float(a.min())],max=[float(a.max())])
 d['accessors'].append(o);return len(d['accessors'])-1
# All bone rest transforms match exactly. Preserve native rotations/scale
# and translation; only rebase the vertical hip path to the actual contact plane.
assert len(d['nodes'])==len(walk['nodes'])
for a,b in zip(d['nodes'],walk['nodes']):
 if a['name'].startswith('mixamorig:'):assert a==b,a['name']
native=walk['animations'][0];d['animations']=[];anim={'name':'walk','samplers':[],'channels':[]}
# Native walking channels share a 32 frame time grid.
times=array(walk,wb,native['samplers'][0]['input']).ravel();tracks={}
for c in native['channels']:
 sm=native['samplers'][c['sampler']];i=c['target']['node'];kind=c['target']['path']
 ts=array(walk,wb,sm['input']).ravel();assert np.allclose(ts,times)
 tracks[i,kind]=array(walk,wb,sm['output'])
# Keep the exact authored local rotations; correct floor clearance per frame.
for f in range(len(times)):
 pose=dq.copy();pos=dt.copy()
 for (i,kind),v in tracks.items():
  if kind=='rotation':pose[i]=R.from_quat(v[f])
  elif kind=='translation':pos[i]=v[f]
 pos[hip,1]+=base-sole(world(pose,pos))
 tracks[hip,'translation'][f]=pos[hip]
t=acc(times,'SCALAR')
for (i,kind),v in tracks.items():
 anim['channels'].append({'sampler':len(anim['samplers']),'target':{'node':i,'path':kind}})
 anim['samplers'].append({'input':t,'output':acc(v,'VEC4' if kind=='rotation' else 'VEC3'),'interpolation':'LINEAR'})
d['animations'].append(anim)
print('native walk',len(times),'frames',len(tracks),'channels')
for clip in s['animations']:
 name=clip['name']
 if name not in ('idle','run','jump','swim'):continue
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
  # The prior clip already has the corrected heading and narrowed run stride.
  desired={i:C*ir(actual[k])*srq[k].inv()*ci*drq[i] for i,k in match.items()}
  if name=='idle':
   # Repose the new rig's support legs symmetrically. A modest outward
   # abduction leaves the feet about shoulder-width apart; no crossed legs.
   for side,sign in [('Left',1),('Right',-1)]:
    spread=R.from_rotvec([0,0,sign*.10])
    for part in ('UpLeg','Leg'):
     i=dn['mixamorig:'+side+part];desired[i]=spread*drq[i]
    i=dn['mixamorig:'+side+'Foot'];desired[i]=drq[i]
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
 if name in ('idle','run','swim'):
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
