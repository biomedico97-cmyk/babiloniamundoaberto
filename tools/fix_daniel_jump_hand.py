"""Keep original jump, correct its right wrist and fingers only.
Usage: python tools/fix_daniel_jump_hand.py input.glb output.glb"""
from prepare_noblewoman import read,array,hierarchy
from scipy.spatial.transform import Rotation as R
import numpy as np,json,struct,sys
from pathlib import Path
d,b=read(sys.argv[1]);parents,rest,positions,world=hierarchy(d);bind=world()
names={n['name'].split(':')[-1]:i for i,n in enumerate(d['nodes'])}
clip=next(a for a in d['animations'] if a['name']=='jump')
channels={(c['target']['node'],c['target']['path']):clip['samplers'][c['sampler']] for c in clip['channels']}
times=array(d,b,next(iter(channels.values()))['input']).ravel()
values={k:array(d,b,sm['output']) for k,sm in channels.items()}
assert all(len(v)==len(times) for v in values.values())
def unit(v):return v/np.linalg.norm(v)
def rot(m):return R.from_matrix(m[:3,:3]/np.linalg.norm(m[:3,:3],axis=0))
palm=np.array([0.,-1.,0.]);edited={}
hand=names['RightHand'];mid=names['RightHandMiddle1'];fore=names['RightForeArm']
edited[hand]=[];before=[];after=[]
for f,t in enumerate(times):
 q=rest.copy();p=positions.copy()
 for (i,k),v in values.items():
  if k=='rotation':q[i]=R.from_quat(v[f])
  elif k=='translation':p[i]=v[f]
 pose=world(q,p)
 long=unit(pose[mid,:3,3]-pose[hand,:3,3]);arm=unit(pose[hand,:3,3]-pose[fore,:3,3])
 axis=np.cross(long,arm);angle=np.arctan2(np.linalg.norm(axis),np.dot(long,arm));deg=np.rad2deg(angle)
 # Smoothly limit wrist flexion to <26 degrees while preserving its original axial twist.
 corrected=deg if deg<=12 else 12+14*np.tanh((deg-12)/14)
 delta=R.from_rotvec(unit(axis)*np.deg2rad(deg-corrected)) if np.linalg.norm(axis)>1e-8 else R.identity()
 local=rot(pose[fore]).inv()*delta*rot(pose[hand]);v=local.as_quat()
 if edited[hand] and np.dot(v,edited[hand][-1])<0:v=-v
 edited[hand].append(v);before.append(deg);after.append(corrected)
# Replace the source's contradictory index and thumb bends with an anatomically
# consistent curl of all five fingers; small coordinated flexion during flight.
for digit,angles in [('Index',(12,18,9)),('Middle',(17,23,12)),('Ring',(20,25,14)),('Pinky',(22,27,15)),('Thumb',(5,10,7))]:
 for k,angle in enumerate(angles,1):
  i=names['RightHand'+digit+str(k)]
  direction=(bind[names['RightHand'+digit+str(k+1)],:3,3]-bind[i,:3,3]) if k<3 else (bind[i,:3,3]-bind[parents[i],:3,3])
  axis=rot(bind[i]).inv().apply(unit(np.cross(unit(direction),palm)))
  edited[i]=[(rest[i]*R.from_rotvec(axis*np.deg2rad(angle+(2 if digit=='Thumb' else 5)*np.sin(np.pi*t/times[-1])**2))).as_quat() for t in times]
blob=bytearray(b)
for i,verts in edited.items():
 sm=channels[i,'rotation'];buf=np.asarray(verts,dtype='<f4')
 blob.extend(b'\0'*((-len(blob))%4));idx=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':buf.nbytes});blob.extend(buf.tobytes())
 ix=len(d['accessors']);d['accessors'].append({'bufferView':idx,'componentType':5126,'count':len(buf),'type':'VEC4'});sm['output']=ix
blob.extend(b'\0'*((-len(blob))%4));d['buffers'][0]['byteLength']=len(blob)
raw=json.dumps(d,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
Path(sys.argv[2]).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(raw)+len(blob))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print('Right wrist and finger tracks:',len(edited),'frames:',len(times),'max wrist bend:',max(before),'->',max(after))
