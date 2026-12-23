"""Run with Blender: blender -b -t 2 --python tools/retarget_swim.py -- Swimming.fbx dist/assets/daniel.glb
Append a retargeted Mixamo clip to existing GLB without changing geometry or textures.
"""
import bpy,sys,json,struct,math
from pathlib import Path
from mathutils import Quaternion,Vector
srcfile,glb=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(Path(srcfile).resolve()))
src=next(x for x in bpy.context.scene.objects if x.type=='ARMATURE')
action=src.animation_data.action
start,end=map(int,action.frame_range);fps=bpy.context.scene.render.fps
data=Path(glb).read_bytes();size=struct.unpack_from('<I',data,12)[0];doc=json.loads(data[20:20+size]);blob=bytearray(data[28+size:])
nodes=doc['nodes'];parents={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
restq=[Quaternion((n.get('rotation',[0,0,0,1])[3],*n.get('rotation',[0,0,0,1])[:3])).normalized() for n in nodes]
restp=[Vector(n.get('translation',[0,0,0])) for n in nodes]
def glob(i,qs,ps,cache):
 if i in cache:return cache[i]
 if i not in parents:r,p=qs[i],ps[i]
 else:
  pr,pp=glob(parents[i],qs,ps,cache);r,p=pr@qs[i],pp+pr@ps[i]
 cache[i]=(r,p);return r,p
rest={};[glob(i,restq,restp,rest) for i in range(len(nodes))]
source={b.name:b for b in src.pose.bones}
matched={i:source[n.get('name','')] for i,n in enumerate(nodes) if n.get('name','') in source}
print("matched names", [nodes[i]["name"] for i in matched]); print("unmatched", [n["name"] for n in nodes if n["name"] not in source]);assert len(matched)>=20,len(matched)
hip=next(i for i,n in enumerate(nodes) if n.get('name','').endswith(':Hips'))
feet=[i for i,n in enumerate(nodes) if n.get('name','').endswith(('ToeBase','Toe_End','Foot'))]
sf=[p for p in src.pose.bones if p.name.endswith(('ToeBase','Toe_End','Foot'))]
# Blender source faces -Y, target faces +X; glTF has Y up.
C=Quaternion((1,0,0),-math.pi/2)@Quaternion((0,0,1),math.pi/2);Ci=C.inverted()
wr=src.matrix_world.to_quaternion()
src_rest={i:wr@b.bone.matrix_local.to_quaternion() for i,b in matched.items()}
rest_floor=min(rest[i][1].y for i in feet)
source_floor=min((src.matrix_world@b.bone.head_local).z for b in sf)
source_height=max((src.matrix_world@b.tail_local).z for b in src.data.bones)-source_floor
assert source_height>.0001
head=next(i for i,n in enumerate(nodes) if n.get('name','').endswith(':Head'))
# Player root is at the existing pool bottom (-.53 m); water is at +.18 m.
# Keep the head joint just above the water; remove forward root travel.
position=doc['accessors'][doc['meshes'][0]['primitives'][0]['attributes']['POSITION']]
mesh_floor=position['min'][1];mesh_height=position['max'][1]-mesh_floor
head_height=mesh_floor+(.71+.025)*mesh_height/1.8
times=[];qtracks={i:[] for i in matched};hiptrack=[]
for frame in range(start,end+1):
 bpy.context.scene.frame_set(frame);times.append((frame-start)/fps)
 wanted={}
 for i,b in matched.items():
  delta=(wr@b.matrix.to_quaternion())@src_rest[i].inverted()
  wanted[i]=(C@delta@Ci@rest[i][0]).normalized()
 def desired(i):
  if i in wanted:return wanted[i]
  return desired(parents[i])@restq[i] if i in parents else restq[i]
 qs=restq.copy()
 for i in matched:
  qs[i]=(desired(parents[i]).inverted()@wanted[i]).normalized() if i in parents else wanted[i]
  q=qs[i];prior=qtracks[i]
  if prior and sum(a*b for a,b in zip(prior[-4:],(q.x,q.y,q.z,q.w)))<0:q.negate()
  prior.extend((q.x,q.y,q.z,q.w))
 posed={};_,hp=glob(head,qs,restp,posed)
 offset=head_height-hp.y
 hiptrack.extend((restp[hip].x,restp[hip].y+offset,restp[hip].z))
# Blend a short tail into the first pose for seamless repetition.
tail=min(7,len(times)-1)
for k in range(tail):
 idx=len(times)-tail+k;w=(k+1)/tail
 for v in qtracks.values():
  a=Quaternion((v[idx*4+3],*v[idx*4:idx*4+3])); b=Quaternion((v[3],*v[:3]))
  q=a.slerp(b,w);v[idx*4:idx*4+4]=(q.x,q.y,q.z,q.w)
 for j in range(3):hiptrack[idx*3+j]=(1-w)*hiptrack[idx*3+j]+w*hiptrack[j]
def acc(values,typ,count):
 while len(blob)%4:blob.append(0)
 p=struct.pack('<'+'f'*len(values),*values);idx=len(doc['bufferViews']);doc['bufferViews'].append({'buffer':0,'byteOffset':len(blob),'byteLength':len(p)});blob.extend(p)
 a={'bufferView':idx,'componentType':5126,'count':count,'type':typ}
 if typ=='SCALAR':a.update(min=[min(values)],max=[max(values)])
 doc['accessors'].append(a);return len(doc['accessors'])-1
t=acc(times,'SCALAR',len(times));anim={'name':'swim','channels':[],'samplers':[]}
def track(i,path,values,typ):
 out=acc(values,typ,len(times));s=len(anim['samplers']);anim['samplers'].append({'input':t,'output':out,'interpolation':'LINEAR'});anim['channels'].append({'sampler':s,'target':{'node':i,'path':path}})
for i,v in qtracks.items():track(i,'rotation',v,'VEC4')
# Source lacks middle/ring/pinky joints. Keep these in Daniel's rest pose.
for i,n in enumerate(nodes):
 if i not in matched and n.get('name','').startswith('mixamorig:'):
  q=restq[i];track(i,'rotation',[q.x,q.y,q.z,q.w]*len(times),'VEC4')
track(hip,'translation',hiptrack,'VEC3')
doc['animations']=[a for a in doc['animations'] if a.get('name')!='swim']+[anim]
doc['buffers'][0]['byteLength']=len(blob)
j=json.dumps(doc,separators=(',',':')).encode();j+=b' '*((-len(j))%4);blob+=b'\0'*((-len(blob))%4)
Path(glb).write_bytes(struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(blob))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(blob),0x004e4942)+blob)
print('Retargeted swim joints',len(matched),'frames',len(times),'duration',times[-1])
