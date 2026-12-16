# Proxy de referência — Assistente Fiscal (modo IA assistida)

> **Status: não publicado e não ativado.** O site funciona em modo base local, sem
> backend. Este diretório existe para documentar e testar o contrato do modo IA
> assistida quando houver hospedagem serverless e segredo próprios aprovados pelo
> responsável.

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

## Por que não está ativo

O site é estático (GitHub Pages). Não há conta de hospedagem serverless nem segredo
próprio configurados para o proxy. A `AI_API_KEY` existente fica no secret do GitHub
Actions e é usada apenas pelo Radar; ela **não** é reutilizada no navegador nem
exposta ao frontend.

## Como ativar (quando aprovado)

1. Publicar `handler.mjs` em um provedor serverless com suporte a `Request`/`Response`
   (Netlify Functions, Vercel Edge, Cloudflare Workers ou equivalente), com adaptador
   que encaminhe a requisição para `criarHandler()`.
2. Configurar no provedor:
   - `AI_API_KEY` — segredo do provedor (nunca em variável pública);
   - `AI_BASE_URL` — ex.: `https://integrate.api.nvidia.com/v1`;
   - `AI_MODEL` — modelo de chat escolhido e testado pelo responsável;
   - `ALLOWED_ORIGIN` — `https://wlfsolucoesfiscais.online` (lista separada por vírgula);
   - opcionais: `AI_TIMEOUT_MS` (padrão 15000), `AI_MAX_TOKENS` (padrão 800, faixa 200–2000).
3. Definir `PUBLIC_IA_ENDPOINT` no ambiente de build do site com a URL pública do
   proxy. Sem essa variável, o botão de IA não aparece e o modo local permanece.
4. Rodar `npm run verify`, publicar e testar com perguntas da base e perguntas fora
   da base. Confirmar que falha do proxy mantém a resposta local.
5. Monitorar custo e abuso. O limite em memória é apenas a primeira barreira; em
   produção com várias instâncias, usar também o limite do provedor e/ou um
   armazenamento compartilhado.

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
- `handler.mjs` — handler HTTP com `Request`/`Response`.
- `.env.example` — nomes de variáveis, sem valores secretos.