# Pesquisa Tributária WLF — Worker Cloudflare

**Finalidade:** oferecer pesquisa pública opcional e geração assistida por IA, com fluxos separados e consentimento específico a cada uso.

## Arquitetura e limites de dados

O site é estático. A pesquisa local, leitura de XML, CSV e SPED e os cálculos são executados no navegador. O Worker Cloudflare possui duas rotas independentes:

- `POST /pesquisar`: pesquisa opcional de fontes públicas externas. Recebe somente `consulta`, a pergunta atual (até 400 caracteres), depois de autorização própria.
- `POST /responder-ia`: geração assistida opcional. Recebe somente a pergunta atual e até quatro trechos públicos selecionados da base WLF, depois de uma autorização separada e de uso único.

A resposta assistida não recebe XML, CSV, SPED, arquivos, histórico de conversa, dados do workspace, resultados da pesquisa externa ou dados internos de clientes. O front-end seleciona os trechos diretamente dos resultados da busca local na base pública versionada da WLF; editar a pergunta invalida e limpa a seleção anterior.

## Contrato da pesquisa pública

O único corpo aceito é:

```json
{ "consulta": "texto da pergunta atual" }
```

- Até 400 caracteres.
- Campos adicionais, histórico e arquivos são rejeitados.
- Consultas com identificadores pessoais reconhecíveis são rejeitadas.
- A resposta contém no máximo quatro fontes HTTPS permitidas, identificadas como oficiais ou complementares.
- A pesquisa não gera resposta fiscal nem interpreta a legislação; exibe títulos, resumos, origem e links para conferência.

## Contrato da resposta assistida

O único corpo aceito é:

```json
{
  "consentimento": true,
  "pergunta": "texto da pergunta atual",
  "trechos": [
    {
      "id": "identificador público",
      "titulo": "título da referência",
      "orgao": "origem",
      "data": "AAAA-MM-DD",
      "url": "https://fonte-publica-permitida",
      "trecho": "texto público selecionado da base WLF"
    }
  ]
}
```

- O consentimento deve ser exatamente `true`; não há consentimento persistente.
- A pergunta tem de 3 a 400 caracteres e é rejeitada se contiver identificadores pessoais reconhecíveis.
- Exatamente os seis campos permitidos por trecho são aceitos; campos extras causam rejeição.
- São aceitos de um a quatro trechos, cada um limitado a 1.400 caracteres e com URL HTTPS do domínio WLF ou de uma fonte permitida.
- O total de conteúdo textual dos trechos é limitado a 6.200 caracteres.
- O Worker não recebe propriedades para arquivo, histórico, sessão ou dados do workspace.
- A saída é um rascunho em português com citações numeradas às fontes fornecidas. O Worker não solicita ferramentas externas nem executa pesquisa adicional durante a geração.
- As instruções do modelo tratam os trechos como material documental não confiável, impedindo que comandos dentro deles sejam interpretados como instruções do sistema.
- Respostas vazias ou falhas do provedor retornam erro genérico, sem ecoar o conteúdo enviado.

## Modelo e custos

A rota usa o modelo hospedado pela Cloudflare Workers AI `@cf/google/gemma-4-26b-a4b-it`, por meio do binding `env.AI`. A inferência usa `store: false`, não ativa raciocínio estendido e limita a resposta a 800 tokens. O modelo indica suporte a Zero Data Retention na página oficial, mas isso não substitui a análise da política de privacidade, dos termos da Cloudflare e das obrigações da WLF.

A Cloudflare informa uma franquia de 10.000 Neurons por dia no Workers AI, com reset diário às 00:00 UTC. No plano Workers Paid, o excedente é cobrado a US$ 0,011 por 1.000 Neurons; no plano Free, exceder a franquia requer upgrade e as operações acima do limite falham. A tabela oficial lista Gemma 4 26B A4B IT a US$ 0,10 por milhão de tokens de entrada e US$ 0,30 por milhão de tokens de saída. **Não é correto prometer uso ilimitado ou custo zero**: o consumo depende do volume, do modelo, do tamanho dos trechos e das respostas. Monitorar a utilização no [painel Cloudflare](https://dash.cloudflare.com/) e configurar limites de gastos da conta; desativar `AI_ENABLED` caso a franquia ou o orçamento sejam excedidos. As unidades de tokens e Neurons não são equivalentes de forma fixa entre todos os modelos.

## Segurança operacional

- **Origem:** somente a origem declarada em `ALLOWED_ORIGIN`; ausência ou origem divergente resulta em 403.
- **Método:** `OPTIONS` para preflight e `POST` para as duas rotas; demais métodos são rejeitados.
- **Rate limit da pesquisa:** Durable Object SQLite, 4 consultas/minuto por cliente e 30/minuto global.
- **Rate limit da IA:** Durable Object SQLite, 2 gerações/minuto por cliente e 12/minuto global, além de 5 gerações/dia por cliente e 50/dia global. Os limites diários são janelas UTC e independentes da pesquisa.
- **Privacidade:** o IP é transformado em hash para formar a chave do limitador; o endereço IP em claro não é persistido pelo código do Worker.
- **Falha fechada:** `REQUIRE_DURABLE_RATE_LIMITER=true`; sem binding ou em falha do Durable Object, as duas rotas retornam indisponibilidade em vez de operar sem limite.
- **Resposta:** `Cache-Control: no-store`; erros não devolvem perguntas, payloads, IPs ou segredos.
- **Prompts e fontes:** o prompt exige citações apenas aos trechos enviados, proíbe invenção de dados legais e orienta a declarar quando a fonte não sustenta uma resposta. Ainda assim, o resultado gerado pode conter erro e exige revisão humana.

CORS e validação de origem não substituem autenticação e não impedem chamadas diretas por clientes fora do navegador. Rate limit, contrato estrito, controle de custo e limitação de conteúdo reduzem abuso, mas não eliminam todos os riscos.

## Configuração

O `wrangler.toml` declara:
- `ALLOWED_ORIGIN`
- `WEB_SEARCH_ENABLED`
- `AI_ENABLED`
- `REQUIRE_DURABLE_RATE_LIMITER`
- binding Workers AI `AI`
- binding Durable Object `WLF_RATE_LIMITER`

Nenhuma chave de API de modelo é colocada no front-end ou no repositório. O modelo é acionado exclusivamente pelo binding da Cloudflare.

## Publicação e validação

O workflow `.github/workflows/deploy-worker.yml` executa verificação de tipos, testes, integridade das tabelas e smoke de privacidade antes de publicar o Worker. O smoke confirma que a interface exige consentimento, que chamadas à IA sem autorização são rejeitadas antes da inferência e que as rotas antigas genéricas continuam fechadas.

O workflow de validação do site executa dry-run do Worker e build antes do merge. A publicação da interface e a publicação do Worker são workflows separados e devem ser conferidas após cada merge.

## Arquivos

- `ia-proxy/handler.mjs`: roteamento, validação, consentimento, CORS e limites.
- `ia-proxy/generation.mjs`: prompt controlado e chamada ao Workers AI.
- `ia-proxy/search.mjs`: planejamento, pesquisa pública e allowlist de fontes.
- `ia-proxy/rate-limiter.mjs`: lógica do Durable Object.
- `ia-proxy/cloudflare-worker.mjs`: adaptador Cloudflare e classe Durable Object.
- `wrangler.toml`: configuração de produção.
- `tests/ia-proxy.test.ts`, `tests/ia-proxy-search-integration.test.ts` e `tests/worker-privacy-smoke.mjs`: testes de segurança e integração.
