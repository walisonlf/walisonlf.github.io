# Operação — WLF Soluções Fiscais

Procedimentos do dia a dia: publicação, Radar Tributário e coleta manual.

## Publicação (fluxo direto no GitHub)

O site é estático e publicado no GitHub Pages pelo workflow
`.github/workflows/deploy.yml`, disparado por push humano na `main` ou por dispatch explícito após persistência de telemetria sanitizada e PR editorial aprovado. Commits de automações com `GITHUB_TOKEN` não dependem de evento push.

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
- Coletor: `radar/collect.mjs` — baixa, filtra, deduplica e classifica por regras determinísticas; executado de hora em hora no minuto 17 UTC pelo workflow `radar.yml`; grava notícias em `src/content/news/`, estado em `radar/state.json` e saúde em `src/data/radar-status.json`. Telemetria e estado do coletor são publicados em commit operacional separado, mesmo quando há conteúdo editorial novo aguardando aprovação. O site publica o mesmo status em `/radar-status.json`; o Worker privado o consulta ao vivo sem cache. O campo `itensDeduplicados` registra o total único da memória de deduplicação e não equivale ao total exibido no site. A ausência de itens novos é registrada como resultado real, não como falha.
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
  as análises levam rótulo de fonte externa e `dc:creator` do veículo. Resumos genéricos por regras não são apresentados como parecer editorial; a página mantém identificação da fonte e link original. A sinopse do feed fica como trecho atribuído na página
  quando existir, sem o rodapé automático do veículo.
- Agendamento: `.github/workflows/radar.yml` — cron `17 3,9,15,21 * * *` (UTC), ou seja,
  00h, 06h, 12h e 18h de Brasília, além de dispatch manual.
- O próprio workflow propõe as notícias/estado/status por Pull Request; nunca faz
  push direto em `main`. O PR só é mesclado automaticamente quando `npm run verify`
  passa e a trava de qualidade (`radar/trava-publicacao.mjs`, `npm run radar:trava`)
  aprova todos os itens: fonte oficial ou externa rotulada permitida, filtro fiscal,
  análise externa somente com revisão editorial registrada, sem duplicado/superado e
  datas/fontes válidas. Qualquer falha mantém o PR aberto para revisão humana.
- `RADAR_PR_TOKEN` é opcional: se existir, é usado; caso contrário, o workflow usa
  `GITHUB_TOKEN`. Antes de abrir o PR, executa `npm run verify`, auditoria de dependências
  e dry-run do Worker, além da trava de qualidade antes de qualquer merge automático.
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

O campo `statusVerificacao` diferencia fonte localizada, análise complementar e necessidade de confirmação oficial. Metadados antigos de verificação são preservados apenas por compatibilidade.
Itens antigos sem o campo usam a regra derivada em `src/data/radar.ts`
(`statusVerificacaoDaNoticia`), espelhando `radar/lib/status.mjs`:

| Status | Quando aparece |
|---|---|
| `fonte_original_localizada` | Fonte oficial com link localizado e resumo automático sem conferência de fidelidade |
| `confirmada_fonte_oficial` | Resumo conferido contra a fonte oficial, com trecho de apoio localizado |
| `analise_jornalistica_juridica` | Conteúdo de análise complementar (ConJur), conferido contra o texto da análise, não contra ato oficial |
| `interpretacao_preliminar` | Registro histórico de interpretação preliminar com conferência parcial ou não concluída |
| `aguardando_confirmacao` | Tema que depende de confirmação em fonte oficial (ex.: projeto, decisão judicial ou análise sem ato oficial confirmado) |

A página do item, o card do Radar e o modo reunião exibem o status; o painel de
transparência explica cada um. Para a ConJur, `verificado: true` continua indicando
fidelidade ao texto da análise, mas o status nunca é promovido a confirmação oficial.

### Arquivo editorial

O Radar prioriza regra, documento fiscal, obrigação, alíquota, prazo ou procedimento
com efeito na operação. Eventos, reuniões, homenagens, apreensões, notícias
institucionais sem norma nova, duplicidades, publicações com mais de três anos,
proposta condicional superada por decisão posterior, reação/opinião de entidades
e pauta de pessoa física (restituição/malha fina do IRPF) saem da exibição, mas
não são apagados. Vale um item por fato: quando o mesmo fato chega por mais de
uma fonte, fica o de fonte oficial ou o já publicado (corrigido, se preciso) e
os demais vão para o arquivo. Item jornalístico não verificado não é publicado
como fato; antes do merge, o fato é conferido em fonte oficial (STF, Fazenda,
Receita Federal, CGIBS, Senado) e o que ainda depende de decisão pendente é
registrado como pendente, sem afirmar resultado:

1. mova o Markdown com `git mv src/content/news/<arquivo>.md radar/arquivo/noticias/`;
2. registre data, título e motivo em `radar/arquivo/noticias/README.md`;
3. mantenha a URL em `radar/state.json` para o coletor não recriar o item;
4. se o padrão se repetir, ajuste `radar/sources.config.mjs` e
   `radar/lib/classify.mjs` e cubra o caso em `tests/radar.test.ts`.

## Motor determinístico do Radar

O Radar não utiliza IA generativa, API de modelo ou chave de provedor. A coleta, filtragem, classificação e deduplicação são executadas por código e regras versionadas.

- **Coleta automática:** quatro execuções por dia (00h, 06h, 12h e 18h de Brasília), acionadas pelo workflow `.github/workflows/radar.yml`.
- **Fontes:** Receita Federal, CGIBS, atos conjuntos e técnicos, resoluções, regulamentos, Portal Nacional da NFS-e e ConJur como análise jurídica complementar.
- **Classificação:** regras locais de assunto, relevância, escopo e janela temporal. A natureza da fonte diferencia ato oficial de análise externa.
- **Verificação:** a localização de uma fonte oficial não equivale à validação jurídica integral do conteúdo. A classificação não substitui conferência humana da norma, vigência e aplicabilidade.
- **Resiliência:** falha de uma fonte é registrada no status sem interromper as demais; falha total encerra a execução com erro e preserva o acervo existente.
- **Publicação:** notícias novas são propostas por Pull Request, passam por validação e revisão humana; nunca são mescladas automaticamente em `main`.

Comandos de operação:

```bash
npm run radar:doctor
npm run radar:collect -- --dry-run
npm run radar:collect
npm run radar:resumo-semanal -- --dry-run
npm run radar:rascunho-editorial -- --dry-run
```

O coletor não sobrescreve notícias já publicadas. Ajustes de classificação devem ser cobertos por testes em `tests/radar.test.ts`.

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

  O rascunho é montado de forma determinística a partir dos campos existentes nas notícias selecionadas. O gerador não chama provedores externos, não cria datas, prazos ou obrigações ausentes e salva somente em `radar/rascunhos/`. Revisão humana é obrigatória antes de qualquer publicação.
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
cliente. Os testes do Radar usam fixtures de feed e publicações reais do
acervo para testar as regras determinísticas do verificador.

### Diagnóstico do Radar e do Worker

Use `npm run radar:doctor` para testar o acesso às fontes sem gravar conteúdo. O smoke de privacidade do Worker é executado no fluxo de publicação e confirma a existência exclusiva da rota de pesquisa autorizada.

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
