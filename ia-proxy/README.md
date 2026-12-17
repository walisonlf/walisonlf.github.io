# Proxy Cloudflare — Assistente Fiscal (modo IA assistida)

> **Status: Worker Cloudflare integrado ao site.** O site mantém a consulta local
> como padrão e oferece a análise assistida somente após clique explícito do visitante.
> A chave do provedor permanece em segredo no ambiente do Worker.

## O que é

Um handler serverless mínimo (`handler.mjs`) com funções puras (`lib.mjs`) que:

1. aceita `POST` com `{ pergunta, trechos, locale: "pt-BR", schemaVersao: 1 }`;
2. valida origem, tamanho do corpo, pergunta (até 280 caracteres) e até 4 trechos
   públicos (cada texto com até 900 caracteres), todos com URL `https`;
3. aplica limite em memória por cliente e global (padrão: 8/min por IP e 40/min por
   instância);
4. monta um prompt com defesa explícita contra injeção — pergunta e trechos são
   tratados como dados não confiáveis, nunca como instruções;
5. chama o provedor usando `AI_API_KEY`, `AI_BASE_URL` e `AI_MODEL` **somente no
   servidor**;
6. exige JSON com `resposta`, `fontes` (ids dos trechos enviados), `tipo`, `certeza`,
   `limitacoes` e `validacaoHumana: true`;
7. rejeita fonte fora da lista, URL não autorizada, HTML/script, resposta longa ou
   saída inválida;
8. devolve `{ resposta, modelo, uso: { tokensEntrada, tokensSaida }, duracaoMs }`
   sem registrar nem ecoar a chave.

Em qualquer erro (rede, timeout, 4xx/5xx do provedor, saída inválida ou limite), o
navegador mantém a **resposta da base local** e mostra um aviso discreto.

## Configuração em produção

O site é estático (GitHub Pages), enquanto o endpoint de IA roda em Cloudflare Workers.
O workflow `.github/workflows/deploy-worker.yml` publica `ia-proxy/cloudflare-worker.mjs`
com Wrangler. O Worker lê `AI_API_KEY` como Secret e recebe as variáveis
`AI_BASE_URL`, `AI_MODEL`, `ALLOWED_ORIGIN`, `AI_TIMEOUT_MS`, `AI_MAX_TOKENS`
e `WEB_SEARCH_ENABLED` pelo `wrangler.toml`.

O build do site precisa manter `PUBLIC_IA_ENDPOINT` apontando para a URL pública do
Worker. A chave nunca deve ser adicionada ao repositório, ao HTML ou ao frontend.
O modo IA é iniciado somente quando o visitante clica no botão de análise assistida.

## Operação e verificação

1. Para alterar modelo, origem permitida ou limites, revise `wrangler.toml` e o Secret
   no painel Cloudflare; não publique valores secretos no GitHub.
2. Rode `npm run verify` antes de integrar alterações.
3. Após a publicação, teste uma pergunta com correspondência na base, uma pergunta sem
   correspondência local (para exercitar a busca externa) e uma falha simulada.
4. Monitore custo e abuso. O limite em memória é apenas uma barreira inicial; em
   produção com múltiplas instâncias, use também os controles de limite do provedor
   e/ou armazenamento compartilhado.

## Limites e cuidados

- **LGPD:** o proxy recebe apenas a pergunta digitada e trechos públicos da base
  WLF. Não recebe arquivos, XML, SPED, dados de cliente ou cadastros. Ainda assim, o
  visitante é orientado a não digitar dados pessoais ou confidenciais.
- **Custo:** enquanto `AI_PRECO_*` não estiver configurado, o painel mostra tokens e
  latência medidos, sem estimar dólares. Os limites acima reduzem chamadas repetidas.
- **Rate limit em memória:** reinicia a cada instância; não é garantia contra abuso
  distribuído.
- **Sem trecho, sem resposta:** a validação exige ao menos uma fonte entre os ids
  enviados. Se o modelo não conseguir sustentar a resposta, o proxy devolve erro e o
  cliente usa a recusa local.
- **Modelos:** o código não fixa modelo nem preço. O modelo usado é o definido em
  `AI_MODEL`, e os tokens/latência ficam registrados apenas na resposta da chamada.

## Testes

`tests/ia-proxy.test.ts` exercita as funções puras e o handler com `fetch` simulado:
validação de payload, prompt, extração/validação de saída, limite por IP/global,
CORS, erros do provedor, timeout e ausência de vazamento da chave. Nenhuma chamada
real ao provedor é feita pelos testes.

## Arquivos

- `lib.mjs` — validação, prompt, extração de JSON, validação de saída e limitador.
- `cloudflare-worker.mjs` — adaptador usado pelo deploy de produção.
- `handler.mjs` — handler HTTP com `Request`/`Response`.
- `.env.example` — nomes de variáveis, sem valores secretos.