# Assistente Fiscal Fundamentado — Etapa 4

Ferramenta pública: `/ferramentas/assistente-fiscal`  
Revisão desta documentação: 17 de dezembro de 2026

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
- **Modo IA assistida:** o site é compilado com `PUBLIC_IA_ENDPOINT` apontando para o Worker Cloudflare da WLF. O Worker está publicado e usa a chave NVIDIA guardada como segredo no ambiente Cloudflare; a chave nunca é enviada ao navegador. A chamada real de ponta a ponta ainda precisa ser confirmada após a correção de URLs relativas descrita neste documento.

## Arquitetura

| Arquivo | Papel |
|---|---|
| `src/lib/assistente-fiscal.ts` | Núcleo puro: normalização, tokenização, busca, recusa, payload IA, validação da resposta IA, mensagem de WhatsApp. Executado no navegador e nos testes. |
| `src/lib/assistente-base.ts` | Monta a base a partir de conteúdo já existente: Reforma Tributária, guias, glossário, Central de Inteligência Fiscal, casos demonstrativos, planos, organizador de documentos e notícias do Radar. |
| `src/pages/ferramentas/assistente-fiscal.astro` | Página da ferramenta: formulário, exemplo de perguntas, renderização segura via DOM/`textContent`, leitura de `?q=`, painel IA condicional, CTA de WhatsApp e impressão. |
| `src/styles/assistente.css` | Estilos da página, do painel de IA e da impressão. |
| `src/config/ferramentas.ts` e `src/config/fontes-ferramentas.ts` | Registro no catálogo (14 ferramentas) e fontes oficiais da ferramenta. |
| `ia-proxy/lib.mjs` | Funções puras do proxy de referência (validação, prompt, extração de JSON, validação de saída, limitador em memória). |
| `ia-proxy/handler.mjs` | Handler executado pelo Worker Cloudflare; valida origem, payload, limite de uso, chama a NVIDIA e valida a resposta. |
| `ia-proxy/cloudflare-worker.mjs` | Adaptador de produção do handler para Cloudflare Workers. |
| `wrangler.toml` e `.github/workflows/deploy-worker.yml` | Configuração pública do Worker e publicação automática; a chave NVIDIA é mantida apenas como segredo `AI_API_KEY` no Worker. |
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

1. A página envia a pergunta e até 4 trechos públicos recuperados localmente. Quando não há trecho local suficiente, o Worker ainda pode tentar a pesquisa externa configurada.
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

3. O Worker valida origem, tamanho do corpo (12 KB), pergunta, até 6 trechos com ids
   únicos e URLs `https`, aplica limite em memória (8/min por cliente e 40/min por
   instância por padrão), pesquisa fontes externas quando `WEB_SEARCH_ENABLED=true`,
   monta o prompt tratando pergunta e trechos como dados não confiáveis e chama
   `${AI_BASE_URL}/chat/completions` com `AI_API_KEY`, `AI_MODEL`, `max_tokens` até 800
   e timeout configurado em 20 s. Caminhos internos são convertidos para URLs HTTPS
   absolutas antes de o navegador enviar o payload.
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

## Configuração de produção

- Worker: `https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev`.
- Provedor e modelo configurados: NVIDIA API, `nvidia/nemotron-3.5-bolt-e4b`.
- `AI_API_KEY` é segredo do Worker Cloudflare; `AI_BASE_URL`, `AI_MODEL`, `ALLOWED_ORIGIN`, `AI_TIMEOUT_MS`, `AI_MAX_TOKENS` e `WEB_SEARCH_ENABLED` são configurações do ambiente.
- Pesquisa externa: DuckDuckGo HTML com allowlist de domínios oficiais e técnicos, sem chave adicional.
- O site é compilado com `PUBLIC_IA_ENDPOINT` apontando para o Worker. A chamada é feita por POST e a chave permanece no servidor.
- A publicação do Worker foi confirmada. A validação do PR #17 passou em tipos, testes, build, links internos e SEO. A execução de publicação do Pages para o commit de integração deve ser conferida separadamente; também é necessário um teste real de pergunta para validar NVIDIA e busca externa ao vivo.

O endpoint do Worker é público, mas aceita somente os métodos e origens configurados. O modo local continua disponível caso a chamada assistida falhe.

## Segurança, privacidade e limites

- **Privacidade do XML NF-e:** o arquivo de até 1 MB é lido no navegador. O XML original,
  CNPJ/CPF, nomes, endereços, chave de acesso e códigos internos de produto não são enviados.
  Somente o resumo fiscal estruturado (UFs, natureza, NCM, CFOP, CST/CSOSN, cClassTrib,
  alíquotas e valores agregados por grupo tributário) é transmitido após autorização expressa.
  O resumo é processado pelo Worker Cloudflare e pelo provedor NVIDIA; não é salvo pelo site.
  Documentos de terceiros só devem ser enviados com autorização legítima. Esta etapa não
  implementa upload de EFD ICMS/IPI ou EFD-Contribuições.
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

- A existência do Worker e a compilação do site com o endpoint não substituem o teste real de ponta a ponta com uma pergunta. Até esse teste, não declarar a resposta NVIDIA ou a pesquisa externa ao vivo como validadas.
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

- Executar teste real supervisionado no Assistente Fiscal, confirmando resposta NVIDIA, pesquisa externa e links das fontes.
- Monitorar limites de uso e custo do Worker e do provedor; manter validação humana nas respostas.
- Revisar periodicamente a base quando guias, glossário, planos, casos ou notícias do
  Radar forem atualizados.
- GSC/GA e número de registro CRC continuam pendentes de dados reais fornecidos pelo
  responsável.

## Análise local de XML de NF-e (modelo 55)

A página aceita um XML por vez, limitado a 1 MB. A leitura é feita no navegador com
`fast-xml-parser`, rejeita DTD/ENTITY e XML malformado, identifica `infNFe`, exige modelo
55 e extrai somente dados fiscais selecionados. O arquivo original não é transmitido.

O resumo enviado após autorização inclui data de emissão, tipo de operação, UFs, CRT,
indicador de IE do destinatário, totais declarados e grupos tributários agregados por
NCM/CEST/CFOP/origem/CST/CSOSN/cClassTrib e alíquotas. Não inclui CNPJ, CPF, razão social,
nomes, endereços, chave de acesso, código interno ou descrição individual do produto.
Quando há mais de 30 combinações tributárias, são enviados os 30 grupos de maior valor e a
quantidade/valor dos grupos omitidos é sinalizada; a análise não pode ser tratada como
cobertura integral dos grupos omitidos.

A leitura compara a soma dos valores de produtos extraídos dos itens com o total
`ICMSTot/vProd`, e sinaliza ausência de NCM/CFOP ou grupo ICMS não reconhecido. Esses
sinais são verificações estruturais, não conclusões de irregularidade. O leitor não valida
assinatura, protocolo de autorização, schema oficial completo ou status da NF-e na SEFAZ.
O resumo somente é enviado ao Worker Cloudflare e ao provedor de IA depois que o usuário
marca a autorização no formulário. O serviço não recebe o arquivo original.
