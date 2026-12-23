"""Original deterministic PBR texture atlas, based on the general rest-space
material-field approach documented by HumanGenProc. No copied model data."""
import numpy as np, pathlib, sys
from scipy.ndimage import gaussian_filter
from PIL import Image
N=512; rng=np.random.default_rng(20261222)
Y,X=np.mgrid[0:N,0:N]/N
def field(sx,sy=None):
    a=rng.normal(size=(N,N));a=gaussian_filter(a,(sy if sy is not None else sx,sx),mode='wrap');return a/(a.std()+1e-9)
def normal(h,strength=1):
    dx=(np.roll(h,-1,axis=1)-np.roll(h,1,axis=1))*.5*strength
    dy=(np.roll(h,-1,axis=0)-np.roll(h,1,axis=0))*.5*strength
    n=np.stack([-dx,dy,np.ones_like(dx)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return (n*.5+.5)
def make(cls):
    if cls in (0,1):
        # Minute recessed pores, low frequency mottling, no artificial high-gloss plastic.
        g=field(1.2);fine=field(.65);slow=field(15);pores=np.maximum(g-.50,0)**1.65
        h=.01*slow+.05*fine-.20*pores
        l=.96+.014*slow+.015*field(3)-.018*pores
        color=np.stack([l+.015*field(9),l-.008*slow,l-.015*slow],-1)
        rough=.61+.045*slow+.022*field(2)
        strength=.78 if cls==0 else .62
    elif cls in (2,3,4):
        # Irregular orthogonal flax thread weave with roughness and tiny fibers.
        u=2*np.pi*(X*(82 if cls==2 else 93)+.32*np.sin(Y*8*2*np.pi))
        v=2*np.pi*(Y*91+.27*np.sin(X*9*2*np.pi))
        warp=np.sin(u);weft=np.sin(v);over=np.tanh(4*warp*weft)
        h=.11*(warp*(.5+.5*over)+weft*(.5-.5*over))+.06*field(.7)+.04*field(4)
        l=.93+.045*(warp+weft)*.5+.025*field(2)+.025*field(17)
        color=np.stack([l,l*.994,l*.983],-1);rough=.88+.035*field(2);strength=2.4
    elif cls==5:
        # Dark hair fiber grooves follow a wavy oriented direction.
        phase=2*np.pi*(X*104+1.4*np.sin(Y*2*np.pi*3)+.5*np.sin(Y*17))
        hair=np.sin(phase);h=.08*hair+.07*field(1,5)+.025*field(3,13)
        l=.90+.065*hair+.035*field(2,12)
        color=np.stack([l,l*.985,l*.97],-1);rough=.73+.04*field(2,7);strength=2.5
    elif cls==6:
        color=np.ones((N,N,3))*.985;h=np.zeros((N,N));rough=np.ones((N,N))*.20;strength=0
    else:
        g=field(1.1);h=.07*g+.025*field(5);l=.93+.045*g+.025*field(13)
        color=np.stack([l,l*.995,l*.99],-1);rough=.80+.035*g;strength=1.25
    # Color values are neutral sRGB modulation (base colors reside in GLB).
    return np.clip(color,0,1),normal(h,strength),np.stack([np.ones_like(rough),np.clip(rough,0,1),np.zeros_like(rough)],-1)
def run(out):
    out=pathlib.Path(out);out.mkdir(parents=True,exist_ok=True)
    atlases=[np.zeros((N*2,N*4,3),np.uint8) for _ in range(3)]
    for k in range(8):
        ts=make(k);r,c=divmod(k,4)
        for a,t in zip(atlases,ts):
            a[r*N:(r+1)*N,c*N:(c+1)*N]=np.round(np.clip(t,0,1)*255).astype(np.uint8)
    for a,file in zip(atlases,['citizen-albedo.webp','citizen-normal.webp','citizen-orm.webp']):
        # Lossless normals avoid blocks; keep alpha-free 2k by 1k images.
        im=Image.fromarray(a)
        # Shared map budget: 1024x512 for color/roughness, 1536x768 for pore normals.
        im=im.resize((1536,768) if file=='citizen-normal.webp' else (1024,512),Image.Resampling.LANCZOS)
        im.save(out/file,format='WEBP',lossless=file=='citizen-normal.webp',quality=91,method=6)
if __name__=='__main__': run(sys.argv[1])
