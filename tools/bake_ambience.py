"""Generate small original ambient audio beds; prayers are Biblical Aramaic text (Daniel 2:20–22), rendered from approximate phonemes
using an Arabic eSpeak NG voice. WAV inputs are the three verse recordings."""
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly,fftconvolve,butter,sosfilt
from pathlib import Path
import subprocess,sys
from math import gcd
rng=np.random.default_rng(9742);sr=24000
OUT=Path('dist/assets');OUT.mkdir(exist_ok=True)
def encode(name,stereo):
 stereo=np.clip(stereo,-.95,.95)
 path=Path('/tmp')/(name+'.wav');wavfile.write(path,sr,(stereo*32767).astype(np.int16))
 subprocess.run(['ffmpeg','-y','-hide_banner','-loglevel','error','-i',str(path),'-c:a','libmp3lame','-b:a','64k',str(OUT/(name+'.mp3'))],check=True)
# The gull is a public-domain field recording (avphillips, Gull 2.ogg).
# Use ffmpeg to filter it and soften attack/release; it is never looped in game.
# Distant devotional voices played behind the walls at twilight, no historical claims.
n=sr*36;bed=np.zeros((n,2))
for k,p in enumerate(sys.argv[1:]):
 rate,arr=wavfile.read(p);arr=arr.astype(np.float32)/32768;g=gcd(rate,sr);arr=resample_poly(arr,sr//g,rate//g)
 if arr.ndim>1:arr=arr.mean(1)
 arr=sosfilt(butter(2,[155,2200],fs=sr,btype='bandpass',output='sos'),arr)
 # Warm distant crowd diffusion with a short stone-courtyard reverb.
 ir=rng.normal(0,1,int(sr*1.8))*np.exp(-np.arange(int(sr*1.8))/(sr*.28));ir*=.008;ir[0]=.72
 for delay,amp in [(0.043,.16),(.091,.12),(.16,.09),(.31,.05)]:ir[int(sr*delay)]+=amp
 wet=fftconvolve(arr,ir)
 wet*=.18/max(.05,np.max(np.abs(wet)))
 i=int(sr*([.9,9.0,21.2][k%3]));length=min(len(wet),n-i);pan=[-.65,.7,-.2][k%3]
 bed[i:i+length,0]+=wet[:length]*np.sqrt((1-pan)/2)
 bed[i:i+length,1]+=wet[:length]*np.sqrt((1+pan)/2)
 # quiet diffuse echo from an adjacent street
 j=i+int(sr*.37);length=min(len(wet),n-j)
 bed[j:j+length,0]+=wet[:length]*.13;bed[j:j+length,1]+=wet[:length]*.13
fade=np.minimum(1,np.arange(n)/(sr*.7))*np.minimum(1,(n-1-np.arange(n))/(sr*1.5))
encode('aramaic-prayers',bed*fade[:,None])
