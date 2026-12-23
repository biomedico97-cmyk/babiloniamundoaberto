"""Original seamless PBR textures for palace finishes; no third-party images."""
from pathlib import Path
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'dist/assets/royal-pbr'
OUT.mkdir(exist_ok=True)
N=2048
rng=np.random.default_rng(7199)
u,v=np.meshgrid(np.arange(N)/N,np.arange(N)/N)
def noise(f):
    # Periodic value noise by bilinear interpolation with smooth cubic weights.
    grid=rng.random((f,f))
    x=u*f;y=v*f;ix=x.astype(int);iy=y.astype(int)
    a=x-ix;b=y-iy;a=a*a*(3-2*a);b=b*b*(3-2*b)
    return (grid[iy,ix]*(1-a)+grid[iy,(ix+1)%f]*a)*(1-b)+(grid[(iy+1)%f,ix]*(1-a)+grid[(iy+1)%f,(ix+1)%f]*a)*b
low=noise(5);med=noise(23);fine=noise(96);grain=noise(216)
def rgb(c):return np.array(c,dtype=float)/255
def save(name,base,h,rough,metal,ao,normal_strength):
    # Standard +Y tangent-space normals; derivative wraps on both axes.
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*normal_strength
    dy=(np.roll(h,-1,0)-np.roll(h,1,0))*normal_strength
    normal=np.stack([-dx,dy,np.ones_like(h)],axis=-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    orm=np.stack([ao,rough,metal],axis=-1)
    for key,a in [('base',base),('normal',normal*.5+.5),('orm',orm)]:
        Image.fromarray(np.uint8(np.clip(a,0,1)*255+.5),'RGB').save(OUT/f'{name}-{key}.webp',lossless=key!='base',quality=86,method=6)
    print(name,'mean sRGB',np.round(base.mean(axis=(0,1))*255,1),'roughness',[round(float(rough.min()),2),round(float(rough.max()),2)])
# Hammered warm gold, intentionally muted, no baked highlights.
wear=np.clip(.40*low+.40*med+.20*fine,0,1)
scratches=(.5+.5*np.sin(2*np.pi*(v*111+.65*noise(7))))**18*noise(31)
gold=rgb([206,174,128])*(.89+.20*wear[...,None]) - scratches[...,None]*.025
height=.24*med+.09*fine+.014*grain-.018*scratches
save('royal-gold',gold,height,np.clip(.37+.25*wear+.05*scratches,.38,.64),.88+.10*wear,.95+.04*med,2.5)
# Aged bronze, not green copper oversaturation; local oxide and micro pits.
oxide=np.clip((.65*low+.35*med-.46)*2.5,0,1)
bronze=rgb([155,124,94])*(.87+.19*med[...,None])
bronze=bronze*(1-.24*oxide[...,None])+rgb([95,101,88])*.24*oxide[...,None]
pits=(1-fine)**9
height=.14*med+.04*fine-.03*pits+.01*grain
save('royal-bronze',bronze,height,np.clip(.45+.22*oxide+.08*med,.45,.74),np.clip(.94-.40*oxide,.54,.96),.95-.06*pits,2.1)
# Ivory calcitic stone, understated diagonal veins and natural cloudy variation.
warp=.16*np.sin(2*np.pi*(u+v))+.10*np.sin(2*np.pi*(3*u-2*v))+.08*(low-.5)
phase=2*np.pi*(u+2*v+warp+.035*(med-.5))
vein=np.exp(-(np.sin(phase)*9.0)**2)*(.2+.8*low)
secondary=np.exp(-(np.sin(phase*2+.6+2*(med-.5))*13)**2)*.17
base=rgb([200,191,173])*(.95+.085*low[...,None]+.025*(med[...,None]-.5))
base-= (vein+secondary)[...,None]*rgb([28,29,30])
height=.04*low+.024*med+.004*fine-.006*vein
save('royal-marble',base,height,np.clip(.53+.15*med+.04*vein,.50,.75),np.zeros_like(u),.98-.025*vein,1.6)
