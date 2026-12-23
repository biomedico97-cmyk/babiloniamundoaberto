"""Prepare the original AI botanical texture atlas for the garden's foliage cards."""
from PIL import Image
from pathlib import Path
import sys
im=Image.open(sys.argv[1]).convert('RGBA');w,h=im.size
for name,(a,b) in zip(('tree','ivy','palm','flower'),((0,0),(1,0),(0,1),(1,1))):
 i=im.crop((a*w//2,b*h//2,(a+1)*w//2,(b+1)*h//2))
 # Square transparent gutters limit color bleeding at mip boundaries.
 i.thumbnail((500,500),Image.Resampling.LANCZOS)
 o=Image.new('RGBA',(512,512));o.paste(i,((512-i.width)//2,(512-i.height)//2))
 o.save(Path('dist/assets')/f'garden-{name}.webp',quality=89,method=6,alpha_quality=95)
 print(name, o.getchannel('A').getextrema())
