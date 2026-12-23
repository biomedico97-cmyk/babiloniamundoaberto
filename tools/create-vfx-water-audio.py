import numpy as np, scipy.signal as ss, subprocess, pathlib
rng=np.random.default_rng(17); sr=24000;n=sr*18
def read(p):
 return np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(p),'-ac','1','-ar',str(sr),'-f','f32le','-']),dtype='<f4').astype(float)
def band(x,lo,hi):return ss.sosfilt(ss.butter(3,[lo,hi],fs=sr,btype='bandpass',output='sos'),x)
def rms(x):return np.sqrt(np.mean(x*x)+1e-10)
def noise(lo,hi):
 x=band(rng.normal(size=n),lo,hi);return x/rms(x)
clips=[band(read(p),180,8500) for p in pathlib.Path('dist/assets').glob('water-stroke-*.mp3')]
clips.append(band(read('dist/assets/water-entry.mp3'),180,8500))
def mix(kind):
 t=np.arange(n)/sr
 base=(noise(140,1000)*.025+noise(900,3200)*.031+noise(2800,8500)*.017) if kind=='cascade' else (noise(300,1900)*.007+noise(1300,6500)*.006)
 # overlapping actual recorded splash events build a continuous water bed.
 for _ in range(96 if kind=='cascade' else 25):
  clip=clips[rng.integers(len(clips))];rate=rng.uniform(.82,1.38);cl=ss.resample(clip,max(200,int(len(clip)/rate)));cl=cl/(rms(cl)+1e-9);cl*=np.hanning(len(cl))*rng.uniform(.010,.026) if kind=='cascade' else np.hanning(len(cl))*rng.uniform(.004,.012)
  ix=(rng.integers(n)+np.arange(len(cl)))%n;np.add.at(base,ix,cl)
 base*=.94+.06*np.sin(t*2*np.pi/6)
 # tileable noise boundary via overlap blend in last 0.3s
 fade=sr//3; w=np.linspace(0,1,fade);edge=base[-fade:]*(1-w)+base[:fade]*w;base=np.concatenate([base[fade:-fade],edge]);base=np.tanh(base*3)
 subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-b:a','64k','dist/assets/vfx/'+kind+'.mp3'],input=base.astype('<f4').tobytes(),check=True)
mix('cascade');mix('pool')
