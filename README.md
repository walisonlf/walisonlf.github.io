# WLF Soluções Fiscais

Site institucional e ferramentas fiscais da WLF, com o Radar Tributário
alimentado por coleta automática de fontes oficiais.

Feito com [Astro](https://astro.build) (saída estática, sem servidor).

## Requisitos

- Node.js 22.12 ou superior
- npm

## Uso local

```bash
npm install
npm run dev        # http://localhost:4321
```

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor local com hot reload |
| `npm run build` | gera o site em `dist/` |
| `npm run preview` | pré-visualiza o build |
| `npm run check` | checagem de tipos nas páginas Astro |
| `npm run test` | testes das regras e ferramentas |
| `npm run check:links` | valida todos os links internos do build |
| `npm run check:seo` | valida SEO técnico, metadados e sitemap do build |
| `npm run verify` | check + testes + build + links + SEO + integridade das tabelas oficiais (use antes de publicar) |
| `npm run tabelas:verificar` | confere integridade e hashes das tabelas oficiais versionadas |
| `npm run tabelas:atualizar-ncm` | compara/atualiza a NCM oficial (dry-run por padrão; grava com `--gravar`) |
| `npm run tabelas:atualizar-classificacao` | compara/atualiza a classificação IBS/CBS oficial (dry-run por padrão) |
| `npm run fontes:monitorar` | testa disponibilidade das fontes oficiais (somente leitura) |
| `npm run radar:collect` | coleta notícias do Radar |
| `npm run radar:doctor` | diagnostica as fontes do Radar |
| `npm run radar:resumo-semanal` | gera rascunho Markdown do resumo semanal em `radar/rascunhos/` |
| `npm run radar:rascunho-editorial` | gera rascunho editorial assistido a partir de notícias do Radar |

## Variáveis de ambiente

Copie `.env.example` para `.env`:

- `SITE_URL` — URL pública do site (padrão: `https://wlfsolucoesfiscais.online`;
  usada no sitemap, canonical e Open Graph).
- `PUBLIC_CONTACT_EMAIL` — e-mail comercial. Se vazio, não aparece no site.
- `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_MAX_ITEMS` — opcionais. Sem a
  chave, o Radar funciona só com as regras locais. `AI_MODEL` aceita uma sequência
  de modelos separada por vírgula (fallback automático).
- `AI_VERIFICAR`, `AI_MAX_VERIFICACOES`, `AI_VERIFY_MODEL` — controlam o segundo
  passe de conferência de fidelidade. No GitHub Actions, `AI_VERIFICAR` fica desligado
  por padrão e só é ativado com autorização manual separada (`verificar_ia=true`), além
  de `usar_ia=true`. Execuções agendadas não recebem a chave do provedor.
- `AI_PRECO_ENTRADA_USD_MILHAO` e `AI_PRECO_SAIDA_USD_MILHAO` — opcionais, apenas
  para estimar custo no painel de transparência; sem eles o painel exibe tokens.

- `PUBLIC_IA_ENABLED` e `PUBLIC_IA_ENDPOINT` — controlam o Assistente Fiscal. Em
  produção permanecem desligados (`PUBLIC_IA_ENABLED=false` e endpoint vazio) no modo
  protegido; não ativar sem cumprir `docs/plano-reativacao-ia.md` e a aprovação formal.
  No Worker, `AI_PUBLIC_ENABLED` também inicia como `"false"`.

Nunca versione o `.env`.

## Ferramentas fiscais e documentos

As ferramentas em `/ferramentas` rodam no navegador, sem cadastro e sem backend. O Assistente Fiscal em `/ferramentas/assistente-fiscal` opera em **modo protegido** como plataforma local de inteligência e análise tributária: 14 atividades em 3 trilhas, diagnóstico guiado, Central da Reforma, busca determinística na base versionada (122 entradas no build atual, com conteúdo próprio e itens do Radar identificados por natureza), leitura local de XML de NF-e, auditoria local de CSV, cálculos e relatórios, e conferência de NCM/CST de IBS/CBS/cClassTrib contra tabelas oficiais reais (Siscomex e IT 2025.002 v1.71). A pesquisa pública externa é opcional e depende de autorização explícita a cada consulta; nesse caso, envia somente o texto da pergunta (até 400 caracteres), sem histórico, trechos internos, XML, CSV ou arquivos. A geração pública de respostas por IA permanece suspensa no servidor (`AI_PUBLIC_ENABLED="false"`) e no site (`PUBLIC_IA_ENABLED=false`); qualquer reativação depende dos 20 itens de [`docs/plano-reativacao-ia.md`](docs/plano-reativacao-ia.md) e de aprovação formal. Ver também [`docs/assistente-fiscal.md`](docs/assistente-fiscal.md), [`docs/seguranca-assistente-fiscal.md`](docs/seguranca-assistente-fiscal.md) e [`docs/roteiro-publicacao.md`](docs/roteiro-publicacao.md).
O Assistente também valida arquivos **SPED** (`.txt`/`.sped`, EFD ICMS/IPI e
EFD-Contribuições) estruturalmente no navegador, com limites declarados; o registro
completo de tabelas, hashes, integridade, governança de fontes e fontes ainda não
integradas fica em [`/fontes-e-tabelas`](src/pages/fontes-e-tabelas.astro). A integração
com a API de Apuração da CBS está preparada em contratos locais e permanece **bloqueada
por credencial** ([`docs/api-cbs.md`](docs/api-cbs.md)).

Cada página exibe premissas, limitações e fontes oficiais na lateral e inclui um bloco
de metodologia que entra apenas na impressão. O botão **Imprimir ou salvar em PDF** usa a
impressão do navegador (destino "Salvar como PDF") e leva resultado, metodologia,
limitações e fontes — sem servidor de geração de PDF. As fontes por ferramenta ficam em
`src/config/fontes-ferramentas.ts`; a avaliação das novas ferramentas candidatas
(NCM/cClassTrib, comparador de cenários, formação de preços, riscos fiscais e relatório
2027) está em [`docs/avaliacao-ferramentas.md`](docs/avaliacao-ferramentas.md), e o
registro da auditoria está em [`docs/auditoria-2026-12.md`](docs/auditoria-2026-12.md).

## Radar Tributário

O coletor fica em `radar/` e roda em Node puro:

- `radar/sources.config.mjs` — fontes, categorias, termos fiscais e limites.
- `radar/collect.mjs` — baixa, filtra, deduplica, classifica e grava.
- `radar/lib/ai.mjs` — integração opcional com IA compatível com OpenAI, com
  cadeia de fallback de modelos e queda para regras em caso de falha.
- `radar/state.json` — memória de deduplicação (versionada de propósito). O status registra o total único dessa memória em `itensDeduplicados`, que não é o total exibido no site.
- `src/content/news/` — uma notícia por arquivo Markdown.
- `radar/arquivo/noticias/` — itens retirados da exibição por critério editorial,
  preservados para rastreabilidade. O critério e a lista estão no README da pasta.
- `src/data/radar-status.json` — saúde da última execução, exibida no site.
- `/radar-tributario/rss.xml` - feed RSS com até 50 publicações recentes.
- `/radar-tributario/rss/<categoria>.xml` e `/radar-tributario/rss/afetado-<segmento>.xml` - feeds RSS por categoria e por público afetado.
- `/radar-tributario/reuniao` - modo reunião imprimível com as publicações salvas neste navegador (`?item=<slug>` inclui uma publicação específica).
- `/calendario-tributario` - calendário editorial de referência (2026–2033) com marcos da reforma e prazos monitorados; `/calendario-tributario/calendario.ics` exporta todos os eventos em iCalendar.
- `src/data/calendario.ts` - coleção de eventos do calendário, com status, fonte e observação quando a data é marco anual de referência. A linha do tempo interativa de `/reforma-tributaria` é montada a partir dessa coleção e de `cronogramaReforma`.
- `/hubs` e `/hubs/<tema>` - hubs temáticos (Reforma Tributária, Split Payment, NFS-e e cadastro fiscal/ERP) que reúnem publicações do Radar, guias, ferramentas, datas e fontes oficiais. Os guias de `/guias/<slug>` mostram atualizações relacionadas do Radar e datas do calendário.
- `radar/resumo-semanal.mjs` e `radar/rascunho-editorial.mjs` - geram rascunhos internos em `radar/rascunhos/` (ignorados pelo git), sempre marcados como `status: "rascunho"`, `revisado: false` e `publicado: false`. Nada é publicado automaticamente.
- `/ferramentas/diagnostico-guiado` e `/ferramentas/diagnostico-guiado/relatorio` - diagnóstico guiado de exposição em sete dimensões (margem, caixa, preço, contratos, sistemas, dados e governança), com mapa de exposição, prioridades iniciais, plano sugerido, WhatsApp contextual e relatório executivo imprimível. As respostas ficam apenas no `localStorage` do navegador (`wlf-diagnostico-guiado-v1`).

Fontes com coleta automática hoje: notícias da Receita Federal (RSS), do CGIBS
(RSS) e do Portal Nacional da NFS-e (API Plone), além das seções de **atos
conjuntos, atos técnicos conjuntos, resoluções e regulamentos** do CGIBS. Atos
internos do CGIBS (orçamento, eleição, contratações) são descartados por
`excluirConteudo` em `radar/sources.config.mjs` para não poluir o Radar.
Fontes sem coleta automática estável (Portal NF-e TLS, DOU 403, limitações de
CONFAZ/Fazenda/Planalto) ficam registradas como inativas/limitadas, com o motivo
documentado no próprio arquivo de configuração.

Toda notícia nasce com `revisado: false` (sem revisão humana registrada). A revisão
humana é opcional e só deve ser marcada como `revisado: true` depois de revisão
editorial efetivamente realizada; a conferência automática de fidelidade não é
revisão humana nem validação jurídica, e o acervo não é integralmente revisado.
Para revisar, edite o Markdown em `src/content/news/` e mude para `revisado: true`.
Cada notícia exibe autoria institucional (`WLF Soluções Fiscais — Walison Leopoldino
Ferreira`) e um bloco "O que isso pode mudar na operação" com links para ferramenta
e plano relacionados. Itens com apoio de IA podem trazer ficha de impacto
(`oQueMudou`, `quemAfetado`, `prazo`, `acaoSugerida`), trecho de apoio e estado de
verificação (`iaVerificacao`, `confianca`, `verificado`). Sem trecho localizado no
texto oficial, o item nunca é marcado como verificado. O cache de conferências fica
em `radar/ai-cache.json` e o painel `/radar-tributario/#transparencia` resume
modelos, latência, fallbacks, tokens e custo estimado quando configurado.

A seleção editorial prioriza regra, documento fiscal, obrigação, alíquota, prazo
ou procedimento com efeito na operação. Eventos, reuniões, homenagens, apreensões,
notícias institucionais sem norma nova, duplicidades e publicações fora da janela
de três anos ficam de fora — e podem ser arquivadas em `radar/arquivo/noticias/`
sem apagar o histórico. O filtro automático equivalente está em
`radar/lib/classify.mjs` e `radar/sources.config.mjs`.

A listagem do Radar permite filtrar por busca, categoria, relevância, período,
público afetado, regime tributário, prazo citado, “exige ação” e itens salvos. Os
filtros ficam guardados no `localStorage` como “Meu Radar”, os itens podem ser
salvos para leitura posterior e o artigo mostra relacionadas por tema e público
afetado. Nada disso envia dados para servidor.

Execução segura, sem gravar nada:

```bash
npm run radar:collect -- --dry-run
```

## Publicação

O fluxo de trabalho é direto no GitHub, na branch `main` (sem branch de feature nem
PR obrigatório): valide localmente com `npm run verify`, faça commit e
`git push origin main`. O workflow `.github/workflows/deploy.yml` publica no GitHub
Pages a cada push na `main`.

**Importante:** o repositório precisa se chamar `<usuario>.github.io`, porque
todos os links internos do site são absolutos (`/servicos-e-planos/`). Se o
repositório tiver outro nome, o site ficaria em `/<repo>/` e os links
quebrariam — nesse caso é necessário configurar `base` no `astro.config.mjs`.

Depois do primeiro push, em **Settings → Pages**, selecione a origem
**GitHub Actions**.

O workflow `.github/workflows/radar.yml` roda a coleta **4× por dia, a cada
6 horas** (00h, 06h, 12h e 18h de Brasília) e também pode ser disparado
manualmente na aba **Actions** (`gh workflow run radar.yml`) ou pelo GitHub CLI.
Ele commita as notícias novas, o que dispara a publicação.

O workflow `.github/workflows/deploy.yml` roda `check`, `test`, `build`,
`check:links` e `check:seo` antes de publicar.

Configuração de IA no GitHub (opcional): secret `AI_API_KEY` e variables
`AI_BASE_URL`, `AI_MODEL` (sequência de modelos separados por vírgula, do
preferido ao fallback) e `AI_MAX_ITEMS`. Detalhes operacionais, coleta manual,
revisão editorial e rotação de chave estão em [`docs/operacao.md`](docs/operacao.md).


## Estrutura

```
radar/                 coletor, configuração das fontes e arquivo editorial
docs/                  operação, avaliação de ferramentas e auditoria
scripts/               utilitários (links, SEO, assets)
src/components/        componentes de interface
src/content/news/      notícias do Radar (Markdown)
src/data/              metadados e status do Radar
src/layouts/           layouts base e de ferramentas
src/pages/             rotas do site
src/styles/            CSS global e de páginas
tests/                 testes em node:test
```

## Nota de estado — PR #118 (20/12/2026)

A branch `feat/assistente-controlled-consentimento` contém uma preparação experimental de geração assistida com consentimento de uso único. Ela não representa o site publicado: `PUBLIC_IA_ENABLED=false`, endpoint público vazio e `AI_PUBLIC_ENABLED=false` continuam sendo os valores obrigatórios. A interface experimental só é incluída no build quando habilitada explicitamente; não habilitar nem publicar antes dos gates de `docs/plano-reativacao-ia.md`. A autorização registrada em 19/12/2026 limita o escopo de dados permitido (pergunta atual e trechos públicos selecionados) e não equivale à aprovação de lançamento.
