# Close do punho do Daniel: renderiza em CPU só a mão e a espada (tools/export-daniel-grip.mjs),
# em quatro vistas em torno da mão. Precisa de numpy + Pillow.
#
#   python3 tools/render-daniel-grip.py [saida.png]
#
# Não é o WebGL do jogo: cor plana por profundidade. Serve para julgar se a mão está FECHADA em
# volta do cabo, que é pequeno demais para aparecer na folha do corpo inteiro.
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
here = os.path.dirname(os.path.abspath(__file__))
out_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, 'preview-daniel-empunhadura.png')
r = subprocess.run(['node', os.path.join(here, 'export-daniel-grip.mjs')], capture_output=True, text=True, cwd=here)
if r.returncode:
    sys.exit(r.stderr[-2000:])
shots = json.loads(r.stdout)
CW = CH = 260
RADIUS = 0.115  # metros em volta do centro da mão
S = (CW - 16) / (2 * RADIUS)

def render(center, body, blade, phi):
    cx, cz = np.cos(phi), np.sin(phi)
    cy, sz = 0.0, 0.0
    img = np.full((CH, CW, 3), 18, np.uint8)
    zb = np.full((CH, CW), -1e9, np.float32)
    for tri, col in ((body, np.array([176, 132, 84], np.float32)), (blade, np.array([250, 224, 150], np.float32))):
        if not len(tri):
            continue
        t = (tri - np.array(center, np.float32))
        # gira em torno do eixo Y e projeta; profundidade = coordenada ao longo da câmera
        u = (t[:, :, 0] * cx - t[:, :, 2] * cz) * S + CW / 2
        vv = (CH / 2) - t[:, :, 1] * S
        dep = (t[:, :, 0] * cx + t[:, :, 2] * cz).mean(1)
        for k in np.argsort(dep):
            x, y = u[k], vv[k]
            i0, i1 = int(np.floor(x.min())), int(np.ceil(x.max())) + 1
            j0, j1 = int(np.floor(y.min())), int(np.ceil(y.max())) + 1
            i0, j0, i1, j1 = max(i0, 0), max(j0, 0), min(i1, CW), min(j1, CH)
            if i1 <= i0 or j1 <= j0 or (i1 - i0) * (j1 - j0) > 40000:
                continue
            xs, ys = np.meshgrid(np.arange(i0, i1) + .5, np.arange(j0, j1) + .5)
            d0 = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
            if abs(d0) < 1e-9:
                continue
            a = ((y[1] - y[2]) * (xs - x[2]) + (x[2] - x[1]) * (ys - y[2])) / d0
            b = ((y[2] - y[0]) * (xs - x[2]) + (x[0] - x[2]) * (ys - y[2])) / d0
            c = 1 - a - b
            m = (a >= -.001) & (b >= -.001) & (c >= -.001)
            if not m.any():
                continue
            sub = zb[j0:j1, i0:i1]
            closer = m & (dep[k] > sub)
            sub[closer] = dep[k]
            shade = 0.55 + 0.45 * min(1.0, max(0.0, (dep[k] / RADIUS + 1) * .5))
            img[j0:j1, i0:i1][closer] = (col * shade).astype(np.uint8)
    return img

PHIS = [0.0, np.pi / 2, np.pi, -np.pi / 2]
sheet = Image.new('RGB', (CW * len(PHIS), CH * len(shots)), (10, 10, 12))
dr = ImageDraw.Draw(sheet)
for row, (tag, center, body, blade) in enumerate(shots):
    center = np.array(center, np.float32)
    body = np.array(body, np.float32).reshape(-1, 3, 3)
    blade = np.array(blade, np.float32).reshape(-1, 3, 3)
    for col, phi in enumerate(PHIS):
        sheet.paste(Image.fromarray(render(center, body, blade, phi)), (col * CW, row * CH))
        dr.text((col * CW + 6, row * CH + 6), f'{tag} · {int(np.degrees(phi))}°', fill=(220, 220, 220))
sheet.save(out_path)
print(out_path, sheet.size, '| linha = pose, coluna = ângulo de visão em torno da mão')
