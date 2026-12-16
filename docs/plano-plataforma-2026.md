# WLF Soluções Fiscais 2.0 — auditoria competitiva e plano técnico

**Etapa 1 — Auditoria e planejamento**  
Data de referência: 16/12/2026  
Escopo: evolução do site para plataforma de inteligência fiscal, sem reconstruir o que já funciona, sem alterar preços e escopos e sem criar prova social.

Documentos relacionados: [avaliação de ferramentas](avaliacao-ferramentas.md), [auditoria de dezembro](auditoria-2026-12.md) e [operação do Radar](operacao.md).

## 1. Resumo executivo

O site atual já entrega uma base sólida: Astro estático, 111 páginas, dez ferramentas
gratuitas sem cadastro, três guias abertos, quatro hubs temáticos, três páginas de segmento,
Radar Tributário com coleta automática 4×/dia e integração NVIDIA validada no GitHub Actions
(Nemotron para geração e Kimi para conferência de fidelidade). Preços e escopos permanecem:
Diagnóstico Essencial R$ 990; Diagnóstico Completo Reforma 2027 R$ 2.200; Completo + Correção
Assistida a partir de R$ 3.900.

A Tax5 Consult atende com posicionamento corporativo e enterprise (Reforma Tributária,
governança fiscal, SPED, gestão tributária, PMO, gestão de fornecedores e banco de talentos),
com playbooks por cargo entregues após formulário, calculadora de precificação 2027, blog com
autores identificados, webinars e produtos próprios (Supply Move, Simples Híbrido, Escritório
de Projetos). É uma referência de autoridade, organização por área e conversão por conteúdo.
A WLF não deve copiar identidade, textos, estrutura ou promessas: deve competir pelo que já
tem de próprio — atendimento direto de Walison Leopoldino Ferreira (CRC ativo, mais de 15
anos), transparência de escopo e preço, materiais abertos sem cadastro, ferramentas locais
com privacidade, Radar com fonte oficial e verificação de fidelidade por IA.

Este plano organiza a evolução em cinco etapas verificáveis. Nada será publicado sem
`npm run verify` verde, QA desktop/mobile e registro de evidências.

## 2. Auditoria competitiva — Tax5 x WLF

Consulta pública ao site `https://tax5.com.br/` e ao `sitemap.xml` em 16/12/2026
(27 URLs no sitemap). Os números e afirmações da concorrente são dela e não foram
auditados independentemente.

| Dimensão | Tax5 (observado em 16/12/2026) | WLF hoje | Oportunidade própria da WLF |
|---|---|---|---|
| Posicionamento | "Decida hoje o futuro da sua empresa"; consultoria tributária e Reforma para grandes empresas, com sócios e especialistas nomeados | Consultoria fiscal conduzida por Walison Leopoldino Ferreira, foco em decisão segura e operação real | Reforçar "atendimento direto de quem executa", sem inventar equipe ou clientes |
| Serviços | Reforma, governança fiscal, SPED, gestão tributária; produtos: Supply Move, consulta em lote do Simples Híbrido, Escritório de Projetos/PMO, Banco de Talentos | Três planos de diagnóstico com escopo, prazo e preço públicos + Correção Assistida | Manter preços e escopos transparentes; aprofundar diagnóstico por segmento e por área |
| Conteúdo técnico | Playbooks por cargo (CEO, CFO, Controller, Tax Manager, Compras, Comercial, Jurídico), blog com autores, artigos sobre EFD-Reinf, governança, reforma e custo da inércia | 3 guias abertos, 4 hubs, 3 segmentos, glossário com 34 termos, calendário, 50 notícias publicadas no Radar | **Central de Inteligência Fiscal** por departamento, aberta e impressível, com fontes, data de revisão, impactos, checklist e exemplos |
| Materiais educativos | PDFs de 35 páginas liberados após cadastro (nome, e-mail corporativo, telefone, empresa, cargo) | Guias HTML abertos, sem cadastro, com fontes oficiais | Manter acesso aberto e sem captura de dados; aprofundar com casos demonstrativos rotulados |
| Ferramentas | Calculadora de Precificação 2027 (ICMS "por dentro", CBS/IBS "por fora", IS, créditos) e simulador de impacto na home | 10 ferramentas locais: prontidão 2027, saúde fiscal, split payment, margem, retrabalho, complexidade, organizador, ERP, diagnóstico guiado e glossário | **Meu Plano de Preparação** (10 etapas), analisador fiscal local de XML/CSV e gerador de relatório executivo |
| Experiência e conversão | Formulários de lead, newsletter, webinars, "Agende uma conversa"; conteúdo rico em troca de dados | WhatsApp contextual por origem, diagnóstico guiado com relatório imprimível, quiz de plano, CTAs por ferramenta e segmento | Jornada sem atrito: conteúdo → ferramenta → pré-relatório → WhatsApp contextual → plano; sem formulário obrigatório |
| SEO e autoridade | Sitemap com 27 URLs, títulos/descrições otimizados, blog e páginas de produto; React com páginas pesadas (~15–87 KB de HTML) | 111 páginas estáticas, sitemap, check:seo, RSS, ICS, JSON-LD, 128 testes | Central e casos demonstrativos com conteúdo original, dados estruturados, links internos e foco em dúvidas reais de PMEs |
| IA | Não identificada de forma explícita nas páginas públicas consultadas | Radar com resumo por IA, ficha estruturada e segunda conferência de fidelidade; IA restrita ao GitHub Actions | Ampliar IA com governança: assistente fundamentado, análise preliminar e relatórios com separação de fato, interpretação e validação humana |

### O que não será copiado

- Identidade visual, textos, código, layout, marca ou metodologias proprietárias da Tax5.
- Promessas de resultado, números de projetos, clientes, depoimentos ou equipe.
- Coleta de dados pessoais por formulário como condição para acessar conteúdo.
- Classificação automática de NCM/cClassTrib ou cálculo de economia tributária sem fonte versionada e validação humana.

## 3. Inventário do que já existe na WLF

- **Stack:** Astro 7.5.2 + TypeScript, saída estática para GitHub Pages
  (`walisonlf/walisonlf.github.io`, branch `main`). Sem backend, cadastro ou banco de dados.
- **Conteúdo:** 3 guias abertos (`src/data/guias-conteudo.ts`), 4 hubs temáticos, página
  `/reforma-tributaria`, `/precificacao-2027`, `/metodo-wlf`, 3 segmentos, glossário com 34
  termos, calendário tributário com ICS, página de serviços e planos e páginas legais.
- **Ferramentas (10):** checklist de prontidão 2027, diagnóstico guiado (7 dimensões, 21
  pontos, relatório imprimível), checklist de saúde fiscal, calculadora de split payment,
  simulador CBS/IBS e margem, calculadora de retrabalho, organizador de documentos, radar de
  complexidade, glossário e checklist de ERP/cadastro. Lógica pura em `src/lib/ferramentas/`
  com testes em `tests/`.
- **Radar Tributário:** coleta agendada 4×/dia via `.github/workflows/radar.yml`, sete fontes
  ativas, estado em `radar/state.json`, status em `src/data/radar-status.json`, notícias em
  `src/content/news/`, RSS e páginas por categoria/segmento. IA acionada apenas para itens
  novos, com fallback por regras, retentativas, orçamento de tempo, cache e verificação por
  segundo modelo.
- **Integração NVIDIA:** `radar/lib/ai.mjs` com sequência
  `nvidia/nemotron-3.5-super-vl-120b-a12b` → `moonshotai/kimi-k3.1-pro`,
  `AI_REASONING_EFFORT=low`, timeout padrão de 90 s, orçamento de 360 s, retentativas e limite
  de itens. Diagnóstico real registrado na execução `49830741205`: geração em 47 s
  (874 tokens de entrada, 3.581 de saída) e conferência em 57 s com trecho de apoio localizado.
- **Institucional:** responsável Walison Leopoldino Ferreira, CRC ativo, mais de 15 anos,
  atuação em BH, Contagem, Betim e remoto; profissional autônomo (sem CNPJ). GSC/GA não
  configurados por ausência de IDs reais.

## 4. Lacunas frente ao projeto 2.0

1. **Central de Inteligência Fiscal** não existe como área organizada pelos seis
   departamentos pedidos, com fundamentação, impactos, pontos de atenção, exemplo, checklist,
   fontes e data de atualização em cada material.
2. **Diagnósticos por segmento** cobrem dores e impactos gerais, mas não percorrem todos os
   dez temas pedidos (CBS/IBS, ICMS/ICMS-ST, DIFAL, créditos, NCM/classificação, documentos
   fiscais, precificação, contratos, fluxo de caixa e parametrização de ERP) nem deixam
   explícito que a tributação varia por contribuinte.
3. **Meu Plano de Preparação** (10 etapas, progresso, pendências, orientação, impressão/PDF)
   ainda não existe.
4. **Casos práticos demonstrativos** rotulados como fictícios ainda não existem.
5. **Diagnóstico inteligente** existe em versão determinística (diagnóstico guiado), mas o
   relatório precisa separar explicitamente informação fornecida, leitura por regras,
   inferência e pontos que exigem validação humana; não há geração de relatório executivo em
   11 seções a partir dos dados locais.
6. **Analisador de informações fiscais** (XML/CSV) não existe.
7. **Assistente fiscal e assistente do Radar** não existem. O Radar já exibe resumo por IA,
   ficha de impacto, trecho de apoio e estado de verificação; falta uma experiência de consulta
   fundamentada que reconheça quando não há base suficiente.
8. **Arquitetura de IA no navegador:** o site é estático e não possui proxy serverless. Chamar
   a NVIDIA diretamente do navegador exigiria expor a chave, o que é proibido. Sem backend, a
   camada de IA generativa em tempo real não pode ser ativada com segurança.
9. **Jornada comercial e mensuração:** CTAs existem, mas falta conectar explicitamente as
   novas ferramentas ao diagnóstico, ao relatório e ao WhatsApp; GSC/GA continuam pendentes de
   IDs reais.

## 5. Arquitetura proposta

### 5.1 Princípios

- **Estático por padrão:** tudo o que é cálculo, checklist ou análise de arquivo roda no
  navegador; nenhum dado fiscal sobe para servidor da WLF.
- **IA é opcional e sempre auditável:** toda saída de IA deve ter modelo, data, fonte, trecho
  de apoio quando aplicável, rótulo de interpretação e aviso de validação humana. Falha de IA
  nunca bloqueia a ferramenta: cai para regras locais.
- **Sem duplicidade:** dados existentes (`guias-conteudo`, `hubs`, `segmentos`,
  `reforma-tributaria`, `glossario-data`, Radar) são reaproveitados e linkados; novos
  conteúdos só entram onde houver lacuna real.
- **Segredos somente no servidor:** `AI_API_KEY` permanece no secret do GitHub Actions. Um
  eventual proxy de IA usará segredo próprio do provedor de hospedagem, nunca variável
  `PUBLIC_*`.
- **Preservação:** preços, escopos, páginas e automações atuais continuam funcionando.

### 5.2 Novas rotas e módulos

| Etapa | Rota / módulo | Conteúdo | Dependência |
|---|---|---|---|
| 2 | `/central-inteligencia-fiscal` + `/central-inteligencia-fiscal/[departamento]` | 6 materiais por departamento com explicação, fundamentação, impactos, pontos de atenção, exemplo, checklist, fontes e revisão | Nenhuma; dados em `src/data/central-inteligencia.ts` |
| 2 | `/casos-praticos` + `/casos-praticos/[slug]` | 7 casos fictícios rotulados: ICMS-ST, DIFAL, créditos, classificação fiscal, CBS/IBS, precificação e parametrização de ERP | Nenhuma; dados em `src/data/casos-praticos.ts` |
| 2 | Enriquecimento de `/segmentos/[slug]` | 10 temas por segmento, perguntas de validação, ferramenta e ressalva de não generalização | Nenhuma |
| 3 | `/ferramentas/plano-preparacao-reforma` | 10 etapas, progresso, pendências, orientação, impressão/PDF, limpar dados, CTA de diagnóstico | Lógica local em `src/lib/ferramentas/plano-preparacao.ts` |
| 3 | `/ferramentas/analisador-fiscal` | Leitura local de XML de NF-e/NFS-e e CSV de produtos/notas; achados com evidência e severidade; nada é enviado nem alterado | Parser local; testes com fixtures |
| 3 | Diagnóstico guiado + `/ferramentas/gerador-relatorio` | Relatório em 11 seções, impressão com marca WLF, separação de origem da informação e aviso de revisão profissional | Diagnóstico e plano salvos no navegador |
| 4 | `/ferramentas/assistente-fiscal` | Consulta fundamentada na base WLF (glossário, guias, Reforma, Radar, planos), com fontes, data, tipo de informação e recusa explícita quando não houver base | Base local; modo IA via proxy opcional |
| 4 | `ia-proxy/` (referência) + `PUBLIC_IA_ENDPOINT` | Proxy serverless com validação de entrada, limite de tamanho, rate limit, schema de saída, timeout, sanitização e prompt resistente a injeção | Conta de hospedagem e segredo próprios — **não ativado nesta fase** |
| 4 | Radar com IA | Manter pipeline atual; reforçar rótulos de interpretação, vínculo com o assistente e evidências de verificação | Já existente |
| 5 | Jornada e SEO | Links internos, WhatsApp contextual por ferramenta, dados estruturados, textos de resultado e QA desktop/mobile | Todas as etapas anteriores |

### 5.3 Camada de IA: decisão de arquitetura

1. **Radar (já funciona):** permanece no GitHub Actions com NVIDIA. Nenhuma chave vai para o
   frontend. O pipeline atual já entrega resumo, ficha de impacto, verificação por segundo
   modelo e fallback para regras.
2. **Assistente Fiscal (novo):** funciona em dois modos:
   - **Modo base WLF (padrão, ativo sem backend):** busca determinística na base de
     conhecimento versionada (glossário, guias, página da Reforma, notícias do Radar,
     planos e casos), devolve trechos literais com fonte, data e classificação. Quando não há
     correspondência suficiente, informa que não possui base suficiente e recomenda análise
     individualizada. Não gera texto livre nem inventa regra.
   - **Modo IA assistida (opcional, depende de proxy):** o navegador envia a pergunta e os
     trechos recuperados para um proxy serverless que guarda a chave da NVIDIA. O proxy valida
     entrada (tamanho, caracteres de controle), aplica limite de requisições, monta prompt com
     defesa contra injeção, exige JSON com schema (`resposta`, `fontes`, `tipo`,
     `certeza`, `limitacoes`, `validacaoHumana`), rejeita URLs fora da lista fornecida e
     devolve erro tratado. O cliente valida o schema e, em qualquer falha, usa o modo local.
   - **Status:** o modo IA assistida só será ativado quando houver hospedagem e segredo
     próprios aprovados pelo responsável. Nenhuma chave existente será reutilizada no
     navegador. O código de referência do proxy fica no repositório, documentado e testado em
     suas funções puras, sem afirmar que está publicado.
3. **Diagnóstico inteligente e relatório executivo:** o núcleo é determinístico e local
   (regras versionadas + dados informados pelo visitante). A IA pode ser acionada apenas como
   camada opcional de redação/interpretação via proxy, sempre com rótulo e revisão humana.
   Isso permite entregar valor real sem bloquear a plataforma em infraestrutura externa.
4. **Controle de custos:** manter `AI_MAX_ITEMS`, `AI_MAX_VERIFICACOES`, orçamento e cache
   no Radar; preços por milhão de tokens são opcionais (`AI_PRECO_*`). No proxy, definir
   limite por IP e global, `max_tokens` baixo e cache de perguntas frequentes. Enquanto os
   preços não forem configurados, o painel mostra tokens e latência, sem estimar custo em
   dólares.

### 5.4 Segurança, privacidade e LGPD

- Arquivos fiscais (XML/CSV) são processados apenas em memória no navegador; não há upload,
  não são gravados em `localStorage` e não alteram o arquivo original.
- `localStorage` guarda apenas ids de etapas concluídas, respostas do diagnóstico e resumos
  necessários ao relatório; botão de limpar em cada ferramenta e política de privacidade
  atualizada explicando retenção local, finalidade e como apagar.
- Nenhum dado pessoal é solicitado para usar ferramentas ou acessar conteúdo.
- Entradas do assistente e do analisador são validadas e limitadas; nada de `eval`,
  `innerHTML` com conteúdo não sanitizado ou execução de scripts de arquivo.
- Logs de IA registram modelo, duração, tokens e motivo de falha, sem chave ou conteúdo
  sensível; o diagnóstico seguro já sanitiza segredos.
- Aviso permanente: conteúdo educativo e pré-análise não substituem apuração oficial nem
  revisão de Walison Leopoldino Ferreira.

## 6. Roadmap por etapas e critérios de aceite

### Etapa 1 — Auditoria e planejamento (este documento)
- **Entrega:** auditoria WLF x Tax5, inventário, lacunas, arquitetura, riscos e roadmap.
- **Aceite:** documento versionado, commit e push; `npm run verify` verde.

### Etapa 2 — Autoridade e conteúdo
- **Entrega:** Central de Inteligência Fiscal (hub + 6 departamentos), 7 casos práticos
  demonstrativos, segmentos enriquecidos, navegação/rodapé, SEO e testes de dados.
- **Aceite:** cada material com os oito campos exigidos; casos marcados como fictícios;
  nenhuma afirmação legal sem fonte oficial; páginas no sitemap; links internos válidos;
  `npm run verify` verde; QA desktop/mobile.

### Etapa 3 — Ferramentas
- **Entrega:** Meu Plano de Preparação (10 etapas), Analisador Fiscal local (XML/CSV),
  Diagnóstico com separação explícita de origem e Gerador de Relatório Executivo em 11 seções.
- **Aceite:** testes unitários de progresso, parsing e montagem do relatório; limites de
  arquivo e validação de entrada; teste de impressão; nenhum envio de dados; `npm run verify`
  verde; QA desktop/mobile.

### Etapa 4 — Inteligência Artificial
- **Entrega:** Assistente Fiscal fundamentado em base local; integração opcional via proxy
  documentada; Radar com rótulos reforçados e vínculo com o assistente; testes de golden
  cases tributários (perguntas com resposta esperada, fontes e recusa); avaliação de
  latência/tokens registrada com o que foi realmente medido.
- **Aceite:** assistente nunca responde sem fonte; recusa quando não há base; nenhuma chave
  no frontend; fallback local em falha de IA; testes verdes; documentação de ativação do
  proxy e pendências explícitas.

### Etapa 5 — Conversão e otimização
- **Entrega:** CTAs contextuais por ferramenta/conteúdo, mensagens de WhatsApp específicas,
  links internos entre Central, casos, ferramentas e planos, ajustes de UX/SEO, QA final
  desktop/mobile e produção, registro de evidências.
- **Aceite:** preços e escopos preservados; sem prova social; build/deploy verdes;
  `npm run verify` verde; GSC/GA permanecem pendentes de IDs reais, sem simulação.

## 7. Riscos e pontos de aprovação

| Risco / pendência | Impacto | Mitigação |
|---|---|---|
| Sem backend para IA em tempo real | Assistente conversacional generativo não fica ativo no domínio | Entregar base fundamentada local + contrato de proxy pronto; ativar somente com hospedagem e segredo aprovados |
| Conteúdo tributário novo | Risco de afirmação desatualizada ou incorreta | Reaproveitar fatos já revisados, citar apenas fontes oficiais, mostrar data de revisão e ressalva; revisão técnica do responsável recomendada antes de divulgar |
| Regulamentação em evolução (IS, split payment, NFS-e) | Conteúdo pode envelhecer rápido | Linguagem prudente, status "regulamentação em evolução", links oficiais e rotina de revisão |
| LGPD em ferramentas locais | Dados fiscais no navegador | Processamento em memória, sem upload, limites, botão limpar, política de privacidade atualizada |
| GSC/GA sem IDs | Sem medição de tráfego/conversão | Não inventar IDs; preparar `data-` attributes e documentar pendência para quando o responsável fornecer |
| Custo de IA | Chamadas repetidas ou abuso em proxy | Limites por execução no Radar, orçamento de tempo, cache; no proxy, rate limit, `max_tokens` e orçamento mensal |
| Alteração de navegação | Menu sobrecarregado no mobile | Agrupar em "Inteligência Fiscal" e validar em 360–1440 px |

## 8. Plano de testes e evidências

- **Unitários (`node:test`):** dados da Central e casos (campos obrigatórios, sem promessa de
  resultado), progresso do plano, analisador XML/CSV (fixtures válidas e inválidas), relatório
  executivo, busca do assistente, golden cases de recusa e fallback.
- **Build e qualidade:** `npm run verify` (tipos, testes, build, links internos e SEO).
- **Navegador:** QA com Edge/Playwright em desktop e mobile, impressão das novas ferramentas,
  console sem erros, overflow zero, acessibilidade básica (rótulos, teclado, foco).
- **Impressão/PDF:** verificar cabeçalho, seções, limitações e ausência de controles.
- **IA:** manter `radar:test-ai -- --fluxo` e registrar execuções reais; para o assistente,
  separar claramente o que foi testado localmente do que depende de proxy não publicado.
- **Deploy:** acompanhar GitHub Actions, confirmar URL de produção e registrar hashes.

## 9. Cronograma de execução

1. **Etapa 1:** este documento + commit.
2. **Etapa 2:** Central, casos e segmentos + verify + commit + push + deploy.
3. **Etapa 3:** plano, analisador, diagnóstico e relatório + verify + commit + push + deploy.
4. **Etapa 4:** assistente, base, proxy de referência, Radar e testes + verify + commit + push + deploy.
5. **Etapa 5:** jornada, WhatsApp, SEO/UX, QA final em produção + relatório final.

## 10. Decisões que permanecem com o responsável

- Fornecer IDs reais de GA4 e Search Console (quando existirem) e autorizar a configuração.
- Aprovar hospedagem/segredo para ativar o proxy de IA em modo generativo.
- Revisar tecnicamente os novos conteúdos da Central, casos e segmentos antes de tratá-los
  como orientação técnica definitiva.
- Confirmar se deseja número de registro CRC exibido publicamente (hoje consta apenas
  "CRC ativo").
