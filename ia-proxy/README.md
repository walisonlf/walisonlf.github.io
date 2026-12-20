# Pesquisa Tributária WLF — Worker Cloudflare

**Finalidade:** pesquisa pública opcional de fontes tributárias, sem geração de respostas por modelo.

## Arquitetura

O site é estático. A pesquisa local, leitura de XML, CSV e SPED e os cálculos são executados no navegador. O Worker Cloudflare expõe exclusivamente `POST /pesquisar`, acionado somente após autorização explícita do visitante.

Não existe rota de geração, endpoint de modelo, binding Workers AI, chave NVIDIA ou fluxo de avaliação de inferência.

## Contrato da pesquisa

O único corpo aceito é:

```json
{ "consulta": "texto da pergunta atual" }
```

- Até 400 caracteres.
- Campos adicionais, histórico e arquivos são rejeitados.
- Consultas com identificadores pessoais reconhecíveis são rejeitadas.
- O Worker não recebe XML, CSV, SPED ou trechos privados.
- A resposta contém no máximo quatro fontes HTTPS permitidas, identificadas como oficiais ou complementares.
- A pesquisa não interpreta a legislação nem produz parecer.

## Segurança operacional

- **Origem:** somente a origem declarada em `ALLOWED_ORIGIN`; ausência ou origem divergente resulta em 403.
- **Método:** `OPTIONS` para preflight e `POST` para pesquisa; demais métodos são rejeitados.
- **Rate limit:** Durable Object SQLite, 4 consultas/minuto por cliente e 30/minuto global.
- **Privacidade:** o IP é transformado em hash para formar a chave do limitador; o endereço IP em claro não é persistido pelo código do Worker.
- **Falha fechada:** `REQUIRE_DURABLE_RATE_LIMITER=true`; sem binding ou em falha do Durable Object, a pesquisa retorna indisponibilidade em vez de operar sem limite.
- **Resposta:** `Cache-Control: no-store`; erros não devolvem perguntas, payloads, IPs ou segredos.

CORS e validação de origem não substituem autenticação e não impedem chamadas diretas por clientes fora do navegador. O rate limit e os controles do Worker são camadas de redução de abuso.

## Configuração

O `wrangler.toml` declara apenas:
- `ALLOWED_ORIGIN`
- `WEB_SEARCH_ENABLED`
- `REQUIRE_DURABLE_RATE_LIMITER`
- binding Durable Object `WLF_RATE_LIMITER`

Nenhuma variável ou secret de IA é necessária.

## Publicação e validação

O workflow `.github/workflows/deploy-worker.yml` executa verificação de tipos, testes, integridade das tabelas e smoke de privacidade antes de publicar o Worker. O smoke verifica o site público, a pesquisa externa consentida e a inexistência das antigas rotas generativas.

A pesquisa externa depende do índice de busca e dos portais de destino. A disponibilidade e a retenção dos serviços externos não são controladas pela WLF. Fontes secundárias são sempre identificadas como complementares e não substituem atos oficiais.

## Arquivos

- `ia-proxy/handler.mjs`: endpoint exclusivo de pesquisa.
- `ia-proxy/search.mjs`: planejamento, busca e allowlist de fontes.
- `ia-proxy/rate-limiter.mjs`: lógica do Durable Object.
- `ia-proxy/cloudflare-worker.mjs`: adaptador Cloudflare e classe Durable Object.
- `wrangler.toml`: configuração de produção.
- `tests/ia-proxy.test.ts`, `tests/ia-proxy-search-integration.test.ts` e `tests/worker-privacy-smoke.mjs`: testes de segurança e integração.
