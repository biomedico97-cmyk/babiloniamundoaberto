"""Bake original seam-continuous spherical daylight and moonlight skies.
No runtime 3D cloud raymarch: raymarch cloud density offline, then sample a panorama.
Requires numpy, scipy, Pillow. Run from the repository root.
"""
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter, shift
from PIL import Image
from pathlib import Path

OUT=Path('dist/assets'); OUT.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(6325)
W,H=3072,1536
N,Y=192,48
extent=30.
sun=np.array([-19,15,-11],dtype=np.float32);sun/=np.linalg.norm(sun)
moon=np.array([-19,15,-11],dtype=np.float32);moon/=np.linalg.norm(moon)
# Periodic 3D structure, shaped into a shallow cumulus layer.
def normalized_noise(shape,sigma):
    a=gaussian_filter(rng.standard_normal(shape,dtype=np.float32),sigma,mode='wrap')
    return (a-a.mean())/max(a.std(),1e-6)
cover=normalized_noise((N,N),5.0)+.43*normalized_noise((N,N),2.3)+.13*normalized_noise((N,N),.85)
h=np.linspace(0,1,Y,dtype=np.float32)[:,None,None]
base=normalized_noise((Y,N,N),(4.,3.8,3.8))*.22+normalized_noise((Y,N,N),(2.,1.6,1.6))*.095+normalized_noise((Y,N,N),(.65,.65,.65))*.047
# Rounded towers, wider low down; natural variation in cloud tops.
profile=0.24+3.2*(h-.35)**2+1.9*np.maximum(0,h-.67)
density=np.clip(cover[None,:,:]*.65+base-profile,0,1.25)
density*=np.minimum(h/.12,1)*np.minimum((1-h)/.12,1)
density=np.asarray(density,dtype=np.float32)
# Precalculate optical depth toward the sun, rather than per mobile frame.
depth=np.zeros_like(density)
for i in range(1,12):
    delta=i*.09
    depth+=shift(density,(-delta*(Y-1),-delta*sun[0]/sun[1]*N/extent,-delta*sun[2]/sun[1]*N/extent),order=1,mode='wrap',prefilter=False)*.09
illum=np.exp(-depth*5.8)
# Three.js equirectUv: u=atan(z,x)/2pi+.5, v=asin(y)/pi+.5.
angles=((np.arange(W,dtype=np.float32)+.5)/W-.5)*2*np.pi
elev=(.5-(np.arange(H,dtype=np.float32)+.5)/H)*np.pi
cx=np.cos(angles)[None,:];cz=np.sin(angles)[None,:];cy=np.cos(elev)[:,None]
dx=cy*cx; dz=cy*cz; dy=np.broadcast_to(np.sin(elev)[:,None],(H,W))
def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t):
    return a[None,None,:]*(1-t[...,None])+b[None,None,:]*t[...,None]
up=np.maximum(0,dy)
dot=np.clip(dx*sun[0]+dy*sun[1]+dz*sun[2],-1,1)
angle=np.arccos(dot)
# Calibrated RGB approximation of clear dry desert sky + Mie-like aureole.
zenith=np.array([.21,.44,.72],np.float32);horizon=np.array([.78,.86,.89],np.float32)
day=mix(horizon,zenith,np.power(up,.44))
# Moonlit blue sky with faint airglow and atmospheric scattering.
night=mix(np.array([.20,.26,.38]),np.array([.032,.055,.115]),up**.48)
# Distant ground haze only; geometry occludes this hemisphere.
down=smooth(-.35,0,dy)
day=day*down[...,None]+np.array([.42,.34,.24])*(1-down[...,None])
night=night*down[...,None]+np.array([.035,.038,.055])*(1-down[...,None])
# Small, nonrepeating stars with real spherical placement and horizon fade.
for _ in range(1900):
    sx=int(rng.integers(W));sy=int(rng.integers(int(H*.46)))
    mag=float(rng.power(4)*.28+.06)*float(smooth(0,.25,dy[sy,sx]))
    rgb=np.array([.87,.93,1.0])*(mag if rng.random()<.92 else mag*1.5)
    night[sy,sx]+=rgb
    if mag>.25 and sy>0:
        night[sy-1,sx]+=rgb*.14;night[sy,(sx+1)%W]+=rgb*.14
# Offline raymarch only pixels above horizon. Cloud material lighting is spatially varying.
mask=dy>.035
ix=np.nonzero(mask)
a=dx[ix];b=dy[ix];c=dz[ix]
T=np.ones(a.shape,np.float32); accum_day=np.zeros((len(a),3),np.float32);accum_night=np.zeros_like(accum_day)
steps=30
for i in range(steps):
    z=(i+.5)/steps
    dist=(1.25+z*1.0)/b
    px=(a*dist*N/extent+N*.46)%N
    pz=(c*dist*N/extent+N*.54)%N
    coords=np.array([np.full_like(px,z*(Y-1)),px,pz])
    d=map_coordinates(density,coords,order=1,mode='grid-wrap',prefilter=False)
    light=map_coordinates(illum,coords,order=1,mode='grid-wrap',prefilter=False)
    alpha=1-np.exp(-d*4.8/steps/np.maximum(b,.14))
    weight=T*alpha
    # Ambient blue self-shadow, white sunlit cloud and subtle forward scattering.
    L=.38+.63*light
    col=np.stack([.72*L+.20*light,.77*L+.17*light,.86*L+.11*light],axis=-1)
    accum_day+=weight[:,None]*col
    m=.16+.28*light
    accum_night+=weight[:,None]*np.stack([.24*m,.34*m,.54*m],axis=-1)
    T*=1-alpha
fade=smooth(.035,.10,b)*(1-smooth(.10,.22,b))*.58
day[ix]=day[ix]*(1-fade[:,None])+fade[:,None]*(day[ix]*T[:,None]+accum_day)
night[ix]=night[ix]*(1-fade[:,None])+fade[:,None]*(night[ix]*T[:,None]+accum_night)
# Project the generated photographic cloud plate onto a spherical upper hemisphere.
# It is not a generic panorama: blue-screen extraction, angular mapping, edge wrapping,
# pole fades, solar alignment and atmospheric color are generated here explicitly.
plate=np.asarray(Image.open(Path(__file__).with_name('cloud-plate.png')).convert('RGB'),dtype=np.float32)/255
ph,pw=plate.shape[:2]
# Estimate background chroma from blue-only regions per source row.
cloudratio=plate[:,:,0]/np.maximum(.01,plate[:,:,2])
alpha=smooth(.29,.73,cloudratio)
# Keep shaded, desaturated cloud interiors solid while retaining thin wisps.
alpha=np.maximum(alpha,smooth(.07,.24,plate[:,:,0]-.25))
# Angular placement: compact clouds near horizon, larger cloud masses at mid-elevation.
U=np.broadcast_to((angles[None,:]/(2*np.pi)+.5+.25)%1,(H,W))
V=np.broadcast_to((np.radians(70)-elev[:,None])/np.radians(66),(H,W))
def projected(u,v):
  x=u*(pw-1);y=np.clip(v,0,1)*(ph-1)
  coords=np.array([y,x])
  a=map_coordinates(alpha,coords,order=1,mode='nearest',prefilter=False)
  rgb=np.stack([map_coordinates(plate[:,:,i],coords,order=1,mode='nearest',prefilter=False) for i in range(3)],axis=-1)
  border=smooth(0,.035,u)*(1-smooth(.965,1,u))
  return rgb,a*border
rgb,opacity=projected(U,V)
# Fill the wrap zone with a differently positioned patch, then feather to zero at both poles.
seamRgb,seamA=projected((U+.47)%1,V)
seam=1-smooth(.0,.055,np.minimum(U,1-U))
rgb=rgb*(1-seam[...,None])+seamRgb*seam[...,None]
opacity=np.maximum(opacity,seamA*seam)
opacity*=smooth(0,.09,V)*(1-smooth(.92,1,V))
# Atmospheric aerial perspective: distant cloud contrast diminishes toward the earth.
far=1-smooth(.045,.3,up)
cloud=rgb*(1-far[...,None]*.45)+np.array([.81,.86,.90])*far[...,None]*.45
# Export unoccluded atmosphere and a separate transparent moving cloud layer.
# The solar/lunar disks and stars stay anchored in these clear base maps.
for name,data in [('sky-clear-day.webp',day),('sky-clear-night.webp',night)]:
    im=Image.fromarray(np.uint8(np.clip(data,0,1)*255),'RGB')
    im.save(OUT/name,'WEBP',quality=94,method=6)
    print(name,(OUT/name).stat().st_size)
layer=np.concatenate([np.clip(cloud,0,1),np.clip(opacity[...,None],0,1)],axis=-1)
im=Image.fromarray(np.uint8(layer*255),'RGBA')
im.save(OUT/'sky-clouds.webp','WEBP',quality=94,method=6,alpha_quality=100,exact=True)
print('sky-clouds.webp',(OUT/'sky-clouds.webp').stat().st_size)
warm=np.exp(-angle*5.5)*.35+np.exp(-angle*34)*.5
day=day*(1-warm[...,None])+np.array([1,.95,.78])*warm[...,None]
glow=np.exp(-angle*9)*.20+np.exp(-angle*45)*.18
night=night*(1-glow[...,None])+np.array([.68,.76,.91])*glow[...,None]
# Sun & moon disks lie underneath clouds. Moon phase subtle shading.
disk=1-smooth(.0041,.0075,angle)
day=day*(1-disk[...,None])+np.array([1.0,.986,.89])*disk[...,None]
mdisk=1-smooth(.0075,.011,angle)
moonshade=np.clip(.78+.18*np.sin(dx*1300+dz*420),.5,1)
night=night*(1-mdisk[...,None])+np.array([.91,.94,.98])*moonshade[...,None]*mdisk[...,None]
# Keep sun and moon visible in a natural open patch.
opacity*=smooth(.014,.055,angle)
day=day*(1-opacity[...,None])+cloud*opacity[...,None]
# Same cloud silhouettes appear naturally dark blue in moonlight; highlights reflect moon glow.
luma=rgb@np.array([.2126,.7152,.0722])
moonlight=.24+.60*np.exp(-angle*3)
cloudNight=np.stack([.12*luma,.19*luma,.32*luma],axis=-1)*moonlight[...,None]
night=night*(1-opacity[...,None])+cloudNight*opacity[...,None]
for name,data in [('sky-day.webp',day),('sky-night.webp',night)]:
    # Dither smooth gradients before 8-bit encoding.
    data+=rng.uniform(-.0015,.0015,(H,W,1))
    image=Image.fromarray(np.uint8(np.clip(data,0,1)*255),'RGB')
    image.save(OUT/name,'WEBP',quality=94,method=6)
    print(name, (OUT/name).stat().st_size)
