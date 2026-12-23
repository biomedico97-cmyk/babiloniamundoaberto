"""Original GNM-derived clothed crowd models. Build offline; no API credits."""
import numpy as np, json, struct, pathlib, sys
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
from gnm.shape import gnm_numpy
import fast_simplification as fs
OUT=pathlib.Path(sys.argv[2]); OUT.mkdir(parents=True,exist_ok=True)
m=gnm_numpy.GNM.from_custom_file(sys.argv[1])
N=m.joint_names; P=np.array(m.joint_parent_indices); F=m.triangles
BASE=m(); W=m.skinning_weights.T
# id, role, age, relative height, robe length (normalized), cloth, accent, skin, haircut, beard
PEOPLE=[
('date-merchant','Mercador de tâmaras','adult',1.72,.48,'#aa916e','#5d462c','#a46e4a','wrap',1),
('weaver','Tecelã','adult',1.61,.15,'#827258','#ad9a6c','#b1815c','shawl',0),
('potter','Oleiro','adult',1.77,.51,'#a08767','#785c3c','#986341','short',1),
('grandfather','Ancião','elder',1.65,.24,'#827d70','#615044','#a87854','wrap',2),
('grandmother','Anciã','elder',1.53,.17,'#85715f','#a69b7b','#bc8e68','shawl',0),
('apprentice','Aprendiz de escriba','teen',1.53,.46,'#b8aa8a','#716a52','#b18763','short',0),
('young-girl','Jovem moradora','teen',1.49,.20,'#9f876e','#6a7060','#a87550','long',0),
('boy','Menino','child',1.17,.50,'#b8a282','#71624e','#ba8a64','short',0),
('girl','Menina','child',1.13,.27,'#a38e75','#8e6750','#a16d4a','long',0),
('porter','Carregador','adult',1.85,.51,'#9c8e76','#625c4c','#8e5d3d','short',1),
('water-carrier','Carregadora de água','adult',1.65,.18,'#88816a','#b2a27b','#aa7955','shawl',0),
('watchman','Vigia da cidade','adult',1.80,.43,'#8b8570','#82683f','#ad7f57','wrap',1),
]
def rgb(h):
    c=np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
    return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def ramp(a,b,t):return np.clip((t-a)/(b-a),0,1)
def normals(v,f):
    n=np.zeros_like(v); q=v[f]; cross=np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0])
    for k in range(3): np.add.at(n,f[:,k],cross)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def surface_uv(v,f,c,w,labels):
    """Duplicate UV seam vertices but preserve original smooth normals and weights.
    Face classes select eight atlas tiles; projection stays in the rest pose."""
    ns=normals(v,f);tri=v[f];fn=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    axis=np.argmax(np.abs(fn),axis=1)
    # A majority class at each triangle, with the first vertex as deterministic tie-break.
    a,b,d=labels[f].T;cl=np.where((b==d)|(a==b),b,a)
    bounds={}
    for k in range(8):
        p=v[labels==k]
        if not len(p):p=v
        bounds[k]=(p.min(0),np.maximum(p.max(0)-p.min(0),.003))
    keys=np.stack([f.ravel(),np.repeat(cl,3),np.repeat(axis,3)],axis=1)
    unique,idx=np.unique(keys,axis=0,return_inverse=True)
    src,classes,axes=unique.T;uv=np.zeros((len(src),2))
    for k in range(8):
        base,span=bounds[k]
        for ax,(u,vv) in enumerate([(2,1),(0,2),(0,1)]):
            sel=(classes==k)&(axes==ax)
            if not np.any(sel):continue
            coord=np.clip((v[src[sel]]-base)/span,0,1)
            # inset prevents cross-tile mip bleed. flipped v aligns GLTF top-left coordinates.
            uv[sel,0]=(k%4+.045+.91*coord[:,u])/4
            uv[sel,1]=(k//4+.045+.91*(1-coord[:,vv]))/2
    return v[src],idx.reshape(-1,3),c[src],w[src],ns[src],uv.astype(np.float32)
def pack(path,v,f,colors,w,j,age,labels):
    v,f,colors,w,ns,uv=surface_uv(v,f,colors,w,labels)
    b=bytearray(); views=[]; acc=[]
    def add(a,typ,ct,target=None,bb=False):
        a=np.ascontiguousarray(a);b.extend(b'\0'*((-len(b))%4))
        d={'buffer':0,'byteOffset':len(b),'byteLength':a.nbytes}
        if target:d['target']=target
        views.append(d);b.extend(a.tobytes())
        x={'bufferView':len(views)-1,'componentType':ct,'count':len(a),'type':typ}
        if bb:x.update(min=np.min(a,axis=0).reshape(-1).tolist(),max=np.max(a,axis=0).reshape(-1).tolist())
        acc.append(x);return len(acc)-1
    p=add(v.astype('<f4'),'VEC3',5126,34962,True); n=add(ns.astype('<f4'),'VEC3',5126,34962); tex=add(uv.astype('<f4'),'VEC2',5126,34962)
    c=add(np.clip(colors*255,0,255).astype('u1'),'VEC3',5121,34962);acc[c]['normalized']=True
    ids=np.argsort(w,axis=1)[:,-4:]; val=np.take_along_axis(w,ids,axis=1);val/=np.maximum(val.sum(axis=1,keepdims=True),1e-12)
    ji=add(ids.astype('u1'),'VEC4',5121,34962)
    quant=np.round(val*65535).astype(np.int32)
    quant[np.arange(len(quant)),np.argmax(quant,axis=1)]+=65535-quant.sum(axis=1)
    wi=add(quant.astype('<u2'),'VEC4',5123,34962);acc[wi]['normalized']=True
    ix=add(f.astype('<u2').ravel(),'SCALAR',5123,34963) if len(v)<65536 else add(f.astype('<u4').ravel(),'SCALAR',5125,34963)
    ib=np.tile(np.eye(4,dtype='<f4'),(len(j),1,1));ib[:,3,:3]=-j; inv=add(ib,'MAT4',5126)
    nodes=[dict(name='Citizen',mesh=0,skin=0)]
    for i,(name,pa) in enumerate(zip(N,P)):
        node=dict(name=name,translation=(j[i] if pa<0 else j[i]-j[pa]).tolist())
        children=[int(k)+1 for k in np.where(P==i)[0]]
        if children:node['children']=children
        nodes.append(node)
    anim=[];constant_time=add(np.array([0.],np.float32),'SCALAR',5126,bb=True);constant_rot={}
    for mode,duration in [('idle',3.8),('walk',1.18 if age!='child' else .84),('talk',2.5),('pray',3.6),('look',3.0),('carry',2.5)]:
        t=np.linspace(0,duration,25,dtype=np.float32);phase=2*np.pi*t/duration
        time=add(t,'SCALAR',5126,bb=True);channels=[];samplers=[]
        def rot(name,x=0,y=0,z=0):
            a=np.stack([np.broadcast_to(q,t.shape) for q in [x,y,z]],axis=1)
            q=Rotation.from_euler('xyz',a).as_quat().astype('<f4')
            if np.max(np.abs(q-q[0]))<1e-7:
                key=q[0].tobytes()
                if key not in constant_rot:constant_rot[key]=add(q[:1],'VEC4',5126)
                o=constant_rot[key];input_time=constant_time
            else:o=add(q,'VEC4',5126);input_time=time
            samplers.append(dict(input=input_time,output=o,interpolation='LINEAR')); channels.append(dict(sampler=len(samplers)-1,target=dict(node=N.index(name)+1,path='rotation')))
        gait=mode=='walk'
        for side,sign,ph in [('right',1,phase),('left',-1,phase+np.pi)]:
            sw=np.sin(ph); amp=.31 if age=='elder' else .40
            rot(side+'_leg',x=amp*sw if gait else .015)
            rot(side+'_knee',x=-.30*np.maximum(-sw,0) if gait else -.03)
            rot(side+'_foot',x=.12*sw if gait else 0)
            armx=(-.22*sw if gait else -.10 if mode=='talk' else -.32 if mode in ['pray','carry'] else -.04)
            armz=sign*(.56 if mode in ['pray','carry'] else .64)
            rot(side+'_arm',x=armx,z=armz)
            rot(side+'_elbow',x=-.14 if gait else -.45 if mode=='talk' and side=='right' else -.70 if mode in ['pray','carry'] else -.07)
            rot(side+'_hand',z=sign*.08)
            for finger in ['thumb','index','middle','ring','pinky']:
                for k in range(1,4):
                    rot(f'{side}_hand_{finger}_{k}',x=0,y=sign*.06,z=sign*.04)
        rot('spine_1',x=.055 if age=='elder' else 0,z=.018*np.sin(phase))
        rot('spine_3',y=.04*np.sin(phase),z=-.01*np.sin(phase))
        rot('head',y=.20*np.sin(phase) if mode=='look' else .035*np.sin(phase),x=.07 if age=='elder' else .015*np.sin(phase))
        anim.append(dict(name=mode,samplers=samplers,channels=channels))
    d=dict(asset=dict(version='2.0',generator='Babilonia original GNM citizens'),scene=0,scenes=[dict(nodes=[0,1])],nodes=nodes,bufferViews=views,accessors=acc,buffers=[dict(byteLength=len(b))],
        meshes=[dict(primitives=[dict(attributes=dict(POSITION=p,NORMAL=n,COLOR_0=c,TEXCOORD_0=tex,JOINTS_0=ji,WEIGHTS_0=wi),indices=ix,material=0)])],
        materials=[dict(name='Skin, woven linen and leather',doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[1,1,1,1],metallicFactor=0,roughnessFactor=1))],
        skins=[dict(joints=list(range(1,len(j)+1)),skeleton=1,inverseBindMatrices=inv)],animations=anim)
    raw=json.dumps(d,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4);b.extend(b'\0'*((-len(b))%4))
    path.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(raw)+8+len(b))+struct.pack('<I4s',len(raw),b'JSON')+raw+struct.pack('<I4s',len(b),b'BIN\0')+b)
def make(row,i):
    name,role,age,height,hem,cloth,accent,skin,hair,beard=row
    rng=np.random.default_rng(310700+i*991)
    ids=np.zeros(m.identity_dim,np.float32);ids[:61]=rng.normal(0,.65,61)@m.skeletal_pca_mapping
    ids[61:161]=rng.normal(0,.70,100);ids[161:261]=rng.normal(0,1.35,100)
    v=m(identity=ids);j=m.joint_positions_bind_pose(ids);v[:,1]-=v[:,1].min()
    # Age-specific proportions; head is proportionately bigger and legs shorter for small children.
    H=v[:,1].max();v/=H;j/=H
    if age=='child':
        def child(a):
            a=a.copy(); y=a[:,1].copy();a[:,1]=np.interp(y,[0,.51,.81,1],[0,.44,.77,1]);a[:,0]*=np.interp(y,[0,.44,.8,1],[.86,.86,.90,1.17]);a[:,2]*=np.interp(y,[0,.75,1],[.88,.88,1.10]);return a
        v=child(v);j=child(j)
    elif age=='teen':v[:,0]*=.91;j[:,0]*=.91
    if name in ('weaver','grandmother','young-girl','girl','water-carrier'):
        for a in [v,j]:
            a[:,0]*=1-.12*np.exp(-((a[:,1]-.78)/.12)**2)+.08*np.exp(-((a[:,1]-.52)/.09)**2)
    if age=='elder':
        for a in [v,j]:a[:,2]+=.025*ramp(.6,1,a[:,1])
    # All garments reach at least mid-thigh, even for shorter body proportions.
    hem=min(hem,.38 if age!='child' else .32)
    # Normalized anatomy mesh; the clothing is a separate full skirt and fabric-covered tunic.
    v0=v.copy();x,y,z=v.T; hp=j[N.index('hips'),1];neck=j[N.index('neck'),1];hd=j[N.index('head')]
    clothc,accentc,skinc=map(rgb,[cloth,accent,skin]); colors=np.tile(skinc,(len(v),1)); labels=np.ones(len(v),np.int32);labels[m.vertex_group_indices('head')]=0
    variation=1+.045*np.sin(240*x+30*z)*np.sin(210*y)+rng.normal(0,.012,len(v));colors*=variation[:,None]
    # Eyes and lips (remove opaque outer corneas).
    for group,col in [('scleras','#a79d90'),('irises','#493428'),('pupils','#171616'),('upper_lip','#834f40'),('lower_lip','#995e50'),('teeth','#d4c8ac'),('gums','#906050'),('tongue','#99574a')]:
        colors[m.vertex_group_indices(group)]=rgb(col)
        if group in ('scleras','irises','pupils'): labels[m.vertex_group_indices(group)]=6
    # Anatomical facial tone: broad cheek warmth, orbital tint and lip transition.
    for region,tint in [('left_cheek_region',[1.07,.96,.93]),('right_cheek_region',[1.07,.96,.93]),('nose_region',[1.05,.96,.94]),('left_infraorbital_region',[.89,.89,.90]),('right_infraorbital_region',[.89,.89,.90]),('forehead_region',[1.025,1.02,1.01])]:
        group=m.vertex_group_indices(region);colors[group]*=np.array(tint)
    # Brows are thin arcs within the anatomical brow region, not painted on eyes.
    for side in ['left','right']:
        brow=m.vertex_group_indices(side+'_brow_region')
        xx=np.abs(x[brow]);yy=y[brow]; lo,hi=xx.min(),xx.max()
        t=(xx-lo)/max(hi-lo,.001);line=yy.min()+.006+.006*np.sin(np.pi*t)
        chosen=brow[(np.abs(yy-line)<.0035)&(t>.08)&(t<.94)]
        colors[chosen]=rgb('#564b3e' if age=='elder' else '#38271e');labels[chosen]=5
    if age=='elder':
        group=m.vertex_group_indices('forehead_region')
        yy=y[group];xx=x[group];wrinkle=np.exp(-((np.sin((yy+0.012*xx**2)*1320))/.22)**2)
        colors[group]*=(1-.13*wrinkle)[:,None]
    # Clothing sleeve covers shoulder/upper arm. All body faces in the torso below neck are fabric.
    arm=np.abs(x)>np.interp(y,[.48,.69,.82],[.11,.15,.085])
    collar=neck+.017-.032*np.exp(-(x/.063)**2)*ramp(-.035,.035,z)
    torso=(y>hp-.10)&(y<collar)&(~arm | (np.abs(x)<.235)&(y>.64))
    # Conservative coverage of lower torso and all groin; omit triangles below waist until the skirt hem.
    gar=torso|((y>hp-.12)&(y<neck-.015)&(np.abs(x)<.15))
    n=normals(v,F);v[gar]+=n[gar]*(.009+.003*np.sin(95*x[gar]+13*y[gar]))[:,None]
    labels[gar]=2; colors[gar]=clothc*(.97+.045*np.sin(180*x[gar]+11*y[gar])+.035*np.sin(210*y[gar]))[ :,None]
    # Forehead, scalp and facial hair use GNM's own distinct surface geometry.
    front=ramp(hd[2]-.02,hd[2]+.04,z)
    scalp=(y>hd[1]+.018+.060*front)&(y>neck+.035)
    if hair=='long':scalp=(y>neck+.028+.14*front)&(y>neck+.025)
    if hair in ('shawl','wrap'):
        haircol=accentc
        scalp=(y>hd[1]-.035+.116*front)&(y>neck+.018)
    else:haircol=rgb('#302821' if age!='elder' else '#827b70')
    if hair in ('wrap','shawl'):
        band=.5+.5*np.sin(340*y[scalp]+18*np.arctan2(z[scalp]-hd[2],x[scalp]))
        v[scalp]+=n[scalp]*(.010+.003*band)[:,None]
    else:
        band=.5+.5*np.sin(170*x[scalp]+90*z[scalp])
        v[scalp]+=n[scalp]*(.005+.003*band)[:,None]
    labels[scalp]=4 if hair in ('wrap','shawl') else 5; colors[scalp]=haircol*(.76+.24*band)[:,None]
    if beard:
        lip=m.vertex_group_indices('lower_lip'); lipy=np.mean(y[lip]);bm=(y>lipy-(.040 if beard==2 else .035))&(y<lipy-.004)&(z>hd[2]+.025)&(np.abs(x)<.056)
        bm &= labels==0
        colors[bm]=rgb('#817970' if beard==2 else '#403027');labels[bm]=5;v[bm]+=n[bm]*(.0035+.002*np.sin(260*x[bm])**2)[:,None]
    # Basic sandals, strap marks along the forefoot.
    foot=(y<.034)&(z>-.04);strap=foot&((np.abs(z-.04)<.008)|(np.abs(z-.078)<.008)|(y<.006))
    colors[strap]=rgb('#624b36');labels[strap]=7
    # Remove occluded leg / pelvis anatomy above robe hem. Keep exposed arms and head.
    hidden=(y>hem+.015)&(y<hp-.035)&(np.abs(x)<.20)
    eyeout=np.zeros(len(v),bool);eyeout[m.vertex_group_indices('eye_exteriors')]=True
    faces=F[~(np.all(hidden[F],axis=1)|np.all(eyeout[F],axis=1))]
    used=np.unique(faces); remap=np.full(len(v),-1,int);remap[used]=np.arange(len(used))
    vv=v[used];ff=remap[faces]; cc=colors[used];ww=W[used];ll=labels[used]
    # Simplify to crowd-friendly size, remap skin weights and colors from nearest original surface.
    sv,sf=fs.simplify(np.asarray(vv,np.float64),np.asarray(ff,np.int32),target_count=14500)
    k=cKDTree(vv).query(sv)[1];V=[sv];C=[cc[k]];weights=[ww[k]];surface=[ll[k]];faces=[sf];offset=len(sv)
    def ringmesh(levels,rx,rz,material,bands=True):
        nonlocal offset
        a=np.linspace(0,2*np.pi,64,endpoint=False);pts=[];col=[];w=[];ff=[]
        for r,(yy,xx,zz) in enumerate(zip(levels,rx,rz)):
            pleat=(.005+.007*(1-r/max(1,len(levels)-1)))*(np.sin(a*(10+i%4)+i)+.3*np.sin(a*21))
            px=(xx+pleat)*np.cos(a);pz=(zz+pleat)*np.sin(a)+.005
            pts.extend(np.stack([px,np.full_like(px,yy),pz],1))
            edge=(r==0 or r==1 or r==len(levels)-1) if bands else False
            base=accentc if edge else material
            col.extend(base*(.90+.10*np.sin(a*11)**2)[:,None])
            wt=np.zeros((len(a),len(N)));fade=.18*ramp(hp,hem,yy)
            wt[:,N.index('hips')]=1-fade;wt[:,N.index('left_leg')]=fade*ramp(-.025,.025,px);wt[:,N.index('right_leg')]=fade*(1-ramp(-.025,.025,px));w.extend(wt)
        for r in range(len(levels)-1):
            for k in range(64):
                a0=r*64+k;b0=r*64+(k+1)%64;c0=a0+64;d0=b0+64
                ff.extend([[a0,c0,b0],[b0,c0,d0]])
        V.append(np.array(pts));C.append(np.array(col));weights.append(np.array(w));surface.append(np.full(len(pts),3 if bands else 4,np.int32));faces.append(np.array(ff)+offset);offset+=len(pts)
    # Garment shape with multiple folds, waist sash and woven border.
    sx=max(.098,np.max(np.abs(v0[(y>hp-.035)&(y<hp+.035)&(np.abs(x)<.18),0]))+.011)
    sz=max(.076,np.max(np.abs(v0[(y>hp-.04)&(y<hp+.025)&(np.abs(x)<.18),2]))+.017)
    levels=np.linspace(hem,hp+.03,10).tolist();levels[1]=hem+.006;levels[-2]=hp+.012
    ringmesh(levels,np.linspace(sx*1.26,sx*.94,len(levels)),np.linspace(sz*1.32,sz*.94,len(levels)),clothc)
    ringmesh([hp+.016,hp+.027,hp+.035],[sx*.98,sx*.96,sx*.94],[sz*1.01,sz*.99,sz*.98],accentc,False)
    # Layered woven shoulder sash and headcloth; independent silhouette details.
    tree=cKDTree(v0)
    def appendmesh(pts,idx,col,rig=None,kind=4):
        nonlocal offset
        pts=np.asarray(pts);idx=np.asarray(idx);col=np.broadcast_to(col,(len(pts),3)).copy()
        V.append(pts);C.append(col);surface.append(np.full(len(pts),kind,np.int32));faces.append(idx+offset)
        if rig:
            wt=np.zeros((len(pts),len(N)));wt[:,N.index(rig)]=1
        else:wt=W[tree.query(pts)[1]]
        weights.append(wt);offset+=len(pts)
    # Raised woven diagonal drape follows the surface of the chest and back.
    if i%3!=2:
        pts=[];idx=[];co=[]
        width=.035 if hair=='shawl' else .022
        for r in range(30):
            q=r/29; yy=hp+.035+(neck-hp-.06)*q
            cx=(-1 if i%2 else 1)*(.085-.17*q)
            for k in range(5):
                px=cx+(k/4-.5)*width
                candidates=(abs(v0[:,0]-px)<.025)&(abs(v0[:,1]-yy)<.025)&(abs(v0[:,0])<.14)
                zz=max(.025,float(np.max(v0[candidates,2])) if np.any(candidates) else .065)+.015
                pts.append([px,yy,zz]);co.append(accentc*(.75 if k in (0,4) else 1.05))
        for r in range(29):
            for k in range(4):
                a=r*5+k;idx.extend([[a,a+1,a+5],[a+1,a+6,a+5]])
        appendmesh(pts,idx,co)
    # Head coverings: thick ring bands, with a fabric drape visible behind the head.
    if hair in ('wrap','shawl'):
        a=np.linspace(0,2*np.pi,48,endpoint=False); pts=[];idx=[];co=[]
        cy=hd[1]+.061;cz=hd[2]-.015
        headv=v0[(v0[:,1]>hd[1]+.03)&(v0[:,1]<hd[1]+.085)]
        hrx=max(.044,np.max(abs(headv[:,0]))+.008);hrz=max(.046,np.max(abs(headv[:,2]-cz))+.008)
        for r in range(6):
            frac=r/5; yy=cy+.012*frac+.005*np.sin(a+i)
            pts.extend(np.stack([(hrx+.004*np.sin(frac*np.pi))*np.cos(a),np.broadcast_to(yy,a.shape),cz+(hrz+.003)*np.sin(a)],1))
            co.extend(np.tile(accentc*(.75+.22*np.sin(r*np.pi/2)**2),(len(a),1)))
        for r in range(5):
            for k in range(48):
                a0=r*48+k;b0=r*48+(k+1)%48;idx.extend([[a0,a0+48,b0],[b0,a0+48,b0+48]])
        if hair=='shawl':
            pts=[];idx=[];co=[]
            for r in range(15):
                t=r/14;yy=cy-(.18 if age!='child' else .15)*t
                for k in range(17):
                    a=np.pi+k*np.pi/16;rx=hrx+.035*t;rz=hrz+.018*t
                    pts.append([rx*np.cos(a),yy,cz+rz*np.sin(a)-.005*t]);co.append(accentc*(.85+.14*np.sin(k*1.8)**2))
            for r in range(14):
                for k in range(16):
                    a0=r*17+k;idx.extend([[a0,a0+1,a0+17],[a0+1,a0+18,a0+17]])
            appendmesh(pts,idx,co,'head')
    if hair in ('short','long'):
        valid=np.where(scalp & (y>hd[1]+.065))[0]
        if len(valid):
            # Scattered small overlapping low-poly tufts only on the top/back of the scalp.
            pts=[];idx=[];co=[]
            for ix0 in rng.choice(valid,size=min(56,len(valid)),replace=False):
                root=v[ix0];nor=n[ix0];tangent=np.cross(nor,[0.,1.,0.])
                if np.linalg.norm(tangent)<.1:tangent=np.cross(nor,[1.,0.,0.])
                tangent/=np.linalg.norm(tangent);bit=np.cross(nor,tangent)
                scale=.0015+rng.random()*.0018;length=scale*(3.8 if hair=='short' else 5.0)
                base=len(pts)
                for r in range(3):
                    t=r/2;center=root+nor*(scale*.15*np.sin(np.pi*t)-.0004)+bit*(t-.5)*length
                    for k in range(5):
                        angle=2*np.pi*k/5;pts.append(center+(np.cos(angle)*tangent+np.sin(angle)*nor*.38)*scale*(.35+.65*np.sin(np.pi*t)))
                        co.append(haircol*(.84+.12*rng.random()))
                for r in range(2):
                    for k in range(5):
                        a0=base+r*5+k;b0=base+r*5+(k+1)%5;idx.extend([[a0,b0,a0+5],[b0,b0+5,a0+5]])
            appendmesh(pts,idx,co,'head',kind=5)
    # Dark leather sole platform with straps retained on body vertex colors.
    for side in ['right','left']:
        foot=j[N.index(side+'_foot')];toe=j[N.index(side+'_toe_base')]
        cen=(foot+toe)/2;pts=[];idx=[];a=np.linspace(0,2*np.pi,22,endpoint=False)
        for yy in [0,.008]:
            pts.extend(np.stack([cen[0]+.038*np.cos(a),np.full_like(a,yy),cen[2]+.072*np.sin(a)],1))
        for k in range(22):
            a0=k;b0=(k+1)%22;idx.extend([[a0,a0+22,b0],[b0,a0+22,b0+22]])
        # Sandal straps are baked into the feet; no floating sole geometry.
    v=np.concatenate(V)*height; f=np.concatenate(faces);c=np.concatenate(C);w=np.concatenate(weights);j*=height
    target=OUT/(name+'.glb');pack(target,v,f,c,w,j,age,np.concatenate(surface))
    print(name,len(v),len(f),target.stat().st_size,flush=True)
    return dict(id=name,role=role,age=age,height=height,file=name+'.glb',triangles=len(f),bytes=target.stat().st_size)
if __name__=='__main__':
    selected=PEOPLE if len(sys.argv)<4 else PEOPLE[:int(sys.argv[3])]
    result=[make(row,i) for i,row in enumerate(selected)]
    (OUT/'manifest.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
