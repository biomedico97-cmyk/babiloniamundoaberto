# 5.1 — Texturas sob HDR, etapa 1

Medição, não opinião: todos os números abaixo saem dos `.webp` empacotados e da matemática do bake reproduzida fora do motor. `node tools/test-hdr-textures.mjs` confere a sonda e os mapas; `python tools/bake_royal_materials.py` regrava os três acabamentos do palácio e escreve `dist/assets/royal-pbr/measure.json`.

## Sonda HDR invertida (corrigido)

`radianceSky` montava a `DataTexture` na ordem de linhas da imagem. `DataTexture` vem com `flipY=false` e o three mapeia `v = asin(dir.y)/pi + .5`, então o zênite do panorama caía em `v=0`, que é o nadir. A sonda iluminava mais de baixo do que de cima: irradiância medida 0,105 vinda do céu contra 0,354 vinda do chão, razão 0,30 em vez de 3,4. Metais refletiam a faixa do horizonte em vez do céu, mármore e bronze recebiam preenchimento por baixo e apagavam a leitura do relevo. Corrigido com o flip das linhas. `minFilter`/`magFilter` eram `Nearest` (padrão do `DataTexture`), que captura a sonda em blocos de 512 px; agora `Linear`.

## Alcance da radiação

O ganho `1+3*l^6` sobre sRGB-linear tem teto de 4,0, e só 2,6% do dome diurno passava de 1,0 — 0,47% depois de `scene.environmentIntensity`. O joelho do bloom em 1,1 e o ombro do ACES quase nunca recebiam nada: não havia brilho, só compressão. A curva base foi mantida (a difusa continua como acertada) e acrescentados disco solar e glare largos na direção em que `bake_sky.py` assou o Sol e a luz direcional aponta, com peso pela luminância local para não acender uma nuvem no lugar errado. Pico medido no `sky-day.webp`: 4,0 → 41,7, e o pico da sonda fica a 0,29° da direção da luz. O teste usa um céu sintético mais escuro e mede 35,7 — a asserssão é de ordem de grandeza, não de valor exato. À noite, a lua passa de 0,43 para 4,8.

Recalibração: `scene.environmentIntensity` externa 0,56 → 0,28 (difusa ~2× maior, pico especular 2,2 → 11,5), noite 0,12–0,35 → 0,07–0,21, anoitecer −0,10 → −0,05. O salão usa `RoomEnvironment`, que não passa pela reconstrução, e mantém os valores antigos para não mexer no acerto interno já medido da 2.5.

## Normais achatados (regravado)

`tools/bake_royal_materials.py` derivava a altura entre texels vizinhos sem dividir pelo tamanho do texel, e o multiplicador 1,6–2,5 não compensa; o 8-bit arredondava tudo para uma cor. Mapa de 2048 tem inclinação ~4× menor que o de 1024 para o mesmo campo de altura, então aumentar a resolução piorava. Valores medidos nos arquivos (desvio-padrão em 0–255 e valores únicos do canal R):

| mapa | antes | depois |
|---|---|---|
| mármore normal | 0,5 / 0,5 — 2 únicos | 15,9 / 17,5 — 194 únicos, ângulo médio 6,7° |
| ouro normal | 1,3 / 1,7 — 13 únicos | 15,2 / 22,5 — 114 únicos, ângulo médio 8,8° |
| bronze normal | 0,7 / 0,7 — 10 únicos | 20,9 / 20,8 — 181 únicos, ângulo médio 9,4° |
| mármore AO (R do ORM) | média 249,8, std 0,8 | média 245,7, std 18,3 |
| ouro AO | média 247,3, std 2,2 | média 233,6, std 31,6 |
| ouro roughness std | 8,1 | 16,4 |

Derivada agora é por unidade de UV, os ângulos por material têm alvo explícito (média 6,7–9,4°, p99 22–26°, máximo 33–38°), as oitavas de alta frequência entraram no relevo, e o `aoMap` do `mapped()` passou a ter o que multipicar — antes o canal R era branco e `aoMapIntensity=.65` não fazia nada.

Reempacotar com perdas foi testado e recusado: WebP com perdas a q90 dá erro angular médio de 1,6° e p99 de 18° num mapa cuja variação inteira é de 9° — a compressão engoliria o detalhe. Normais e ORM seguem `lossless=True`.

## Resolução realocada

Base e ORM caem de 2048 para 1024, o normal fica em 2048. As bases de 2048 tinham 34–41 cores únicas e custo de 22,3 MB cada com mipmaps; os campos são analíticos em UV, então a mesma forma sai em qualquer tamanho. Por material: ~100 MB de VRAM nos três acabamentos contra ~200 MB antes, agora com relevo de verdade. Arquivos: 2,1 MB → 9,6 MB no total.

## Filtro e banding

Anisotropia deixou o cap fixo de 4 nos carregadores de material (`texAniso`: 8 em mesa, 4 em toque), e o normal procedural derivado de altura não recebia filtro anisotrópico nenhum enquanto o albedo recebia — nitidez diferente entre os mapas do mesmo material. `applyDithering(scene)` liga o dithering nos materiais padrão do mundo montado e nos guardiões quando chegam; superfícies lisas após a curva de tone mapping bandingavam em 8 bits.

## Ferramentas

`tools/bake_vtd.py` gravava normais e ORM com perdas (o `vtd/brass-normal.webp` de 768² ficou com 4 valores únicos em 1 KB) e agora grava sem perdas, imprimindo std, valores únicos e ângulo do normal, com aviso quando o mapa chega plano.

## Pendente

Sem WebGL no ambiente de trabalho: a prévia bloqueia navegação local, então nada aqui foi visto rodando em tela — nem FPS, nem artefatos de transição dia/noite. Falta conferir em aparelho as zonas externas com a intensidade recalibrada, o mármore e os metais do salão em `?photo=hall`, e a piscina, que refletia o chão. `vtd/brass-normal.webp` e `caldera/brass-normal.webp` continuam planos: exigem o VibeTextureDesigner ausente ou o GLSL da Caldera para re-assar. Contornado em `RENDER-5.2.md` por um normal derivado dos próprios mapas do conjunto. Os materiais de modelo GLB carregados depois mantêm o dithering padrão do three.

### Errato (medido na 5.2)
Esta nota dizia que `normalFromHeight` superestimava o relevo em relação ao novo bake. Medido depois, não superestima: os campos procedurais dão 3,8° a 7,8° de inclinação média contra 6,7° a 9,4° dos mapas regravados, e 79% a 90% disso sobrevive ao primeiro passo de mipmap. O defeito real era outro -- a força dependia da resolução do canvas -- e foi corrigido em `RENDER-5.2.md`. A ideia de alisar um texel antes de derivar foi testada e recusada: ganho de sobrevida de mipmap de ~5 pontos contra perda de 10% a 20% do relevo em mip0.
