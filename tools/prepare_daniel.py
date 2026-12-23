"""Pack a decoded Tripo rig and matching motion clips into a lighter GLB.
The original Meshopt views are decoded offline with the official meshoptimizer
decoder; pass a directory containing daniel-doc.json and daniel-view-N.bin.
"""
import copy,io,json,struct,sys
from pathlib import Path
from PIL import Image
import numpy as np
def read_glb(p):
 b=Path(p).read_bytes();n=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+n]),b[28+n:]
def pack(decoded, motions, output):
 j=json.loads((decoded/'daniel-doc.json').read_text());blob=bytearray()
 def append(data,v=None):
  while len(blob)%4:blob.append(0)
  r={k:x for k,x in (v or {}).items() if k not in ('extensions','buffer','byteOffset','byteLength')}
  r.update(buffer=0,byteOffset=len(blob),byteLength=len(data));blob.extend(data);return r
 views=[]
 for i,v in enumerate(j['bufferViews']):
  data=(decoded/f'daniel-view-{i}.bin').read_bytes()
  im=next((a for a in j.get('images',[]) if a['bufferView']==i),None)
  if im:
   image=Image.open(io.BytesIO(data)).convert('RGB')
   # Preserve 2K albedo, 1K auxiliary maps.
   size=(2048,2048) if i==1 else (1024,1024)
   image=image.resize(size,Image.Resampling.LANCZOS);out=io.BytesIO()
   if i==0:image.save(out,'PNG',optimize=True);im['mimeType']='image/png'
   else:image.save(out,'JPEG',quality=88,subsampling=0,optimize=True);im['mimeType']='image/jpeg'
   data=out.getvalue()
  views.append(append(data,v))
 j['bufferViews']=views;j['buffers']=[{'byteLength':0}]
 j['extensionsUsed']=[x for x in j.get('extensionsUsed',[]) if x!='EXT_meshopt_compression'];j['extensionsRequired']=[x for x in j.get('extensionsRequired',[]) if x!='EXT_meshopt_compression']
 j['animations']=[];nodes={n.get('name'):i for i,n in enumerate(j['nodes'])}
 for path in motions:
  doc,b=read_glb(path)
  for anim in doc['animations']:
   dst=copy.deepcopy(anim);accessors={}
   hips=next(c for c in anim['channels'] if c['target']['path']=='translation' and doc['nodes'][c['target']['node']]['name'].endswith(':Hips'))
   hs=anim['samplers'][hips['sampler']];hip_out=hs['output']
   def array(index):
    a=doc['accessors'][index];v=doc['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0)
    dim={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
    return np.frombuffer(b,dtype='<f4',count=a['count']*dim,offset=o).copy().reshape(a['count'],dim)
   for sampler in dst['samplers']:
    for key in ['input','output']:
     index=sampler[key]
     if index not in accessors:
      a=copy.deepcopy(doc['accessors'][index]);data=array(index)
      if index==hip_out:
       t=array(hs['input']).ravel();t=(t-t[0])/max(1e-6,t[-1]-t[0]);rest=np.array(j['nodes'][nodes[doc['nodes'][hips['target']['node']]['name']]]['translation'])
       for axis in [0,2]:
        data[:,axis]-=(data[-1,axis]-data[0,axis])*t+data[0,axis]-rest[axis]
      a['min']=data.min(0).astype(float).tolist();a['max']=data.max(0).astype(float).tolist()
      j['bufferViews'].append(append(data.astype('<f4').tobytes()));a['bufferView']=len(j['bufferViews'])-1;a['byteOffset']=0
      accessors[index]=len(j['accessors']);j['accessors'].append(a)
     sampler[key]=accessors[index]
   for c in dst['channels']:c['target']['node']=nodes[doc['nodes'][c['target']['node']]['name']]
   j['animations'].append(dst);print('Merged',dst['name'],len(dst['channels']),'channels')
 while len(blob)%4:blob.append(0)
 j['buffers'][0]['byteLength']=len(blob)
 s=json.dumps(j,separators=(',',':')).encode();s+=b' '*((-len(s))%4)
 out=struct.pack('<4sII',b'glTF',2,12+8+len(s)+8+len(blob))+struct.pack('<I4s',len(s),b'JSON')+s+struct.pack('<I4s',len(blob),b'BIN\0')+blob
 Path(output).write_bytes(out);print('Packed',len(out),'bytes')
if __name__=='__main__':pack(Path(sys.argv[1]),sys.argv[3:],sys.argv[2])
