"""Create compact game effects from gradha's public-domain Bathtub water splashes.ogg.
python tools/prepare_pool_audio.py /path/to/Bathtub_water_splashes.ogg
"""
import sys,subprocess
from pathlib import Path
src=sys.argv[1]
for name,start,duration,volume in [('water-entry',24.93,1.55,2.5),('water-stroke-a',37.48,1.1,1.9),('water-stroke-b',41.98,1.15,1.7),('water-stroke-c',6.70,1.15,1.6)]:
 subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error','-ss',str(start),'-i',src,'-t',str(duration),'-vn','-af',f'highpass=f=90,lowpass=f=8400,volume={volume},afade=t=in:d=0.025,afade=t=out:st={duration-.18}:d=0.18,alimiter=limit=0.92','-ac','1','-ar','44100','-b:a','80k',str(Path('dist/assets')/(name+'.mp3'))],check=True)
