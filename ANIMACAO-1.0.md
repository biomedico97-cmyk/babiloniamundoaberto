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
frame ortonormal e um soquete, sem suposição nenhuma sobre a orientação do osso.

### O erro que a primeira versão tinha, e o que ele mostrava na tela

**A lâmina saía a 40,5° da direção dos dedos.** Ninguém segura uma espada assim: isso é a mão de
quem aponta. Na tela lia-se como espada espetada na ponta dos dedos, não empunhada — e era
exatamente a reclamação. Medido no modelo antes da correção:

| dedo | distância do nó ao eixo do cabo |
|---|---|
| indicador | 0,0 mm |
| médio | 22,0 mm |
| anelar | 38,0 mm |
| mindinho | 44,0 mm |

Só o indicador encostava no cabo, e essa distância não mudava em nenhum frame, parado ou
golpeando: a espada estava montada torta no pulso, não solta.

A causa estava na definição do eixo. O código tomava o eixo do cabo como algo entre a linha da vida
e a junta do indicador, ou seja, **quase paralelo aos dedos**. Numa empunhadura real o cabo
**atravessa** a palma: ele deita na prega que vai do lado do mindinho para o lado do indicador, e
os quatro dedos fecham por cima dele. A lâmina sai perpendicular aos dedos, ~90°, não 40°.

### O soquete correto, achado por varredura

O eixo do cabo passou a ser a **linha dos nós** (`Index1 − Pinky`), que atravessa a palma, e a
posição do cabo dentro da mão foi procurada numericamente em vez de estimada: para cada
deslocamento ao longo dos dedos e ao longo da normal da palma, mediu-se a distância das falanges
(nós 2 e 3 dos quatro dedos) até o eixo. O mínimo cai rente aos nós e a 3,5 cm para o lado da
palma.

| grandeza | valor medido |
|---|---|
| eixo do cabo (linha dos nós) no frame do pulso | `(0.938, 0.292, -0.184)` |
| ângulo entre a lâmina e os dedos | **72,4°** (era 40,5°) |
| ângulo entre a lâmina e o antebraço, parado / na guarda | 74,7° / 69,2° |
| largura da mão (`Index1 → Pinky1`) | 0,0786 m |
| punho até os nós (`RightHand → Middle1`) | 0,0959 m |
| centro do cabo no frame do pulso | `(-0.0152, 0.0922, -0.0383)` |
| punho / comprimento total da espada | 0,112 m / 0,806 m |

Resultado, agora, com o punho fechado (distância de cada falange ao eixo do cabo, e onde ela cai
ao longo dele):

| dedo | nó 1 | nó 2 | nó 3 | posição ao longo do cabo |
|---|---|---|---|---|
| indicador | 37,9 mm | **6,4 mm** | 12,2 mm | +37 mm |
| médio | 31,9 mm | **4,8 mm** | 19,4 mm | +7 mm |
| anelar | 33,8 mm | **9,0 mm** | 8,5 mm | −20 mm |
| mindinho | 37,9 mm | **13,2 mm** | 11,9 mm | −46 mm |

É isso que distingue uma mão fechada de uma mão apoiada: as falanges que abraçam o cabo ficam
entre 5 e 19 mm dele, e cada dedo ocupa um trecho diferente ao longo do cabo, do indicador ao
mindinho — o punho inteiro cabe nos 112 mm do cabo. Os nós 1 ficam a ~35 mm porque o dedo ainda
está saindo da palma, e é assim numa mão de verdade. Os mesmos números valem durante os três
golpes (pior falange: 20 mm), porque a espada é filha da mão e o transform relativo não deriva.

### O polegar, e por que ele fica de fora

O polegar **não toca o cabo**, e isso é limite do modelo, não código faltando. Medido: o nó dele
está a 60,0 mm da linha dos nós e o polegar inteiro mede 55,0 mm — o nó não alcança a linha por
onde o cabo obrigatoriamente passa. Com o cabo já na posição correta, dentro do punho, o nó do
polegar fica a 86,9 mm do eixo do cabo, de modo que **mesmo esticado na direção exata a ponta para
a 31,8 mm dele**. Uma varredura por todas as rotações possíveis da base confirma que nenhum ângulo
o encosta. E aproximar o cabo até o polegar sai caro: medido, a pior falange dos quatro dedos
saltaria de 19 mm para 73 mm e a mão deixaria de segurar a espada. Então o punho fecha com quatro
dedos, e o polegar acompanha a curvatura do punho sem tocar o metal. Mudar isso exige um modelo
com polegar mais longo ou mais alto na palma.

### Como os dedos fecham

Por curva, não por pose. `gripFrame()` devolve `curl` (dedos × palma) e `palm` (normal da palma);
cada falange recebe a rotação que falta para o elo atual alcançar o alvo, medida das **posições de
mundo** de osso anterior/atual/próximo. Duas armadilhas que continuam valendo:

* ângulo lido de `bone.quaternion.invert().multiply(child.quaternion)` — os filhos da mão no rig
  mixamo carregam ~90° de torção de bind, a conta estoura e o clamp zera a correção;
* a terceira falange não tem osso (não existe `Index4`), então ela dobra direto pelo alvo; o resto
  é medido.

Uma terceira, achada agora no próprio teste: `extractRotation(sword.matrixWorld).premultiply(hand.matrixWorld)`
aplica a rotação do pulso **duas vezes** — o eixo da lâmina saía `(0.653, 0.536, -0.535)` em vez do
correto `(0.938, 0.292, -0.184)`, e todas as distâncias medidas contra ele vinham erradas. O eixo no
frame do pulso é o quaternion **local** da espada.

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

`tools/preview-daniel-empunhadura.png` — close do punho, linhas = parado, guarda, golpe 0, golpe 2;
colunas = quatro ângulos em volta da mão. Nas duas últimas linhas os dedos aparecem cruzando a
madeira do cabo, que é o que a mão fechada deve mostrar; o polegar fica ao lado, sem tocar, pelo
limite medido acima. Para o close funcionar foi preciso corrigir um erro que afetava as duas
ferramentas de exportação: `getVertexPosition()` devolve o vértico deformado **sem** a matriz mundo
da malha, então a malha saía na escala do GLB (1,88 m) enquanto ossos e espada estavam na escala da
raiz — o recorte em volta da mão não achava vértice nenhum e a folha do corpo inteiro desenhava o
personagem na escala errada.

`tools/preview-daniel-combat-lado.png` · `tools/preview-daniel-combat-tresquatro.png` — linhas =
variantes 0, 1, 2; colunas = guarda, f2 (77 ms), f5 (158 ms), f8 (200 ms), f12 (283 ms), f18 (417 ms).
