"""Use the actual VibeTextureDesigner Python compositor for reusable architectural PBR tiles.
Call: python tools/bake_vtd.py /path/to/VibeTextureDesigner
Its Rust ORM packer is replaced by equivalent Pillow packing (red AO, green roughness, blue metallic).
"""
import sys,json,tempfile
from pathlib import Path
import numpy as np
from PIL import Image
vtd=Path(sys.argv[1]).resolve()
sys.path.insert(0,str(vtd/'tools'))
import layer_composite as comp
ROOT=Path(__file__).resolve().parent.parent
dest=ROOT/'dist/assets/vtd'; dest.mkdir(exist_ok=True)
src=ROOT/'dist/assets/caldera'
with tempfile.TemporaryDirectory() as tmp:
 base=Path(tmp); maps=base/'maps';maps.mkdir();stone=base/'stone-source';stone.mkdir()
 # UV tile's periodically embedded position field: opposite edges meet in 3D.
 # This is intentionally a repeatable tile, not a mesh-specific UV bake.
 n=768;t=(np.arange(n)+.5)/n*2*np.pi;u,v=np.meshgrid(t,t)
 pos=np.stack([.5+.23*(1+.31*np.cos(v))*np.cos(u),.5+.23*(1+.31*np.cos(v))*np.sin(u),.5+.24*np.sin(v)],axis=-1)
 Image.fromarray((pos*255).astype('uint8')).save(maps/'position.png')
 Image.open(src/'stone-base.webp').convert('RGB').save(stone/'basecolor.png')
 Image.open(src/'stone-normal.webp').convert('RGB').save(stone/'normal.png')
 orm=Image.open(src/'stone-orm.webp').convert('RGB')
 for name,channel in [('ao',0),('roughness',1),('metallic',2)]:orm.getchannel(channel).save(stone/(name+'.png'))
 for name in ['brass','stone']:
  recipe=json.loads((ROOT/'tools/material-recipes'/f'{name}.json').read_text());work=base/name;work.mkdir()
  ctx,story=comp.build_context(recipe,base,work,n)
  result,report=comp.composite_layers(recipe['layers'],ctx,base,work,n,None,story)
  height=np.clip(result['height'],0,1); detail=comp.normal_from_height(height,recipe['height_normal_strength']*n/1024)
  normal=comp.rnm(result['normal']/np.maximum(1e-6,np.linalg.norm(result['normal'],axis=2,keepdims=True)),detail)
  def u8(x):return (np.clip(x,0,1)*255+.5).astype(np.uint8)
  ao=np.asarray(orm.getchannel(0).resize((n,n)),dtype=np.float32)/255 if name=='stone' else np.ones((n,n))
  out={'base':u8(result['basecolor']),'normal':u8(comp.encode_normal(normal)),'orm':u8(np.stack([ao,result['roughness'],result['metallic']],axis=-1))}
  # Normais e ORM vão sem perdas: o codificador com perdas descroma os canais R/G,
  # que são justamente os dois que carregam a inclinação, e o mapa chega achatado.
  for k,img in out.items():Image.fromarray(img).save(dest/f'{name}-{k}.webp',lossless=k!='base',quality=88 if k=='base' else 100,method=4)
  nn=out['normal'];nx=(nn[...,0].astype(np.float32)-127.5)/127.5;ny=(nn[...,1].astype(np.float32)-127.5)/127.5
  nang=np.degrees(np.arctan(np.hypot(nx,ny)))
  print(name,'normal: std R/G=%.1f/%.1f'%(nx.std()*127.5,ny.std()*127.5),'únicos R=%d'%len(np.unique(nn[...,0])),
        'ângulo méd=%.1f°'%nang.mean(),'AO std=%.1f'%(out['orm'][...,0].std(),))
  if nx.std()*127.5<3 or len(np.unique(nn[...,0]))<24:
   print('AVISO',name,': normal quase plana; aumente height_normal_strength ou a amplitude de result[height].',
         'O brass empacotado assim tinha 4 valores únicos em 768x768 e não dá relevo nenhum ao latão.')
  print(name,[(a,float(np.mean(result[a]))) for a in ('roughness','metallic')], 'layers',len(report))
