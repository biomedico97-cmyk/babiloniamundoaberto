# ANIMAÇÃO 1.0 — empunhadura e combate do Daniel

Pediu-se movimento de luta de verdade e uma espada segurada corretamente. Antes disto, o rig tinha
um `swing()` de duas junções com um transform de mão escrito à mão (`position (0,.07,.03)`,
`rotation (π·.48,0,-π·.12)`) e um giro de braço em `sword-battle.js` feito no osso do inimigo. Nada
disso foi medido. Tudo abaixo foi.

A regra do projeto continua: nenhum número inventado, nenhuma afirmação visual sem render. O que há
de visual aqui é rasterização em CPU (`tools/render-daniel-combat.py`), não WebGL — ver o fim do
arquivo para o que isso ainda não prova.

## A pegada, medida no esqueleto

O nó `RightHand` tem seis filhos diretos: os nós dos quatro dedos e a base do polegar. Daí sai um
frame ortonormal e um soquete, sem suposição nenhuma sobre a orientação do osso:

| grandeza | valor medido |
|---|---|
| eixo do cabo (linha dos nós, do calcanhar ao indicador) no frame da raiz | `(0.64, 0.754, -0.146)` |
| centro do punho no frame do pulso | `(0.003, 0.071, -0.003)` |
| alcance punho→meio dos nós | `0.084` m |
| braço (úmero / antebraço) | `0.2757 / 0.2766` m |
| `RightHand` no frame da raiz | `(-0.117, 0.836, 0.241)` |

A espada passa a ser montada em volta desse soquete: o punho mede 0,109 m, a lâmina 0,803 m no
total, e o grupo é posicionado em `center - axis·clamp(reach·1.3, .09, .15)/2` com a base `makeBasis(x, axis, z)`.
O punho fica então **dentro** da palma — o eixo da lâmina cruza o punho a 0,000 m de distância e os
três pontos de contato do cabo caem a 0,022 / 0,038 / 0,044 m das superfícies da mão. Um transform
chutado nunca daria isso; dar um `position.set` bonito é justamente o que estava errado antes.

Os dedos fecham por curva, não por pose. `gripFrame()` devolve `curl` (a linha dos nós no plano da
palma) e `palm` (a normal da palma); cada falange recebe a rotação que falta para o elo atual
alcançar o alvo, medida das **posições de mundo** de osso anterior/atual/próximo. Duas coisas que
não funcionam e que são armadilhas fáceis:

* ângulo lido de `bone.quaternion.invert().multiply(child.quaternion)` — os filhos da mão no rig
  mixamo carregam ~90° de torção de bind, a conta estoura e o clamp zera a correção;
* a terceira falange não tem osso (não existe `Index4`), então ela dobra direto pelo alvo; o resto
  é medido.

O polegar aperta por um eixo próprio: a normal da palma na base do polegar, para ele atravessar o
cabo por cima. Enrolá-lo em fila com os dedos o deixava a 9 cm do metal.

Resultado do punho fechado (distância da ponta do dedo ao eixo do cabo, no frame da mão):
indicador 0,040 · médio 0,031 · anelar 0,049 · mínimo 0,056 m, todos do lado da palma e dentro do
vão do cabo — e os mesmos números valem no meio do golpe, porque a pega é filha da mão.
Faltanges por si só: MCP 27°→58°, PIP 21°→89° a partir do idle semiaberto do clipe.

## O golpe

`attackPose(t)` devolve deltas sobre `guardPose`, com checkpoints `0 · .21 · .40 · .62 · .86 · 1`
(engatilhado, contato, acompanhamento, recuperação) e **zero nas duas pontas**. Interpolação é
Hermite monotônica de Fritsch–Carlson, com a tangente das duas pontas forçada a zero.

Catmull-Rom foi tentado e rejeitado: com checkpoints irregularmente espaçados a curva ultrapassa o
próprio valor, a ponta da espada dava saltos de 70 m/s e o corte nunca chegava à frente do corpo.

Os deltas do contato e do acompanhamento não foram escolhidos osso por osso: foram **ajustados por
busca numérica** contra um alvo de ponta de espada, sob limites articulares por chave (quadril,
tronco, cotovelo, punho, escápua). Isso importa porque os sinais axiais de uma sonda pequena
(+25°) **não se compõem** em ângulos grandes: rotacionar o braço 25° em `FLEX` sobe a ponta 0,494 m,
e um corte para baixo precisa de sinal contrário ao que a intuição de eixo sugere. Escrita à mão, a
primeira tabela inteira ficou invertida — a ponta andava para trás 1,99 m e o pico batia 74 m/s.

Números finais, por variante (vista lateral, 60 fps, personagem olhando +X):

| variante | pico | instante do pico | Δ ponta até o contato | ponta y | avanço |
|---|---|---|---|---|---|
| 0 corte diagonal | 43,6 m/s | 150 ms | desce 0,55 · cruza 0,77 · recua 0,41 | 0,46 … 2,25 | 0,05 m |
| 1 invertido | 44,7 m/s | 100 ms | desce 0,48 · cruza -0,45 · recua 0,34 | 0,35 … 1,51 | 0,03 m |
| 2 estocada | 24,0 m/s | 133 ms | avança 0,21 · cruza 0,19 | 0,84 … 1,84 | 0,22 m |

Contato em t=.40 → 168 ms. O primeiro frame do golpe move a ponta a 0,07 m/s — nasce do repouso.
O pico vem pouco antes do contato (o aço chicotea para dentro do alvo, não depois) e o último frame
fica a 7,6 / 6,8 / 5,7 m/s, razão 0,17 / 0,16 / 0,24 do pico: sem degrau no retorno à guarda. Os
cortes cruzam o corpo descendo: por isso `recua` é negativo e não deveria ser lido como erro. A
estocada é a única que projeta a ponta à frente; as pernas ficam plantadas em todas.

## O que quebrou no caminho (e continua valendo como regra)

**O mixer do three não reescreve um osso quando o valor amostrado é igual ao do frame anterior.**
Com `VersionedPropertyMap`, um valor inalterado pula a escrita — e qualquer rotação procedural
**absoluta** aplicada sobre ele se acumula. Foi a origem do pior bug da sessão: a guarda dobrava o
joelho sozinha de 125° a 133° em ~20 frames e o tornozelo subia 497 mm em 1 s, porque `place()` e
`twist()` somavam em cima de um osso que o clipe não tinha tocado naquele frame. A correção não é
escrever em absoluto (isso quebra a transição de clipes): é **fotografar** a pose depois do
`mixer.update()` e restaurar a fotografia antes do próximo. `posed`/`snapQ`/`snapP` fazem isso. Com
a foto: tornozelo muda 0,7 mm entre o idle e a guarda; o joelho vai de 178,53° (idle) a 172,42° (guarda)
e **não se move mais que 0,00° nos 45 frames seguintes** de guarda parada; o pé fica a 1,6°→2,4° do
prumo. Sem a foto ele ia a 133° e o tornozelo subia meio metro no mesmo tempo.

Outras quatro que caíram por medição:

* `sample()` varria `i<n-2` e nunca escolhia o último segmento — em `t∈[.86,1]` extrapolava, e
  apareciam picos fantasma de 45 a 98 m/s;
* `t` lido **depois** do decremento do timer fazia o primeiro frame saltar e o último nunca chegar
  ao repouso;
* reduzir a guarda durante o ataque (`G·(1-.7·A)`) injetava um degrau de 22 m/s no frame em que o
  golpe acabava;
* o `legGate` que congelava as pernas durante o corte era a mesma falha com outro nome: as pernas
  ficam plantadas porque `timeScale=0` só quando o personagem está parado, não por portão.

## Contrato

`swing()` continua devolvendo `true` apenas quando o cooldown libera — é isso que
`sword-battle.js:190-191` usa para liberar dano, alcance `dist<=3.3`, -25 HP, knockback 0,75 e
`onReward(150)`. As chaves de `actions` são as mesmas (`idle walk run jump swim wade`), então o
laço de clone de `city-life.js:88` e o `idle` do `market.js:119-124` pegam o rig sem mudança.
`multiplayer.js` continua chamando `createDaniel` igual. Novidades estritamente aditivas:
`grip`, `guardActive`, `get/set variant`, `swing(move)` opcional, `setGuard(on)`. O rastro da lâmina
(`slashArc`) nasce invisível e só existe enquanto há histórico, para não aparecer nos clones do
mercado.

## Validação e limites

`node tools/test-daniel-combat.mjs` — pegada (soquete perpendicular ao cabo, punho fechado, matriz
relativa espada↔mão inalterada durante o golpe), timing (primeiro frame a 0 m/s, pico entre 15 e
60 m/s, pico entre 80 e 210 ms, retorno à guarda, last frame < 1/3 do pico), estocada projeta e
cortes descem, guarda não afunda tornozelo nem deriva joelho, cooldown, e o ciclo 1→2→0→1.
As 14 suítes de `tools/test-*.mjs` passam.

Isto **não** é verificação visual. Não há `libGL`, `libEGL` nem `Xvfb` neste sandbox, então nenhum
frame passou por `WebGLRenderer`: não foi confirmado que o material da espada reage à sonda HDR, que
a fita aditiva aparece, que a malha da lâmina não z-fight com o braço em ângulo rasante, nem o custo
no GPU. `tools/render-daniel-combat.py` rasteriza no CPU a malha já poseada (skinning aplicado,
triângulos de verdade, z-buffer por profundidade, soma plana) e é isso que os PNGs abaixo mostram —
silhueta, altura da lâmina, punho sobre o cabo. Correta como leitura de pose; aproximada como
imagem. Ver em um navegador antes de dar o movimento por aprovado.

`tools/preview-daniel-combat-lado.png` · `tools/preview-daniel-combat-tresquatro.png` — linhas =
variantes 0, 1, 2; colunas = guarda, f2 (77 ms), f5 (158 ms), f8 (200 ms), f12 (283 ms), f18 (417 ms).
