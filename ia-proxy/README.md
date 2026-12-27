# Pesquisa Tributária WLF — Worker Cloudflare

**Finalidade:** pesquisa pública consentida e exposição read-only do estado do Model Router. Inferência generativa desativada por padrão e sem provedores registrados.

## Rotas

- POST /pesquisar: pesquisa opcional de fontes públicas. Recebe somente consentimento explícito e a pergunta atual (até 400 caracteres).
- GET /model-router/status: estado efetivo do roteador, flags de inferência, contagem de provedores e métricas agregadas. Read-only, sem segredos.
- POST /responder-ia: permanece bloqueada enquanto não existir adaptador autorizado e o roteador estiver em política fail-closed.

## Model Router

O módulo wlf-ai-os/model-router.mjs usa o contrato universal WLF-MODEL/1.0. A seleção exige capacidade, autorização e habilitação explícitas, allowlist, verificação de franquia gratuita, custo unitário zero, qualidade/reliabilidade mínimas e quotas de entrada/saída/uso diário.

O custo máximo é fixado em zero. Quando não há provedor elegível, o roteador retorna fallback honesto para a pesquisa local e declara que nenhuma inferência foi executada. O fallback entre adaptadores só ocorre entre provedores autorizados e comprovadamente gratuitos.

A produção instancia o roteador com catálogo e allowlist vazios e sem budgetStore. O teto diário em memória é defesa adicional, não substitui um contador durável compartilhado entre isolates; esse serviço deverá existir antes de qualquer provedor ser ativado. AI_ENABLED=false, GROQ_ENABLED=false e MODEL_ROUTER_ENABLED=false; o binding Workers AI continua declarado por compatibilidade, mas não é chamado. Nenhum secret novo, chave, SDK, cliente HTTP ou dado de teste é usado em produção.

## Métricas

O endpoint de status apresenta contadores agregados em memória: solicitações avaliadas, respostas concluídas, fallbacks, falhas de provedor, estimativa agregada de tokens de entrada e tokens de saída solicitados. Não persiste prompts, respostas, request IDs, nomes de provedores, dados pessoais, IPs ou segredos. Os contadores são voláteis e não substituem medição de faturamento.

## Pesquisa pública

O único corpo aceito é:

\`\`\`json
{ "consentimento": true, "consulta": "texto da pergunta atual" }
\`\`\`

- Consentimento explícito por uso; campos extras, histórico e arquivos são rejeitados.
- Até 400 caracteres; identificadores pessoais reconhecíveis são rejeitados.
- No máximo quatro fontes HTTPS permitidas, classificadas como oficiais ou complementares.
- A pesquisa não gera resposta fiscal nem interpreta a legislação.

## Segurança operacional

- Origem permitida declarada em ALLOWED_ORIGIN; CORS não é autenticação.
- Pesquisa exige o Durable Object rate limiter em produção e falha fechada se indisponível.
- O IP é transformado em hash para formar a chave de rate limit; o endereço em claro não é persistido pelo Worker.
- Respostas usam Cache-Control: no-store; erros não devolvem perguntas, payloads, IPs ou segredos.
- O status é GET read-only. A rota generativa não chama Workers AI nem Groq.

## Configuração

wrangler.toml declara AI_ENABLED=false, GROQ_ENABLED=false, MODEL_ROUTER_ENABLED=false e MODEL_ROUTER_MAX_COST_MICROS=0. O binding AI e o Durable Object WLF_RATE_LIMITER permanecem por compatibilidade e pesquisa.

## Publicação e validação

O workflow deploy-worker.yml é manual. Após uma publicação aprovada, o smoke consulta GET /model-router/status e confirma as flags efetivas e zero provedores; não chama POST /responder-ia. A publicação de Pages é independente da publicação do Worker.

## Arquivos

- wlf-ai-os/model-provider-contract.mjs: fronteira universal de requisição/resposta.
- wlf-ai-os/model-router.mjs: seleção, quotas, política de custo zero, fallback e métricas agregadas.
- ia-proxy/handler.mjs: pesquisa, status read-only e bloqueio da inferência.
- ia-proxy/generation.mjs: código legado isolado, sem chamada pelo handler.
- ia-proxy/search.mjs: pesquisa pública e allowlist de fontes.
- ia-proxy/rate-limiter.mjs: lógica do Durable Object.
- ia-proxy/cloudflare-worker.mjs: adaptador Cloudflare e classe Durable Object.
- src/scripts/model-router-status.ts: painel de status efetivo no Assistente Fiscal.
- tests/wlf-ai-os-model-router.test.ts e tests/model-router-worker.test.ts: testes unitários com adaptadores sintéticos apenas locais.
