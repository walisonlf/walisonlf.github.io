# Relatório final — Plataforma de Inteligência Fiscal WLF 2.0

**Data de fechamento:** 16/12/2026  
**Responsável:** Walison Leopoldino Ferreira — CRC ativo, mais de 15 anos, profissional autônomo (sem CNPJ)  
**Site:** https://wlfsolucoesfiscais.online  
**Repositório:** `walisonlf/walisonlf.github.io` — branch `main` (GitHub Pages)

Documentos de apoio: [auditoria e plano](plano-plataforma-2026.md), [auditoria técnica de dezembro](auditoria-2026-12.md), [assistente fiscal](assistente-fiscal.md), [avaliação de ferramentas](avaliacao-ferramentas.md), [operação do Radar](operacao.md) e [etapa 5](etapa-5-conversao-seo.md).

## 1. Resumo executivo

O site evoluiu de uma presença institucional com ferramentas locais para uma **plataforma de inteligência fiscal estática**, organizada em cinco etapas verificáveis: auditoria e planejamento, autoridade e conteúdo, ferramentas, inteligência artificial assistida e conversão/SEO/UX.

A plataforma preserva os princípios definidos no início do ciclo:

- **Estático por padrão:** cálculos, checklists, análises de arquivos e o Assistente Fiscal em modo base rodam no navegador, sem cadastro e sem backend.
- **IA opcional e auditável:** a única IA realmente ativa continua no Radar Tributário, dentro do GitHub Actions. O Assistente Fiscal tem modo base local ativo e modo IA generativo apenas como proxy de referência não publicado.
- **Sem prova social inventada:** nenhum cliente, depoimento, número, equipe ou certificação fictícia foi criado; o conteúdo demonstrativo é rotulado como fictício.
- **Preços e escopos preservados:** Diagnóstico Essencial **R$ 990**, Completo Reforma 2027 **R$ 2.200** e Completo + Correção Assistida **a partir de R$ 3.900**.
- **Rastreabilidade:** toda informação tributária relevante tem fonte oficial, data de revisão, separação entre legislação/interpretação/hipótese e aviso de validação humana.
- **Identidade própria:** nenhuma identidade visual, texto, código, material ou estrutura da Tax5 foi copiada.

Ao final, o build tem **130 páginas**, **165 testes automatizados aprovados**, **0 avisos de SEO** e **5.460 referências internas válidas**, com deploy verde e QA de produção aprovado em desktop e mobile.

## 2. Auditoria WLF x Tax5

A auditoria pública da Tax5 foi realizada em 16/12/2026 (27 URLs no sitemap observado) e está detalhada em `docs/plano-plataforma-2026.md`. Os pontos que orientaram a evolução própria da WLF foram:

| Dimensão | Tax5 (observado) | WLF antes | Decisão própria da WLF |
|---|---|---|---|
| Posicionamento | Consultoria tributária e Reforma para grandes empresas, com sócios e especialistas nomeados | Consultoria conduzida por Walison Leopoldino Ferreira, atendimento direto | Reforçar atendimento direto e transparência, sem inventar equipe |
| Oferta | Serviços e produtos corporativos (Supply Move, Simples Híbrido, PMO, banco de talentos) | Três planos de diagnóstico com preço e escopo públicos | Preservar preços e escopos; aprofundar diagnóstico por área e segmento |
| Conteúdo | Playbooks por cargo liberados após formulário e blog com autores | 3 guias abertos, 4 hubs, 3 segmentos, glossário e Radar | Central de Inteligência Fiscal aberta por departamento, casos fictícios e mais 10 frentes por segmento |
| Ferramentas | Calculadora de Precificação 2027 e simulador | 10 ferramentas locais sem cadastro | Ampliar para 14 ferramentas locais, incluindo plano, analisador XML/CSV, relatório executivo e assistente |
| IA | Não identificada explicitamente nas páginas públicas consultadas | Radar com IA para resumo e conferência | Manter IA no Radar e criar Assistente Fiscal fundamentado em base local, com IA opcional via proxy |
| Conversão | Formulários de lead, newsletter e webinars | WhatsApp contextual e diagnóstico guiado | Jornada conteúdo → ferramenta → diagnóstico → WhatsApp contextual → plano, sem dado pessoal obrigatório |
| SEO | 27 URLs no sitemap e páginas React mais pesadas | 111 páginas estáticas e check:seo | 130 páginas estáticas com Central, casos, dados estruturados, links internos e 0 avisos de SEO |

**O que foi deliberadamente descartado:** copiar layout, textos, marca, metodologia proprietária ou promessas da concorrente; coletar dados pessoais como condição de acesso; simular clientes, depoimentos, resultados ou números; classificar NCM/cClassTrib ou prometer economia tributária sem fonte versionada e validação humana.

## 3. Arquitetura da plataforma

- **Front-end:** Astro 7.5.2 + TypeScript, saída estática (`dist/`) publicada no GitHub Pages, branch `main`, workflow `.github/workflows/deploy.yml`.
- **Conteúdo estruturado:** `src/data/` (Central de Inteligência Fiscal, casos demonstrativos, guias, hubs, glossário, calendário, planos) e `src/content/news/` (notícias do Radar).
- **Ferramentas:** lógica pura testável em `src/lib/ferramentas/`, executada no navegador; nenhum cálculo tributário é delegado à IA.
- **Radar Tributário:** coletor Node em `radar/`, executado 4×/dia no GitHub Actions (`radar.yml`), com 7 fontes oficiais ativas, estado em `radar/state.json`, status em `src/data/radar-status.json` e notícias em Markdown.
- **IA do Radar:** `radar/lib/ai.mjs`, acionada apenas para itens novos, com retentativas, cache, orçamento de tempo e fallback para regras locais.
- **Assistente Fiscal:** base versionada de 129 trechos montada no build (89 de conteúdo próprio + 40 notícias do Radar) e busca determinística no navegador; nenhuma pergunta sai do navegador no modo padrão.
- **Proxy de IA de referência:** `ia-proxy/` contém funções puras e handler `Request`/`Response` documentados e testados, **não publicado**. O site só renderiza o painel de IA se `PUBLIC_IA_ENDPOINT` for definido com URL `https://`; hoje está vazio.
- **Segredos:** `AI_API_KEY` existe apenas como secret do GitHub Actions; nenhuma chave vai para `src/`, `dist/`, variáveis `PUBLIC_*` ou navegador.

## 4. Entregas por etapa, commits e deploys

| Etapa | Entrega principal | Commit | Deploy no GitHub Actions |
|---|---|---|---|
| 1 — Auditoria e planejamento | `docs/plano-plataforma-2026.md`: auditoria WLF x Tax5, inventário, lacunas, arquitetura, riscos e critérios de aceite | `21502a27e09f096a60dcc41732b4558437f57701` (`21502a2`) | `49844236924` — sucesso |
| 2 — Autoridade e conteúdo | Central de Inteligência Fiscal (hub + 6 departamentos), 7 casos demonstrativos fictícios, 10 frentes de conferência por segmento, navegação e testes de dados | `4d036a7cb9487afe7899f89cdd71553f9487a770` (`4d036a7`) | `49845804450` — sucesso |
| 3 — Ferramentas | Meu Plano de Preparação (10 etapas), Analisador Fiscal local (XML/CSV), bloco "Origem da informação" no diagnóstico e Gerador de Relatório Executivo Educativo (11 seções) | `5704ba9dc6bbebad613277cfda843f8bf4494a4c` (`5704ba9`) | `49854665552` — sucesso |
| 4 — Inteligência Artificial | Assistente Fiscal em modo base local (129 trechos, busca determinística, recusa explícita, `?q=`), proxy de IA de referência não ativado e documentação de ativação/limites | `2b550dd861551d672330428c3947064e04ccc91a` (`2b550dd`) | `49862080595` — sucesso |
| 5 — Conversão, SEO e UX | WhatsApp contextual por 14 ferramentas/Central/casos/guias, links de continuidade em todas as ferramentas, links internos, correções de títulos/descrições SEO, ícones e overflow mobile | `77efab265d69ece4681a38337014f9120ef5f139` (`77efab2`) | `49865629017` — sucesso |

Ciclo imediatamente anterior, base para a auditoria: commits `bbaea43`, `b10c725`, `8939374`, `a5844e9`, `a29e4e8` e `00adccb` (IA NVIDIA validada, diagnóstico seguro, melhorias de home/Sobre/CTAs e coleta real do Radar).

## 5. Recursos novos da plataforma 2.0

### Conteúdo e autoridade
- **Central de Inteligência Fiscal** (`/central-inteligencia-fiscal`): 6 departamentos (Empresários e gestores, Financeiro e controladoria, Compras e fornecedores, Comercial e precificação, Departamento fiscal, TI e ERP), cada um com fundamentação, impactos, pontos de atenção, exemplo, checklist, fontes oficiais, data de revisão, impressão e CTA contextual.
- **7 casos demonstrativos fictícios** (`/casos-praticos`): revisão de ICMS-ST, DIFAL interestadual, créditos tributários, NCM/cClassTrib, transição CBS/IBS, precificação e margem e parametrização de ERP — sempre rotulados como fictícios e sem constituir parecer.
- **Segmentos enriquecidos:** 10 frentes de conferência por segmento, com perguntas de validação, ferramenta recomendada e ressalva de que a tributação varia por contribuinte.

### Ferramentas (14 no total, todas locais e sem cadastro)
Novas na Etapa 3:
- **Meu Plano de Preparação para a Reforma 2027:** 10 etapas, progresso, pendências, orientação, impressão/PDF, limpeza de dados e CTA de diagnóstico.
- **Analisador Fiscal Local:** leitura de XML de NF-e/NFS-e e CSV de produtos/notas no navegador, com achados estruturais, severidade e evidência; não envia, não altera o arquivo original e não grava XML/CSV no navegador.
- **Gerador de Relatório Executivo Educativo:** 11 seções montadas deterministicamente a partir de dados locais salvos, com separação de origem da informação, premissas, limitações, fontes e impressão.
- **Diagnóstico Guiado atualizado:** bloco explícito de origem da informação (informado, regra, inferência, validação humana).

Já existentes e preservadas: Checklist de Prontidão 2027, Checklist de Saúde Fiscal, Calculadora de Split Payment, Simulador CBS/IBS e Margem, Calculadora de Retrabalho Fiscal, Organizador de Documentos, Radar de Complexidade Operacional, Glossário e Checklist de ERP e Cadastro.

### Assistente Fiscal (`/ferramentas/assistente-fiscal`)
- Busca determinística com normalização de acentos, sinônimos, singularização, stopwords, cobertura mínima e prioridade por tipo de conteúdo.
- Respostas com até 3 trechos literais, tipo de informação, data, link interno e fonte oficial.
- **Recusa explícita** quando não há base suficiente; não inventa lei, alíquota, prazo, crédito ou obrigação.
- Aceita `?q=` para abertura contextual a partir de Central, casos, guias e Radar.
- Não armazena perguntas em `localStorage` nem cookies; renderização por DOM/`textContent`.

### Conversão, SEO e UX (Etapa 5)
- Mensagens de WhatsApp próprias para as 14 ferramentas, com textos prudentes e sem promessa de resultado; mensagens contextuais também na Central, nos casos fictícios e nos guias.
- Bloco "Continue a leitura" em todas as ferramentas (3 links internos revisados por ferramenta).
- Links no hero e entre Central, casos, guias, planos e Assistente Fiscal.
- Seção "Antes de contratar" em `/servicos-e-planos` com diagnóstico guiado, organizador de documentos e assistente fiscal.
- Correção dos títulos SEO dos 7 casos e dos 6 departamentos, descrições das páginas índice, mapeamento central de ícones das ferramentas e correção de overflow mobile nas listas de fontes oficiais.

## 6. IA, modelos NVIDIA, tokens, latência e custo

### Radar Tributário (única IA ativa em produção)
- **Modelos configurados:** `nvidia/nemotron-3.5-super-vl-120b-a12b` (geração/resumo) e `moonshotai/kimi-k3.1-pro` (segunda conferência de fidelidade), em ordem de preferência via `AI_MODEL`; falha de um modelo tenta o próximo e, se todos falharem, o fluxo cai para regras locais sem quebrar a coleta.
- **Parâmetros:** `AI_REASONING_EFFORT=low` com fallback automático em HTTP 400; `max_tokens` de 8.000 (geração), 3.000 (conferência) e 6.000 (editorial); timeout padrão de 90 s; orçamento de 360 s por execução; `AI_MAX_ITEMS=4`; cache e verificação ativa. `AI_BASE_URL=https://integrate.api.nvidia.com/v1`.
- **Funcionalidades:** melhoria/redação de resumo e ficha estruturada, conferência por segundo modelo com confiança e trecho de apoio, rótulos de interpretação, vínculo com o assistente, fallback por regras e nenhuma chamada para itens já vistos ou sem novidade.
- **Validação real registrada (execução `49830741205`):** Nemotron respondeu em **47 s**, com **874 tokens de entrada** e **3.581 tokens de saída**; Kimi conferiu em **57 s**, resultado `confirmada`, confiança `alta`, com trecho de apoio localizado. O catálogo `/models` foi verificado com 33 modelos disponíveis.
- **Estado real mais recente (`src/data/radar-status.json`, coleta de 16/12/2026 15:22 UTC):** 7 fontes ativas lidas com sucesso (67 itens lidos), 60 itens únicos no estado de deduplicação (campo `itensDeduplicados`, que não é o total exibido no site), **0 novos**, `iaUtilizada: false`, 0 itens analisados, 0 tentativas, 0 fallbacks, 0 tokens, `latenciaMediaMs: null` e `custoEstimadoUsd: null`. Ou seja, as coletas recentes não acionaram IA porque não houve notícia inédita.
- **Latência média:** não há média real consolidada de chamadas em produção; as únicas medições reais de IA são as da execução diagnóstica (47 s e 57 s). O painel do Radar registra tokens/latência quando houver chamadas reais.

### Assistente Fiscal em modo IA assistida (não ativo)
- O proxy de referência `ia-proxy/` implementa validação de origem, limite de corpo (12 KB), validação de pergunta e trechos, rate limit em memória (8/min por cliente e 40/min por instância por padrão), prompt resistente a injeção, saída JSON com schema, rejeição de fontes externas, timeout e tratamento de erro.
- **Não foi publicado**, não há `PUBLIC_IA_ENDPOINT` configurado e o site não faz chamadas reais de IA para o assistente. Portanto, **não há tokens, latência ou custo real do Assistente em modo IA**; os testes usam `fetch` simulado.

### Custo estimado
- **Infraestrutura atual:** GitHub Pages e GitHub Actions dentro do uso gratuito do repositório, sem serviço pago contratado; custo direto registrado de hospedagem/backend é **R$ 0** no arranjo atual.
- **IA do Radar:** não há custo em dólar estimado enquanto `AI_PRECO_ENTRADA_USD_MILHAO` e `AI_PRECO_SAIDA_USD_MILHAO` não estiverem configurados; o painel exibe tokens e latência sem inventar valor. Quando configurados, o próprio pipeline calcula `custoEstimadoUsd`.
- **Assistente em modo IA:** custo indefinido enquanto o proxy não for hospedado; a ativação exigirá limite de taxa, `max_tokens` baixo, orçamento mensal e teste supervisionado. O modo base local tem custo marginal zero de IA.

## 7. Segurança, privacidade e LGPD

- **Privacidade por padrão:** ferramentas, análise de XML/CSV e Assistente em modo base rodam no navegador; nenhum arquivo fiscal é enviado à WLF, nenhum documento original é alterado e não há cadastro, login, backend, banco de dados ou cookies de rastreamento.
- **Armazenamento local mínimo:** apenas ids de etapas, respostas do diagnóstico e resumos necessários ao relatório ficam no `localStorage`, com botão de limpeza; o Assistente não grava perguntas.
- **IA e segredos:** `AI_API_KEY` somente no secret do GitHub Actions; sem chave no frontend ou no repositório. O proxy de referência recebe segredo por variável de ambiente do provedor, nunca `PUBLIC_*`.
- **Proteção contra abuso e injeção:** limites de tamanho, validação de entrada, CORS/origem, rate limit, saída estruturada, sanitização e renderização segura por DOM.
- **Conteúdo e responsabilidade:** nenhuma afirmação legal sem fonte oficial e data de referência; separação entre legislação, regulamentação, interpretação, hipótese e validação humana; cálculos tributários apenas por código determinístico com fórmulas documentadas e testes; a IA não converte hipótese em obrigação confirmada.
- **Dependências:** Astro 7.5.2 com override `css-what@8.1.0`; auditoria de dezembro registrou `npm audit` sem vulnerabilidades. Nenhum identificador GA/GSC foi inventado.

## 8. Testes e evidências

- **`npm run verify` (Etapa 5):** verde em todas as checagens.
  - `astro check`: 0 erros, 0 avisos, 0 dicas em 157 arquivos.
  - `npm test`: **165/165** testes aprovados (`node:test`), incluindo 6 testes de conversão/SEO da Etapa 5, testes das ferramentas, plano, analisador, relatório, Central/casos, assistente fiscal (golden cases e recusa) e proxy de IA.
  - `astro build`: **130 páginas** estáticas geradas.
  - `check:links`: **5.460 referências internas** verificadas, 0 erros.
  - `check:seo`: **0 avisos** em 130 páginas (127 indexáveis e 3 `noindex`).
- **QA local (Playwright/Edge, build em `http://127.0.0.1:4327`):** desktop 1366 px e mobile 390 px; 14 ferramentas, 6 departamentos, 7 casos, 3 guias, Central, casos, planos e Assistente; `falhas: []`, `erros: []`; sem overflow horizontal; títulos/descrições dentro dos limites; CTAs de WhatsApp contextuais; preços preservados; impressão disponível.
- **QA de produção (`https://wlfsolucoesfiscais.online`):** mesma matriz executada após o deploy `49865629017`, com resultado `falhas: []` e `erros: []`.
- **Auditoria anterior (ciclo de dezembro):** matriz responsiva 360–1440 px (36 verificações), axe-core em 14 rotas × 2 larguras, impressão das ferramentas, perfil CDP da home e `npm audit` sem vulnerabilidades.
- **Documentação:** `docs/auditoria-2026-12.md`, `docs/plano-plataforma-2026.md`, `docs/assistente-fiscal.md`, `docs/avaliacao-ferramentas.md`, `docs/operacao.md` e `docs/etapa-5-conversao-seo.md`.

## 9. Status do deploy e produção

- **Deploy da Etapa 5:** execução **`49865629017`**, commit **`77efab265d69ece4681a38337014f9120ef5f139`**, concluída com sucesso nos jobs "Verificar e construir" e "Publicar no Pages".
- **Deploys anteriores das etapas:** `49844236924` (Etapa 1), `49845804450` (Etapa 2), `49854665552` (Etapa 3) e `49862080595` (Etapa 4), todos verdes.
- **Produção:** QA pós-deploy aprovado em desktop e mobile, sem erros de console e sem overflow. A publicação deste relatório gera um deploy documental adicional, que segue o mesmo workflow de verificação antes de publicar.
- **Aviso não bloqueante do Actions:** o GitHub sinaliza que ações como `actions/checkout@v4` e `actions/setup-node@v4` ainda declaram Node.js 20 e estão sendo executadas em Node.js 24; o workflow conclui com sucesso. A atualização das versões das ações é recomendável como manutenção.

## 10. Pendências e próximas melhorias

### Pendências de aprovação/decisão do responsável
1. **Modo IA assistida do Assistente Fiscal:** aprovar hospedagem serverless e segredo próprio; publicar `ia-proxy/handler.mjs`, configurar `PUBLIC_IA_ENDPOINT`, limites de custo e teste supervisionado antes de liberar ao público.
2. **GSC/GA:** fornecer IDs reais de Google Search Console e Google Analytics 4 quando existirem; nenhum identificador foi inventado ou simulado.
3. **Registro CRC:** decidir se o número de registro será exibido publicamente; hoje consta apenas "CRC ativo".
4. **Revisão técnica editorial:** revisar tecnicamente os novos conteúdos da Central, casos, segmentos e ferramentas antes de tratá-los como orientação definitiva, mantendo as datas de revisão reais.
5. **Ferramentas candidatas:** NCM/cClassTrib, comparador de cenários, formação de preços completa, matriz de riscos e relatório 2027 permanecem pendentes de escopo, fontes versionadas e premissas aprovadas, conforme `docs/avaliacao-ferramentas.md`.
6. **Preços de IA:** configurar `AI_PRECO_ENTRADA_USD_MILHAO` e `AI_PRECO_SAIDA_USD_MILHAO` no Radar se quiser custo em dólar no painel de transparência.

### Próximas melhorias recomendadas
- Atualizar as actions do workflow para versões com suporte nativo a Node.js 24, eliminando o aviso de depreciação.
- Acompanhar a próxima coleta do Radar com notícia inédita para validar o fluxo completo de IA com dados reais e revisar o resultado antes de publicar alterações tributárias.
- Criar rotina de revisão periódica da base do Assistente Fiscal sempre que guias, glossário, planos, casos ou Radar mudarem.
- Quando houver GA/GSC, medir tráfego orgânico, buscas internas do assistente e conversões por origem de CTA.
- Se o proxy de IA for ativado, usar limitador compartilhado (não apenas em memória), orçamento mensal, logs sem dados sensíveis e monitoramento de abuso.
- Avaliar testes de acessibilidade e performance contínuos no CI, além dos testes já existentes.

## 11. Conclusão

A plataforma 2.0 foi concluída dentro do escopo aprovado, sem duplicar conteúdo existente, sem copiar a Tax5, sem inventar prova social ou dados tributários e sem expor segredos. As cinco etapas foram publicadas com deploy verde, e a jornada atual conecta conteúdo aberto, ferramentas locais, diagnóstico, relatório executivo, Assistente Fiscal fundamentado e WhatsApp contextual, mantendo a decisão final e a validação técnica sob responsabilidade de Walison Leopoldino Ferreira.