# WLF Soluções Fiscais

**Site oficial: [wlfsolucoesfiscais.online](https://wlfsolucoesfiscais.online)** — consultoria fiscal e Reforma Tributária para empresas do Lucro Real e do Lucro Presumido, atendimento 100% online para todo o Brasil (base em Contagem, Belo Horizonte e Betim/MG).

Ferramentas fiscais gratuitas: [Pesquisa Tributária](https://wlfsolucoesfiscais.online/ferramentas/) · [Radar Tributário](https://wlfsolucoesfiscais.online/radar-tributario/) · [Reforma Tributária](https://wlfsolucoesfiscais.online/reforma-tributaria/) · [Reforma no SAP S/4HANA](https://wlfsolucoesfiscais.online/sap-reforma/)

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
| `npm run radar:rascunho-editorial` | gera rascunho editorial determinístico a partir de notícias do Radar |

## Variáveis de ambiente

Copie `.env.example` para `.env`:

- `SITE_URL` — URL pública do site (padrão: `https://wlfsolucoesfiscais.online`;
  usada no sitemap, canonical e Open Graph).
- `PUBLIC_CONTACT_EMAIL` — e-mail comercial. Se vazio, não aparece no site.
- O Worker de produção possui binding `AI` da Cloudflare Workers AI para a rota opcional `POST /responder-ia`; a interface só habilita essa função quando `PUBLIC_IA_ENDPOINT` é configurado no build. A geração exige consentimento separado e de uso único e recebe apenas a pergunta atual e até quatro trechos públicos selecionados da base WLF. O Radar continua com classificação determinística e não usa inferência generativa para publicar notícias.

Nunca versione o `.env`.

## Ferramentas fiscais e documentos

As ferramentas em `/ferramentas` rodam no navegador, sem cadastro e sem backend. O Assistente Fiscal em `/ferramentas/assistente-fiscal` opera em **modo protegido** como plataforma local de inteligência e análise tributária: 14 atividades em 3 trilhas, diagnóstico guiado, Central da Reforma, busca determinística na base versionada (122 entradas no build atual, com conteúdo próprio e itens do Radar identificados por natureza), leitura local de XML de NF-e, auditoria local de CSV, cálculos e relatórios, e conferência de NCM/CST de IBS/CBS/cClassTrib contra tabelas oficiais reais (Siscomex e IT 2025.002 v1.71). A pesquisa pública externa é opcional e depende de autorização explícita a cada consulta; nesse caso, envia somente o texto da pergunta (até 400 caracteres), sem histórico, trechos internos, XML, CSV ou arquivos. A resposta assistida por IA é opcional, exige consentimento separado e de uso único, e envia somente a pergunta atual e até quatro trechos públicos selecionados da base WLF para `POST /responder-ia`; não envia arquivos, histórico, workspace, XML, CSV, SPED ou dados internos de clientes. A pesquisa pública permanece independente em `POST /pesquisar`, com autorização própria. O primeiro teste real de inferência deve ser feito pelo visitante com consentimento consciente; os testes automatizados usam binding mockado e não consomem orçamento. Ver também [`docs/assistente-fiscal.md`](docs/assistente-fiscal.md), [`docs/seguranca-assistente-fiscal.md`](docs/seguranca-assistente-fiscal.md) e [`docs/roteiro-publicacao.md`](docs/roteiro-publicacao.md).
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

## Imposto Seletivo 2027

A ferramenta [`/ferramentas/checklist-imposto-seletivo`](src/pages/ferramentas/checklist-imposto-seletivo.astro) organiza evidências de cadastro, classificação, ERP e homologação com base no IT 2026.004 v1.00 e na NT 2026.013 v1.00. É um checklist local; não classifica produtos nem valida incidência. As planilhas oficiais cClassTribIS/CSTIS e NCMIS permanecem pendentes de extração e versionamento como base estruturada. Consulte os documentos primários no Portal Nacional da NF-e antes de aplicar qualquer regra.

## WLF Reforma Lab — SAP S/4HANA

A rota [Reforma no SAP S/4HANA](https://wlfsolucoesfiscais.online/sap-reforma/) reúne um mapa de adequação em sete trilhas, objetos técnicos identificados na documentação oficial SAP, um roteiro de testes integrados e links de referência. O material é orientativo: disponibilidade e configuração variam conforme edição, release, FPS/SPS, localização Brasil, componentes e solução fiscal. Não é pacote de customizing nem lista universal de SAP Notes. Os objetos e ressalvas ficam versionados em `src/data/sap-reforma.ts`, com testes em `tests/sap-reforma.test.ts`.

### Catálogo de SAP Notes

A rota [`/sap-reforma/notas/`](https://wlfsolucoesfiscais.online/sap-reforma/notas/) indexa SAP Notes explicitamente citadas por páginas públicas do SAP Help Portal para a localização Brasil. Cada registro indica processo, objetos, releases listados e ressalvas. O catálogo não confirma instalação, validade atual ou necessidade da Note; o conteúdo completo e os pré-requisitos devem ser conferidos no SAP for Me e no landscape real. SAP ERP (ECC), SAP S/4HANA e soluções especializadas são identificados separadamente.

## Radar Tributário

O coletor fica em `radar/` e roda em Node puro:

- `radar/sources.config.mjs` — fontes, categorias, termos fiscais e limites.
- `radar/collect.mjs` — baixa, filtra, deduplica, classifica e grava.
- `radar/lib/classify.mjs` — classificação determinística por assunto, relevância e público afetado.
- `radar/state.json` — memória de deduplicação (versionada de propósito). O status registra o total único dessa memória em `itensDeduplicados`, que não é o total exibido no site.
- `src/content/news/` — uma notícia por arquivo Markdown.
- `radar/arquivo/noticias/` — itens retirados da exibição por critério editorial,
  preservados para rastreabilidade. O critério e a lista estão no README da pasta.
- `src/data/radar-status.json` — saúde da última execução, exibida no site e publicada também em `/radar-status.json` para leitura ao vivo do painel privado.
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
editorial efetivamente realizada; a classificação automática não é revisão humana nem validação jurídica, e o acervo não é integralmente revisado.
Para revisar, edite o Markdown em `src/content/news/` e mude para `revisado: true`.
Cada notícia exibe autoria institucional (WLF Soluções Fiscais), identificação da fonte e link original. O status distingue fonte oficial localizada, análise complementar e necessidade de confirmação. Registros antigos podem preservar metadados históricos de verificação; novas coletas usam classificação determinística e não executam inferência generativa.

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

O Radar utiliza classificação determinística e fontes configuradas; não requer chave, modelo ou provedor de IA. Detalhes de coleta, revisão editorial e operação estão em [`docs/operacao.md`](docs/operacao.md).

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

## Arquitetura do Assistente Fiscal

A Pesquisa Tributária WLF opera com busca determinística na base própria, fontes rastreáveis e módulos locais de análise. A pesquisa pública externa é opcional, exige autorização explícita por consulta e retorna fontes permitidas; não gera parecer nem envia histórico ou arquivos. O Worker não possui rota generativa, binding de modelo ou credenciais de inferência.

A recuperação contextual WLF GraphRAG-Lite usa relações explícitas entre documentos, termos e fontes já cadastrados na base pública, sem banco novo, chamada de IA ou dados de clientes. Consulte [`docs/wlf-graphrag-lite.md`](docs/wlf-graphrag-lite.md) e a [ADR 0039](docs/adr/0039-wlf-graphrag-lite-real-data.md).

## Nota de versão — 24/12/2026

O Checklist de Prontidão para a Reforma 2027 passou a exibir, em cada prioridade, o status efetivo informado (Pronto, Parcial, Pendente ou Não sei) e a orientação prática correspondente. O plano 30/60/90 também preserva o status e o detalhe da pendência, para evitar que uma resposta negativa seja apresentada como se fosse um critério já atendido. A ferramenta continua sendo educativa: não audita documentos nem confirma conformidade fiscal.
