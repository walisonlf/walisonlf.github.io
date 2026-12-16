# Assistente Fiscal Fundamentado — Etapa 4

Ferramenta pública: `/ferramentas/assistente-fiscal`  
Revisão desta documentação: 16 de dezembro de 2026

## O que foi entregue

O Assistente Fiscal responde perguntas em português do Brasil usando **apenas** uma base
versionada de trechos do próprio site (conteúdo próprio e publicações do Radar identificadas por natureza). No modo padrão não há geração de
texto livre, não há backend e nenhuma pergunta sai do navegador.

- **Busca determinística:** normalização (sem acentos, minúsculas, sem pontuação),
  remoção de palavras de ligação, sinônimos simples (`custa`/`valor` → `preco`),
  singularização de plurais, pontuação por título/termos/texto, verificação de
  cobertura mínima de termos e recusa explícita quando não há base suficiente.
- **Resposta rastreável:** cada resultado lista até 3 trechos literais, com tipo de
  informação, data de revisão ou publicação, link para a página interna da WLF e link
  para a fonte oficial quando existir.
- **Recusa explícita:** sem correspondência mínima, a resposta diz que não encontrou base
  suficiente e não preenche lacunas com lei, alíquota, prazo, crédito ou obrigação.
- **Validação humana declarada:** toda resposta carrega limitações e o aviso de que a
  aplicação ao caso concreto exige validação humana.
- **Privacidade:** a pergunta não é salva em `localStorage` nem em histórico pela página.
  O parâmetro `?q=` apenas preenche o campo e executa a busca local (usado pelo Radar).
- **Modo IA assistida opcional:** só aparece quando `PUBLIC_IA_ENDPOINT` é definido no
  build com uma URL `https://`. Hoje **não está ativado** porque não há proxy publicado
  nem hospedagem serverless configurada.

## Arquitetura

| Arquivo | Papel |
|---|---|
| `src/lib/assistente-fiscal.ts` | Núcleo puro: normalização, tokenização, busca, recusa, payload IA, validação da resposta IA, mensagem de WhatsApp. Executado no navegador e nos testes. |
| `src/lib/assistente-base.ts` | Monta a base a partir de conteúdo já existente: Reforma Tributária, guias, glossário, Central de Inteligência Fiscal, casos demonstrativos, planos, organizador de documentos e notícias do Radar. |
| `src/pages/ferramentas/assistente-fiscal.astro` | Página da ferramenta: formulário, exemplo de perguntas, renderização segura via DOM/`textContent`, leitura de `?q=`, painel IA condicional, CTA de WhatsApp e impressão. |
| `src/styles/assistente.css` | Estilos da página, do painel de IA e da impressão. |
| `src/config/ferramentas.ts` e `src/config/fontes-ferramentas.ts` | Registro no catálogo (14 ferramentas) e fontes oficiais da ferramenta. |
| `ia-proxy/lib.mjs` | Funções puras do proxy de referência (validação, prompt, extração de JSON, validação de saída, limitador em memória). |
| `ia-proxy/handler.mjs` | Handler serverless de referência com `Request`/`Response`. **Não publicado e não conectado ao site.** |
| `ia-proxy/README.md` e `ia-proxy/.env.example` | Contrato, passos de ativação e nomes de variáveis, sem segredos. |
| `tests/assistente-fiscal.test.ts` | Testes da base, busca, recusa, payload, validação de saída, sanitização e WhatsApp. |
| `tests/ia-proxy.test.ts` | Testes das funções puras e do handler com `fetch` simulado. |

### Base do assistente

A base é montada no build e serializada em `<script type="application/json">` com escape de
`<`. No momento desta revisão ela contém trechos de:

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
interno. A base não inclui dados de clientes, arquivos ou conteúdo não publicado.

## Contrato do modo IA assistida

Fluxo previsto:

1. A busca local recupera os trechos. Se não houver trecho, o modo IA **não** é oferecido.
2. Ao clicar em “Complementar com IA assistida”, o navegador envia `POST` ao endpoint
   configurado com:

```json
{
  "pergunta": "até 280 caracteres",
  "trechos": [
    {
      "id": "reforma-tributo-ibs",
      "titulo": "até 160 caracteres",
      "texto": "até 900 caracteres",
      "tipo": "legislacao|regulamentacao|guia|glossario|radar|caso|plano|central",
      "data": "AAAA-MM-DD",
      "fonteNome": "até 120 caracteres",
      "fonteUrl": "https://..."
    }
  ],
  "locale": "pt-BR",
  "schemaVersao": 1
}
```

3. O proxy valida origem, tamanho do corpo (12 KB), pergunta, até 4 trechos com ids
   únicos e URLs `https`, aplica limite em memória (8/min por cliente e 40/min por
   instância por padrão), monta prompt com dados delimitados como não confiáveis e chama
   `${AI_BASE_URL}/chat/completions` com `AI_API_KEY`, `AI_MODEL`, `max_tokens` padrão
   800 e timeout padrão de 15 s.
4. O modelo deve responder apenas um JSON com `resposta`, `fontes` (ids dos trechos
   enviados), `tipo`, `certeza`, `limitacoes` e `validacaoHumana: true`.
5. O proxy valida a saída: rejeita fonte fora dos ids enviados, URL não constante dos
   trechos, HTML/script, resposta fora de 20–1800 caracteres, `validacaoHumana` diferente
   de `true` e campos inválidos. Em erro devolve 4xx/5xx com mensagem genérica.
6. No navegador, `validarRespostaIA` repete a validação contra o payload enviado. Em
   qualquer falha (rede, timeout, HTTP diferente de 200 ou saída inválida), a resposta
   local permanece como única exibida e um aviso discreto aparece no painel.

O proxy responde `{ resposta, modelo, uso: { tokensEntrada, tokensSaida }, duracaoMs }`.
Esses valores são exibidos apenas quando a chamada real acontece. Nenhuma chave é enviada
ao navegador, registrada em log ou incluída em resposta de erro.

## Como ativar (quando houver hospedagem e segredo próprios aprovados)

1. Publicar `ia-proxy/handler.mjs` em provedor serverless com adaptador para
   `Request`/`Response` (Netlify Functions, Vercel Edge, Cloudflare Workers ou Node 22+).
2. Configurar no provedor: `AI_API_KEY` (segredo), `AI_BASE_URL`, `AI_MODEL`,
   `ALLOWED_ORIGIN=https://wlfsolucoesfiscais.online`, e opcionalmente `AI_TIMEOUT_MS` e
   `AI_MAX_TOKENS`.
3. Definir `PUBLIC_IA_ENDPOINT=https://<proxy>/...` no ambiente de build do site.
4. Rodar `npm run verify`, publicar e testar: pergunta com base, pergunta sem base,
   bloqueio de origem, limite de taxa, falha simulada do provedor e confirmação de que a
   resposta local permanece quando o proxy falha.
5. Acompanhar uso e abuso. O limitador em memória é a primeira barreira; em produção com
   várias instâncias, usar limite do provedor e/ou armazenamento compartilhado.

Sem `PUBLIC_IA_ENDPOINT`, o bloco de IA nem é renderizado na página e o site continua
100% estático e local.

## Segurança, privacidade e limites

- **LGPD:** no modo local, nenhuma pergunta ou dado sai do navegador. No modo IA, só são
  enviados a pergunta digitada e trechos públicos da base; a página orienta a não digitar
  dados pessoais ou confidenciais. Não há upload de arquivos, XML ou SPED.
- **Sem armazenamento:** o assistente não usa `localStorage` nem cookies. O `?q=` fica na
  URL apenas quando o visitante chega por link contextual; a página não reescreve a URL
  ao consultar.
- **Injeção de prompt:** a pergunta e os trechos são serializados como dados não
  confiáveis no prompt; o sistema proíbe mudança de papel, uso de conhecimento externo e
  invenção de regras. A validação de saída exige fontes permitidas e `validacaoHumana`.
- **Saída renderizada com DOM APIs:** todo texto vindo da base ou do modelo é inserido
  com `textContent`; não há `innerHTML` para conteúdo dinâmico. Links só são criados para
  caminhos internos ou `https://`.
- **Sem promessa tributária:** a resposta local reproduz trechos versionados da base; o modo IA é
  interpretação educativa validada por schema e não converte hipótese em obrigação.

## O que não está ativo / o que não foi medido

- O proxy `ia-proxy/` **não foi publicado** e o site não faz chamadas reais de IA para o
  assistente. Não há `PUBLIC_IA_ENDPOINT` configurado.
- Não há medição real de tokens, latência ou custo do Assistente Fiscal em modo IA nesta
  etapa. Os testes do proxy usam `fetch` simulado e verificam apenas contrato e
  comportamentos de erro; os números exibidos em testes são fictícios.
- O Radar continua sendo o único consumidor real da IA (GitHub Actions, secret
  `AI_API_KEY`), com medições registradas no painel de transparência do próprio Radar
  (execução real anterior: Nemotron em ~47 s e Kimi em ~57 s; tokens e custo ficam
  registrados em `src/data/radar-status.json` somente quando há execução real). O custo
  em dólar não é estimado enquanto `AI_PRECO_ENTRADA_USD_MILHAO` e
  `AI_PRECO_SAIDA_USD_MILHAO` não estiverem configurados.
- Não há backend, banco de dados, autenticação ou analytics configurados para o
  assistente. GSC/GA seguem sem IDs reais.

## Evidências de validação

- `tests/assistente-fiscal.test.ts`: base sem ids duplicados, metadados completos,
  limites de texto, casos golden (IBS, CBS 2027, cClassTrib, split payment, preço do
  Diagnóstico Essencial, documentos), recusa explícita para perguntas fora da base e
  tentativa de injeção, sanitização, payload IA, validação de saída (fonte ausente, URL
  externa, HTML, campos inválidos), mensagem de WhatsApp e determinismo.
- `tests/ia-proxy.test.ts`: validação de payload, prompt resistente a injeção, extração
  de JSON, validação de saída, limitador por chave e global com relógio falso, handler
  com sucesso simulado, CORS, métodos, corpo grande, ausência de configuração, limite de
  taxa, erro do provedor, saída inválida, timeout e verificação de que a chave não
  aparece na resposta.
- `npm run verify`: check, testes, build, links internos e SEO.
- QA de navegador (Playwright/Edge): consulta local, exemplos, `?q=`, recusa, limpeza,
  ausência do painel IA sem endpoint, fallback local com endpoint simulado com falha e
  sucesso, impressão e largura móvel de 390 px.

## Pendências e próximos passos

- Aprovar hospedagem serverless e segredo próprio se o modo IA assistida for ativado.
- Definir limites de custo/uso e um teste real supervisionado antes de tornar o proxy
  público.
- Revisar periodicamente a base quando guias, glossário, planos, casos ou notícias do
  Radar forem atualizados.
- GSC/GA e número de registro CRC continuam pendentes de dados reais fornecidos pelo
  responsável.