# Assistente Fiscal WLF — Worker Cloudflare (modo protegido)

> **Estado atual:** IA generativa **suspensa** por `AI_PUBLIC_ENABLED = "false"`. A rota
> `POST /` responde HTTP 503 antes de ler o corpo ou chamar qualquer modelo. O Worker está
> preparado para Cloudflare Workers AI com `@cf/google/gemma-4-26b-a4b-it`, mas o binding
> não libera a funcionalidade enquanto o kill switch estiver desligado. A pesquisa pública
> é independente, opera em `POST /pesquisar` e exige autorização específica por consulta.
> Ela envia somente o texto atual (até 400 caracteres), sem histórico ou arquivos. XML,
> CSV e SPED continuam locais; o site público não inclui endpoint generativo.
>
> Reativação: somente após cumprir os 20 itens de
> [`docs/plano-reativacao-ia.md`](../docs/plano-reativacao-ia.md), com aprovação formal.
> Controles e limitações: [`docs/seguranca-assistente-fiscal.md`](../docs/seguranca-assistente-fiscal.md).
> Publicação/rollback: [`docs/roteiro-publicacao.md`](../docs/roteiro-publicacao.md).

## Arquitetura

O site é estático (GitHub Pages). O Worker Cloudflare expõe duas rotas independentes. A
consulta à base WLF e a análise de arquivos continuam locais por padrão. A pesquisa
externa só é acionada por `POST /pesquisar`, depois da autorização não pré-marcada na
interface; a rota generativa não inicia pesquisa web nem reaproveita histórico ou dados de
documento para criar uma consulta externa.

Fluxo generativo **quando reativado** (atualmente bloqueado por `AI_PUBLIC_ENABLED=false`):

1. O navegador recupera até 6 referências públicas da base WLF e prepara a pergunta e o
   contexto de sessão. A interface apresenta checkbox exclusivo, não pré-marcado, que
   autoriza uma única chamada com pergunta atual, até 8 mensagens de sessão e até 6
   trechos WLF. Alterar a pergunta ou tentar novamente exige nova marcação. Essa
   autorização não libera pesquisa externa.
2. O Worker valida origem (fail-closed), método, kill switch, formato, tamanho, referências
   e PII reconhecível recebida.
3. O Worker chama o binding `env.AI.run()` com o modelo configurado. Nenhuma chave de
   provedor é enviada ao navegador.
4. A rota generativa usa exclusivamente as referências locais já recebidas. Ela não chama
   `pesquisarFontesOficiais`, não reutiliza histórico para formar consulta externa e não
   envia códigos resumidos de documentos a um mecanismo de busca.
5. O conteúdo gerado passa pelo parser e pelo validador WLF de schema, citações e IDs. O
   modelo não está autorizado a criar fontes. Resposta que não passar pela validação não é
   exibida como análise da IA.
6. A pesquisa pública continua isolada em `POST /pesquisar`, requer consentimento próprio
   por busca, envia somente `{consulta}` e devolve links/trechos para conferência; não
   interpreta a legislação nem gera resposta por modelo.
7. Em caso de falha, o visitante continua com a consulta e os módulos locais WLF.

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
  PII reconhecível, limita 4/min por cliente e 30/min global via Durable Object SQLite e
  devolve até quatro fontes HTTPS da allowlist. Não recebe histórico/arquivos e não chama IA.
  Smoke real de 18/12/2026 confirmou pesquisa externa operacional.
- **Métodos:** `OPTIONS` permitido → 204 com cabeçalhos CORS; `GET`/outros → 405 com
  `Allow: POST, OPTIONS`; apenas `POST` chega ao processamento (quando habilitado).
- **Rate limit durável:** binding `WLF_RATE_LIMITER` para Durable Objects com SQLite.
  Pesquisa: 4/min por cliente e 30/min global; generativa: 8/min por cliente e 40/min
  global. A chave do cliente é um SHA-256 do identificador de origem; não é persistido IP
  em claro. O armazenamento guarda apenas rota, início da janela e contador — nunca
  pergunta, histórico, documentos ou conteúdo fiscal. A classe usa RPC `consume()` e
  SQLite; um alarm remove contadores após inatividade.
- **Falha fechada:** com `REQUIRE_DURABLE_RATE_LIMITER=true`, ausência do binding ou erro
  no Durable Object resulta em HTTP 503. Não há downgrade silencioso para Map em memória
  em produção. Além dos testes automatizados, o smoke publicado em 18/12/2026 aprovou
  pesquisa HTTPS permitida e bloqueio generativo sem chamar modelo.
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

## Provedor e governança

Configuração preparada: Cloudflare Workers AI pelo binding `AI`, modelo
`@cf/google/gemma-4-26b-a4b-it`. O adaptador chama `env.AI.run()` sem chave externa e
define `store: false`. O parser/validador WLF aplica o schema de saída e rejeita citações
não correspondentes. A documentação de JSON Mode da Cloudflare não lista Gemma 4 entre os
modelos suportados; por isso esta integração não envia `response_format` nem presume
conformidade estruturada do modelo. O teste de saída usa apenas binding simulado — não
houve inferência real nem avaliação da qualidade fiscal do Gemma 4.

A página oficial do modelo indica 256 mil tokens de contexto, zero data retention e preços
por milhão de tokens. A política da Cloudflare para Workers AI informa que, em inferência
padrão sem recursos stateful, entradas e saídas não são retidas após o processamento e
não são usadas para treinar modelos; há exceções legais e metadados operacionais podem
ser mantidos. Isso **não equivale a aprovação LGPD, DPA revisado ou garantia de que a
conta não armazene dados por outras configurações**. Durable Objects desta implementação
armazenam somente contadores de rate limit, não conteúdo de cliente.

O caminho legado NVIDIA só é aceito pelo handler quando
`AI_NVIDIA_PRODUCTION_SUBSCRIPTION_CONFIRMED=true`. Essa flag não está definida em
`wrangler.toml`; uma API key de avaliação não autoriza atendimento público. Não armazene
chaves no repositório, HTML ou frontend.

**Pendências de governança (ver `docs/seguranca-assistente-fiscal.md`):** DPA/termos e
papéis LGPD, revisão de transferência internacional, confirmação de retenção e logs da
conta, custos/teto de gasto, Turnstile server-side, quotas diárias/mensais, orçamento
agregado de tokens, monitoramento sem PII, registro/auditoria da versão do consentimento,
timeout medido, avaliação fiscal supervisionada e smoke real do Durable Object. Nenhum item deve ser marcado como
concluído sem evidência externa.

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
- `tests/worker-privacy-smoke.mjs`: smoke real do deploy. Verifica consulta local/XML local,
  autorização explícita no HTML, pesquisa externa **real** por fonte HTTPS permitida e
  bloqueio da IA generativa na rota `POST /` (503 sem eco de sentinela). O deploy de
  18/12/2026 foi aprovado: pesquisa externa respondeu corretamente e nenhum modelo foi chamado.
- `tests/live-assistant-smoke.mjs`: único teste real com NVIDIA. Exige
  `ALLOW_LIVE_NVIDIA_TESTS=true`, não é executado por `npm test` nem pelos workflows atuais
  e só deve rodar após aprovação formal e cumprimento do plano de reativação. Inclui a
  pergunta de regressão de ID longo (HTTP 400 histórico).
- `npm run verify`: check, **230 testes**, build (152 páginas), 7.194 links e SEO.

## Arquivos

- `lib.mjs`: validação do pedido/saída, bloqueio de PII, prompt e limite de IDs;
- `search.mjs`: pesquisa pública separada e recuperação de páginas permitidas;
- `handler.mjs`: rotas separadas, origem fail-closed, kill switch, providers e rate limit;
- `rate-limiter.mjs`: armazenamento SQLite do Durable Object (contadores sem conteúdo);
- `cloudflare-worker.mjs`: entrypoint, binding e exportação da classe Durable Object;
- `wrangler.toml` (raiz): variáveis do Worker, `AI_PUBLIC_ENABLED = "false"` e
  observabilidade desativada;
- `.env.example`: nomes de variáveis sem valores secretos.