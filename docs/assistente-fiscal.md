# Assistente Fiscal Fundamentado

- Ferramenta pública: `/ferramentas/assistente-fiscal`
- Revisão desta documentação: 17 de dezembro de 2026
- Responsável técnico: Walison Leopoldino Ferreira

## Estado atual: modo protegido

O Assistente Fiscal está em **modo protegido** no branch local de conciliação (não
publicado). A análise generativa externa por IA está **temporariamente suspensa** por
padrão:

- **Worker:** `AI_PUBLIC_ENABLED = "false"` no `wrangler.toml`. Sem `"true"` explícito, o
  handler responde HTTP **503** `ia_temporariamente_desativada` antes de ler o corpo,
  aplicar limite de uso, pesquisar fontes externas ou chamar o provedor. Não há fallback
  silencioso para outro provedor.
- **Site:** compilado com `PUBLIC_IA_ENABLED=false` no workflow `deploy.yml`, sem
  `PUBLIC_IA_ENDPOINT`. A página não embute o endpoint do Worker e exibe o aviso “Modo
  protegido temporário”.
- **Preservado:** consulta local determinística à base versionada (129 entradas no build
  atual), trechos com fonte e data, recusa honesta quando não há base suficiente, leitura e
  conferência estrutural **local** de XML de NF-e (prévia, alertas e limpeza), exemplos,
  limpeza do formulário, CTA de WhatsApp e impressão.
- **Suspenso:** envio de pergunta/histórico/trechos a Worker/NVIDIA, pesquisa externa e
  qualquer envio de resumo de XML. O checkbox de consentimento de envio de XML foi
  removido, porque a leitura do XML é exclusivamente local e nada é transmitido.

Documentos relacionados: [`docs/seguranca-assistente-fiscal.md`](seguranca-assistente-fiscal.md)
(controles, PII, logs, rate limit e governança), [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md)
(20 itens e critérios para reativar) e [`docs/roteiro-publicacao.md`](roteiro-publicacao.md).

## O que foi entregue

Responde perguntas em português do Brasil usando uma base versionada de trechos do próprio
site (conteúdo próprio e publicações do Radar identificadas por natureza). No modo atual
não há geração de texto livre, não há backend chamado pela página e nenhuma pergunta sai do
navegador.

- **Busca determinística:** normalização (sem acentos, minúsculas, sem pontuação),
  remoção de palavras de ligação, sinônimos simples (`custa`/`valor` → `preco`),
  singularização de plurais, pontuação por título/termos/texto, verificação de cobertura
  mínima de termos e recusa explícita quando não há base suficiente.
- **Resposta rastreável:** cada resultado lista até 3 trechos literais, com tipo de
  informação, data de revisão ou publicação, link para a página interna da WLF e link para
  a fonte oficial quando existir.
- **Recusa explícita:** sem correspondência mínima, a resposta diz que não encontrou base
  suficiente e não preenche lacunas com lei, alíquota, prazo, crédito ou obrigação.
- **Validação humana declarada:** toda resposta carrega limitações e o aviso de que a
  aplicação ao caso concreto exige validação humana.
- **Privacidade:** a pergunta não é salva em `localStorage` nem em histórico pela página.
  O parâmetro `?q=` apenas preenche o campo e executa a busca local (usado pelo Radar).
  O histórico do modo IA, quando existir no futuro, fica somente na memória da aba.
- **Leitura local de XML de NF-e:** opcional, 100% no navegador; o arquivo original e o
  resumo extraído não são enviados enquanto a análise externa estiver suspensa.
- **Modo IA assistida (quando reativado após aprovação formal):** o site compilado poderá
  apontar `PUBLIC_IA_ENDPOINT` para o Worker Cloudflare, mantendo `AI_API_KEY` como secret
  do Worker e fora do navegador. O contrato e os limites estão descritos abaixo; a
  reativação exige cumprir [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md).

## Arquitetura

| Arquivo | Papel |
|---|---|
| `src/lib/assistente-fiscal.ts` | Núcleo puro: normalização, tokenização, busca, recusa, payload IA (sem `naturezaOperacao`), validação da resposta, mensagem de WhatsApp. Executado no navegador e nos testes. |
| `src/lib/assistente-base.ts` | Monta a base a partir de conteúdo já existente: Reforma Tributária, guias, glossário, Central de Inteligência Fiscal, casos demonstrativos, planos, organizador de documentos e notícias do Radar. Gera IDs ASCII com `slugId()` (todos válidos no contrato de até 160 caracteres). |
| `src/lib/nfe-xml.ts` | Extração local do resumo de NF-e (modelo 55), limites, rejeição de DTD/ENTITY, sem `naturezaOperacao` nem identificadores pessoais. |
| `src/pages/ferramentas/assistente-fiscal.astro` | Página da ferramenta: formulário, exemplos, renderização segura via DOM/`textContent`, leitura de `?q=`, leitura local de XML com prévia/alertas/limpeza, painel IA condicional, CTA de WhatsApp e impressão. |
| `src/styles/assistente.css` | Estilos da página, do painel de IA, do aviso de privacidade/estado protegido e da impressão. |
| `src/config/ferramentas.ts` e `src/config/fontes-ferramentas.ts` | Registro no catálogo (14 ferramentas) e fontes oficiais da ferramenta. |
| `ia-proxy/lib.mjs` | Funções puras do proxy: validação de payload, bloqueio de PII, prompt, extração de JSON, validação de saída, limitador em memória. |
| `ia-proxy/handler.mjs` | Handler do Worker: origem fail-closed, kill switch 503, CORS, leitura/validação do corpo, limite em memória, pesquisa externa opcional, chamada NVIDIA e validação da resposta. |
| `ia-proxy/cloudflare-worker.mjs` | Adaptador de produção do handler para Cloudflare Workers. |
| `wrangler.toml` | Configuração do Worker: `AI_PUBLIC_ENABLED = "false"`, `[observability]` desativada, modelo/limites e `WEB_SEARCH_ENABLED = "true"` (só relevante se reativado). |
| `.github/workflows/deploy-worker.yml` | Publica o Worker e executa `tests/worker-privacy-smoke.mjs` (sem chamar o provedor). |
| `.github/workflows/verify-pr.yml` | Valida tipos, sintaxe dos smokes, testes, build, `wrangler deploy --dry-run`, links e SEO. |
| `tests/assistente-fiscal.test.ts` | Base, IDs válidos/únicos, busca, recusa, payload, resumo XML sem `naturezaOperacao`/PII, validação de saída e WhatsApp. |
| `tests/ia-proxy.test.ts` e `tests/ia-proxy-search-integration.test.ts` | Contrato (ID 160, PII, `naturezaOperacao` rejeitada, payload real da base), kill switch, origem fail-closed, CORS, limites, provedor/busca simulados. |
| `tests/worker-privacy-smoke.mjs` | Smoke de privacidade sem provedor: página pública sem consentimento/envio e Worker bloqueando POST com 503. |
| `tests/live-assistant-smoke.mjs` | Único teste real com NVIDIA; bloqueado por `ALLOW_LIVE_NVIDIA_TESTS=true` e não executado sem autorização. |

### Base do assistente

A base é montada no build e serializada em `<script type="application/json">` com escape de
`<`. No build atual ela contém **129 entradas** com trechos de:

- Reforma Tributária (visão geral, tributos, cronograma, impactos e perguntas frequentes);
- guias abertos (visão geral e seções);
- glossário fiscal (um trecho por termo);
- Central de Inteligência Fiscal (um trecho por departamento);
- casos demonstrativos fictícios (sempre rotulados como fictícios);
- planos e escopos publicados (Diagnóstico Essencial, Completo Reforma 2027 e
  Completo + Correção Assistida);
- organizador de documentos;
- publicações do Radar recebidas no build (mais recentes primeiro, limite padrão de 40).

Cada trecho é um resumo literal limitado a 640 caracteres, com data ISO, tipo e href
interno. A base não inclui dados de clientes, arquivos ou conteúdo não publicado. Todos
os IDs (máximo 94 caracteres) atendem ao contrato do Worker
(`^[a-z0-9][a-z0-9_-]{1,159}$`); o bug de ID com acento em impacto/cronograma foi corrigido
com `slugId()` ASCII. A base montada nos testes sem notícias é menor, mas o build público
tem 129 entradas.

## Contrato do modo IA assistida (previsto, atualmente suspenso)

> Este fluxo **não está ativo**. Fica documentado para quando a reativação for aprovada e
> implementada. Enquanto `AI_PUBLIC_ENABLED` não for `"true"` e o site não for compilado
> com `PUBLIC_IA_ENABLED=true`, o Worker responde 503 e a página não chama o endpoint.

1. O navegador recupera até 6 trechos públicos localmente. Sem base suficiente, a busca
   continua honesta e o Worker, se reativado, poderia tentar a pesquisa externa
   configurada.
2. Com consentimento explícito, o navegador enviaria `POST` ao endpoint configurado:

```json
{
  "pergunta": "até 1200 caracteres",
  "trechos": [
    {
      "id": "reforma-tributo-ibs",
      "titulo": "até 160 caracteres",
      "texto": "até 1600 caracteres",
      "tipo": "legislacao|regulamentacao|guia|glossario|analise_juridica|radar|caso|plano|central",
      "data": "AAAA-MM-DD",
      "fonteNome": "até 120 caracteres",
      "fonteUrl": "https://..."
    }
  ],
  "historico": [{ "role": "user|assistant", "content": "até 1600 caracteres (máx. 8 mensagens)" }],
  "locale": "pt-BR",
  "schemaVersao": 1
}
```

O campo `documento` ainda existe no schema do Worker (tipo `NFE_XML`, versão 1, modelo 55,
totais e grupos tributários agregados, até 30 grupos), mas **não é enviado pelo cliente**:
a página não envia XML nem resumo, e `montarPayloadIA` não inclui `documento`. O campo
livre `naturezaOperacao` foi removido do contrato e do resumo local; se um payload legado
o trouxer, o Worker rejeita e o cliente o remove por defesa em profundidade.

3. O Worker valida origem (`Origin` obrigatória e permitida; ausência/estranha → 403),
   método, tamanho do corpo (48.000 bytes), pergunta, até 6 trechos do cliente (até 8 no
   contrato) com IDs únicos de até 160 caracteres e URLs `https`, até 8 mensagens de
   histórico e PII reconhecível (CPF, CNPJ, e-mail, telefone, CEP, sequências longas,
   rótulos CPF/CNPJ) em pergunta, histórico, trechos e alertas. Aplica limite em memória
   (8/min por cliente e 40/min por instância por padrão — não durável), pesquisa fontes
   externas quando `WEB_SEARCH_ENABLED=true`, monta o prompt tratando pergunta e trechos
   como dados não confiáveis e chama `${AI_BASE_URL}/chat/completions` com `AI_API_KEY`,
   `AI_MODEL`, `max_tokens` até 6000 e timeout de 150 s (`AI_TIMEOUT_MS`). Caminhos
   internos são convertidos para URLs HTTPS absolutas antes de o navegador enviar o
   payload.
4. O modelo deve responder apenas um JSON com `resposta`, `fontes` (ids dos trechos
   enviados), `tipo`, `certeza`, `limitacoes` e `validacaoHumana: true`.
5. O proxy valida a saída: rejeita fonte fora dos ids enviados, URL não constante dos
   trechos, HTML/script, resposta fora dos limites, `validacaoHumana` diferente de `true`
   e campos inválidos. Em erro devolve 4xx/5xx com mensagem genérica.
6. No navegador, `validarRespostaIA` repete a validação contra o payload enviado. Em
   qualquer falha (rede, timeout, HTTP diferente de 200 ou saída inválida), a resposta
   local permanece como única exibida e um aviso discreto aparece no painel.

O proxy responde `{ resposta, modelo, uso: { tokensEntrada, tokensSaida }, duracaoMs }`.
Esses valores são exibidos apenas quando a chamada real acontece. Nenhuma chave é enviada
ao navegador, registrada em log ou incluída em resposta de erro.

## Contrato e limites atuais do Worker

- **Kill switch:** `AI_PUBLIC_ENABLED` deve ser `"true"` (comparação case-insensitive);
  ausente/`"false"`/outro → **503** `ia_temporariamente_desativada` antes de ler corpo,
  pesquisar ou chamar provedor.
- **Métodos/origem:** `OPTIONS` permitido → 204; `GET`/outros → 405; `POST`/`OPTIONS` sem
  `Origin` permitida → 403 antes do corpo. CORS/Origin não é autenticação.
- **Limites:** pergunta 1.200 caracteres; trechos 8 (cliente 6), texto 1.600, título 160,
  `fonteNome` 120, ID 160; histórico 8 mensagens de 1.600; corpo 48.000 bytes; resposta
  até 4.200 caracteres; até 12 alertas de documento. Saída inicial de erro nunca inclui a
  chave.
- **PII:** 10 padrões reconhecíveis bloqueados com HTTP 400; nomes próprios, endereços e
  texto livre sem padrão não são detectáveis — não há promessa de remoção total.
- **Sem logs de payload:** o código não registra payload/PII e `[observability]` está
  desativado em `wrangler.toml`. Logs externos da conta Cloudflare não são auditáveis sem
  acesso ao painel.

## Análise local de XML de NF-e (modelo 55)

A página aceita um XML por vez, limitado a 1 MB. A leitura é feita no navegador com
`fast-xml-parser`, rejeita DTD/ENTITY e XML malformado, identifica `infNFe`, exige modelo
55 e extrai somente dados fiscais selecionados. **O arquivo original não é transmitido e o
resumo não é enviado enquanto a análise externa estiver suspensa.**

A prévia local inclui data de emissão, tipo de operação (entrada/saída/indefinida), UFs de
origem/destino, quantidade de itens, grupos tributários, valor da NF-e e alertas
estruturais. Não exibe CNPJ, CPF, razão social, nomes, endereços, chave de acesso, código
interno, descrição individual do produto nem `naturezaOperacao` (campo removido). O resumo
estruturado (quando houver análise futura) exclui esses dados; hoje nada é enviado.

A leitura compara a soma dos valores de produtos extraídos dos itens com o total
`ICMSTot/vProd`, sinaliza ausência de NCM/CFOP ou grupo ICMS não reconhecido e alerta que
não valida assinatura digital, protocolo de autorização, schema oficial completo nem
status da NF-e na SEFAZ. Esses sinais são verificações estruturais, não conclusões de
irregularidade. A página oferece “Limpar leitura do XML” e “Limpar” (geral) para apagar a
leitura da tela e o estado em memória; o teste funcional local confirmou 0 requisições de
rede ao selecionar, ler ou limpar o XML.

## Privacidade, segurança e limites

- **Sem armazenamento de perguntas:** o assistente não usa `localStorage` nem cookies para
  perguntas; o `?q=` fica na URL apenas quando o visitante chega por link contextual e a
  página não reescreve a URL ao consultar. O histórico do modo IA (quando existir) fica em
  memória na aba.
- **Injeção de prompt:** pergunta e trechos são serializados como dados não confiáveis no
  prompt; o sistema proíbe mudança de papel, uso de conhecimento externo e invenção de
  regras. A validação de saída exige fontes permitidas e `validacaoHumana`.
- **Saída renderizada com DOM APIs:** todo texto vindo da base ou do modelo é inserido com
  `textContent`; não há `innerHTML` para conteúdo dinâmico. Links só são criados para
  caminhos internos ou `https://`.
- **Sem promessa tributária:** a resposta local reproduz trechos versionados da base; o
  modo IA (quando reativado) é interpretação educativa validada por schema e não converte
  hipótese em obrigação.
- **Limitações conhecidas:** rate limit em memória não é durável/global; não há Turnstile
  nem quotas; DPA/LGPD/retenção da NVIDIA e Cloudflare pendentes; logs de borda da conta
  Cloudflare inacessíveis sem painel. Ver `docs/seguranca-assistente-fiscal.md`.

## Configuração atual

- `wrangler.toml`: `AI_PUBLIC_ENABLED = "false"`, `[observability]` desativada,
  `AI_BASE_URL = "https://integrate.api.nvidia.com/v1"`, `AI_MODEL =
  "nvidia/nemotron-3.5-super-vl-120b-a12b"`, `ALLOWED_ORIGIN =
  "https://wlfsolucoesfiscais.online"`, `AI_TIMEOUT_MS = "150000"`,
  `AI_MAX_TOKENS = "6000"`, `WEB_SEARCH_ENABLED = "true"` (inócuo enquanto o kill switch
  estiver ativo), `workers_dev = true`.
- Site: `deploy.yml` define `PUBLIC_IA_ENABLED: 'false'` e não define
  `PUBLIC_IA_ENDPOINT`. `.env.example` documenta que não se deve ativar sem cumprir o
  plano de reativação.
- Worker publicado (versão antiga em produção, ainda sem este branch): endpoint
  `https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev`. A chave NVIDIA, quando
  configurada, é secret do Cloudflare; nenhum valor é versionado. O deploy do Worker com
  este branch está bloqueado até aprovação formal.
- O Radar Tributário é independente: sem `AI_API_KEY` funciona com classificador por
  regras; `radar.yml` propõe atualizações via PR com `RADAR_PR_TOKEN` (sem push direto em
  `main`; sem o secret emite aviso e não publica).

## O que não está ativo / o que não foi medido nesta fase

- A análise externa por IA está suspensa; não há chamada real a NVIDIA ou pesquisa externa
  sendo feita pelo Assistente Fiscal neste branch.
- Não foram medidos tokens, latência ou custo reais do Assistente nesta fase; testes do
  proxy usam `fetch` simulado. Números de testes são fictícios.
- `tests/live-assistant-smoke.mjs` não é executado sem `ALLOW_LIVE_NVIDIA_TESTS=true` e
  autorização formal; a confirmação do HTTP 200 com ID longo e do HTTP 400 original em
  produção só ocorrerá após reativação autorizada (no modo protegido o POST retorna 503).
- O Radar mantém seu histórico de medições no painel de transparência quando há execução
  real com IA; custo em dólar só aparece se `AI_PRECO_ENTRADA_USD_MILHAO` e
  `AI_PRECO_SAIDA_USD_MILHAO` forem configurados com valores oficiais.
- Não há backend, banco de dados, autenticação ou analytics configurados para o
  assistente. GSC/GA e CRC continuam pendentes de dados reais fornecidos pelo responsável.

## Evidências de validação

- `npm run verify` → EXIT 0: **210 testes**, 152 páginas, 7.194 links internos, SEO OK.
- `tests/assistente-fiscal.test.ts`: base sem IDs duplicados/inválidos, metadados
  completos, limites, casos golden, recusa explícita, injeção, payload sem
  `naturezaOperacao`, defesa contra campo legado, validação de saída e WhatsApp.
- `tests/ia-proxy.test.ts` e `tests/ia-proxy-search-integration.test.ts`: validação de
  payload, ID de 160 (aceita) e 161 (rejeitada), payload real da base, PII em pergunta,
  histórico, trechos e alertas, `naturezaOperacao` rejeitada, prompt resistente, extração
  de JSON, validação de saída, limitador em memória, handler com origem fail-closed, kill
  switch 503 (ausente/false/arbitrário) sem provedor, CORS, métodos, timeout e proteção da
  chave.
- `tests/worker-privacy-smoke.mjs`: smoke sem chamada ao provedor.
- Teste funcional local em Edge headless/CDP (build + Worker real local): 13/13 critérios,
  49 combinações de layout sem overflow, 0 hosts externos, Worker 503 sem chamada ao
  provedor, XML local com PII fictícia sem exposição e 0 requisições, limpeza OK.
- QA de navegador anterior (baseline): consulta local, exemplos, `?q=`, recusa, limpeza,
  ausência do painel IA sem endpoint, fallback local com endpoint simulado, impressão e
  largura móvel.

## Pendências e próximos passos

- Aprovação formal para publicar o branch/Worker/site em modo protegido (ver
  `docs/roteiro-publicacao.md`).
- Cumprir os 20 itens de `docs/plano-reativacao-ia.md` antes de reativar a IA externa:
  Turnstile server-side, rate limit durável/global, quotas, orçamento de tokens, custos,
  kill switch operacional, bloqueio PII, minimização, retenção/descarte, política de logs,
  DPA, consentimento granular, pesquisa rastreável, validação de fontes, timeout, erros,
  monitoramento, testes reais supervisionados e rollback.
- Revisar a base periodicamente quando guias, glossário, planos, casos ou notícias do
  Radar forem atualizados.
- GSC/GA, CRC e secrets de automação (`RADAR_PR_TOKEN`, `CLOUDFLARE_*`) pendentes de
  configuração pelo responsável com dados reais.