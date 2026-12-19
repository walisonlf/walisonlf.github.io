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

O workflow executa `npm ci`, `check`, `test`, `build`, `check:links`, `check:seo` e
publica o conteúdo de `dist/`. O site fica em `https://wlfsolucoesfiscais.online`.

> O domínio personalizado é configurado em **Settings → Pages** e o workflow define
> `SITE_URL=https://wlfsolucoesfiscais.online` no build. No DNS, o domínio raiz aponta
> para os IPs do GitHub Pages e `www` aponta por CNAME para o domínio raiz. O HTTPS
> deve permanecer com "Enforce HTTPS" ativo.

## Radar Tributário

- Fontes e limites: `radar/sources.config.mjs`.
- Coletor: `radar/collect.mjs` — baixa, filtra, deduplica, classifica, (opcionalmente)
  enriquece com IA e grava notícias em `src/content/news/`, estado em `radar/state.json`
  e saúde em `src/data/radar-status.json`. A IA roda somente em itens novos, depois dos
  filtros de deduplicação e escopo. O campo `itensDeduplicados` do status registra o
  total único da memória de deduplicação (`radar/state.json`) e não equivale ao total
  exibido no site, que é calculado pela coleção `src/content/news/`.
- **ConJur — Tributário:** única fonte de análise desta etapa. Consome apenas o feed RSS
  oficial `https://www.conjur.com.br/secao/tributario/feed/`, com `respeitarRobots: true`,
  sem baixar a página do artigo e sem reproduzir o texto integral. Cada item recebe
  `naturezaFonte: analise_juridica`, categoria, relevância, segmentos afetados e as
  quatro camadas separadas (o que a publicação informa; interpretação e análise; possível
  impacto empresarial; o que precisa de confirmação oficial). A ConJur é análise jurídica
  complementar e **não confirma obrigação tributária por si só**; falha dela não
  interrompe as demais fontes. Análises nunca são tratadas como ato oficial nem como
  análise da WLF: quando o resumo é gerado por regras (`origemResumo: automatico`), o
  card e a página exibem apenas título, identificação da fonte e link original; quando
  há apoio de IA (`origemResumo: ia`), o texto aparece rotulado como resumo automático
  com apoio de IA. No RSS, análises levam rótulo de fonte externa e `dc:creator` do
  veículo, e só usam resumo próprio quando há apoio de IA; sem isso, trazem identificação
  da fonte e link original. A sinopse do feed fica como trecho atribuído na página
  quando existir, sem o rodapé automático do veículo.
- Agendamento: `.github/workflows/radar.yml` — cron `17 3,9,15,21 * * *` (UTC), ou seja,
  00h, 06h, 12h e 18h de Brasília, além de dispatch manual.
- O próprio workflow propõe as notícias/estado/status por Pull Request; nunca faz
  push direto em `main` nem mescla automaticamente.
- `RADAR_PR_TOKEN` é opcional: se existir, é usado; caso contrário, o workflow usa
  `GITHUB_TOKEN`. Antes de abrir o PR, executa `npm run verify`, auditoria de dependências
  e dry-run do Worker. O workflow nunca publica diretamente na `main` nem faz merge.
- **Permissão obrigatória para o fallback `GITHUB_TOKEN`:** no GitHub, abra
  `Settings → Actions → General → Workflow permissions` e habilite
  **Allow GitHub Actions to create and approve pull requests**. Sem essa permissão, o
  GitHub bloqueia a abertura automática do PR mesmo com `pull-requests: write` no YAML.
  Alternativamente, configure o secret `RADAR_PR_TOKEN` com um fine-grained PAT restrito
  a este repositório e permissões **Contents: Read and write** e
  **Pull requests: Read and write**. Nunca compartilhe o token em chat, commit ou issue.
  O workflow agora registra essa instrução explicitamente quando a criação do PR falha.

### Coleta manual

```bash
npm run radar:doctor                    # diagnostica fontes sem gravar nada
npm run radar:collect -- --dry-run      # simula a coleta
npm run radar:collect                   # coleta real (grava notícias/estado/status)
npm run radar:collect -- --fonte=nfse-noticias
npm run radar:collect -- --dry-run --fonte=conjur-tributario
```

### Fontes inativas ou limitadas (documentar com honestidade)

Algumas fontes não permitem coleta automática estável (robots.txt, bloqueio,
TLS ou falta de endpoint). Elas permanecem listadas como monitoradas manualmente em
`radar/sources.config.mjs`, com observação explicando o motivo. A auditoria de
16/12/2026 está em `docs/auditoria-fontes-radar-2026-12.md`: as 7 fontes ativas
originais e a ConJur responderam; nenhuma fonte foi removida. Duas URLs de fontes
monitoradas editoriais foram corrigidas para o endereço oficial ativo da mesma fonte
(SEFAZ/CONFAZ e Simples Nacional). O Portal NF-e segue com falha de TLS no cliente
Node e o DOU redireciona para a Imprensa Nacional, ambos mantidos como conferência
editorial.

### Revisão editorial

Toda notícia nova nasce com `revisado: false`. A página da notícia mostra autoria
(`WLF Soluções Fiscais — Walison Leopoldino Ferreira`) e o status de revisão humana.
A revisão humana é opcional e `revisado: true` só deve ser marcado após revisão
editorial humana efetiva. Conferência automática de fidelidade não é revisão humana nem
validação jurídica, e o acervo não é integralmente revisado por humanos. Para revisar,
edite o Markdown em `src/content/news/` e mude para `revisado: true`.

### Status de verificação (aditivo e retrocompatível)

O campo `statusVerificacao` foi adicionado sem substituir `iaVerificacao` nem `verificado`.
Itens antigos sem o campo usam a regra derivada em `src/data/radar.ts`
(`statusVerificacaoDaNoticia`), espelhando `radar/lib/status.mjs`:

| Status | Quando aparece |
|---|---|
| `fonte_original_localizada` | Fonte oficial com link localizado e resumo automático sem conferência de fidelidade |
| `confirmada_fonte_oficial` | Resumo conferido contra a fonte oficial, com trecho de apoio localizado |
| `analise_jornalistica_juridica` | Conteúdo de análise complementar (ConJur), conferido contra o texto da análise, não contra ato oficial |
| `interpretacao_preliminar` | Resumo com apoio de IA com conferência parcial ou não concluída |
| `aguardando_confirmacao` | Tema que depende de confirmação em fonte oficial (ex.: projeto, decisão judicial ou análise sem ato oficial confirmado) |

A página do item, o card do Radar e o modo reunião exibem o status; o painel de
transparência explica cada um. Para a ConJur, `verificado: true` continua indicando
fidelidade ao texto da análise, mas o status nunca é promovido a confirmação oficial.

### Arquivo editorial

O Radar prioriza regra, documento fiscal, obrigação, alíquota, prazo ou procedimento
com efeito na operação. Eventos, reuniões, homenagens, apreensões, notícias
institucionais sem norma nova, duplicidades e publicações com mais de três anos
saem da exibição, mas não são apagados:

1. mova o Markdown com `git mv src/content/news/<arquivo>.md radar/arquivo/noticias/`;
2. registre data, título e motivo em `radar/arquivo/noticias/README.md`;
3. mantenha a URL em `radar/state.json` para o coletor não recriar o item;
4. se o padrão se repetir, ajuste `radar/sources.config.mjs` e
   `radar/lib/classify.mjs` e cubra o caso em `tests/radar.test.ts`.

## IA no Radar

A IA generativa do Radar é **opt-in por execução**, não um componente obrigatório da coleta.

- Execuções agendadas (cron): não recebem o secret `AI_API_KEY`; usam somente classificação e resumos determinísticos.
- Execuções manuais: só recebem a chave quando o operador marca `usar_ia=true` no formulário do workflow.
- A segunda chamada para verificação de fidelidade fica desligada por padrão e só roda quando o operador marca `verificar_ia=true` separadamente.
- Diagnóstico da integração também exige `usar_ia=true` e não coleta nem publica notícias.
- Falhas, timeouts, truncamento ou JSON inválido levam ao fallback por regras. Fallback não é confirmação legal.
- Todo resultado continua sujeito à revisão editorial humana; alterações automatizadas são propostas por Pull Request, nunca publicadas diretamente em `main`.

A política geral está em [Política de uso de IA](politica-uso-ia.md).

Configuração no GitHub:

| Nome | Tipo | Exemplo |
|---|---|---|
| `AI_API_KEY` | secret | chave do provedor (nunca versionar) |
| `AI_BASE_URL` | variable | `https://integrate.api.nvidia.com/v1` |
| `AI_MODEL` | variable | `nvidia/nemotron-3.5-super-vl-120b-a12b,moonshotai/kimi-k3.1-pro` (validados em 16/12/2026; o StepFun saiu da sequência por timeout recorrente) |
| `AI_MAX_ITEMS` | variable | `4` |
| `AI_TIMEOUT_MS` | variable | `90000` (limite por chamada) |
| `AI_BUDGET_MS` | variable | `360000` (orçamento total por execução) |
| `AI_MIN_INTERVAL_MS` | variable | `1000` (intervalo mínimo entre chamadas) |
| `AI_HTTP_RETRIES` | variable | `2` (retentativas em 429/5xx/rede) |
| `AI_RETRY_BASE_MS` | variable | `1500` (base do backoff exponencial) |
| `AI_REASONING_EFFORT` | variable | opcional (`low`/`none`/`medium`/`high`); `low` reduz tokens de raciocínio em modelos que aceitam `reasoning_effort`, com fallback automático sem o campo se o modelo responder HTTP 400 |
| `usar_ia` | input manual do workflow | `false` por padrão; `true` libera IA somente nesta execução |
| `verificar_ia` | input manual do workflow | `false` por padrão; `true` autoriza a segunda chamada de verificação |
| `AI_MAX_VERIFICACOES` | variable | `4` (padrão: igual a `AI_MAX_ITEMS`) |
| `AI_VERIFY_MODEL` | variable | opcional; fixa o modelo verificador |
| `AI_PRECO_ENTRADA_USD_MILHAO` | variable | opcional; preço por 1M de tokens de entrada |
| `AI_PRECO_SAIDA_USD_MILHAO` | variable | opcional; preço por 1M de tokens de saída |

Comportamento implementado em `radar/lib/ai.mjs`:

1. `AI_MODEL` (ou `AI_MODELS`) aceita um modelo ou uma lista separada por vírgula,
   em ordem de preferência.
2. Cada modelo é tentado em sequência; falha, timeout ou resposta sem JSON válido
   passa para o próximo.
3. A resposta é lida de `content` (texto ou lista de partes) e, se necessário, de
   `reasoning_content`; resposta truncada ou sem JSON válido caracteriza falha do modelo.
   `AI_BASE_URL` precisa ser HTTPS e não pode conter credenciais, query ou fragmento.
   Os prompts tratam o texto das publicações como conteúdo não confiável (proteção contra
   injeção de instruções) e a versão do prompt entra na chave do cache de conferência.
4. `AI_TIMEOUT_MS` (padrão 90s) limita cada chamada e `AI_BUDGET_MS` (padrão 6 min)
   limita o tempo total de IA por execução, para não estourar o timeout do workflow.
   `AI_MIN_INTERVAL_MS` espaça as chamadas (rate limit simples); erros transitórios
   (HTTP 408/429/5xx ou falha de rede) são retentados até `AI_HTTP_RETRIES` vezes com
   backoff exponencial (`AI_RETRY_BASE_MS`), respeitando `Retry-After` e o orçamento.
   O último modelo que respondeu bem é priorizado nas chamadas seguintes da execução.
   `AI_REASONING_EFFORT` (opcional) envia `reasoning_effort` para modelos que suportam o
   parâmetro; se o provedor responder HTTP 400 apontando parâmetro desconhecido, a chamada
   é repetida uma vez sem o campo. Geração, conferência e editorial têm orçamento próprio de
   `max_tokens` (8000/3000/6000) para reduzir truncamento por consumo de raciocínio.
5. Se todos falharem, a coleta continua com o classificador por regras.
6. **Segundo passe (verificação de fidelidade):** um modelo diferente do gerador
   (quando disponível) compara o resumo, a análise e a ficha de impacto ao texto
   oficial. O item só recebe `verificado: true` se a resposta confirmar a fidelidade
   **e** o `trechoApoio` for localizado literalmente no texto oficial. Sem trecho,
   `verificado` fica `false` e o estado vira `parcial` ou `nao_verificada`.
7. **Campos estruturados da notícia:** `oQueMudou`, `quemAfetado` (vocabulário
   controlado), `prazo`, `acaoSugerida`, `trechoApoio`, `confianca`, `iaModelo`,
   `iaVerificacao` e `verificado`, além dos campos aditivos `naturezaFonte`,
   `statusVerificacao`, `oQueInforma`, `interpretacaoAnalise`, `impactoEmpresarial` e
   `confirmacaoOficial`. Itens antigos continuam válidos pelos padrões do schema.
   Os prompts de geração e de conferência recebem a natureza da fonte: para análise,
   deixam expresso que ela não é ato oficial, não confirma obrigação tributária por si
   só e precisa ser confrontada com a fonte oficial competente.
8. **Cache e métricas:** `radar/ai-cache.json` guarda o resultado da conferência por
   hash de conteúdo (URL, título, texto oficial, resumo e modelo), com limite de 500
   entradas, e é versionado pelo workflow. `src/data/radar-status.json` registra
   modelos, tentativas, fallbacks, latência média, tokens, custo estimado (se os
   preços forem configurados), itens analisados, verificados e cache hits.
9. **Painel de transparência:** o Radar exibe total do acervo, publicações oficiais,
   análises complementares, itens com IA, verificados, parciais, revisados por humanos
   (revisão editorial registrada, com nota explícita quando o contador está em zero) e
   os metadados da última execução. Itens verificados mostram o trecho de apoio na
   página da notícia; a conferência automática não é validação jurídica nem revisão
   humana.
10. **Experiência do Radar:** filtros combinados por público afetado, regime,
    prazo e ação; “Meu Radar” guarda os filtros no `localStorage`; itens podem ser
    salvos para depois; relacionadas usam tema e público afetado; feeds RSS são
    gerados por categoria e por público afetado; e `/radar-tributario/reuniao`
    monta uma pauta imprimível com os itens salvos (ou `?item=<slug>`). Tudo é
    client-side, sem backend nem envio de dados.

## Calendário Tributário e linha do tempo

- **Coleção de eventos:** `src/data/calendario.ts`. É uma coleção editorial
  versionada, não uma coleta automática de calendário oficial. Cada evento cita
  fonte oficial e status (`publicado`, `regulamentacao` ou `projecao`). Marcos
  anuais usam 1º de janeiro como data de referência e explicam isso em `notaData`.
- **Página:** `/calendario-tributario` lista os eventos com filtros por ano, busca
  e status. O link `Ver publicação no Radar` só aparece quando o `noticiaSlug`
  existe no acervo.
- **Exportação `.ics`:** `/calendario-tributario/calendario.ics`, gerado por
  `src/lib/calendario.ts` com eventos de dia inteiro, escape e dobra de linhas
  conforme RFC 5545. Não inclui alarmes.
- **Linha do tempo interativa:** componente `LinhaTempoReforma` usado em
  `/reforma-tributaria#cronograma`; expande o cronograma por período em anos de
  2026 a 2033 e mostra as datas do calendário de cada ano. Para atualizar datas,
  edite `src/data/calendario.ts` e/ou `src/data/reforma-tributaria.ts` e rode
  `npm run verify`.
- **Limite:** o `.ics` e a página não substituem a leitura da legislação e da
  regulamentação vigentes.

## Hubs temáticos, guias e conteúdo assistido

- **Hubs:** `src/data/hubs.ts` define os temas; as páginas `/hubs` e `/hubs/<slug>`
  agregam publicações do Radar por categoria/termos, guias, ferramentas, datas e
  fontes oficiais. A regra de relação fica em `src/lib/conteudo-relacionado.ts` e é
  testada em `tests/conteudo-relacionado.test.ts`. Ao adicionar um hub, valide
  referências de guias, ferramentas e eventos com `npm run verify`.
- **Guias enriquecidos:** cada guia em `src/data/guias.ts` aponta para um hub,
  categorias e termos do Radar. A página do guia lista até quatro publicações
  relacionadas e datas futuras do calendário, além de linkar o hub.
- **Resumo semanal (rascunho):**

  ```bash
  npm run radar:resumo-semanal -- --dry-run
  npm run radar:resumo-semanal -- --data=2026-12-15
  ```

  Agrupa a semana civil de segunda a domingo no fuso de São Paulo e salva em
  `radar/rascunhos/resumo-semanal-AAAA-MM-DD.md`. O arquivo não é publicado e não
  sobrescreve rascunho existente sem `--forcar`.
- **Conteúdo editorial assistido (rascunho):**

  ```bash
  npm run radar:rascunho-editorial -- --tema="Split Payment" --dias=14 --dry-run
  npm run radar:rascunho-editorial -- --noticias=id1,id2 --tema="NFS-e"
  ```

  Sem `AI_API_KEY`, monta o rascunho de forma determinística com as notícias reais.
  Com chave, tenta redação assistida por IA via `gerarEditorialComIA` (em
  `radar/lib/ai.mjs`), com fallback automático para o determinístico em falha,
  timeout, orçamento esgotado ou resposta fora das regras. A validação rejeita
  URLs no texto gerado (as fontes são anexadas pelo sistema a partir do acervo) e
  o arquivo só pode ser salvo em `radar/rascunhos/`, marcado como rascunho e não
  publicado. Revisão humana é obrigatória antes de qualquer publicação.
- **Limite editorial:** nenhum rascunho gerado por essas ferramentas deve ser
  publicado como verificado, nem receber data de revisão fictícia.

## Diagnóstico guiado e relatório executivo

- **Rota da ferramenta:** `/ferramentas/diagnostico-guiado`, cadastrada em
  `src/config/ferramentas.ts`. A lógica pura fica em
  `src/lib/ferramentas/diagnostico-guiado.ts` e a renderização compartilhada dos
  blocos em `src/lib/ferramentas/diagnostico-relatorio.ts`.
- **Sete dimensões:** as mesmas do módulo de impacto (`src/data/impacto-dimensoes.ts`):
  margem, caixa, preço, contratos, sistemas, dados e governança. Cada resposta vale
  de 0 a 3; a soma máxima é 21.
- **Faixas e plano sugerido:** pontuação até 4 é exposição baixa (plano sugerido:
  Diagnóstico Essencial); de 5 a 9, moderada; de 10 a 14, alta; 15 ou mais, crítica.
  O Completo + Correção Assistida é sugerido a partir de 13 pontos ou com duas
  dimensões críticas e pelo menos 9 pontos; o Completo, a partir de 5 pontos ou
  qualquer dimensão com nota 2 ou 3. O plano é uma referência para conversa, não
  uma contratação automática.
- **Persistência e privacidade:** as respostas ficam apenas no
  `localStorage` do navegador sob a chave `wlf-diagnostico-guiado-v1`, no formato
  `{ versao: 1, respostas, geradoEm }`. Nenhum dado é enviado para servidor. O
  botão “Limpar respostas” e o relatório removem o registro local.
- **Relatório executivo:** `/ferramentas/diagnostico-guiado/relatorio` (`noindex`)
  lê o diagnóstico salvo no mesmo navegador, mostra resumo, mapa de exposição,
  prioridades, leitura por dimensão, plano sugerido e próximos passos, e pode ser
  impresso ou salvo em PDF. Sem diagnóstico salvo, exibe estado vazio com link para
  a ferramenta.
- **WhatsApp e planos:** o botão contextual usa `urlWhatsAppComTexto` com
  pontuação, nível, principais dimensões e plano sugerido, sem dados pessoais. Os
  links de plano apontam para `/servicos-e-planos#plano-<id>` (âncoras nos cards de
  `PlanCard.astro`).
- **Testes:** `tests/diagnostico-guiado.test.ts` cobre pontuação, faixas, prioridades,
  recomendação de plano, mensagem de WhatsApp, validação de persistência e
  renderização dos blocos. Rode `npm run verify` após alterar perguntas, textos ou
  critérios.

O cache contém apenas metadados de verificação — nunca chave, prompt ou dado de
cliente. O golden set em `tests/fixtures/ia-golden.json` usa publicações reais do
acervo para testar as regras determinísticas do verificador.

### Diagnóstico seguro da IA

```bash
npm run radar:test-ai               # sonda catálogo /models e modelos configurados, sem gravar nada
npm run radar:test-ai -- --fluxo    # testa também melhorarComIA e verificarComIA com amostra sintética
```

No GitHub Actions, dispare o workflow **Radar Tributário** com a opção
`diagnostico_ia=true`: ele executa apenas `npm run radar:test-ai -- --fluxo` usando o
secret `AI_API_KEY`, sem coletar nem publicar. A saída mostra status HTTP, latência,
tokens, presença de JSON em `content`/`reasoning_content`, catálogo `/models` e
sempre sanitiza/omite a chave.

Definir/atualizar variáveis:

```bash
gh variable set AI_MODEL --body "modelo-primario,modelo-fallback"
gh variable set AI_MAX_ITEMS --body "4"
gh variable set AI_MAX_VERIFICACOES --body "4"
gh secret set AI_API_KEY   # cola a chave no prompt, sem histórico
```

> Segurança: se uma chave for colada em chat, issue ou log, gere uma nova no provedor e
> atualize o secret. Nunca commite a chave.

## Ferramentas fiscais: metodologia, fontes e PDF

- **Metodologia visível:** cada ferramenta usa `src/layouts/FerramentaLayout.astro` e
  recebe `premissas`, `limitacoes` e `revisao` da própria página. A lateral mostra
  premissas, limitações, fontes e contato; um bloco `.ferramenta-metodologia` é exibido
  apenas na impressão para que o relatório salvo carregue a metodologia completa.
- **Fontes por ferramenta:** `src/config/fontes-ferramentas.ts` centraliza as fontes
  oficiais (RFB, Planalto, CGIBS, Portal NF-e, Portal NFS-e e CONFAZ) e é coberto por
  `tests/ferramentas.test.ts`. Confira os links antes de alterar ou acrescentar fontes.
- **Impressão/PDF:** o botão "Imprimir ou salvar em PDF" chama `window.print()`. O CSS de
  impressão oculta formulários, avisos e controles interativos, preservando resultado,
  conteúdo explicativo, metodologia e fontes. Resultados ainda não calculados
  (`[hidden]`) não aparecem na impressão. Não há geração de PDF no servidor.
- **Split payment:** `capitalComprometido` representa o estoque de tributos embutido nos
  recebíveis B2B em aberto (`retidoMes × prazoMeses`), não custo adicional nem perda de
  receita; o modelo não compara com o calendário atual de vencimento de tributos. A
  sensibilidade omite níveis repetidos quando a retenção está em 0% ou 100%.
- **Revisões:** ao alterar fórmula, premissa, texto de metodologia ou fonte, atualize a
  data `revisao` da página e rode `npm run verify`.

## SEO técnico, local e GEO

- **Validação automática:** `npm run check:seo` (`scripts/check-seo.mjs`) roda após o
  build e verifica title/description (presença, tamanho e duplicidade), canonical com
  barra final no domínio de produção, um único `h1` nas páginas indexáveis, `lang`,
  viewport, JSON-LD válido, imagens com `alt`, links `target="_blank"` com
  `noopener`, Open Graph/Twitter, sitemap sem URLs noindex e presença das rotas
  noindex previstas (`404`, relatório do diagnóstico e modo reunião).
- **Prova social:** `check:seo` falha se houver `review` ou `aggregateRating` em
  JSON-LD. O site não publica depoimentos, avaliações, clientes ou certificações
  inventadas.
- **SEO local:** Contagem, Belo Horizonte e Betim aparecem no título/descrição da home,
  no schema `ProfessionalService` (`areaServed`), em Sobre, Contato, FAQ e Betim também
  no conteúdo. Não há endereço físico nem CNPJ cadastrados (`site.endereco` e
  `site.cnpj` são `null`) e não foram criadas páginas locais artificiais. O JSON-LD da
  organização não declara `PostalAddress`/`address`; a cobertura fica em `areaServed`.
  Textos de atendimento presencial informam “mediante agendamento”.
- **Redes e Instagram:** o LinkedIn institucional, o Facebook e o Instagram
  (`@wlfsolucoesfiscais`) ficam em `redesSociais`/`sameAs`; o LinkedIn pessoal do
  responsável fica separado em `perfilPessoal`/`founder.sameAs`. O rodapé exibe cada
  canal uma única vez e o WhatsApp apenas como canal de contato.
- **Radar (ConJur e transparência):** o Radar separa publicações oficiais das análises
  jurídicas complementares da ConJur; `itensDeduplicados` (estado de deduplicação) não
  é exibido como total do acervo publicado. Conferência automática de fidelidade não é
  revisão humana nem validação jurídica, e revisão humana só aparece com `revisado: true`.
  As sinopses de análise no frontmatter não mantêm o rodapé automático do WordPress.
- **GEO (conteúdo para busca com IA):** autor e revisor identificados
  (`Walison Leopoldino Ferreira`), datas de revisão reais, fontes oficiais linkadas em
  guias, hubs, notícias e ferramentas, FAQ com `FAQPage` e respostas diretas no corpo
  das páginas. Ao criar ou revisar conteúdo, preserve essas âncoras de confiança.
- **GSC e GA:** o repositório não contém IDs de Search Console nem de Google Analytics;
  nenhum ID foi inventado. Se forem fornecidos IDs reais pelo responsável, adicione-os
  em `BaseLayout`/configuração com validação e sem coletar dados nas ferramentas.

## Avaliação de novas ferramentas e auditoria

- A avaliação de NCM/cClassTrib, comparador de cenários, formação de preços, riscos
  fiscais e relatório 2027 está em `docs/avaliacao-ferramentas.md`.
- O registro da auditoria completa da plataforma, com os 20 itens classificados e
  evidências, está em `docs/auditoria-2026-12.md`.
- A auditoria das fontes do Radar (7 ativas, ConJur e monitoradas) está em
  `docs/auditoria-fontes-radar-2026-12.md`.

## Roteiro de conferência antes de publicar

- `npm run verify` verde (check, testes, build, links internos e SEO técnico).
- Nenhuma ocorrência de `Ferreira Sol` no repositório.
- Preços, prazos e escopo dos planos coerentes com `src/config/planos.ts` e as páginas.
- Exemplos e entregáveis ilustrativos marcados como exemplo.
- Revisão responsiva básica e leitura das páginas novas.
- Em alterações de ferramentas, conferir também a impressão (formulários ocultos,
  metodologia e fontes visíveis) e as fontes oficiais em `fontes-ferramentas.ts`.
