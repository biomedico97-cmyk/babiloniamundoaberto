# Babilônia — Palácio de Nabucodonosor

Protótipo visual original independente, inspirado livremente pela arquitetura da Mesopotâmia. Não é uma reconstrução arqueológica nem uma cópia de Hôtel Aurelia.

## Executar localmente
Requer Node.js ou Python 3, navegador com WebGL 2, aceleração de hardware ativada.
```bash
cd dist
python -m http.server 8080
```
Abra http://localhost:8080. Todas as dependências de execução estão incorporadas em dist/vendor. Não precisa instalar Blender, npm ou obter chaves de API.

WASD / setas movem, mouse ou arraste para olhar, E abre informações nas áreas sinalizadas; Esc retorna ao menu. No celular use os botões direcionais e arraste para olhar.

## Arquitetura
- engine.js: cena procedural, materiais PBR com mapas procedurais de cor e relevo, instanciamento de geometrias repetidas, interface e controle de primeira pessoa.
- Reflector.js: reflexão planar em tempo real da piscina; shader GLSL altera coordenadas para simular ondulações.
- Shader de pós-processamento: reconstrução de posição a partir de profundidade, integração de neblina em 16 amostras ao longo do raio de visão, raios de luz aproximados analiticamente, gradação e vinheta. Não é path tracing, iluminação global ou volumetria com sombras fisicamente corretas.
- Web Audio: ruído ambiente filtrado e passos sintetizados localmente, não áudio FAL.
- Cenário inteiramente procedural: sem GLB de personagem, Tripo, FAL ou Scenario neste protótipo. Assets externos podem ser incorporados posteriormente pelo GLTFLoader.
- Modos leve, equilibrado e alto; ajuste de resolução interna e reflexos, sombras e densidade.
- Três locais de interesse, colisões simples no plano XZ. Sem NPCs, combate, campanha ou física avançada.

## Validação
Sintaxe JS validada com node --check. O navegador remoto utilizado não oferece WebGL 2; verificou-se a mensagem de indisponibilidade, mas não foi possível renderizar a cena nem medir FPS. Os 30–60 FPS são meta e não resultado verificado. Testar em GPU real antes de expandir o projeto.
`node tools/test-hdr-textures.mjs` confere a sonda HDR (orientação, alcance, direção do pico, filtros) e as medidas gravadas em `dist/assets/royal-pbr/measure.json`; é teste de matemática e de arquivo, não de imagem. Ver `RENDER-5.1.md`.

## Licença
Three.js é incluído com seu arquivo de licença MIT em dist/vendor. O código e a cena deste protótipo foram criados para o projeto do usuário.

## Versão 0.2 — reconstrução visual
- Atlases originais gerados por IA, convertidos para WebP, com cerâmica azul, pedra, madeira, metal e quatro tipos de painéis ornamentais. Albedo realçado e mapas aproximados de relevo/roughness calculados em runtime.
- Portão arqueado em geometria 3D, tijolos danificados, relevos em painéis com bump mapping, folhas individuais e folhagem mais detalhada, chanfros leves e contato de sombra procedural.
- Iluminação menos difusa e menos névoa, céu ambiental, reflexos redimensionados, atualização de sombras estáticas e reflexo a cada 2–3 quadros e renderização com resolução moderada em dispositivos móveis. Modo leve sem pós-processamento volumétrico.
- Tripo autenticou, mas a API recusou a geração durante a preparação por saldo insuficiente. Nenhuma chave está em arquivos ou frontend. Não há modelo Tripo nesta versão.
- O desempenho e a renderização precisam ser validados em hardware com WebGL 2.

## Versão 0.3 — guardiões do palácio
- Modelo GLB original fornecido pelo usuário, gerado no Tripo Studio. Dois guardiões de cerca de 3,25 m, posicionados simetricamente antes do portal, com sombras, reflexo na piscina e colisão. Reutilizam geometria e material com InstancedMesh.
- Cópia otimizada: 19.998 triângulos preservados, albedo 2K, normal e metal/roughness 1K, índices de 16 bits e tangentes inválidas removidas; tamanho reduzido de 4.372.040 para 1.932.332 bytes. O leitor local suporta GLB estático simples, não é um substituto genérico do GLTFLoader.
- Asset sujeito às condições de licença do plano Tripo utilizado. Projeto mantido privado, para demonstração não comercial.

## Versão 0.4 — céu natural
- Dois panoramas esféricos originais de 3072×1536 (dia/noite), com nuvens derivadas de uma placa fotográfica gerada por IA, extração e projeção angular, horizonte atmosférico e volume de nuvens distantes pré-calculado. Sem raymarch de nuvens por quadro. Em celular, reduz a textura visual a 2048×1024 para poupar memória.
- Sol e lua alinhados com a posição da luz direcional; céu e iluminação ambiental filtrada PMREM mudam em conjunto com o controle de horário. A piscina reflete o novo ambiente.
- O script reproduzível `tools/bake_sky.py` usa NumPy, SciPy e Pillow com a placa `tools/cloud-plate.png`. As texturas finais WebP são usadas diretamente pelo jogo; nenhuma dependência Python é necessária para jogar.
- Céu estático por período (dia/noite), não uma simulação meteorológica ou HDRI capturada fotograficamente. Atmosfera e luz são aproximações, não renderização física completa.

## Versão 0.5 — vento e nuvens em movimento
- A atmosfera, estrelas e discos solares/lunares foram separados da camada de nuvens com transparência. Um shader GLSL WebGL 2 desenha o céu a distância infinita, deslocando exclusivamente as nuvens principais em cerca de 0,32 grau por segundo com deformação sutil e repetição contínua.
- O céu usa duas amostras de textura por fragmento visível, sem raymarch volumétrico em tempo real. O reflexo planar da água acompanha a animação quando atualizado; a iluminação ambiental PMREM permanece pré-calculada, sem sombras móveis de nuvens.
- Nuvens muito distantes junto ao horizonte continuam pré-calculadas. Se uma textura animada não carregar, o céu estático da versão anterior permanece disponível.
- Resolução visual 3072×1536, reduzida para 2048×1024 em telas de toque. As três novas texturas WebP totalizam 651.010 bytes.

## Versão 0.6 — aves e ciclo de luz
- Dois bandos com 14 aves procedurais de silhueta tridimensional, instanciadas em três chamadas de desenho (corpos, asas esquerdas e direitas). Batidas de asas independentes, voo planado, trajetórias e alturas distintas; recolhem-se ao anoitecer.
- Ciclo automático enquanto o jogador explora: 100 s de dia, 28 s para anoitecer, 75 s de noite e 28 s para amanhecer. O botão de horário inicia ou inverte a transição manualmente.
- Sol percorre uma trajetória atmosférica ilustrativa; nuvens douradas e rosadas, crepúsculo, estrelas e lua surgem progressivamente. Iluminação direcional, neblina, sombras e tochas acompanham a fase. Reflexos planares acompanham a renderização.
- As texturas claras retiram o disco solar/lunar fixo e o shader desenha os discos e halos móveis. A iluminação ambiental é uma aproximação baseada em PMREM pré-calculado, não GI dinâmica nem calendário solar astronômico. Aves procedurais sem necessidade de assets externos.
- Validado o código JS e os estados de céu, incluindo matrizes finitas e movimento das aves. A qualidade visual e FPS ainda devem ser conferidos em um dispositivo WebGL 2.

## Versão 0.7 — Daniel e a cidade viva
- Personagem original do usuário, rig e caminhada/corrida do Tripo. Modelo GLB único de 2,72 MB, aproximadamente 39,8 mil triângulos, 65 ossos, albedo 2K e mapas auxiliares 1K. Descompressão meshopt offline e remoção do deslocamento horizontal das animações para o controlador de movimento. O GLTFLoader oficial do Three.js carrega o esqueleto e animações.
- Câmera em terceira pessoa por padrão, primeira pessoa opcional. WASD/setas, Shift para correr, Espaço para pular, botões de toque equivalentes. Colisões horizontais existentes preservadas; salto não permite atravessar objetos. Idle e salto são animações procedurais provisórias, não motion capture; transições suavizadas.
- Ambiência de aves durante o dia e de vozes distantes no crepúsculo/noite, com fades e controle de som. Aves sintetizadas proceduralmente e três vozes sintéticas com orações originais em português, eco e panorâmica estéreo. Interpretação artística; não são gravações de cidadãos nem reconstrução histórica. Áudio inicia após interação com o botão Explorar; pode ser desligado.
- Verificado offline: GLTFLoader carrega a geometria, esqueleto e clips; poses animadas finitas e alterações de silhueta verificadas, sintaxe JS e MP3 válidos. A aparência final, mistura de som no navegador e FPS ainda precisam ser avaliados num dispositivo WebGL 2.

## Versão 0.8 — materiais do Caldera
- Integração de material PBR a partir de [Caldera](https://github.com/gokayfem/caldera), commit `fdb4531883a0b3e6bc83e0d16bfedba756676626`, por gokayfem (MIT). Avisos MIT e dependências GLSL em `dist/assets/caldera/`. Os shaders pré-compilados e o passe de relevo de referência ficam em `tools/caldera/`.
- Cerâmica vidrada em mosaicos e no fundo da piscina, cedro nas portas e vigas, metal martelado e latão nos ornamentos, reboco combinado à textura original da alvenaria. Tijolos lapis-lazúli, piso e demais assets preservados.
- As quatro superfícies do shader (cerâmica, reboco, cedro e latão) foram geradas offline com ModernGL/Mesa EGL, 512², usando as amostras do repositório. O cobre martelado usa o conjunto de mapas fornecido. Cores ajustadas ao projeto. Mapas compactados em WebP, base sRGB, normal +Y e ORM (oclusão R, rugosidade G, metalicidade B) lineares. Não são medições físicas nem ray tracing.
- O render usa Three.js MeshStandardMaterial, mapas compartilhados e fallback procedural caso algum arquivo não carregue. Os novos mapas somam cerca de 2,71 MB. Sem processamento GLSL extra por quadro além do PBR padrão.
- Reproduzir: clonar Caldera no commit acima, instalar suas dependências, executar `SIZE=512 python scripts/bake.py 4 5 6 7` (em ambiente Linux headless, adicionar `backend='egl'` na criação do contexto ModernGL); executar `python tools/pack_caldera.py /caminho/caldera` na raiz do projeto.
- Validado: compilação e execução dos quatro shaders de geração, mapas finitos, sintaxe JS e integridade das imagens. A avaliação visual do jogo completo e FPS requerem navegador com WebGL 2.

## Versão 0.9 — áudio ambiente pontual
- Substituída a cama contínua de tweets por uma gravação real de gaivota, avphillips, Gull 2.ogg (domínio público), filtrada com início/fim suave. O evento de 5,7 s é disparado apenas quando um bando entra no raio horizontal de 32 m do jogador; rearma além de 40 m, com intervalo global mínimo de 18 s. Volume reduzido e atenuação por distância, panorâmica ligada à direção da câmera. Sem loop ou chamadas noturnas.
- Substituídas as vozes em português pela bênção de Daniel 2:20–22, em aramaico bíblico. Pronúncia fonética aproximada sintetizada com vozes árabes eSpeak NG, não validada por falante ou linguista. Mix de 36 s, dispara uma vez por entardecer, sem loop. Texto e fonemas em `tools/aramaic-prayer.txt`. Créditos em `dist/assets/audio-credits.txt`.
- Os arquivos antigos foram removidos. Verificados duração e sintaxe; a naturalidade e o volume final precisam de teste auditivo no dispositivo do jogador.

## Versão 1.0 — salto FBX e piscina
- Retarget offline de `Jump.fbx` fornecido pelo usuário (Mixamo, 31 quadros a 30 fps, 1 s). 41 articulações correspondem diretamente ao rig de 65 ossos; 24 dedos ausentes usam pose original. Rotação de referência corrigida para frente +X; deslocamento horizontal removido; pés alinhados ao piso e altura do salto extraída do FBX (pico 1,17 m). O clip está incorporado no GLB existente, sem duplicar modelo/texturas. `tools/retarget_jump.py` reproduz a conversão.
- Piscina de cerca de 0,71 m de profundidade, abertura no pavimento, borda transponível e fundo de cerâmica. Daniel caminha dentro/fora com velocidade reduzida e transição de altura. Salto na água é mais curto. Caminhada na água reutiliza o clip de caminhar desacelerado; não é natação nem simulação de fluido completa.
- Até quatro ondulações de contato no shader refletivo, 32 partículas de respingo reutilizadas, efeito de som sintetizado e câmera acima da superfície.
- Validado offline por GLTFLoader: clips de caminhada, corrida e salto; 61 poses de salto com caixas de contorno finitas e altura coerente. Testada a curva de altura e a transição do piso da piscina. Sintaxe JS válida. A aparência, sonoridade e FPS do jogo no dispositivo WebGL2 ainda devem ser confirmados.

## Versão 1.1 — Jardins Suspensos
- Segunda área explorável, interpretação artística original dos Jardins Suspensos: praça, três terraços a 2,4 / 4,8 / 7,2 m, escadas, mirante real de colunas lapis-lazúli e detalhes de latão, fontes e seis cascatas. Reutiliza mapas do Caldera e texturas de pedra do palácio.
- Vegetação: atlas original gerado por IA, recortado para quatro WebP RGBA em 512² (murtas, trepadeiras, frondes e flores), aproximadamente 627 KB. Folhagens em planos recortados cruzados, com troncos e ramos geométricos, variação de escala/cor e vento no shader. Não são árvores inteiramente modeladas folha a folha.
- Água com normal map dinâmico e material PBR; cascatas com shader animado, spray de partículas e ruído ambiente sintetizado que aumenta perto das fontes. Sem simulação física de fluidos.
- Botão Ir ao palácio/Ir aos jardins alterna as áreas, mantendo as posições intermediárias. O jardim abre por padrão. As duas zonas preservam Daniel, câmeras, salto, ciclo de luz, pássaros e orações. Jardim tem três pontos de interesse, barreiras em jardineiras/fontes e níveis transitáveis por escadas. Não é ainda uma transição fisicamente contínua entre zonas.
- Teste offline: 83 grupos/meshes, cerca de 2.322 instâncias e 46 mil triângulos da geometria do jardim (excluindo Daniel, céu e pós-processamento), caminho central livre do início ao mirante e colisões verificadas. Texturas alpha verificadas. Navegador de QA retornou WebGL 2 indisponível; renderização e desempenho no aparelho do usuário ainda não verificados.

## Versão 1.2 — fogo volumétrico

As 14 tochas do palácio e jardins usam um shader 3D com ray marching de 18 amostras, ruído procedural animado, gradiente emissivo, partículas de brasas e iluminação pontual oscilante. A intensidade acompanha o ciclo dia/noite existente. Não são necessários vídeos ou texturas adicionais. O shader foi compilado e renderizado em Mesa/EGL; recomenda-se validar o desempenho no dispositivo de destino.

## Versão 1.3 — natação de Daniel

Animação `swim` retargeteada do arquivo Swimming.fbx fornecido pelo usuário (41 articulações, 137 frames, 4,53 s), com ciclo contínuo e deslocamento controlado pelo jogo. Daniel entra em natação no interior da piscina do palácio, desacelera as braçadas quando parado, volta a andar ao sair; câmera baixa, ondulações, respingos e água parcialmente transparente acompanham a ação. Os clipes existentes foram preservados. Validados os dados da animação, posição da cabeça e limites da piscina; teste visual no navegador ainda necessário.

## Versão 1.4 — piscina e mergulho

Piscina de 2,50 m de profundidade, com fundo e paredes revestidos e cáusticas animadas. Pressione C ou Mergulhar enquanto nada para descer até 2,05 m; Emergir ou Espaço para retornar. A câmera acompanha o mergulho em primeira e terceira pessoas, com distorção, absorção de cores, bolhas e áudio abafado. A água usa ondas, reflexão dependente do ângulo de visão (Fresnel), transparência e refração em espaço de tela na qualidade Alta. Foram removidos os sons de água sintetizados; a entrada e as braçadas usam quatro trechos de gravação real de respingos (gradha, domínio público; créditos em assets/audio-credits.txt). Os shaders de superfície e pós-processamento foram compilados em Mesa/EGL, e a lógica de profundidade foi validada. WebGL 2 indisponível no navegador de prévia: validação visual e de áudio no dispositivo final ainda necessária.

## Versão 1.5 — Humanoit + VibeTextureDesigner

- **Humanoit** (Avetis Zakharyan; MIT, commit `7c9c8984a696cb7cc65d9bc0a5bf421b79cc6da4`, https://github.com/azakhary/humanoit): integração do algoritmo `reliefTile` original para microporos e do esquema de movimento harmônico do idle de `src/motion/clip.js`, adaptado ao Mixamo. O normal e o mapa metallic/roughness originais do Daniel recebem refinamento somente nas regiões de pele aproximadas pela máscara de cor do atlas; albedo, geometria, rig e os quatro clipes importados não foram alterados. Nenhum modelo, roupa, textura restrita ou pacote proprietário do Humanoit foi incluído.
- **VibeTextureDesigner** (Cortez Productions; MIT, commit `e0cb5af87256ce561c87eb9274826025fae0a7a1`, https://github.com/ViniCortez/VibeTextureDesigner): compositor Python original gerou mapas PBR de latão com leve oxidação e pedra do Caldera com variação mineral sutil. A superfície é uma textura repetível, não um bake de desgaste específico de cada objeto. O empacotamento ORM foi feito em Pillow de forma equivalente porque Rust não está instalado. Mapas WebP locais, sem editor ou processamento pesado em tempo real. As texturas Caldera continuam como fallback. Licenças incluídas em `dist/assets/vtd/`.

### Regeneração offline (sem modificar o motor)
```sh
git clone https://github.com/azakhary/humanoit.git
git clone https://github.com/ViniCortez/VibeTextureDesigner.git
# Use os commits fixados acima. Python com numpy, pillow e scipy; numba opcional.
python tools/bake_vtd.py ./VibeTextureDesigner
# INPUT é a versão anterior do GLB, não a já refinada.
python tools/bake_daniel_skin.py /caminho/daniel-original.glb dist/assets/daniel.glb
```

Verificação: todos os buffers de geometria/rig/animação e albedo foram comparados byte a byte com a versão 1.4. GLTFLoader e AnimationMixer testados em Node, com imagens simuladas; o novo idle de 45,3 s foi reproduzido e as transições verificadas. Mapas PBR gerados e inspecionados; validação visual em navegador WebGL2 ainda pendente.

## Versão 1.6 — água cristalina e luz volumétrica

Removido o Reflector da piscina e a passagem extra de refração que criava o aspecto de espelho. A superfície é agora um material transparente com ondulações animadas e brilho direto discreto, sem captura de reflexos do cenário. O pós-processamento integra 12 amostras apenas no segmento de cada raio visível que atravessa o volume real da água, limitado pela profundidade da cena. Os raios de iluminação seguem a direção solar/lunar com desvio aproximado pela refração; um padrão de ondas compartilhado cria feixes e cáusticas móveis no fundo e paredes. Durante o dia a luz é quente; à noite azulada e mais suave. A visão subaquática continua com absorção de cores e distorção, e os controles de mergulho, bolhas e áudio foram preservados.

Compilados e renderizados os shaders GLSL de superfície transparente e feixes em Mesa/EGL; testadas direções diurna e lunar, variação espacial, opacidade e valores finitos. A aparência final e FPS no navegador WebGL2 do dispositivo ainda precisam ser verificados. A iluminação da piscina é uma aproximação procedural em tempo real, não uma simulação óptica completa.

## Versão 1.7 — água mais natural

Ajuste de direção artística solicitado: reduzir a intensidade e o contraste das cáusticas e dos feixes, suavizar os padrões repetitivos e desacelerar as ondas. Brilho, tonalidade e partículas subaquáticas reduzidos. Sem reflexo de espelho; preservados profundidade, transparência, luz solar/lunar, natação, mergulho e áudio. Teste de shader em Mesa/EGL comparou os mesmos raios da versão anterior: redução média aproximada de 79% na contribuição volumétrica diurna e 90% na lunar; a aparência final depende do dispositivo e não foi conferida no navegador.

## Edição 2.2 — Three.js r188 (21/12/2026)

- Dependência fixada em `three@0.188.0`. Pacote oficial npm verificado pelo SHA-512 do lockfile. Núcleo e módulo WebGL distribuídos sem minificação conforme o pacote oficial; GLTFLoader, BufferGeometryUtils, SkeletonUtils e Reflector também na mesma revisão, com imports locais para uma única instância do motor.
- Mantido WebGLRenderer/WebGL 2, sem migração para WebGPU. Substituído PCFSoftShadowMap (removido no renderer) por PCFShadowMap. Não houve alteração de modelos, texturas, sons ou layout dos locais.
- Verificação: `node tools/test-three188.mjs` lê os seis GLBs, percorre seis estados de Daniel em 270 quadros, constrói cidade, mercado (12 NPCs), jardins e salão, testa mergulho, aves e referências dos chunks GLSL. Testes CPU com imagens/canvas simulados; não confirmam pixels.
- Sete programas GLSL personalizados (céu, volume, bolhas, cascata, água, fogo, faíscas) compilados e vinculados em OpenGL ES 3.2 Mesa com chunks r188 e prefixo de ShaderMaterial simulado. Este teste não substitui a validação da renderização integrada do WebGL.
- A prévia Chrome não conseguiu criar contexto WebGL por GPU desativada no navegador remoto, limitação que já ocorria em r180; renderização final, áudio e FPS em celular continuam pendentes. A migração altera a resposta PBR em materiais, portanto a aparência pode sofrer pequenas diferenças.
- Versão anterior preservada no histórico do Site (versão 21, commit d912be4f201ca6db825179355115f172678c27b3).

## Edição 2.3 — Gaussian Splat Lite (piloto opt-in)

Mantém Three.js r188 e o WebGLRenderer clássico. O pacote oficial `gaussian-splat-lite@2.0.0` (Apache-2.0, licença e atribuições em dist/vendor/splat) é importado sob demanda; seus módulos Three.js auxiliares são da mesma revisão e compartilham o núcleo existente. O jogo padrão não baixa o pacote nem o PLY. Nenhum crédito de geração foi utilizado.

No Palácio, o novo botão Gaussian no canto superior direito carrega uma amostra de 60.000 gaussianas no guardião direito. O esquerdo permanece como comparação. O PLY de 4,08 MB foi construído de forma determinística a partir da malha e textura do leão alado Tripo já pertencente ao projeto, por `python tools/bake_guardian_splats.py`. São amostras de superfície com anisotropia e cores derivadas da textura, não uma captura fotogramétrica treinada; não reproduzem iluminação dinâmica PBR nem garantem maior fotorrealismo. As colisões originais são mantidas. Desligar, sair do Palácio ou uma falha durante a preparação restaura a geometria original; o modo nunca é ativado automaticamente.

Validação: o CLI oficial leu os 60.000 splats e gerou um RAD LOD de teste (101.553 nós, 1,62 MiB; não distribuído nesta edição). O teste `node tools/test-guardian-splats.mjs` valida o PLY, identidade das classes Three.js, posição, alternância, cancelamento, fallback e mudança de local com renderização simulada. `node tools/test-three188.mjs` passou novamente. O Chrome remoto continua sem contexto WebGL2 (GPU desativada), logo a renderização real dos Splats, FPS e qualidade visual em aparelho físico ainda não foram confirmados. Versão 22 preservada para rollback.

## Edição 2.4 — estudo óptico e acabamentos reais

Experimento local independente com Prisma Render (branch dev, commit 435e4758db988f291ff25df751ffee01ba24abfa). O teste óptico C++20 do repositório passou, e `tools/prisma_royal_study.cpp` renderiza três esferas de referência (ouro, bronze, mármore) com 8.294.400 amostras no total. A imagem `dist/assets/royal-pbr/material-study.webp` é uma referência offline, não uma captura do jogo nem uma reprodução exata das texturas. O motor experimental não é distribuído nem integrado ao runtime (não foi encontrada licença explícita no checkout consultado).

Nove mapas PBR originais de 512×512 gerados pelo script determinístico `tools/bake_royal_materials.py`, com cor base sRGB, normal tangencial e ORM linear (oclusão, rugosidade, metalicidade). Ouro menos saturado, bronze envelhecido discreto e mármore marfim com veios suaves. Aplicados ao pátio, portal e salão reais, com fallback aos materiais anteriores. Sem mudanças de arquitetura, iluminação, céu, Daniel, água, animações, bairros ou configuração do Gaussian (desativado por padrão). Sem dependência adicional ou serviços pagos no runtime. Three.js r188 permanece com WebGL2. A versão 23 continua disponível no histórico.

Os testes de CPU não validam a aparência integrada nem a taxa de quadros em um dispositivo real; o Chrome remoto já apresentou GPU desativada nas versões anteriores.

## Edição 2.5 — iluminação arquitetônica do salão real

Estudo do repositório [C++ 3D Styles](https://github.com/petergpt/cpp-3d-styles), revisão 21d98c164488e72c8a36d21b4824247d39ea9118, em particular `films/night-shift/film02/lobby/light.h`: iluminação ambiente diferenciada entre interior/exterior, fontes práticas locais e consulta a um campo de contato no piso. Implementação JavaScript/GLSL original, sem incorporar o código C++ ou seus assets. O Three.js r188 e as texturas da edição 2.4 são preservados.

- Materiais isolados do salão aplicam redução da luz ambiente externa de acordo com a distância da entrada, uma pequena aproximação de luz rebatida pela pedra e intensidade dia/noite. Não se trata de iluminação global com ray tracing.
- Campo de contato estático de 256×256 em R8 (64 KiB de dados), derivado dos volumes de colisão das paredes, bases, bancos e objetos. Amostrado na mesma passagem PBR, sem render target adicional nem sobreposição de planos. Atenuação apenas próxima ao chão.
- Feixes solares discretos no pós-processamento existente: projeção para as aberturas do clerestório, limitados ao volume do salão e à profundidade opaca. Não simulam oclusão de cada coluna; à noite o feixe solar é desativado. O efeito da piscina permanece intacto.
- Quatro tochas volumétricas reais no salão, com alcance curto e decaimento quadrático; duas lâmpadas suspensas com luz mais suave. Sem bloom adicional. O custo de duas tochas adicionais pode variar por aparelho.

Validação: `node tools/test-royal-lighting.mjs` verifica campo de contato, isolamento de materiais, uniformes e transições, quatro tochas e seis fontes locais. Testes r188 e Gaussian anteriores passaram. Compilação/link em Mesa GLES3 do pós-processamento completo com blocos de tone mapping omitidos e da injeção PBR em harness reduzido. Não equivale à verificação WebGL da cena integrada; aparência e FPS em celular permanecem pendentes. A versão 24 (2.4) permanece no histórico para rollback. Nenhum crédito externo usado.

## Edição 2.6 — Nobre babilônica (NPC Superbot)

Modelo original GLB fornecido pelo usuário, feito no Superbot. O upload original não foi alterado. `tools/prepare_noblewoman.py` repactua as texturas PBR (cor 2K, normal e metal/rugosidade 1K), mantém os 30.000 triângulos e 24 ossos, reduz 12.763.336 bytes para 4.257.680 bytes. A curta pose original não era um ciclo de caminhada. O script transfere as rotações globais do clip walk de Daniel (+X) para o esqueleto da nobre (+Z), mapeia a coluna em ordem hierárquica e corrige a altura da pelve usando os vértices skinned dos pés; cria também um idle com braços relaxados. Não foi necessário usar créditos ou gerar novamente o modelo.

A NPC é carregada sob demanda ao entrar no Palácio e percorre quatro pontos no corredor central do salão, com breves paradas, giros suaves, transição walk/idle e parada por proximidade do jogador. Usa um AnimationMixer, a iluminação existente e sombras somente acima da qualidade baixa. Não é um sistema de navegação geral, diálogo ou simulação de tecido. Em outras áreas, permanece invisível e não recebe atualizações. Se o GLB não carregar, o jogo continua.

`node tools/test-noblewoman.mjs`: valida o GLB, esqueleto, duas animações, rota contra os colliders do salão, 80 s de caminhada, parada perto do jogador e sombra na qualidade baixa. Limite inferior do modelo em movimento medido de 1,109 a 1,121 m (piso 1,12 m). Testes CPU/Three.js com decodificação de imagem simulada, sem inspeção visual do tecido, dos materiais ou FPS em dispositivo físico. Edição 2.5 preservada no histórico.

## Edição 2.7 — substituição da nobre animada

GLB `nobre_babilonia_animada.glb` fornecido pelo usuário substitui o asset da edição 2.6. Mantidos os clips autorais **Walk (1 s)** e **Idle (4 s)** em vez das animações retargeted de Daniel. Apenas nomes normalizados para minúsculas e texturas compactadas pelo script `tools/repack_noblewoman.py`; todos os dados de geometria, esqueleto e amostras de animação foram verificados byte a byte. Tamanho reduzido de 12,80 MB a 4,24 MB. Velocidade de patrulha 1,08 m/s, taxa de reprodução acompanhando a velocidade para reduzir deslizamento dos pés. Mesma rota e comportamento do salão. Testes CPU de 80 s, altura dos pés e animações passaram, bem como os testes de regressão anteriores. Aparência da roupa e FPS em dispositivo físico ainda pendentes. Edição 2.6 preservada no histórico.

## Edição 2.8 — Babylon Animation Engine v1

`dist/babylon-animation.js` gera cinco clipes procedurais em pé (greet, talk, pray, look, carry) a partir de uma pose idle relaxada. Mapeia nomes de ossos Mixamo e Superbot (incluindo a ordem alternativa da coluna), infere o eixo frontal pelos ombros, usa mira por quaternion em espaço global, preserva pernas e posição da pelve e fecha os loops na pose neutra. Gera uma vez por rig a 20 Hz, clipes reutilizáveis com AnimationMixer. Não é IK de corpo inteiro, nem suporta arbitrariamente todo esqueleto humanoide; carry é gesto de carregar sem objeto, pray é gesto em pé. Corrida, caminhada, natação e salto continuam usando os clipes aprovados existentes. Nenhum serviço externo necessário.

Integração: nobre cumprimenta Daniel uma vez por aproximação e volta ao idle; comerciantes gesticulam ao perceber Daniel por perto, retornando ao repouso fora do raio. Nenhuma fala extra foi sintetizada. A saudação e conversa têm fallback para idle se o rig não for compatível. Outros três gestos disponíveis na API para cenas futuras, ainda não ativados no jogo.

`node tools/test-babylon-animation.mjs` testa ambos os rigs reais (24 e 65 ossos), pose não mutada, cinco clipes cada, fechamento de loop, movimento de mãos, pernas estáveis e saudação ao aproximar. Teste r188 inclui transição do comerciante. Testes de regressão de NPC, iluminação e Gaussian passaram. Decodificação de imagem simulada; ainda não há inspeção visual da deformação de roupas, interseções ou FPS no dispositivo real.

Registro inicial de preparação comercial em `COMMERCIAL_READINESS.md`. Não constitui validação de licenças. Audiência privada e versão 27 preservadas.

### 2.9 — Conversas com os habitantes
- Os 13 NPCs existentes (12 no mercado, uma nobre no palácio) têm perfis individuais e diálogos originais em português. Iniciam chamadas, conversam por proximidade e oferecem respostas selecionáveis.
- Seis comerciantes oferecem produtos, debitam o saldo em siclos e atualizam o inventário. Amat-Bel convida Daniel a visitar o trono; o objetivo aparece no HUD.
- Voz por síntese de fala do dispositivo, sem API paga; legendas e botão de repetição. A disponibilidade e a qualidade da voz dependem do navegador e do aparelho. Diálogos predefinidos, sem IA generativa, sem sincronização labial e com estado mantido somente durante a sessão.

### 3.0 — Locomoção humana
- Corrida do arquivo fornecido `Fast Run.fbx` (32 quadros a 60 fps, 41 juntas de origem) retargetada offline ao Daniel. O motor controla o avanço no cenário; preservam-se as fases de voo, ciclo contínuo e ajuste vertical.
- Os 12 avatares do mercado compartilham o novo clipe. Dois habitantes aceleram ocasionalmente em trechos longos, desacelerando perto do jogador; comerciantes continuam atendendo. A nobre possui um clipe convertido para seu rig de 24 ossos, mas mantém a rotina de caminhada e diálogo.
- Repouso de Daniel/mercado refinado com assimetria dos braços e movimento sutil dos ombros. O ZIP de Daniel3 contém apenas OBJ, MTL e texturas (sem esqueleto nem clipe); não foi possível importar uma animação de repouso desse arquivo. Geometrias e texturas existentes mantidas.
- Teste de locomoção: `node tools/test-locomotion.mjs`. Validação de rig, amplitudes, ciclo e contato com o piso em CPU, não uma inspeção visual em aparelho.

### 3.1 — Standing Idle original
- O arquivo `Dorchester3D.com_Standing Idle.glb` fornecido pelo usuário contém um ciclo Mixamo de seis segundos com 361 amostras. Transferido offline para 65 juntas de Daniel, com 41 correspondências de origem, 181 amostras a 30 fps, correção dos pés pela malha articulada e emenda contínua.
- O clipe `idle` importado agora tem prioridade sobre a pose procedural (mantida como fallback). O mercado compartilha o novo repouso, com fases individuais. Modelo, texturas, corrida, caminhada, salto, natação, gestos e diálogo preservados.
- Testes em CPU verificam duração, pose dos braços, continuidade, posição dos pés e ausência de deriva. Validação visual em celular permanece pendente.

### 3.2 — Substituição completa de Daniel
- O modelo antigo deixou de ser usado. A malha de 24.106 vértices, o material/texturas, as 34 juntas de deformação e o clipe idle são do GLB original fornecido `Dorchester3D.com_Standing Idle.glb`. Corrigida a escala da raiz e orientação +X sem modificar as geometrias ou texturas.
- Caminhada, corrida, salto e natação foram transferidas em espaço global para o novo rig, com correção de contato dos pés e altura da cabeça durante a natação. O repouso original foi mantido. Corrigida a diferença da base de rotação da corrida do soldado e reduzida a amplitude das pernas para a túnica.
- Motor de animação não altera mais os ossos em repouso antes de aplicar clipes. Mercado usa o novo modelo e conserva seu mapa UV, com variações de cor; as antigas texturas de roupas não são reutilizadas no UV novo.
- Testes de caminhada e corrida verificam posição no piso, orientação do quadril/ombros, duração e limites da malha. Prévia offline das poses foi inspecionada. Não há simulação física de tecido; poses extremas ainda podem deformar a túnica. A renderização WebGL 2 no celular precisa de conferência.

### 3.3 — Daniel SmartRig com caminhada nativa
- Substituição pelo modelo `Character_output.glb` enviado pelo usuário (8.475 vértices, 50 juntas). O arquivo `Animation_Walking_withSkin.glb` contém 150 canais de animação e nenhuma malha; os 50 ossos correspondem exatamente ao personagem, logo a caminhada nativa foi anexada sem retarget, com apenas correção vertical de contato dos pés.
- Repouso anterior, corrida, salto e natação retargetados para o novo rig; repouso com pés ligeiramente afastados. A caminhada de 1,033 s foi sincronizada com a velocidade de jogo.
- Original de 44 MB otimizado para aproximadamente 4,5 MB: albedo 2K, normal e metal/roughness 1K. Malha, pesos e UV originais preservados. O mercado compartilha a nova malha e clipes.
- Testes CPU verificam piso, orientação e estados, e inspeção offline das poses foi realizada. Ainda é necessário testar o render WebGL 2 no aparelho.

### 3.4 — Nobre do palácio Bel-Usur
- Novo NPC com modelo de 24.777 vértices do FBX original e as texturas PBR do GLB Tripo correspondente. Malha UE5 com 118 juntas; sem novas compras de créditos. O arquivo FBX `Open A_UE5` traz variação angular das pernas inferior a 0,1 grau, portanto não constitui uma caminhada utilizável. Os clipes `idle` e `walk` foram adaptados do Daniel existente ao novo rig A-pose, com ajuste de braços e contato dos pés.
- Rota independente no corredor central e diálogo por aproximação. O Daniel e a nobre anterior permanecem inalterados. O original fornecido não foi modificado.
- Teste CPU de 35s confirma os dois estados e o contato com o piso (desvio máximo de 2,7 cm); inspeção offline de duas poses e texturas. O render WebGL 2 no aparelho permanece a verificar.

### 3.5 — Mãos naturais no repouso de Daniel
- Corrigidas exclusivamente as 32 trilhas de rotação dos punhos e dedos do clipe idle. Palmas levemente voltadas ao corpo, dedos curvados gradualmente e ligeira folga da roupa. Postura das pernas e tronco mantida.
- Comparação em render offline e testes CPU de locomoção, Three.js e NPCs aprovados. Geometria, materiais, ações de caminhada, corrida, salto e natação permanecem byte a byte iguais à versão anterior. Validação no dispositivo móvel pendente.

### 3.6 — Mão direita no salto
- Corrigidas somente as 16 trilhas de rotação do punho e dos dedos da mão direita no clipe jump. Flexão máxima reduzida de 60,9° para 26°, com curvatura coordenada dos dedos. O movimento original do braço, a mão esquerda e o restante dos clipes foram preservados byte a byte.
- 161 poses amostradas no Three.js, quatro comparações de render offline e testes de locomoção aprovados. Conferência WebGL 2 no celular pendente.

### 3.7 — Cidade viva
- População simulada de 135 moradores sobre 100 rotas pedonais verificadas no mapa de colisões da cidade. Pontos de partida na ponte, Via Processional, margem do Eufrates e ruas dos bairros; modelos articulados aparecem apenas nas proximidades do jogador, com limite de 8/14/20 conforme qualidade leve/equilibrada/alta.
- Três modelos-base existentes (Daniel, nobre e nobrewoman), escala, tingimento de tecidos e fases de animação variados. Os cidadãos têm identidade e papel próprios, conversas por aproximação, diálogos com escolhas, quatro bancas de rua com mercadorias e compra pelo saldo existente, vigias, carregadores e encontros gestuais entre vizinhos.
- Durante o crepúsculo alguns moradores rezam; ao anoitecer a maioria caminha até pontos residenciais, 47 com porta de casa alcançável. Recolhimento visual apenas fora da proximidade do jogador; os interiores ainda não existem. Vigias e alguns habitantes permanecem nas ruas. Ao amanhecer as rotas recomeçam. Murmúrio ambiente reutilizado com volume baseado na densidade e no horário.
- Testes CPU de 135 identidades, trajetos livres, gestos, conversas, compra, limite de renderização, ciclo diurno/noturno e clipes de Daniel aprovados. Browser de prévia sem WebGL 2: aparência e FPS no aparelho permanecem a conferir. Nenhum novo crédito de geração utilizado.

## GNM Body — moradores originais (primeira versão)
Doze malhas diferentes e totalmente vestidas, geradas localmente do Google GNM Body V4 (commit 69a73d4, Apache 2.0, licença incluída nos assets). Têm diferenças de geometria, altura, proporções, paleta, cabelo e figurino; idade/sexo são aproximações artísticas e não parâmetros semânticos validados do GNM. O exportador usa rig colapsado de 64 articulações e seis clipes procedurais (idle, walk, talk, pray, look, carry). Não são retargets dos clipes de Daniel e não incluem expressão facial, cabelo por fios ou textura de pele fotorrealista. O total de aproximadamente 16 mil triângulos por modelo foi escolhido para NPCs de rua. Os originais de Daniel e da corte foram preservados; o mercado apresenta um modelo próprio por morador e a cidade reutiliza as doze bases entre os 135 moradores simulados. As variações carregam em paralelo de maneira compartilhada entre as zonas, sem chamadas externas de geração. Fallback para os NPCs anteriores em caso de falha de download.

Reproduzir (fora do browser): Python 3.12+; checkout GNM 69a73d4; pesos oficiais GNM Body V4 em Hugging Face; dependências numpy scipy absl-py etils jaxtyping fast-simplification. Executar `python tools/build_gnm_citizens.py /path/gnm_body.npz dist/assets/citizens` com o GNM no PYTHONPATH. Teste: `node tools/test-gnm-citizens.mjs`.

## Edição 3.9 — acabamento PBR dos cidadãos (estudo HumanGenProc)
Apenas técnicas gerais estudadas em HumanGenProc (https://github.com/SamG-Coder/HumanGenProc, revisão 63a1591, software MIT): materiais ligados à posição de repouso, campos em múltiplas escalas, poros e fibras, com diferentes respostas óticas. Reimplementação original em Python/GLTF, sem copiar anatomia, pesos, dados privados, calibrações ou shaders daquele projeto. Mantemos o modelo GNM, com a licença já incluída. `tools/bake_citizen_surfaces.py` produz atlas compartilhado de cor (sRGB), normal e roughness (verde no ORM). UVs projetadas em repouso, com separação por região (pele do rosto e corpo, linho, saia, adereços, cabelo/barba, olhos e couro); margens internas por tile e uma única primitiva por cidadão. A textura segue a deformação do esqueleto. Foram ajustados sobrancelhas, olhos, tonalidade regional, bordas de barbas, cabelo e decotes. A quantização de pesos em 16 bits preserva soma unitária e trilhas constantes são deduplicadas. Os mapas são opcionais: fallback mantém a cor por vértice e material fosco. As três texturas são compartilhadas em memória entre todos os moradores, não há chamada a serviço pago. Não são digitalizações fotorrealistas, e ainda não há expressão facial animada ou física de tecido/cabelo.
Reprodução: executar `python tools/bake_citizen_surfaces.py dist/assets/citizens` (numpy scipy Pillow) e o gerador GNM já documentado. Teste: `node tools/test-gnm-citizens.mjs` verifica UV, mapas, pesos, esqueleto, clipes e integração no mercado e na cidade. Render offline comparativo executado em quatro personagens; FPS móvel precisa de confirmação em aparelho WebGL 2.

### V41 — VFX Forge integration
Approved Inferno-inspired local volumetric torch shader with shared 32³ noise textures, original Forge function and thermal color, adjustable ray step count; legacy shader retained if textures fail. Cascade sheets, foam, soft droplets, and proximity/panned water audio, preserving the pool's transparency, existing swimming and sun/moon shafts. Optional paired arcane rifts in palace and garden entry courts (HUD Abrir portal), animated ring from Forge, spectral winged lion based on the existing Tripo model (hover/breathing, not a rigged combat monster). No full fluid solver, FFT, or new external paid assets. VFX Forge MIT: assets/vfx/VFX-Forge-LICENSE.txt.

### V42 — arcane encounter correction and ThreeRT assessment
Portal now available from every zone, moves Daniel to an explicitly selected viewing position in the palace/garden (P or HUD). Atravessar (T or walking through) switches to the paired court. The ring includes a geometric luminous fallback; a creature using the actual winged-lion mesh emerges in front of the player, or a procedural quadruped if the mesh cannot load. The encounter is optional and not a combat system. ThreeRT (meshy-dev/ThreeRT, commit 15030f3) evaluated separately: 24 upstream CPU tests passed (capabilities, effects, materials, physics); native GPU path tracing not tested because Rust and RT hardware are unavailable. The WebGL 2 renderer and GLSL VFX remain unchanged; native Android raster and hybrid/path rendering would require migration, not an interchangeable library.

### Daniel — motion calibration (v43)

The Blender procedural animation skill's locomotion guidance was used as an audit reference; the existing Mixamo-compatible Daniel GLB is retained byte-for-byte. Blender 4.3.2 imported the original 50-bone, 8,517-vertex rig and all five actions. Runtime rates use the distance actually traversed per frame, calibrated by the median of the left and right ankle rearward velocities during low-foot support on the normalized 1.8 m character. Walk/run/wade transitions preserve normalized phase. No skeleton or hand poses were edited. For nominal run speed 4.2 m/s the median support-speed mismatch changes from 1.237 to 0.001 m/s; this is an aggregate calibration metric, not a claim of no foot sliding at every frame. Jump clip and jump curve both last 1 second; unchanged. Run `node tools/audit-daniel-gait.mjs`, `node tools/test-locomotion.mjs` and `node tools/test-jump-hand.mjs` for CPU-only checks. WebGL visual acceptance still requires a GPU-capable browser.

### V44 — texturas do palácio sob HDR
A sonda reconstruída de `aaa-render.js` estava de cabeça para baixo: `DataTexture` usa `flipY=false` e o three lê `v = asin(dir.y)/pi+.5`, então o zênite caía no nadir e a irradiância vinha 3,4× mais do chão do que do céu. Corrigido, e o teto de radiação de 4,0 virou 41,7 no `sky-day.webp` com disco solar e glare na direção em que o Sol foi assado no panorama — o joelho do bloom e o ombro do ACES passaram a ter o que comprimir. `scene.environmentIntensity` externa recalibrada de 0,56 para 0,28; o salão, que usa `RoomEnvironment`, ficou como estava.
`tools/bake_royal_materials.py` derivava altura entre texels vizinhos sem dividir pelo tamanho do texel: o normal do mármore tinha 2 valores únicos e o do latão 4, ou seja, nenhum relevo em 8 bits. Agora a derivada é por unidade de UV, com ângulos medidos por material (6,7° a 9,4° de média), oitava fina no relevo e cavidade real no canal R do ORM, que antes era branco e não deixava `aoMapIntensity` fazer nada. Base e ORM desceram para 1024 e o normal ficou em 2048: ~100 MB de VRAM nos três acabamentos contra ~200 MB, com detalhe onde antes não havia.
Anisotropia 8 em mesa (4 em toque) no lugar do cap fixo de 4, inclusive no normal procedural, que não tinha nenhuma; dithering ligado nos materiais padrão para acabar com o banding após a curva de tone mapping. Reempacotar os normais com perdas foi medido e recusado: erro angular de 1,6° médio contra 9° de variação total.
Validação: `node tools/test-hdr-textures.mjs` e as 13 suítes anteriores passam; nada foi visto em GPU. Latão e `caldera/brass-normal` continuam planos porque dependem do VibeTextureDesigner ausente; ver `RENDER-5.1.md` para a lista completa de pendências.

### V45 — latão, curva de relevo e reflexo do salão
`tools/bake_brass_detail.py` resolve o metal que estava sem relevo nenhum: o normal do latão tinha 4 valores únicos em 768², e latão veste os metais da cidade, as fontes dos jardins e as bancas do mercado. Como as ferramentas que o geraram estão ausentes, a altura vem do que o próprio conjunto declara -- canal G do ORM e luminância do base, com martelado procedural por cima. Mediadas: 4 → 153 valores únicos, ângulo médio 7,67°, máximo 33,9°, 0,81 MB. Gerar em 1024 foi descartado por medida (o reamostragem sozinha dava 14,9° de inclinação contra 1,6° da oitava procedural mais larga) e o campo derivado leva um blur de um texel porque o ORM de origem tem perdas.
`normalFromHeight` tinha força presa ao tamanho do canvas; agora é por unidade de UV, com o mesmo valor exato nos 512 em uso, verificado por teste (3,57° em 512 e 1024). A afirmação da etapa anterior de que essa curva superestimava o relevo estava errada e foi corrigida: mede 3,8° a 7,8° contra 6,7° a 9,4° dos mapas regravados, com 79% a 90% de sobrevida no primeiro mipmap.
O salão do palácio ganha sonda própria: um `CubeCamera` de 128 px captura a sala uma vez no carregamento e o `PMREMGenerator` prefiltra para `scene.environment`, no lugar da caixa de estúdio neutra do `RoomEnvironment` -- ouro e mármore refletiam um quarto genérico. Qualquer falha devolve o comportamento anterior, inclusive as intensidades.
Validação: `node tools/test-hdr-textures.mjs` ampliado e as 13 suítes passam. O caminho da sonda nunca executou aqui, porque a prévia não tem WebGL 2; ver `RENDER-5.2.md`.

### V46 — combate do Daniel

A espada era presa por um transform escrito à mão e o golpe girava duas junções. Agora a pega vem do esqueleto: o
frame do punho (`axis`, `palm`, `curl`, `center`, `reach`) é medido nos seis nós filhos de `RightHand`, o cabo de
0,109 m fica dentro da palma (eixo a 0,000 m do punho, contatos a 0,022/0,038/0,044 m) e os dedos fecham por curva,
com o polegar apertando num eixo próprio. O golpe passou a tabela de checkpoints interpolada por Hermite monotônica,
com os valores de contato e acompanhamento ajustados por busca numérica sob limites articulares contra um alvo de
ponta — escritos à mão, os sinais axiais saíram invertidos e a ponta andava 1,99 m para trás a 74 m/s.

Ficou: 43,6 / 44,7 / 24,0 m/s de pico, contato em 168 ms, primeiro frame a 0,07 m/s, última a 0,17–0,24 do pico,
cortes descendo cruzado e estocada projetando 0,22 m sem arrastar o corpo. O bug que dominou a sessão é do three:
o mixer não reescreve um osso cujo valor amostrado não mudou, e rotação procedural absoluta em cima disso acumula
— a guarda dobrava o joelho a 133° e subia o tornozelo 497 mm em 1 s. A correção é snapshot/restore ao redor de
`mixer.update()`, não escrita absoluta.

Validação: `node tools/test-daniel-combat.mjs` e as 14 suítes de `tools/test-*.mjs` passam. Nada aqui foi visto em
GPU — o sandbox não tem libGL/EGL/Xvfb; `tools/render-daniel-combat.py` rasteriza a malha poseada no CPU e os PNGs
de `tools/preview-daniel-combat-*.png` são leitura de pose, não aprovação visual. Ver `ANIMACAO-1.0.md`.

### V47 — o Daniel segura a espada de verdade

A empunhadura da V46 estava montada errada e isso aparecia na tela como mão aberta com a espada
espetada nos dedos. O eixo do cabo era quase paralelo aos dedos — a lâmina saía a **40,5°** deles,
que é a mão de quem aponta, não de quem empunha. Medido antes: só o indicador encostava no cabo
(0,0 mm) enquanto médio, anelar e mindinho ficavam a 22 / 38 / 44 mm do eixo, em todos os frames.

O cabo passou a **atravessar a palma**: o eixo é a linha dos nós (`Index1 − Pinky1`), e a posição do
cabo dentro da mão foi achada por varredura numérica, não estimada. Agora a lâmina sai a **72,4°**
dos dedos e a ~70° do antebraço, e as falanges que abraçam o cabo ficam a 6,4 / 4,8 / 9,0 / 13,2 mm
dele, cada dedo num trecho diferente do cabo, do indicador em +37 mm ao mindinho em −46 mm. Estável
nos três golpes (pior falange: 20 mm).

O **polegar não toca o cabo**, e é limite do modelo: o nó dele está a 60 mm da linha dos nós e o
polegar inteiro mede 55 mm; com o cabo na posição correta, mesmo esticado na direção exata, a ponta
para a 31,8 mm dele, e nenhuma rotação da base resolve — verificado por varredura completa.
Aproximar o cabo até o polegar faria a pior falange dos quatro dedos saltar de 19 para 73 mm.
Consertar isso exige um rig com polegar mais longo, não mais código.

De quebra, três erros de medição que escondiam o defeito: o teste aplicava a rotação do pulso duas
vezes ao calcular o eixo da lâmina (`premultiply` sobre uma matriz já mundial), e as duas
ferramentas de exportação chamavam `getVertexPosition()` sem aplicar a matriz mundo da malha, então
o personagem era desenhado na escala do GLB e o recorte do punho não achava vértice nenhum. Com
isso corrigido, `tools/preview-daniel-empunhadura.png` mostra o close do punho com os dedos cruzando
a madeira do cabo.

Validação: `node tools/test-daniel-combat.mjs` reescrito para codificar a anatomia da empunhadura
(lâmina perpendicular aos dedos, falanges a menos de 25 mm do eixo, dedos espalhados ao longo do
cabo, punho que não abre durante o golpe) — e as 14 suítes passam. Nada visto em GPU.
