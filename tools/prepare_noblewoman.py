"""Offline repack and world-space rotation retarget of the user's Superbot GLB.
Usage: python tools/prepare_noblewoman.py input.glb dist/assets/daniel.glb output.glb
Requires numpy, scipy and Pillow. Original file is never modified.
"""
import io,json,struct,sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation as R,Slerp

def read(path):
 b=Path(path).read_bytes();n=struct.unpack_from('<I',b,12)[0]
 return json.loads(b[20:20+n]),b[28+n:]
def array(d,b,i):
 a=d['accessors'][i];v=d['bufferViews'][a['bufferView']]
 typ={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]
 dim={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
 return np.frombuffer(b,dtype=typ,count=a['count']*dim,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,dim).copy()
def hierarchy(d):
 nodes=d['nodes'];parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
 rotations=[R.from_quat(n.get('rotation',[0,0,0,1])) for n in nodes]
 positions=np.array([n.get('translation',[0,0,0]) for n in nodes])
 scales=np.array([n.get('scale',[1,1,1]) for n in nodes])
 def world(q=rotations,p=positions):
  cache={}
  def calc(i):
   if i in cache:return cache[i]
   a=np.eye(4);a[:3,:3]=q[i].as_matrix()@np.diag(scales[i]);a[:3,3]=p[i]
   cache[i]=calc(parents[i])@a if i in parents else a
   return cache[i]
  return np.array([calc(i) for i in range(len(nodes))])
 return parents,rotations,positions,world

def prepare(path,source,output):
 d,b=read(path);s,sb=read(source)
 dp,dq,dt,world=hierarchy(d);sp,sq,st,sworld=hierarchy(s)
 dr=world();sr=sworld();ir=lambda a:R.from_matrix(a[:3,:3]/np.linalg.norm(a[:3,:3],axis=0))
 drq=[ir(x) for x in dr];srq=[ir(x) for x in sr]
 names={n.get('name','').split(':')[-1]:i for i,n in enumerate(s['nodes'])}
 target={n['name']:i for i,n in enumerate(d['nodes'])}
 labels={'Spine02':'Spine','Spine01':'Spine1','Spine':'Spine2','neck':'Neck'}
 match={i:names[labels.get(n,n)] for n,i in target.items() if labels.get(n,n) in names}
 assert len(match)>=20
 # Source +X forward, target +Z forward.
 C=R.from_rotvec([0,-np.pi/2,0]);ci=C.inv()
 clip=next(a for a in s['animations'] if a['name']=='walk')
 channels={}
 for c in clip['channels']:
  if c['target']['path']!='rotation':continue
  sm=clip['samplers'][c['sampler']]
  t=array(s,sb,sm['input']).ravel();v=array(s,sb,sm['output'])
  if len(t)>1:channels[c['target']['node']]=(t,Slerp(t,R.from_quat(v)))
 duration=max(t[-1] for t,_ in channels.values())
 times=np.linspace(0,duration,round(duration*30)+1)
 joints=d['skins'][0]['joints'];ib=array(d,b,d['skins'][0]['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
 at=d['meshes'][0]['primitives'][0]['attributes']
 v=array(d,b,at['POSITION']);j=array(d,b,at['JOINTS_0']).astype(int);w=array(d,b,at['WEIGHTS_0'])
 # Find low skinned vertices, including sole geometry (not merely bone pivots).
 foot=np.where(v[:,1]<.25)[0];vh=np.c_[v[foot],np.ones(len(foot))];fj=j[foot];fw=w[foot]
 def soles(m):
  mats=m[joints]@ib; transformed=np.einsum('nvij,nj->nvi',mats[fj],vh)
  return np.sum(transformed[:,:,1]*fw,axis=1).min()
 base=soles(dr)
 print('bind sole',base,'mapped',len(match),'duration',duration)
 hip=target['Hips'];parent_scale=np.linalg.norm(dr[dp[hip]][:3,1])
 tracks={i:[] for i in joints};hips=[]
 for t in times:
  pose=sq.copy()
  for i,(ts,interp) in channels.items():pose[i]=interp(np.clip(t,ts[0],ts[-1]))
  actual=sworld(pose)
  desired={i:(C*ir(actual[k])*srq[k].inv()*ci*drq[i]) for i,k in match.items()}
  # Subdue the large arm swing and stride from the male clip for a walking dress.
  # Blend in world space toward rest only for lower body (retains arm-lowering).
  for n in ['LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','LeftToeBase','RightToeBase']:
   i=target[n];desired[i]=Slerp([0,1],R.concatenate([drq[i],desired[i]]))(.80)
  q=dq.copy();cache={}
  def resolve(i):
   if i in cache:return cache[i]
   parent=resolve(dp[i]) if i in dp else R.identity()
   if i in desired:q[i]=parent.inv()*desired[i]
   cache[i]=parent*q[i];return cache[i]
  for i in range(len(q)):resolve(i)
  pos=dt.copy();mat=world(q,pos)
  # Correct world-space vertical position while leaving horizontal motion to NPC.
  pos[hip,1]+=(base-soles(mat))/parent_scale
  for i in joints:
   a=q[i].as_quat()
   if tracks[i] and np.dot(tracks[i][-1],a)<0:a=-a
   tracks[i].append(a)
  hips.append(pos[hip].copy())
 print('hip correction metres',np.round((np.array(hips)[:,1]-dt[hip,1])*parent_scale,3).min(),np.round((np.array(hips)[:,1]-dt[hip,1])*parent_scale,3).max())
 # Pack original views and images with appropriate compression; preserve geometry.
 blob=bytearray();old=d['bufferViews'];new=[]
 def append(buf,original=None):
  blob.extend(b'\0'*((-len(blob))%4));view=dict(original or {});view.update(buffer=0,byteOffset=len(blob),byteLength=len(buf));blob.extend(buf);new.append(view);return len(new)-1
 for i,view in enumerate(old):
  data=b[view.get('byteOffset',0):view.get('byteOffset',0)+view['byteLength']]
  image=next((im for im in d['images'] if im.get('bufferView')==i),None)
  if image:
   im=Image.open(io.BytesIO(data)).convert('RGB');kind=d['images'].index(image)
   im.thumbnail((2048,2048) if kind==1 else (1024,1024),Image.Resampling.LANCZOS)
   out=io.BytesIO()
   if kind==2:im.save(out,'PNG',optimize=True);image['mimeType']='image/png'
   else:im.save(out,'JPEG',quality=93 if kind==0 else 88,subsampling=0,optimize=True);image['mimeType']='image/jpeg'
   data=out.getvalue();print('texture',kind,im.size,len(data))
  append(data,view)
 d['bufferViews']=new;d['animations']=[]
 def acc(values,kind):
  a=np.asarray(values,dtype='<f4');idx=append(a.tobytes());o={'bufferView':idx,'componentType':5126,'count':len(a),'type':kind}
  if kind=='SCALAR':o.update(min=[float(a.min())],max=[float(a.max())])
  d['accessors'].append(o);return len(d['accessors'])-1
 def animation(name,t,rot,pos):
  tacc=acc(t,'SCALAR');a={'name':name,'samplers':[],'channels':[]}
  def add(i,path,out):
   a['channels'].append({'sampler':len(a['samplers']),'target':{'node':i,'path':path}});a['samplers'].append({'input':tacc,'output':out,'interpolation':'LINEAR'})
  for i,qs in rot.items():add(i,'rotation',acc(qs,'VEC4'))
  add(hip,'translation',acc(pos,'VEC3'));d['animations'].append(a)
 animation('walk',times,tracks,hips)
 # Relaxed idle from walk midstance: legs return to bind pose and arms lowered.
 # Aim each arm downward, slightly away from body, while preserving hand orientation.
 idle=dq.copy()
 def aim(name,child,direction):
  i=target[name];k=target[child];m=world(idle);current=m[k,:3,3]-m[i,:3,3];current/=np.linalg.norm(current);goal=np.array(direction,dtype=float);goal/=np.linalg.norm(goal)
  cross=np.cross(current,goal);dot=np.clip(np.dot(current,goal),-1,1)
  if np.linalg.norm(cross)>1e-8:
   delta=R.from_rotvec(cross/np.linalg.norm(cross)*np.arccos(dot))
   idle[i]=ir(m[dp[i]]).inv()*delta*ir(m[i])
 for side,sign in [('Left',1),('Right',-1)]:
  aim(side+'Arm',side+'ForeArm',[sign*.18,-1,.04]);aim(side+'ForeArm',side+'Hand',[sign*.10,-1,.14])
 idle_times=np.linspace(0,4,61);idletracks={i:[] for i in joints};idlepos=[]
 for t in idle_times:
  q=idle.copy()
  breath=np.sin(t*np.pi/2)
  q[target['Spine01']]=q[target['Spine01']] * R.from_rotvec([.009*breath,0,0])
  q[target['Head']]=q[target['Head']]*R.from_rotvec([0,.035*breath,.008*breath])
  pos=dt.copy();pos[hip,1]+=(base-soles(world(q,pos)))/parent_scale
  for i in joints:idletracks[i].append(q[i].as_quat())
  idlepos.append(pos[hip])
 animation('idle',idle_times,idletracks,idlepos)
 blob.extend(b'\0'*((-len(blob))%4));d['buffers'][0]['byteLength']=len(blob)
 raw=json.dumps(d,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
 result=struct.pack('<4sII',b'glTF',2,28+len(raw)+len(blob))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(blob),b'BIN\0')+blob
 Path(output).write_bytes(result);print('output bytes',len(result))
if __name__=='__main__':prepare(*sys.argv[1:])
