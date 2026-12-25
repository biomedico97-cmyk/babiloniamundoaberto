# Renderiza em CPU a malha poseada do combate do Daniel (tools/export-daniel-combat.mjs) e escreve
# duas folhas de contatos: vista lateral e vista 3/4. Precisa de numpy + Pillow.
#
#   python3 tools/render-daniel-combat.py [saida_prefixo]
#
# Isto NÃO é o WebGL do jogo: sombreamento plano por profundidade, sem normal map, sem HDR. Serve
# para conferir silhueta, posição da espada e do punho frame a frame -- o que nenhum número de
# teste cobre.
import json, os, subprocess, sys
import numpy as np
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
prefix = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, 'preview-daniel')
out = subprocess.run(['node', os.path.join(here, 'export-daniel-combat.mjs')], capture_output=True, text=True, cwd=here)
if out.returncode:
    sys.exit(out.stderr[-2000:])
cells = [(n, np.array(b, np.float32).reshape(-1, 3, 3), np.array(s, np.float32).reshape(-1, 3, 3))
         for n, b, s in json.loads(out.stdout)]
allv = np.concatenate([np.concatenate([c[1], c[2]]).reshape(-1, 3) for c in cells])
X0, X1 = allv[:, 0].min(), allv[:, 0].max()
Y0, Y1 = allv[:, 1].min(), allv[:, 1].max()
Z0, Z1 = allv[:, 2].min(), allv[:, 2].max()
CW, CH = 190, 230
S = min((CW - 10) / (X1 - X0), (CH - 10) / (Y1 - Y0))

def render(body, blade, phi=0.0):
    cx, cz = np.cos(phi), np.sin(phi)
    img = np.full((CH, CW, 3), 14, np.uint8)
    zb = np.full((CH, CW), -1e9, np.float32)
    Q0 = (allv[:, 0] * cx - allv[:, 2] * cz).min()
    for tri, col in ((body, np.array([170, 126, 78], np.float32)), (blade, np.array([246, 222, 150], np.float32))):
        if not len(tri):
            continue
        dep = (tri[:, 0, :] * cx + tri[:, 2, :] * cz).mean(1)  # maior = mais perto da camera
        for k in range(len(tri)):
            t = tri[k]
            u = (t[:, 0] * cx - t[:, 2] * cz - Q0) * S + 5
            v = (Y1 - t[:, 1]) * S + 5
            i0, i1 = int(np.floor(min(u.min(), u.max()))), int(np.ceil(max(u.min(), u.max()))) + 1
            j0, j1 = int(np.floor(min(v.min(), v.max()))), int(np.ceil(max(v.min(), v.max()))) + 1
            if i1 <= i0 or j1 <= j0 or (i1 - i0) * (j1 - j0) > 9000:
                continue
            i0, j0, i1, j1 = max(i0, 0), max(j0, 0), min(i1, CW), min(j1, CH)
            if i1 <= i0 or j1 <= j0:
                continue
            ii, jj = np.meshgrid(np.arange(i0, i1), np.arange(j0, j1))
            px, py = ii + .5, jj + .5
            x1, x2, x3 = u
            y1, y2, y3 = v
            den = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3)
            if abs(den) < 1e-9:
                continue
            l = ((y2 - y3) * (px - x3) + (x3 - x2) * (py - y3)) / den
            m = ((y3 - y1) * (px - x3) + (x1 - x3) * (py - y3)) / den
            sel = np.where((l >= 0) & (m >= 0) & (l + m <= 1))
            if not len(sel[0]):
                continue
            J, I = jj[sel], ii[sel]
            d = dep[k]
            ok = d > zb[J, I]
            if not ok.any():
                continue
            zb[J[ok], I[ok]] = d
            sh = float(0.45 + 0.55 * np.clip((d - (Z0 - .4)) / 1.1, 0, 1))
            img[J[ok], I[ok]] = np.clip(col * sh, 0, 255).astype(np.uint8)
    return img

cols = 6
for phi, tag in ((0.0, 'lado'), (0.75, 'tresquatro')):
    grid = Image.new('RGB', (CW * cols + 7 * (cols + 1), CH * 3 + 4 * 2), 8)
    for i, (name, body, blade) in enumerate(cells):
        r, c = divmod(i, cols)
        grid.paste(Image.fromarray(render(body, blade, phi)).convert('RGB'), (CW + c * (CW + 7), 4 + r * (CH + 4)))
    grid.save('%s-%s.png' % (prefix, tag))
    print('%s-%s.png' % (prefix, tag), grid.size, [c[0] for c in cells])
