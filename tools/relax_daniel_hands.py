"""Correct only Daniel's idle wrists and fingers, preserving all other GLB data.
Usage: python tools/relax_daniel_hands.py input.glb output.glb"""
from prepare_noblewoman import read,array,hierarchy
from scipy.spatial.transform import Rotation as R
import numpy as np,json,struct,sys
from pathlib import Path
d,b=read(sys.argv[1]);parents,rest,positions,world=hierarchy(d);bind=world()
names={n['name'].split(':')[-1]:i for i,n in enumerate(d['nodes'])}
clip=next(a for a in d['animations'] if a['name']=='idle')
channels={(c['target']['node'],c['target']['path']):clip['samplers'][c['sampler']] for c in clip['channels']}
times=array(d,b,next(iter(channels.values()))['input']).ravel()
def unit(v):return v/np.linalg.norm(v)
def rot(m):return R.from_matrix(m[:3,:3]/np.linalg.norm(m[:3,:3],axis=0))
def basis(long,palm):
 u=unit(long);v=unit(palm-u*np.dot(palm,u));return np.stack([u,v,np.cross(u,v)],axis=1)
# In the source T-pose, the fingers extend sideways and palms face the ground.
palm=np.array([0.,-1.,0.]);edited={}
for side,sign in [('Left',1),('Right',-1)]:
 hand=names[side+'Hand'];mid=names[side+'HandMiddle1'];fore=names[side+'ForeArm']
 bindBasis=basis(bind[mid,:3,3]-bind[hand,:3,3],palm)
 edited[hand]=[]
 for f in range(len(times)):
  q=rest.copy();p=positions.copy()
  for (i,kind),sm in channels.items():
   values=array(d,b,sm['output'])
   if len(values)!=len(times):raise ValueError('Idle tracks have different time grids')
   if kind=='rotation':q[i]=R.from_quat(values[f])
   elif kind=='translation':p[i]=values[f]
  pose=world(q,p)
  long=unit(unit(pose[hand,:3,3]-pose[fore,:3,3])+np.array([0.,0.,-sign*.14]))
  # Slightly inward-facing palms, thumb toward the front, neutral wrist.
  inward=np.array([.10,0.,sign])
  desired=R.from_matrix(basis(long,inward)@bindBasis.T)*rot(bind[hand])
  local=rot(pose[fore]).inv()*desired
  v=local.as_quat()
  if edited[hand] and np.dot(v,edited[hand][-1])<0:v=-v
  edited[hand].append(v)
 # A light, graduated finger curl (not a clenched fist). Each bone uses its
 # own bind-space flexion axis, so left/right fingers bend toward the palm.
 for digit,angles in [('Index',(12,18,9)),('Middle',(17,23,12)),('Ring',(20,25,14)),('Pinky',(22,27,15)),('Thumb',(5,10,7))]:
  for k,angle in enumerate(angles,1):
   i=names[side+'Hand'+digit+str(k)]
   if k<3:direction=bind[names[side+'Hand'+digit+str(k+1)],:3,3]-bind[i,:3,3]
   else:direction=bind[i,:3,3]-bind[parents[i],:3,3]
   axis=unit(np.cross(unit(direction),palm))
   localAxis=rot(bind[i]).inv().apply(axis)
   q=rest[i]*R.from_rotvec(localAxis*np.deg2rad(angle))
   edited[i]=[q.as_quat()]*len(times)
# Append new data; unchanged geometry, materials and all unrelated tracks are byte identical.
blob=bytearray(b)
for i,values in edited.items():
 sm=channels[i,'rotation'];buf=np.asarray(values,dtype='<f4')
 blob.extend(b'\0'*((-len(blob))%4));idx=len(d['bufferViews']);d['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':buf.nbytes});blob.extend(buf.tobytes())
 ix=len(d['accessors']);d['accessors'].append({'bufferView':idx,'componentType':5126,'count':len(buf),'type':'VEC4'});sm['output']=ix
blob.extend(b'\0'*((-len(blob))%4));d['buffers'][0]['byteLength']=len(blob)
raw=json.dumps(d,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4)
Path(sys.argv[2]).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(raw)+len(blob))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print('Edited idle wrist/finger rotation tracks:',len(edited),'frames:',len(times))
