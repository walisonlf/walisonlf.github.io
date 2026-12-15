# Operação — WLF Soluções Fiscais

Procedimentos do dia a dia: publicação, Radar Tributário, IA e coleta manual.

## Publicação (fluxo direto no GitHub)

O site é estático e publicado no GitHub Pages pelo workflow
`.github/workflows/deploy.yml`, disparado a cada push na branch `main`.

```bash
npm run verify
git status
git add -A
git commit -m "descrição do lote"
git push origin main
```

Depois do push, acompanhe o deploy:

```bash
gh run list --workflow deploy.yml --limit 5
gh run watch <run-id>
```

O workflow executa `npm ci`, `check`, `test`, `build`, `check:links` e publica o
conteúdo de `dist/`. O site fica em `https://walisonlf.github.io`.

> O repositório precisa continuar com o nome `walisonlf.github.io`: os links internos
> são absolutos (`/servicos-e-planos/`). Em outro nome seria necessário configurar `base`.

## Radar Tributário

- Fontes e limites: `radar/sources.config.mjs`.
- Coletor: `radar/collect.mjs` — baixa, filtra, deduplica, classifica, (opcionalmente)
  enriquece com IA e grava notícias em `src/content/news/`, estado em `radar/state.json`
  e saúde em `src/data/radar-status.json`.
- Agendamento: `.github/workflows/radar.yml` — cron `17 3,9,15,21 * * *` (UTC), ou seja,
  00h, 06h, 12h e 18h de Brasília, além de dispatch manual.
- O próprio workflow commita notícias/estado/status e dispara o deploy (permissão
  `actions: write`, pois commits com `GITHUB_TOKEN` não disparam outros workflows).

### Coleta manual

```bash
npm run radar:doctor                    # diagnostica fontes sem gravar nada
npm run radar:collect -- --dry-run      # simula a coleta
npm run radar:collect                   # coleta real (grava notícias/estado/status)
npm run radar:collect -- --fonte=nfse-noticias
```

### Fontes inativas ou limitadas (documentar com honestidade)

Algumas fontes não permitem coleta automática estável (robots.txt, bloqueio 403,
TLS ou falta de endpoint). Elas permanecem listadas como inativas ou monitoradas
manualmente em `radar/sources.config.mjs`, com observação explicando o motivo
(ex.: Portal NF-e TLS, DOU 403, limitações de CONFAZ/Fazenda/Planalto).

### Revisão editorial

Toda notícia nova nasce com `revisado: false`. A página da notícia mostra autoria
(`WLF Soluções Fiscais — Walison Leopoldino Ferreira`) e o status de revisão humana.
Para revisar, edite o Markdown em `src/content/news/` e mude para `revisado: true`.

## IA no Radar

A IA é **opcional**. Sem `AI_API_KEY`, o Radar publica resumos gerados por regras.

Configuração no GitHub:

| Nome | Tipo | Exemplo |
|---|---|---|
| `AI_API_KEY` | secret | chave do provedor (nunca versionar) |
| `AI_BASE_URL` | variable | `https://integrate.api.nvidia.com/v1` |
| `AI_MODEL` | variable | `nvidia/nemotron-3.5-super-vl-120b-a12b,moonshotai/kimi-k3.1-pro,stepfun-ai/step-5-preview` |
| `AI_MAX_ITEMS` | variable | `4` |

Comportamento implementado em `radar/lib/ai.mjs`:

1. `AI_MODEL` (ou `AI_MODELS`) aceita um modelo ou uma lista separada por vírgula,
   em ordem de preferência.
2. Cada modelo é tentado em sequência; falha, timeout ou resposta sem JSON válido
   passa para o próximo.
3. A resposta é lida de `content` e, se necessário, de `reasoning_content`.
4. `AI_TIMEOUT_MS` (padrão 90s) limita cada chamada e `AI_BUDGET_MS` (padrão 4 min)
   limita o tempo total de IA por execução, para não estourar o timeout do workflow.
5. Se todos falharem, a coleta continua com o classificador por regras.

Definir/atualizar variáveis:

```bash
gh variable set AI_MODEL --body "modelo-primario,modelo-fallback"
gh variable set AI_MAX_ITEMS --body "4"
gh secret set AI_API_KEY   # cola a chave no prompt, sem histórico
```

> Segurança: se uma chave for colada em chat, issue ou log, gere uma nova no provedor e
> atualize o secret. Nunca commite a chave.

## Roteiro de conferência antes de publicar

- `npm run verify` verde (check, testes, build e links internos).
- Nenhuma ocorrência de `Ferreira Sol` no repositório.
- Preços, prazos e escopo dos planos coerentes com `src/config/planos.ts` e as páginas.
- Exemplos e entregáveis ilustrativos marcados como exemplo.
- Revisão responsiva básica e leitura das páginas novas.
