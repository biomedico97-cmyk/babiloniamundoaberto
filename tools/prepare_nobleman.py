"""Build the noble NPC from the user's UE5 FBX rest export, original Tripo textures
and existing Daniel idle/walk. The supplied Open A action is effectively static.
Use Blender to export the FBX with animations/morphs disabled and an empty
parent scaled by 180, as in tools/export_nobleman.py."""
from prepare_noblewoman import read,array,hierarchy
from scipy.spatial.transform import Rotation as R,Slerp
import numpy as np,sys,struct,json,io
from pathlib import Path
from PIL import Image
d,b=read(sys.argv[1]); tex,tb=read(sys.argv[2]); s,sb=read(sys.argv[3])
dp,dq,dt,world=hierarchy(d);sp,sq,st,sworld=hierarchy(s);dr=world();sr=sworld()
ir=lambda a:R.from_matrix(a[:3,:3]/np.linalg.norm(a[:3,:3],axis=0))
drq=[ir(x) for x in dr];srq=[ir(x) for x in sr]
dn={n['name']:i for i,n in enumerate(d['nodes'])};sn={n['name'].split(':')[-1]:i for i,n in enumerate(s['nodes'])}
C=R.from_rotvec([0,-np.pi/2,0]);ci=C.inv()
names={'pelvis':'Hips','spine_01':'Spine','spine_03':'Spine1','spine_05':'Spine2','neck_01':'Neck','head':'Head'}
for suf,side in [('l','Left'),('r','Right')]:
 for k,v in [('clavicle','Shoulder'),('upperarm','Arm'),('lowerarm','ForeArm'),('hand','Hand'),('thigh','UpLeg'),('calf','Leg'),('foot','Foot'),('ball','ToeBase')]:names[k+'_'+suf]=side+v
match={dn[k]:sn[v] for k,v in names.items() if k in dn and v in sn}
j=d['skins'][0]['joints'];ib=array(d,b,d['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);at=d['meshes'][0]['primitives'][0]['attributes']
v=array(d,b,at['POSITION']);ji=array(d,b,at['JOINTS_0']).astype(int);w=array(d,b,at['WEIGHTS_0']).astype(float);w/=np.maximum(w.sum(axis=1,keepdims=True),1e-9)
idx=np.where(v[:,1]<.25)[0];vh=np.c_[v[idx],np.ones(len(idx))];fj=ji[idx];fw=w[idx]
def sole(m):return np.sum(np.einsum('nvij,nj->nvi',(m[j]@ib)[fj],vh)[:,:,1]*fw,axis=1).min()
base=sole(dr);hip=dn['pelvis'];print('bind floor',base,'mapping',len(match))
blob=bytearray(b);d['animations']=[]
def view(buf):
 blob.extend(b'\0'*((-len(blob))%4));i=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':len(buf)});blob.extend(buf);return i
def acc(values,kind):
 a=np.asarray(values,dtype='<f4');o={'bufferView':view(a.tobytes()),'componentType':5126,'count':len(a),'type':kind}
 if kind=='SCALAR':o.update(min=[float(a.min())],max=[float(a.max())])
 d['accessors'].append(o);return len(d['accessors'])-1
# The FBX and GLB carry the same original Tripo UV layout/material identifier.
d.pop('extensionsUsed',None);d.pop('extensionsRequired',None)
d['images']=[];d['textures']=tex['textures'];d['samplers']=tex.get('samplers',[]);d['materials']=tex['materials']
for i,im in enumerate(tex['images']):
 bv=tex['bufferViews'][im['bufferView']];im=dict(im);data=tb[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]
 img=Image.open(io.BytesIO(data)).convert('RGB');img.thumbnail((2048,2048) if i==1 else (1024,1024),Image.Resampling.LANCZOS);o=io.BytesIO()
 if i==0:img.save(o,'PNG',optimize=True);im['mimeType']='image/png'
 else:img.save(o,'JPEG',quality=93 if i==1 else 90,subsampling=0,optimize=True);im['mimeType']='image/jpeg'
 im['bufferView']=view(o.getvalue());d['images'].append(im)
# Ignore incidental vertex colors: preserve the original texture's appearance.
for p in d['meshes'][0]['primitives']:
 for k in ['COLOR_0','COLOR_1']:p['attributes'].pop(k,None)
def unit(x):return x/max(np.linalg.norm(x),1e-9)
for clip in s['animations']:
 name=clip['name']
 if name not in ('idle','walk'):continue
 channels={}
 for c in clip['channels']:
  if c['target']['path']!='rotation':continue
  sm=clip['samplers'][c['sampler']];ts=array(s,sb,sm['input']).ravel();vals=array(s,sb,sm['output']);channels[c['target']['node']]=(ts,Slerp(ts,R.from_quat(vals)) if len(ts)>1 else R.from_quat(vals[0]))
 duration=max(ts[-1] for ts,_ in channels.values());times=np.linspace(0,duration,round(duration*30)+1);tracks={i:[] for i in j};hips=[]
 for t in times:
  pose=sq.copy()
  for i,(ts,interp) in channels.items():pose[i]=interp(np.clip(t,ts[0],ts[-1])) if len(ts)>1 else interp
  actual=sworld(pose)
  desired={i:C*ir(actual[k])*srq[k].inv()*ci*drq[i] for i,k in match.items()}
  # UE5 bind is A-pose, Daniel's bind is T-pose. Match the actual arm
  # directions rather than applying the T-to-A lowering twice.
  for suf,side in [('l','Left'),('r','Right')]:
   for part,child,src,srcChild in [('upperarm','lowerarm','Arm','ForeArm'),('lowerarm','hand','ForeArm','Hand')]:
    i=dn[part+'_'+suf];k=dn[child+'_'+suf]
    a=unit(desired[i].apply(drq[i].inv().apply(dr[k,:3,3]-dr[i,:3,3])));g=unit(C.apply(actual[sn[side+srcChild],:3,3]-actual[sn[side+src],:3,3]))
    axis=np.cross(a,g);n=np.linalg.norm(axis)
    if n>1e-8:desired[i]=R.from_rotvec(axis/n*np.arctan2(n,np.dot(a,g)))*desired[i]
  if name=='idle':
   for suf in ['l','r']:
    for part in ['thigh','calf','foot','ball']:
     i=dn[part+'_'+suf];desired[i]=drq[i]
  q=dq.copy();cache={}
  def resolve(i):
   if i in cache:return cache[i]
   parent=resolve(dp[i]) if i in dp else R.identity()
   if i in desired:q[i]=parent.inv()*desired[i]
   cache[i]=parent*q[i];return cache[i]
  for i in range(len(q)):resolve(i)
  pos=dt.copy();mat=world(q,pos);pos[hip]+=np.linalg.solve(mat[dp[hip]][:3,:3],[0,base-sole(mat),0])
  for i in j:
   a=q[i].as_quat()
   if tracks[i] and np.dot(tracks[i][-1],a)<0:a=-a
   tracks[i].append(a)
  hips.append(pos[hip].copy())
 # Smooth final short loop segment; preserve the rest of the source walk.
 tail=max(2,round(len(times)*.08))
 for k in range(tail):
  i=len(times)-tail+k;f=(k+1)/tail;f=f*f*(3-2*f)
  for v in tracks.values():
   v[i]=Slerp([0,1],R.from_quat([v[i],v[0]]))(f).as_quat()
   if np.dot(v[i-1],v[i])<0:v[i]=-v[i]
  hips[i]=(1-f)*hips[i]+f*hips[0]
 t=acc(times,'SCALAR');a={'name':name,'samplers':[],'channels':[]}
 def add(i,path,out):
  a['channels'].append({'sampler':len(a['samplers']),'target':{'node':i,'path':path}});a['samplers'].append({'input':t,'output':out})
 for i,qs in tracks.items():add(i,'rotation',acc(qs,'VEC4'))
 add(hip,'translation',acc(hips,'VEC3'));d['animations'].append(a);print(name,duration,len(times))
blob.extend(b'\0'*((-len(blob))%4));d['buffers'][0]['byteLength']=len(blob);raw=json.dumps(d,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
Path(sys.argv[4]).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(raw)+len(blob))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
