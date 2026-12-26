# IA-UNREAL — colocar qualquer IA para trabalhar no editor Unreal (EngineWire)

Guia de configuração do [EngineWire](https://github.com/ChiR24/Unreal_mcp) (`ChiR24/Unreal_mcp`, MIT): um servidor MCP + plugin do editor que dá a Claude, ChatGPT, Cursor, VS Code ou qualquer cliente MCP acesso ao editor Unreal aberto — níveis, Blueprints, materiais, animação, som, câmeras, testes e builds. Você fala em português, a IA procura a capacidade certa, executa e devolve recibo do que mudou.

- Versão estável: **0.6.0** (453 capacidades, Unreal 5.0–5.8) — [release](https://github.com/ChiR24/Unreal_mcp/releases/latest)
- Versão beta: **0.6.1-beta-d** (Unreal 5.0–5.9, publicada 25/12/2026) — o guia segue essa
- Licença MIT; não é afiliado à Epic Games
- Este repositório (Babilônia) é um jogo web em Three.js; este documento é guia de setup para projetos Unreal. Nada aqui roda dentro do jogo.

---

## Passo 1 — instalar o plugin no editor

### Caminho Fab (recomendado; nada para compilar, funciona em projeto só-Blueprint)

1. Pegue o [EngineWire no Fab](https://www.fab.com/listings/9407137f-14b3-44a8-af0e-e9c6a9c9f6fc).
2. No Epic Games Launcher: **Unreal Engine › Library › Fab Library › EngineWire › Install to Engine**.
3. Abra o projeto, ative **EngineWire** em **Edit › Plugins** e reinicie o editor.

### Caminho GitHub release (projeto precisa de código C++, para o Unreal compilar o plugin)

As betas saem primeiro aqui. Baixe `EngineWire-plugin-<versão>.zip` das [releases](https://github.com/ChiR24/Unreal_mcp/releases) e copie as pastas para dentro do projeto:

```
MeuJogo/Plugins/EngineWire/
MeuJogo/Plugins/EngineWireDMX/      e as outras pastas EngineWire*
```

Abra o projeto e aceite o rebuild. Só `EngineWire` é obrigatório para começar; as pastas vizinhas são pontes para um plugin de engine cada, e ficam desligadas até você precisar delas.

### Conferir que ligou

A barra de status do editor passa a mostrar **`MCP :3000 (0)`** — o plugin está escutando e ninguém conectou ainda.

Se mostrar **`MCP off`** (o build 0.6.0 do Fab vem assim de fábrica): **Edit › Project Settings › Plugins › EngineWire › Native MCP › Enable Native MCP Server**, e reinicie mais uma vez. O Output Log deve conter:

```
LogMcpNativeTransport: Native MCP server started on http://127.0.0.1:3000/mcp
```

## Passo 2 — pegar o token do projeto

O plugin cria um token na primeira vez que o editor abre:

```
<SeuProjeto>/Saved/MCP/capability-token
```

São 64 caracteres hexadecimais. **Trate como senha**: quem tem o token controla o editor. Não comite, não manda em mensagem. Se você digitar um token próprio nas configurações do plugin, o servidor stdio não lê as configurações — nesse caso passe o mesmo valor em `MCP_AUTOMATION_CAPABILITY_TOKEN`. Rotação e tokens com escopo/quota: [Security](https://github.com/ChiR24/Unreal_mcp/wiki/Security).

## Passo 3 — conectar cada IA

Duas rotas para clientes na sua máquina; escolha **uma por cliente**, não as duas. Um app na nuvem (ChatGPT, claude.ai) tem caminho próprio, no fim.

| | Rota A · HTTP nativo | Rota B · stdio via Node.js |
| --- | --- | --- |
| Quando usar | cliente conecta a servidor MCP HTTP **e** manda header customizado | não consegue, ou você não tem certeza |
| Como funciona | o plugin serve MCP em `http://127.0.0.1:3000/mcp` | o cliente inicia `unreal-engine-mcp-server`, que repassa tudo para o mesmo `/mcp` |
| Node.js | não precisa | 20.19 ou mais novo |
| Token | você coloca no header `X-MCP-Capability-Token` | lido do projeto automaticamente, dado `UE_PROJECT_PATH` |
| Vários clientes ao mesmo tempo | sim, até 16 sessões | cada cliente roda seu próprio processo |
| Editor precisa estar aberto quando o cliente inicia | sim: o servidor vive dentro do editor | não: chamadas respondem `NOT_CONNECTED` até abrir |
| Depois de reiniciar o editor | cliente é cortado; reconectar à mão (no Claude Code, `/mcp`) | a próxima chamada passa sozinha |

### Rota A — Claude Code

No diretório do projeto, uma vez:

```
claude mcp add --transport http unreal-engine http://127.0.0.1:3000/mcp --header "X-MCP-Capability-Token: <token>"
```

Ou comite um `.mcp.json` de escopo de projeto que lê o token de variável de ambiente, para o segredo não entrar no repositório:

```json
{
  "mcpServers": {
    "unreal-engine": {
      "type": "http",
      "url": "http://127.0.0.1:3000/mcp",
      "headers": { "X-MCP-Capability-Token": "${UNREAL_MCP_TOKEN}" }
    }
  }
}
```

### Rota A — Cursor

Em `~/.cursor/mcp.json` (global) ou `.cursor/mcp.json` (por projeto):

```json
{
  "mcpServers": {
    "unreal-engine": {
      "url": "http://127.0.0.1:3000/mcp",
      "headers": { "X-MCP-Capability-Token": "<token>" }
    }
  }
}
```

### Rota A — VS Code

Em `.vscode/mcp.json`. O bloco `inputs` faz o VS Code pedir o token uma vez e guardar, em vez de gravá-lo no arquivo:

```json
{
  "inputs": [
    {
      "type": "promptString",
      "id": "unreal-mcp-token",
      "description": "Token MCP do Unreal (Saved/MCP/capability-token)",
      "password": true
    }
  ],
  "servers": {
    "unreal-engine": {
      "type": "http",
      "url": "http://127.0.0.1:3000/mcp",
      "headers": { "X-MCP-Capability-Token": "${input:unreal-mcp-token}" }
    }
  }
}
```

### Rota A — outros clientes

Qualquer cliente que fale **Streamable HTTP** e aceite header customizado funciona com a mesma URL e header (modelos locais que falem MCP incluídos). Se o seu não manda headers, use a Rota B. Mantenha **Require Capability Token** ligado.

### Antigravity (Google)

O Antigravity lê servidores MCP de um `mcp_config.json` — global em `~/.gemini/config/mcp_config.json` (no Windows, `%userprofile%\.gemini\config\mcp_config.json`) ou por workspace em `<projeto>/.agents/mcp_config.json`. Pela interface do IDE: painel do agente, **… › MCP Servers › Manage MCP Servers › View raw config**. Depois de salvar, clique **Refresh** para o servidor aparecer ativo. Documentação: [antigravity.google/docs/mcp](https://antigravity.google/docs/mcp).

Se o EngineWire aparecer na MCP Store do Antigravity, instale por lá; senão, edite o config bruto. Atenção ao detalhe que quebra conexões copiadas de outros clientes: **para HTTP, a chave do Antigravity é `serverUrl`** — `url` e `httpUrl` não são aceitos.

**Rota A — HTTP direto no editor** (mesma URL e header dos outros clientes):

```json
{
  "mcpServers": {
    "unreal-engine": {
      "serverUrl": "http://127.0.0.1:3000/mcp",
      "headers": { "X-MCP-Capability-Token": "<token>" }
    }
  }
}
```

**Rota B — stdio com o pacote npm** (sobrevive a reinícios do editor; o Antigravity inicia o relay sozinho):

```json
{
  "mcpServers": {
    "unreal-engine": {
      "command": "npx",
      "args": ["-y", "unreal-engine-mcp-server"],
      "env": { "UE_PROJECT_PATH": "C:/Caminho/Para/SeuProjeto" }
    }
  }
}
```

No Windows, se o `npx` não iniciar direto: `"command": "cmd"` e `"args": ["/c", "npx", "-y", "unreal-engine-mcp-server"]`.

Notas: prefira o config por workspace (`.agents/mcp_config.json` dentro do projeto Unreal) para não valer para todo projeto; o token fica em texto plano no JSON — mesmo aviso de senha do resto do guia. Instalado, o agente do Antigravity passa a listar a tool `unreal` e a contar na barra de status do editor.

### Rota B — Claude Desktop e clientes que só iniciam programas

Node.js 20.19+. Em `claude_desktop_config.json` (ou equivalente do seu cliente):

```json
{
  "mcpServers": {
    "unreal-engine": {
      "command": "npx",
      "args": ["-y", "unreal-engine-mcp-server"],
      "env": { "UE_PROJECT_PATH": "C:/Caminho/Para/SeuProjeto" }
    }
  }
}
```

- No Windows, cliente que não sabe iniciar `npx` direto: `"command": "cmd"` e `"args": ["/c", "npx", "-y", "unreal-engine-mcp-server"]`.
- Da 0.6.1-beta-c em diante o proxy descobre a porta em `Saved/MCP/endpoint.json`; proxies mais velhos usam a porta 3000. Para sobrescrever, `UNREAL_MCP_URL` com o endereço completo **incluindo `/mcp`**.
- Com o editor fechado as chamadas respondem `NOT_CONNECTED`; o proxy reconecta sozinho quando o editor voltar.

### Nuvem — ChatGPT e claude.ai

Rodem na nuvem e não alcançam sua máquina; você deixa um entrar por vez:

1. No editor: **Tools › Connect AI Apps** e marque o que o app pode fazer — olhar, fazer mudanças, apagar coisas. Nomeie uma pasta se quiser mantê-lo confinado a ela.
2. Clique para gerar um **link de uso único** (um app, 10 minutos de validade) e cole no app como endereço de servidor.
3. Abra um chat novo e peça o trabalho.

O app entra por uma porta própria que fica fechada até você abrir. O túnel embutado só carrega bytes cifrados. O app **nunca recebe seu token** e não pode rodar Python, C++ ou build. Passo a passo com imagens: [remote-access.md](https://github.com/ChiR24/Unreal_mcp/blob/dev/docs/remote-access.md).

### Conferir a conexão

- A contagem da barra de status sobe: **`MCP :3000 (1)`**.
- O cliente passa a listar exatamente uma tool deste servidor: `unreal`.
- O Output Log filtrado por `LogMcpNativeTransport` mostra a sessão e duas linhas por chamada.

## Passo 4 — pedir coisas

Com o editor aberto, experimente:

> Liste os atores do nível atual.

> Crie uma point light 300 unidades acima da origem.

> Tire um screenshot do viewport.

> Faça uma floresta à beira-mar, com neve nos picos. Agora acenda um fogo.

> Faça uma porta que abre quando o jogador se aproxima, e verifique que compila.

Mais prompts prontos: [enginewire.dev/unreal-mcp-prompts](https://enginewire.dev/unreal-mcp-prompts) · tutorial que constrói um joguinho com você: [enginewire.dev/unreal-mcp-tutorial](https://enginewire.dev/unreal-mcp-tutorial)

**Peça verificação.** Uma chamada pode declarar o que deve ser verdade depois ("Lâmpada em cima da mesa", "`/Game/BP_Door` compila") e a resposta traz o veredicto e avisos. Chamada bem-sucedida, sozinha, não prova que o resultado está certo — colisão com o chão afundado, material default ou duplicata no mesmo lugar são sinalizados, mas leia.

## Como funciona por dentro

O cliente local vê **uma** tool, `unreal`, com operações:

| Operação | Devolve |
| --- | --- |
| `search` | as capacidades que batem com a frase, melhores primeiro, cada uma com a próxima chamada pronta |
| `describe` | parâmetros, exemplos e o grant exigido pela ação |
| `execute` | resultado ou tarefa, com mudanças, avisos e informação de undo |
| `configure` | gestão do servidor, inclusive ligar/desligar grupos de capacidades |

A IA nunca adivinha: parâmetro fora do contrato da capacidade é recusado, com a lista dos nomes válidos. Chamada que demora mais de ~27 s volta com um `taskId` — acompanhe a tarefa em vez de repetir a escrita (limite comum de cliente é 30 s).

Toda chamada passa por oito portões antes de chegar ao editor: loopback (só a sua máquina), token, contrato, escopo, consentimento (ações destrutivas pedem grant de uso único), caminhos (arquivos do projeto ficam no projeto), comandos de console encadeados bloqueados e quota. Cada `execute` deixa um recibo numa árvore de hash (`verify_ledger` confere todos). Modelo completo: [security-and-receipts.md](https://github.com/ChiR24/Unreal_mcp/blob/dev/docs/security-and-receipts.md).

O catálogo inteiro: [enginewire.dev/capabilities](https://enginewire.dev/capabilities) · [lista completa gerada](https://github.com/ChiR24/Unreal_mcp/blob/dev/docs/action-reference.generated.md). Terreno, biomas, rios e estradas; spawns em lote; malhas, materiais e texturas; assets do Fab; Blueprints e UI em lote; input, rede e Gameplay Ability System; rig, retarget e animação; Behavior Trees e State Trees; Sequencer, câmeras, Movie Render Queue, MetaSounds e Niagara; jogar de verdade com teclas simuladas, ler logs, provar que um nível termina.

## Problemas comuns

| Sintoma | O que fazer |
| --- | --- |
| Barra de status mostra `MCP off` | **Project Settings › Plugins › EngineWire › Native MCP › Enable Native MCP Server**, reiniciar o editor |
| Cliente não conecta | `npx unreal-engine-mcp-server@beta doctor` confere token, editor e versões |
| `NOT_CONNECTED` no stdio | editor fechado; abre o editor e chame de novo, o proxy reconecta sozinho |
| Rota A morreu depois de fechar o editor | reconectar à mão no cliente (Claude Code: `/mcp`); ou migrar esse cliente para a Rota B |
| `401 Invalid capability token` | token errado ou ausente no header; confira `Saved/MCP/capability-token` |
| Porta 3000 ocupada / vários editores | **Native MCP Port** diferente por projeto; stdio beta-c+ descobre sozinho, os outros usam `UNREAL_MCP_URL` |
| Chamada grande não volta | procure `taskId` na resposta e siga a tarefa; não repita a escrita |

Por sintoma, letra por letra: [wiki/Troubleshooting](https://github.com/ChiR24/Unreal_mcp/wiki/Troubleshooting).

## Segurança, em uma linha cada

- O token é uma senha que controla o editor: não comite, não compartilha, rotacione se vazar.
- `/mcp` nativo só escuta na sua máquina; acesso remoto é porta separada + túnel, com link de uso único.
- Ações destrutivas exigem grant de consentimento; caminhos ficam confinados ao projeto; comandos que encadeiam ou fecham o editor são bloqueados.
- Tokens com escopo podem limitar pastas, pedidos e chamadas por minuto — útil quando mais de um agente divide o mesmo editor (cada um com leases e rollback próprios).
- Achou uma falha? [Reporte privadamente](https://github.com/ChiR24/Unreal_mcp/security/advisories/new), não abra issue pública.

## Subindo de versão

- 0.6.0 estável para 0.6.1-beta: veja [enginewire.dev/whats-new](https://enginewire.dev/whats-new) para decidir se vale agora; a beta suporta Unreal 5.9 e traz o proxy que descobre a porta sozinho.
- Vindo do 0.5 (MCP Automation Bridge): [wiki/Upgrading](https://github.com/ChiR24/Unreal_mcp/wiki/Upgrading) lista o que muda de nome — inclusive a seção de settings, que até 0.6.0-beta-e se chamava **Plugins › MCP Automation Bridge**.

## Links

- Repositório: <https://github.com/ChiR24/Unreal_mcp> (MIT)
- Wiki: [Quick Start](https://github.com/ChiR24/Unreal_mcp/wiki/Quick-Start) · [Installation](https://github.com/ChiR24/Unreal_mcp/wiki/Installation) · [Connecting Clients](https://github.com/ChiR24/Unreal_mcp/wiki/Connecting-Clients) · [Configuration](https://github.com/ChiR24/Unreal_mcp/wiki/Configuration) · [FAQ](https://github.com/ChiR24/Unreal_mcp/wiki/FAQ)
- Fab: <https://www.fab.com/listings/9407137f-14b3-44a8-af0e-e9c6a9c9f6fc>
- npm: <https://www.npmjs.com/package/unreal-engine-mcp-server>
- Site: <https://enginewire.dev/> (tem páginas em [português](https://enginewire.dev/pt))
