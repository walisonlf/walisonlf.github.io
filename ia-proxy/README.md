# Assistente Fiscal WLF — Worker Cloudflare (modo protegido)

> **Estado atual:** IA generativa **suspensa** por `AI_PUBLIC_ENABLED = "false"`. A rota
> `POST /` responde HTTP 503 antes de ler o corpo ou chamar a NVIDIA. A pesquisa pública é
> independente e pode operar em `POST /pesquisar` quando
> `WEB_SEARCH_ENABLED = "true"`: envia somente a pergunta atual após autorização de uma
> consulta e retorna fontes HTTPS permitidas, sem modelo generativo. XML, CSV e SPED seguem
> locais. O site não embute endpoint de IA; embute somente o endpoint dedicado de pesquisa.
>
> Reativação: somente após cumprir os 20 itens de
> [`docs/plano-reativacao-ia.md`](../docs/plano-reativacao-ia.md), com aprovação formal.
> Controles e limitações: [`docs/seguranca-assistente-fiscal.md`](../docs/seguranca-assistente-fiscal.md).
> Publicação/rollback: [`docs/roteiro-publicacao.md`](../docs/roteiro-publicacao.md).

## Arquitetura

O site é estático (GitHub Pages). O Worker Cloudflare expõe duas rotas independentes. A
consulta à base WLF e a análise de arquivos continuam locais por padrão. A pesquisa
externa só é acionada com autorização explícita e transmite apenas a pergunta atual.

Fluxo generativo **quando reativado** (atualmente bloqueado por `AI_PUBLIC_ENABLED=false`):

1. O navegador recupera até 6 referências públicas da base WLF, sem gravar a pergunta.
2. Com consentimento granular explícito, o cliente encaminharia apenas a pergunta atual,
   até 8 mensagens anteriores da conversa mantida na memória da página e os trechos
   públicos selecionados. Não envia XML, arquivos, SPED, cadastro de cliente ou conteúdo
   privado; o resumo de XML foi removido do fluxo e `naturezaOperacao` não existe mais no
   contrato.
3. O Worker valida origem (fail-closed), método, formato, tamanho, histórico, referências e
   PII reconhecível recebida.
4. A pesquisa externa consultaria um índice público e aceitaria somente domínios HTTPS
   listados em `search.mjs`. Para os primeiros resultados, tentaria recuperar texto de
   páginas HTML públicas; quando a página bloqueia o acesso, mantém apenas título e resumo
   do índice e identifica essa limitação.
5. O modelo receberia contexto delimitado e instruções para separar texto normativo,
   orientação administrativa, interpretação, hipótese e recomendação.
6. A saída precisaria respeitar o contrato estruturado e citar IDs efetivamente recebidos
   em cada item de fundamentação, aplicação e risco. Resposta que não passar pela validação
   não é exibida como análise da IA.
7. Em caso de falha, o visitante continua com os trechos locais WLF disponíveis.

## Contrato do pedido generativo (modo reativado)

O corpo aceita:

- `pergunta`: até 1.200 caracteres, sanitizada; rejeitada se contiver PII reconhecível
  (`pergunta_com_dado_pessoal`);
- `trechos`: até 8 no Worker (o cliente envia no máximo 6), cada texto limitado a 1.600
  caracteres, título 160, `fonteNome` 120, ID de até 160 caracteres
  (`^[a-z0-9][a-z0-9_-]{1,159}$`), URL HTTPS e tipo/data validados; PII rejeitada em
  título, texto e `fonteNome`;
- `historico`: até 8 mensagens anteriores, apenas com os papéis `user` ou `assistant`,
  limitadas a 1.600 caracteres cada; PII rejeitada;
- `documento` (schema legado de resumo NFE_XML, sem `naturezaOperacao`): **não é enviado
  pelo cliente** no modo atual; se aparecer, é validado (campos permitidos, totais e grupos
  agregados, até 30 grupos, alertas sem PII);
- `locale: "pt-BR"` e `schemaVersao: 1`.

Limites: corpo de 48.000 bytes; resposta até 4.200 caracteres; até 12 alertas no
documento; ID de trecho até 160 caracteres (corrige o HTTP 400 causado por IDs de 81–94
caracteres da base do Radar).

O histórico é mantido somente na memória da página durante a sessão atual. Não há
persistência de conversas, armazenamento local ou sincronização entre dispositivos.

## Proteções do handler

- **Origem fail-closed:** `POST` e `OPTIONS` exigem `Origin` presente e permitida em
  `ALLOWED_ORIGIN` (ou a mesma origem do Worker quando a lista está vazia); ausência ou
  origem estranha → **403** `origem_nao_permitida` antes de ler o corpo. `Origin`/CORS não
  é autenticação.
- **Kill switch generativo:** `String(env.AI_PUBLIC_ENABLED ?? "false").toLowerCase() !== "true"` →
  **503** `ia_temporariamente_desativada` na rota `POST /` antes de corpo, pesquisa de
  contexto, limite ou modelo. Não há fallback silencioso. Em `wrangler.toml` o valor é
  `"false"`.
- **Pesquisa-only:** `POST /pesquisar` tem kill switch independente
  `WEB_SEARCH_ENABLED`, aceita somente o objeto `{consulta}` (até 400 caracteres), recusa
  PII reconhecível, limita 4/min por cliente e 30/min por isolate e devolve até quatro
  fontes HTTPS da allowlist. Não recebe histórico/arquivos e não chama IA. O limitador é
  por memória do isolate, não durável nem global.
- **Métodos:** `OPTIONS` permitido → 204 com cabeçalhos CORS; `GET`/outros → 405 com
  `Allow: POST, OPTIONS`; apenas `POST` chega ao processamento (quando habilitado).
- **Limite da rota generativa:** `Map` por isolate, padrão 8/min por cliente e 40/min por
  isolate.
- **Limite da pesquisa-only:** `Map` independente por isolate, 4/min por cliente e 30/min
  por isolate. Ambos priorizam `cf-connecting-ip`; **não são duráveis nem globais** e não
  protegem contra abuso distribuído.
- **PII:** `PADROES_DADO_PESSOAL` (10 padrões: CPF, CNPJ, e-mail, telefone com DDD,
  telefone com rótulo, CEP com rótulo, CEP pontuado, chave de acesso de 44 dígitos,
  sequência numérica de 10+ dígitos e rótulo CPF/CNPJ) rejeita dados em
  pergunta, histórico, trechos e alertas. Nomes, endereços e texto livre sem padrão não são
  detectáveis por regex; não há promessa de remoção total.
- **Sem logs de payload/PII:** o código não registra payload e o `wrangler.toml` desativa
  `[observability]` e logs/traces/issues (`persist = false`). Logs externos da conta
  Cloudflare não são auditáveis sem acesso ao painel.
- **Sem chave no cliente:** `AI_API_KEY` é secret do Worker; respostas de erro não a
  incluem.

## Contrato da resposta (modo reativado)

O Worker valida os seguintes campos:

- `resposta`: conclusão executiva;
- `fundamentacao[]`: título, explicação e IDs das fontes;
- `aplicacaoPratica[]`: ação, detalhe e IDs das fontes;
- `pontosAtencao[]`: nível, descrição e IDs das fontes;
- `informacoesPendentes[]`: dados que faltam para concluir;
- `fontes[]`: lista raiz de IDs citados;
- `tipo`, `certeza`, `limitacoes` e `validacaoHumana: true`.

A classificação de certeza representa suficiência documental declarada pelo modelo, não uma
probabilidade estatística nem garantia de acerto. A validação do schema garante formato e
correspondência dos IDs, não certifica interpretação jurídica.

## Modelo NVIDIA e governança

Modelo configurado em `wrangler.toml`: `nvidia/nemotron-3.5-super-vl-120b-a12b`, via
`https://integrate.api.nvidia.com/v1`. O request ativa o modo de raciocínio documentado
pelo provedor e usa geração estruturada em JSON. O catálogo NVIDIA listava o endpoint como
gratuito no momento da revisão; disponibilidade, limites, retenção e termos podem mudar e
**não foram contratados nem auditados nesta fase**.

O Worker usa `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `ALLOWED_ORIGIN`, `AI_TIMEOUT_MS`
(150000), `AI_MAX_TOKENS` (6000), `WEB_SEARCH_ENABLED` e `AI_PUBLIC_ENABLED`. A resposta
NVIDIA é consumida por SSE (`stream: true`) e só é devolvida após acumular e validar o JSON
final. O pedido ativa `reasoning_effort: none` e `stream_options.include_usage` para manter
a conexão ativa durante o raciocínio e receber métricas de tokens. A chave continua sendo
Secret no Cloudflare; nunca a adicione ao repositório, ao HTML ou ao frontend.

**Pendências de governança (ver `docs/seguranca-assistente-fiscal.md`):** DPA/termos da
NVIDIA e Cloudflare, retenção/descarte, base legal LGPD, custos oficiais, Turnstile
server-side, rate limit durável/global, quotas diárias/mensais, orçamento de tokens,
monitoramento sem PII e testes reais supervisionados. Nenhum desses itens deve ser
considerado cumprido sem evidência externa.

## Configuração e publicação

- `.github/workflows/deploy-worker.yml` publica `ia-proxy/cloudflare-worker.mjs` com
  Wrangler e executa `tests/worker-privacy-smoke.mjs` (sem chamar o provedor).
- `.github/workflows/verify-pr.yml` valida tipos, `node --check` dos dois smokes, testes,
  build, `wrangler deploy --dry-run`, links e SEO.
- `.github/workflows/deploy.yml` compila o site com `PUBLIC_IA_ENABLED: 'false'`, sem
  `PUBLIC_IA_ENDPOINT` e com somente `PUBLIC_PESQUISA_ENDPOINT` para `/pesquisar`.
- Após autorização de publicação e checks verdes, os workflows de Pages e Worker
  implantam automaticamente. Não envie nomes, dados pessoais, documentos de cliente,
  XML, CSV, SPED ou informações confidenciais na pesquisa pública.

## Limites e cautelas

- A recuperação externa é best-effort. Algumas páginas bloqueiam acesso e PDFs não são
  convertidos em texto; nesses casos a resposta recebe apenas a referência recuperada
  (título e resumo do índice).
- O Assistente não realiza apuração tributária, não emite parecer, não confirma
  NCM/CEST/cClassTrib nem calcula imposto devido sem dados e validação específicos.
- O modelo não substitui a leitura da norma vigente. Fontes secundárias nunca prevalecem
  sobre o texto oficial.
- A resposta estruturada e a validação das citações reduzem referências inventadas, mas não
  garantem ausência de erro material.
- O limitador atual é em memória por instância; não é proteção suficiente contra abuso
  distribuído.
- A leitura de XML de NF-e na página é local e estrutural; não valida assinatura,
  protocolo, schema oficial completo nem status na SEFAZ.

## Testes

- `tests/ia-proxy.test.ts` e `tests/ia-proxy-search-integration.test.ts`: validação do
  pedido e da saída, limite de ID 160, rejeição acima, PII em pergunta/histórico/trechos/
  alertas, `naturezaOperacao` rejeitada, payload real da base, kill switch (ausente, false
  ou arbitrário → 503 sem provedor), origem ausente → 403, CORS, métodos, timeout, falhas
  do provedor e proteção da chave. Usam `fetch` simulado; não executam inferência real.
- `tests/worker-privacy-smoke.mjs`: smoke do deploy. Verifica consulta local/XML local,
  autorização explícita no HTML, pesquisa externa **real** por fonte HTTPS permitida e
  bloqueio da IA generativa na rota `POST /` (503 sem eco de sentinela). Não chama NVIDIA.
- `tests/live-assistant-smoke.mjs`: único teste real com NVIDIA. Exige
  `ALLOW_LIVE_NVIDIA_TESTS=true`, não é executado por `npm test` nem pelos workflows atuais
  e só deve rodar após aprovação formal e cumprimento do plano de reativação. Inclui a
  pergunta de regressão de ID longo (HTTP 400 histórico).
- `npm run verify`: check, **230 testes**, build (152 páginas), 7.194 links e SEO.

## Arquivos

- `lib.mjs`: validação do pedido e saída, bloqueio de PII, prompt, limite de ID 160 e
  limitador em memória;
- `search.mjs`: busca externa e tentativa de recuperar texto de páginas permitidas;
- `handler.mjs`: fluxo HTTP, origem fail-closed, kill switch e chamada NVIDIA;
- `cloudflare-worker.mjs`: adaptador Cloudflare Worker;
- `wrangler.toml` (raiz): variáveis do Worker, `AI_PUBLIC_ENABLED = "false"` e
  observabilidade desativada;
- `.env.example`: nomes de variáveis sem valores secretos.