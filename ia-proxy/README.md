# Pesquisa Tributária WLF — Worker Cloudflare

 > **Produto público atual:** Pesquisa Tributária sem IA generativa. A interface e o cliente não possuem endpoint, consentimento ou chamada a modelo. A pesquisa pública independente opera em `POST /pesquisar`, exige autorização específica por consulta e envia somente o texto atual (até 400 caracteres), sem histórico ou arquivos. XML, CSV e SPED continuam locais.
>
> **Rota generativa legada:** `POST /` permanece bloqueada com HTTP 503 por `AI_PUBLIC_ENABLED=false`, antes de ler o corpo ou chamar qualquer modelo. O binding Workers AI está preparado, mas não é utilizado pelo produto. Este README mantém o contrato técnico da rota apenas para segurança/manutenção; não constitui plano de reativação.
> Controles e limitações: [`docs/seguranca-assistente-fiscal.md`](../docs/seguranca-assistente-fiscal.md).
> Publicação/rollback: [`docs/roteiro-publicacao.md`](../docs/roteiro-publicacao.md).

## Arquitetura

O site é estático (GitHub Pages). A consulta à base WLF e a análise de arquivos continuam locais. A pesquisa externa só é acionada por `POST /pesquisar`, depois da autorização não pré-marcada na interface. Não há binding de modelo configurado para o Worker; o único recurso remoto mantido é a pesquisa de fontes em `POST /pesquisar`.

## Planejamento da pesquisa externa

`ia-proxy/search.mjs` escolhe termos e domínios de busca conforme o assunto
identificado na pergunta: classificação fiscal (NCM/CEST/CFOP/cClassTrib), DIFAL,
ICMS-ST, PIS/COFINS, SPED, Reforma Tributária ou ICMS geral. O plano direciona a
consulta aos portais oficiais pertinentes e inclui fontes técnicas reconhecidas
como complemento, nunca como substitutas da norma primária.

Todo resultado continua passando pela validação HTTPS e pela allowlist de domínios
no retorno. O planejador não cria conteúdo, não interpreta a legislação e não chama
modelo generativo. A busca continua limitada ao texto atual autorizado pelo visitante.

## Rota generativa legada (bloqueada; não faz parte do produto público)

A rota não possui cliente no site público. Nenhuma página inclui o endpoint, o
consentimento, o histórico de sessão ou uma chamada a modelo. O kill switch é verificado
no Worker antes da leitura do corpo e mantém qualquer chamada direta em HTTP 503. Os
parágrafos seguintes documentam o contrato legado para manutenção e testes de segurança;
não descrevem uma funcionalidade disponível ao visitante.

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
`@cf/meta/llama-3.3-70b-instruct-fp8-fast`. O adaptador chama `env.AI.run()` sem chave externa,
solicita JSON Mode com o schema fiscal da WLF e limita a geração a 1.800 tokens por resposta e 20 gerações por dia no total.
O modelo consta na lista oficial de compatibilidade com JSON Mode. A resposta ainda passa
pelo parser e validador estrito da WLF, que rejeita estrutura inválida e citações que não
correspondem aos trechos enviados. JSON Mode reduz falhas de formato, mas não garante
interpretação jurídica correta. Como o modo estruturado não oferece streaming,
a geração é síncrona e o Worker valida a resposta completa antes de devolvê-la. Os testes automatizados usam binding simulado; a qualidade
fiscal e a latência precisam de avaliação real antes da liberação pública.

A franquia gratuita documentada pela Cloudflare é de 10.000 Neurons por dia, compartilhada
entre as chamadas Workers AI da conta. O excedente exige Workers Paid e é cobrado conforme
o consumo; portanto, não existe promessa de uso ilimitado. O modelo 70B é mais caro que
modelos menores, então o limite de saída e o rate limit devem ser mantidos e o consumo
monitorado no painel Cloudflare. O Worker aplica uma cota global de 20 gerações por dia para reduzir o risco de consumir toda a franquia gratuita.

A página oficial do Llama 3.3 70B informa janela de contexto de 24.000 tokens,
zero data retention e preços de US$ 0,293 por milhão de tokens de entrada e US$ 2,253
por milhão de tokens de saída. A política da Cloudflare para Workers AI informa que,
em inferência padrão sem recursos stateful, entradas e saídas não são retidas após o
processamento e não são usadas para treinar modelos; há exceções legais e metadados
operacionais podem ser mantidos. Isso **não equivale a aprovação LGPD, DPA revisado ou
garantia de que a conta não armazene dados por outras configurações**. Durable Objects
desta implementação armazenam somente contadores de rate limit, não conteúdo de cliente.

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
- `tests/live-ai-smoke.mjs`: uma inferência real e isolada com Workers AI, executada
  após o deploy do Worker, usando uma rota privada que exige segredo aleatório de 256 bits enviado em cabeçalho próprio. O workflow instala o segredo, executa a inferência, remove-o e confirma que a rota volta a responder 404. Usa apenas uma pergunta genérica
  e um trecho público da base WLF; verifica JSON Mode, validação de saída e citação da fonte.
  Não envia XML, SPED, histórico ou dados de clientes. Consome uma chamada real de IA por
  execução do workflow de publicação; a franquia diária da conta deve ser monitorada.
- `tests/live-assistant-smoke.mjs`: teste legado com NVIDIA. Exige
  `ALLOW_LIVE_NVIDIA_TESTS=true` e não é executado por `npm test` nem pelos workflows atuais.
  Inclui a pergunta de regressão de ID longo (HTTP 400 histórico).
- `npm run verify`: verificação de tipos, suíte automatizada, integridade das tabelas, build, links internos e SEO.

## Arquivos

- `lib.mjs`: validação do pedido/saída, bloqueio de PII, prompt e limite de IDs;
- `search.mjs`: pesquisa pública separada e recuperação de páginas permitidas;
- `handler.mjs`: rotas separadas, origem fail-closed, kill switch, providers e rate limit;
- `rate-limiter.mjs`: armazenamento SQLite do Durable Object (contadores sem conteúdo);
- `cloudflare-worker.mjs`: entrypoint, binding e exportação da classe Durable Object;
- `wrangler.toml` (raiz): variáveis do Worker, `AI_PUBLIC_ENABLED = "false"` e
  observabilidade desativada;
- `.env.example`: nomes de variáveis sem valores secretos.

- `tests/live-ai-smoke.mjs`: único teste real com Workers AI. Exige token temporário de smoke, faz uma pergunta genérica com trecho público WLF, valida JSON, fonte e resposta e remove o segredo ao final.
- `tests/live-ai-eval.mjs`: avaliação real pontual de 30 perguntas fiscais. Executa a busca local WLF, envia apenas os trechos públicos selecionados ao Worker, verifica citações e conceitos esperados e registra duração/certeza; não integra `npm test` nem deve permanecer no deploy recorrente.
