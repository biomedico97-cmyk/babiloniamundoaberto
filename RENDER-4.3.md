# Edição 4.3 — Ultra Realism (experimental)

- Piscina: reflexão panorâmica dia/noite com Fresnel de Schlick (F0=0,0204), preservando ondas e eventos de ondulação. Não é SSR nem reflexão de geometria local.
- Cascata: realce angular calculado a partir de derivadas da posição mundial.
- Bloom: intensidade reduzida para evitar excesso de brilho.
- Pipeline e jogabilidade da 4.2 preservados; nenhuma mudança em colisões ou controles.
- MengTo/Skills: clone não realizado por indisponibilidade de DNS. Para instalar localmente: `git clone https://github.com/MengTo/Skills.git skills/mengto`.
- Validação: sintaxe JavaScript apenas; compilação GLSL, aparência e FPS não verificados.
