"""Normal do latão, derivado dos próprios mapas do conjunto vtd.

O latão é o metal mais espalhado pelo projeto (bancas e portas da cidade, fontes dos
jardins, frisos do salão: `dist/city.js`, `dist/gardens.js`, `dist/royal-hall.js`), e o
`vtd/brass-normal.webp` empacotado tinha 4 valores únicos em 768² dentro de 1 KB -- ou
seja, nenhuma inclinação sobrevivendo ao 8 bits. O `caldera/brass-normal.webp`, que serve
de fallback, está na mesma condição, e os dois dependem de ferramentas ausentes daqui: o
checkout do VibeTextureDesigner e o GLSL da Caldera.

Em vez de inventar um relevo que não casa com a superfície, a altura vem do que o próprio
conjunto já declara: o canal G do ORM (a liga fosca afunda, a parte polida está em cima --
correlação medida -0,20 com a luminância do base) somado à luminância do base. Um grão de
compressão vira espelho pontual no metal, então o campo derivado leva uma passa de box
blur de 1 texel antes de ser diferenciado. Sobre isso vai martelado procedural periódico.

Na resolução nativa do conjunto (768): ampliar para 1024 não acrescenta forma nenhuma e
enche o campo de ringing, que domina todas as oitavas -- medido 14,9° de ângulo médio só
pelo termo derivado contra 1,6° da oitava mais larga. Derivada por unidade de UV, como em
bake_royal_materials.py, então a força não depende do tamanho do mapa.

Determinístico, derivado de assets do projeto, sem imagem de terceiros. As medidas vão para
dist/assets/brass-pbr/measure.json, lidas por tools/test-hdr-textures.mjs.
Reproduzir: python tools/bake_brass_detail.py   (numpy + Pillow)
"""
from pathlib import Path
import json
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'dist/assets/vtd'
OUT = ROOT / 'dist/assets/brass-pbr'
OUT.mkdir(exist_ok=True)
SEED = 4127
SURFACE = .0026          # peso do relevo herdado do ORM e do base
OCTAVES = (.0100, .0038, .0009, .00040)   # panelas, batidas, marcas de ferramenta, grão

orm = np.asarray(Image.open(SRC / 'brass-orm.webp').convert('RGB')).astype(np.float32) / 255
base = np.asarray(Image.open(SRC / 'brass-base.webp').convert('L')).astype(np.float32) / 255
N = base.shape[0]
rng = np.random.default_rng(SEED)
u, v = np.meshgrid(np.arange(N) / N, np.arange(N) / N)


def noise(f):
    """Value noise periódico em UV, mesmo gerador dos acabamentos reais."""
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


def centered(a):
    a = a - a.mean()
    return a / max(np.abs(a).max(), 1e-6)


def blur1(a):
    """Box 3x3 separável, periódico: deita o grão de compressão sem mover a forma."""
    return (np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1) + 4 * a) / 8


def slope(h, axis):
    return (np.roll(h, -1, axis) - np.roll(h, 1, axis)) * ((N - 1) / 2)


low, med, fine, grain = noise(6), noise(19), noise(84), noise(190)
surface = blur1(centered(.58 * centered(1 - orm[..., 1]) + .42 * centered(base)))
height = OCTAVES[0] * low + OCTAVES[1] * med + OCTAVES[2] * fine + OCTAVES[3] * grain + SURFACE * surface

du = slope(height, 1)
dv = slope(height, 0)
n = np.stack([-du, dv, np.ones_like(height)], axis=-1)
n /= np.linalg.norm(n, axis=-1, keepdims=True)
ang = np.degrees(np.arctan(np.hypot(n[..., 0], n[..., 1])))
enc = (np.clip(n, 0, 1) * 255 + .5).astype(np.uint8)
Image.fromarray(enc, 'RGB').save(OUT / 'brass-normal.webp', lossless=True, method=6)

measured = dict(
    brassNormal=dict(
        size=[int(N), int(N)],
        derivedFrom=['vtd/brass-orm.webp (canal G)', 'vtd/brass-base.webp (luminância)'],
        normalStdR=round(float(enc[..., 0].std()), 2), normalStdG=round(float(enc[..., 1].std()), 2),
        normalUniqueR=int(len(np.unique(enc[..., 0]))),
        angleMean=round(float(ang.mean()), 2), angleP99=round(float(np.percentile(ang, 99)), 2),
        angleMax=round(float(ang.max()), 2),
        bytes=(OUT / 'brass-normal.webp').stat().st_size,
    ))
(OUT / 'measure.json').write_text(json.dumps(measured, indent=1) + '\n')
m = measured['brassNormal']
print(f"brass-normal {m['size'][0]}²: std R/G={m['normalStdR']}/{m['normalStdG']} "
      f"únicos R={m['normalUniqueR']} ângulo méd={m['angleMean']}° p99={m['angleP99']}° "
      f"máx={m['angleMax']}°  {m['bytes']/1e6:.2f} MB")
if m['normalUniqueR'] < 60 or m['angleMean'] < 3:
    print('AVISO: o normal continua degenerado; aumente SURFACE ou a amplitude das oitavas.')
