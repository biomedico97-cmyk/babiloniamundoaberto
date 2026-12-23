"""Repack the user-supplied animated GLB, preserving mesh, skin and animations.
Usage: python tools/repack_noblewoman.py source.glb dist/assets/noblewoman.glb
"""
import io,json,struct,sys
from pathlib import Path
from PIL import Image
src,dest=map(Path,sys.argv[1:])
raw=src.read_bytes();n=struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:20+n]);data=raw[28+n:];blob=bytearray()
assert not doc.get('extensionsRequired')
assert {a['name'].lower() for a in doc['animations']}=={'walk','idle'}
for i,v in enumerate(doc['bufferViews']):
 start=v.get('byteOffset',0);part=data[start:start+v['byteLength']]
 img=next((im for im in doc['images'] if im.get('bufferView')==i),None)
 if img:
  kind=doc['images'].index(img);im=Image.open(io.BytesIO(part)).convert('RGB')
  im.thumbnail((2048,2048) if kind==1 else (1024,1024),Image.Resampling.LANCZOS)
  out=io.BytesIO()
  if kind==2:im.save(out,'PNG',optimize=True);img['mimeType']='image/png'
  else:im.save(out,'JPEG',quality=93 if kind==0 else 88,subsampling=0,optimize=True);img['mimeType']='image/jpeg'
  part=out.getvalue()
 blob.extend(b'\0'*((-len(blob))%4));v.update(byteOffset=len(blob),byteLength=len(part));blob.extend(part)
blob.extend(b'\0'*((-len(blob))%4));doc['buffers'][0]['byteLength']=len(blob)
# Only names are normalized; the original authored animation samples are byte-identical.
for a in doc['animations']:a['name']=a['name'].lower()
j=json.dumps(doc,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
result=struct.pack('<4sII',b'glTF',2,len(j)+len(blob)+28)+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob
dest.write_bytes(result);print('Repacked',len(raw),'->',len(result))
