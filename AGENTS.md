# AGENTS.md — WLF Soluções Fiscais

Guia para agentes que editam este repositório. Leia antes de alterar código ou conteúdo.

## Contexto

Site institucional e ferramentas fiscais da **WLF Soluções Fiscais**, responsável
**Walison Leopoldino Ferreira** (nunca usar outro nome ou apelido em conteúdo, autor,
configuração do git ou metadados). Stack: **Astro 7 + TypeScript** (versão fixada em `package.json`), saída estática,
publicação em **GitHub Pages** no repositório `walisonlf/walisonlf.github.io`, branch `main`.

## Meta de trabalho

- Alterações de comportamento, layout ou conteúdo amplo devem seguir por branch e Pull Request para `main`; correções pequenas podem usar o fluxo direto apenas quando autorizado. Em qualquer fluxo, validar antes da publicação.
- Todo push na `main` dispara `.github/workflows/deploy.yml`.
- **Sempre** rode `npm run verify` antes de qualquer push.
- Nunca commite `.env`, chaves, tokens ou segredos. `.env` é ignorado pelo git.
- Não invente prova social: sem depoimentos, clientes, resultados, números ou
  certificações fictícias. Exemplos e entregáveis ilustrativos devem estar marcados
  como exemplo.

## Comandos

| Comando | Função |
|---|---|
| `npm run dev` | servidor local |
| `npm run check` | astro check |
| `npm run test` | testes `node:test` |
| `npm run build` | build estático em `dist/` |
| `npm run check:links` | valida links internos do build |
| `npm run verify` | check + test + build + check:links + check:seo + tabelas:verificar |
| `npm run radar:doctor` | diagnostica fontes do Radar |
| `npm run radar:collect -- --dry-run` | simula coleta sem gravar |

## Estrutura principal

- `src/pages/` — rotas; páginas dinâmicas usam `getStaticPaths`.
- `src/components/` — componentes Astro (ícones em `Icon.astro`; confira o nome antes de usar).
- `src/config/` — site, planos, navegação, ferramentas e mensagens de WhatsApp.
- `src/data/` — conteúdo estruturado (guias, segmentos, impacto, entregáveis, Radar).
- `src/lib/ferramentas/` — lógica pura testável das ferramentas e do quiz.
- `src/content/news/` — notícias do Radar (Markdown, uma por arquivo).
- `radar/` — coletor Node puro, fontes, estado e integração opcional com IA.
- `tests/` — testes em `node:test`.
- `docs/` — documentação operacional.

## Regras de conteúdo e design

- Idioma: português do Brasil, tom claro e prudente, sem alarmismo e sem promessa de
  economia tributária.
- Ferramentas e quiz são 100% client-side: sem cadastro, sem backend, sem envio de dados.
- CTAs de WhatsApp usam `urlWhatsApp(contexto)` e abrem mensagem contextual.
- Fontes oficiais devem ser linkadas; quando uma fonte do Radar estiver inativa ou
  limitada, documente honestamente em `radar/sources.config.mjs` e no README/docs.
- Datas de revisão editorial devem ser reais e coerentes com o conteúdo.
- Nunca use `Ferreira Sol` ou variações: o responsável é **Walison Leopoldino Ferreira**.

## Radar e IA

- `radar/lib/ai.mjs`: IA é opcional; sem `AI_API_KEY`, o classificador por regras age.
- `AI_MODEL` aceita lista separada por vírgula, em ordem de preferência; falha de um
  modelo tenta o próximo e, se todos falharem, cai para regras sem quebrar a coleta.
- `AI_TIMEOUT_MS` e `AI_BUDGET_MS` limitam tempo por chamada e por execução.
- Configuração no GitHub: secret `AI_API_KEY`, variables `AI_BASE_URL`, `AI_MODEL`,
  `AI_MAX_ITEMS`.
- O workflow `radar.yml` roda 4×/dia (cron `17 3,9,15,21 * * *` UTC) e por dispatch.

## Git

- `user.name` deve ser `Walison Leopoldino Ferreira`.
- Commits em lotes lógicos, mensagens descritivas em português.
- Não faça push sem `npm run verify` verde.


## Engenharia assistida e verificação independente

O fluxo de desenvolvimento segue uma adaptação governada das práticas de engenharia do ECC. A referência e as decisões de adoção estão em [docs/wlf-ai-os-ecc-adoption.md](docs/wlf-ai-os-ecc-adoption.md).

Para cada mudança de comportamento:
1. Inspecione os arquivos afetados, chamadas, contratos, testes e documentação antes de editar.
2. Planeje escopo, critérios de aceite, riscos e validação.
3. Escreva um teste comportamental primeiro e confirme RED quando for viável.
4. Faça a implementação mínima e confirme GREEN; refatore mantendo os testes verdes.
5. Faça uma revisão independente somente leitura, cobrindo segurança, privacidade, custos e regressões.
6. Rode \`npm run verify\`; para mudanças WLF AI OS, valide também os smokes D1/Worker previstos no workflow.
7. Atualize documentação e PR; vincule o resultado da CI ao SHA exato do head.

Papéis de explorador, planejador, implementador, revisor e revisor de segurança são checkpoints lógicos, não agentes automaticamente ativos. O revisor não altera arquivos.

Não importe hooks executáveis, scripts de shell, instaladores, MCPs ou memória automática do ECC sem auditoria e aprovação explícita. Mantenha os portões de custo, privacidade e infraestrutura descritos na documentação de adoção.
