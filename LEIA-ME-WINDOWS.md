# Babilônia — Palácio de Nabucodonosor | Edição 4.0

Cópia do código-fonte original mais recente, versão salva 43 do projeto, em 22/12/2026. Nenhum arquivo original foi alterado. A publicação continua intacta.

## Abrir no Windows com Antigravity

1. Extraia todo o ZIP em `C:\Projetos`. A pasta resultante será `C:\Projetos\Babilonia`.
2. Instale Node.js 22.12 ou superior (Node.js 24 recomendado), se ainda não tiver: https://nodejs.org/
3. No Antigravity, abra a pasta completa `C:\Projetos\Babilonia` como projeto.
4. Execute `INICIAR-JOGO.bat` com dois cliques ou, no terminal PowerShell aberto na raiz do projeto, execute:
   ```powershell
   node iniciar-local.cjs
   ```
5. Acesse http://127.0.0.1:8080 no Chrome ou Edge. Ative a aceleração de hardware no navegador. Não abra o index.html diretamente pelo Explorador de Arquivos.
6. Mantenha o terminal aberto durante o jogo e pressione Ctrl+C para finalizar.

Caso a porta 8080 esteja ocupada, execute `node iniciar-local.cjs 8081` e acesse http://127.0.0.1:8081.

Alternativa Python, se já instalado: `python -m http.server 8080 --directory dist`.

## Organização
- `dist/index.html`: interface e ponto de entrada do jogo.
- `dist/engine.js`: motor e cena; `dist/*.js`: módulos de cidade, mercado, palácio, jardins, água, fogo, portal, cidadãos, animações, áudio e salvamento.
- `dist/assets/`: modelos GLB/glTF, texturas, sons, recursos e créditos.
- `dist/vendor/`: dependências JavaScript locais, incluindo Three.js e Gaussian Splat Lite; não precisa instalar npm para jogar.
- `tools/`: scripts de desenvolvimento, testes e receitas de materiais.
- `README.md`: documentação original e histórico de melhorias.
- `package.json` / `package-lock.json`: dependências de desenvolvimento fixadas; use `npm ci` na raiz se precisar delas. `node_modules` não é distribuída; não é necessária ao runtime.
- `.openai/hosting.json`: configuração original do site privado. Não é necessária para execução local. Não use para publicar ou substituir o site sem autorização.

Arquivos adicionais da exportação: este guia, `INICIAR-JOGO.bat`, `iniciar-local.cjs` e `RELATORIO-EXPORTACAO.txt`. Não fazem parte do código publicado. Nenhuma credencial, cache Git, chave de API ou token foi incluído. O ZIP contém todos os arquivos versionados do projeto, incluindo os modelos e animações utilizados no jogo; os arquivos-fonte externos que nunca foram versionados (por exemplo, FBX ou Blender já convertidos) não estão incluídos. O jogo local não copia automaticamente as partidas salvas de outra origem do navegador.

Para editar no Antigravity, altere os arquivos em dist e recarregue o navegador. Mantenha backup antes de experimentar novas ferramentas. Preserve os avisos de licença e créditos existentes; confira COMMERCIAL_READINESS.md.
