"""Original seamless PBR textures for palace finishes; no third-party images.

Derivatives are taken per unit of UV, so the slope a height octave produces does
not depend on the map size. The previous version multiplied the difference
between two neighbouring texels by a plain strength factor, which at 2048 makes
the encoded normal fall inside one 8-bit step: the shipped marble normal map held
two distinct red values and the brass one held four.

Maps are split by purpose: 2048 for the normal, where the detail lives, 1024 for
base colour and ORM, which are low frequency. One material costs less memory
than a single 2048 map used to.
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'dist/assets/royal-pbr'
OUT.mkdir(exist_ok=True)
NORM_N = 2048
MAP_N = 1024
SEED = 7199


def fields(N):
    """Periodic value-noise octaves sampled in unit UV; same shapes at any size."""
    rng = np.random.default_rng(SEED)
    u, v = np.meshgrid(np.arange(N) / N, np.arange(N) / N)

    def noise(f):
        grid = rng.random((f, f))
        x = u * f
        y = v * f
        ix = x.astype(int)
        iy = y.astype(int)
        a = x - ix
        b = y - iy
        a = a * a * (3 - 2 * a)
        b = b * b * (3 - 2 * b)
        return (grid[iy, ix] * (1 - a) + grid[iy, (ix + 1) % f] * a) * (1 - b) + \
               (grid[(iy + 1) % f, ix] * (1 - a) + grid[(iy + 1) % f, (ix + 1) % f] * a) * b

    return dict(u=u, v=v, low=noise(5), med=noise(23), fine=noise(96), grain=noise(216))


def slope(h, N, axis):
    """Central difference of h per unit of UV; axis 1 is u, axis 0 is v."""
    return (np.roll(h, -1, axis) - np.roll(h, 1, axis)) * ((N - 1) / 2)


def normals_from(h, N, bump):
    """Tangent-space normals, OpenGL green up. Saved rows run top to bottom while
    UV v runs bottom to top and three flips the image on upload, so the derivative
    along the row axis enters as +y and the column axis as -x."""
    n = np.stack([-bump * slope(h, N, 1), bump * slope(h, N, 0), np.ones_like(h)], axis=-1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def box_blur(a, r, passes=3):
    """Periodic separable box blur; repeated passes approximate a gaussian."""
    for _ in range(passes):
        for axis in (0, 1):
            a = sum(np.roll(a, i, axis) for i in range(-r, r + 1)) / (2 * r + 1)
    return a


def cavity_ao(h, N, depth):
    """Occlusion from concavity: material below its own blurred field is shaded."""
    cav = np.clip(box_blur(h, max(2, round(N / 170))) - h, 0, None)
    ref = np.percentile(cav, 99.5) or 1.0
    return np.clip(1.0 - depth * cav / ref * .55, 0, 1)


def centered(a):
    a = a - a.mean()
    return a / max(np.abs(a).max(), 1e-6)


def rgb(c):
    return np.array(c, dtype=float) / 255


def encode(a):
    return (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)


MEASURED = {}


def write(name, base, normal, orm):
    for key, arr in (('base', base), ('normal', normal), ('orm', orm)):
        Image.fromarray(encode(arr), 'RGB').save(OUT / f'{name}-{key}.webp',
                                                 lossless=key != 'base', quality=90, method=6)
    e = encode(normal)
    ang = np.degrees(np.arctan(np.hypot(normal[..., 0], normal[..., 1])))
    o = encode(orm)
    b = encode(base)
    MEASURED[name] = dict(
        size=(int(normal.shape[1]), int(normal.shape[0])),
        ormSize=(int(orm.shape[1]), int(orm.shape[0])),
        normalStdR=round(float(e[..., 0].std()), 2), normalStdG=round(float(e[..., 1].std()), 2),
        normalUniqueR=int(len(np.unique(e[..., 0]))),
        angleMean=round(float(ang.mean()), 2), angleP99=round(float(np.percentile(ang, 99)), 2),
        angleMax=round(float(ang.max()), 2),
        aoMean=round(float(o[..., 0].mean()), 1), aoStd=round(float(o[..., 0].std()), 2),
        roughStd=round(float(o[..., 1].std()), 2), metalMean=round(float(o[..., 2].mean()), 1),
        baseStd=round(float(b[..., 0].std()), 2),
        bytes={k: (OUT / f'{name}-{k}.webp').stat().st_size for k in ('base', 'normal', 'orm')},
    )
    m = MEASURED[name]
    print(f"{name:13s} normal: std R/G={m['normalStdR']:5.1f}/{m['normalStdG']:5.1f} "
          f"únicos R={m['normalUniqueR']:3d} ângulo méd={m['angleMean']:4.1f}° p99={m['angleP99']:4.1f}° "
          f"máx={m['angleMax']:3.0f}° | ORM: AO méd={m['aoMean']:5.1f} std={m['aoStd']:4.1f} "
          f"rough std={m['roughStd']:4.1f} metal méd={m['metalMean']:5.1f} | base std={m['baseStd']:4.1f}")


# ---------------------------------------------------------------- warm gold
def gold(f):
    wear = np.clip(.40 * f['low'] + .40 * f['med'] + .20 * f['fine'], 0, 1)
    scratches = (.5 + .5 * np.sin(2 * np.pi * (f['v'] * 111 + .65 * f['med']))) ** 18
    height = .010 * f['low'] + .0035 * f['med'] + .0009 * f['fine'] + .00035 * f['grain'] - .00018 * scratches
    rough = np.clip(.44 + .17 * centered(wear) + .09 * centered(f['fine']) + .05 * centered(f['grain']), .36, .62)
    metal = .90 + .07 * centered(wear)
    base = rgb([206, 174, 128]) * (1 + .085 * centered(wear) + .035 * centered(f['fine']))[..., None] \
        - .012 * scratches[..., None]
    return height, rough, metal, base, 1.0, 1.8


# -------------------------------------------------------------- aged bronze
def bronze(f):
    oxide = np.clip((.65 * f['low'] + .35 * f['med'] - .46) * 2.5, 0, 1)
    pits = (1 - f['fine']) ** 9
    height = .0090 * f['low'] + .0040 * f['med'] + .0013 * f['fine'] + .0006 * f['grain'] - .0014 * pits
    rough = np.clip(.55 + .15 * centered(oxide) + .10 * centered(f['med']) + .07 * centered(f['fine'])
                    + .04 * centered(f['grain']), .43, .76)
    metal = .94 - .34 * oxide
    base = rgb([155, 124, 94]) * (1 + .075 * centered(f['med']) + .03 * centered(f['fine']))[..., None]
    base = base * (1 - .24 * oxide[..., None]) + rgb([95, 101, 88]) * .24 * oxide[..., None]
    return height, rough, metal, base, 1.25, 1.5


# ------------------------------------------------------- ivory calcitic marble
def marble(f):
    warp = .16 * np.sin(2 * np.pi * (f['u'] + f['v'])) + .10 * np.sin(2 * np.pi * (3 * f['u'] - 2 * f['v'])) \
        + .08 * (f['low'] - .5)
    phase = 2 * np.pi * (f['u'] + 2 * f['v'] + warp + .035 * (f['med'] - .5))
    vein = np.exp(-((np.sin(phase) * 9.0) ** 2)) * (.2 + .8 * f['low'])
    secondary = np.exp(-((np.sin(phase * 2 + .6 + 2 * (f['med'] - .5)) * 13) ** 2)) * .17
    polish = np.clip(.5 + .5 * np.sin(2 * np.pi * (f['u'] * 3 + f['v'] * 2) + 1.7 * f['med']), 0, 1)
    height = .0028 * f['low'] + .0016 * f['med'] + .00055 * f['fine'] + .00025 * f['grain'] \
        - .0022 * (vein + secondary)
    rough = np.clip(.58 + .11 * centered(f['med']) + .07 * centered(f['fine']) - .10 * centered(vein)
                    + .05 * centered(polish), .48, .74)
    base = rgb([200, 191, 173]) * (1 + .055 * centered(f['low']) + .03 * centered(f['med'])
                                   + .018 * centered(f['fine']))[..., None]
    base = base - (vein + secondary)[..., None] * rgb([28, 29, 30])
    return height, rough, np.zeros_like(f['u']), base, .8, 2.2


for name, recipe in (('royal-gold', gold), ('royal-bronze', bronze), ('royal-marble', marble)):
    hf, rf, mf, bf, ao_depth, bump = recipe(fields(NORM_N))
    normal = normals_from(hf, NORM_N, bump)
    of, orf, omf, obf, _, _ = recipe(fields(MAP_N))
    orm = np.stack([cavity_ao(of, MAP_N, ao_depth), orf, omf], axis=-1)
    write(name, obf, normal, orm)

# O teste tools/test-hdr-textures.mjs lê estas medidas: um mapa que volte a achatar
# quebra a asserssão em vez de passar despercebido em uma captura de tela.
(OUT / 'measure.json').write_text(json.dumps(MEASURED, indent=1, ensure_ascii=False))
print('medidas gravadas em', OUT / 'measure.json')
