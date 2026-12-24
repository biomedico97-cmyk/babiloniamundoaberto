# HY-World — palácio experimental

Exporte um Gaussian PLY do HY-World e salve como `palace.ply` nesta pasta. Não use PLY de malha ou nuvem de pontos comum. Limite inicial: 250 mil splats; SH grau zero no visualizador. Ajuste position, rotation (radianos) e scale no palace.json para alinhar ao palácio existente. Os valores iniciais são provisórios.

Execute `python -m http.server 8080` dentro de dist e abra `http://localhost:8080/?hyworld=1`. Entre no palácio. Verifique console, alinhamento, FPS, saída e retorno ao palácio, fallback sem arquivo e controles. O cenário original e suas colisões continuam presentes; não é uma substituição geométrica. Não habilite simultaneamente o piloto Gaussian do guardião durante a validação. Verifique licença do modelo e dos assets antes de distribuição comercial.

O arquivo palace.ply ainda não foi gerado. Nenhum resultado visual foi validado.
