# ADR 0042 — Janela de propagação no smoke do Worker

- **Status:** Implementado, integrado e confirmado em produção (2026-12-27).
- **Data:** 2026-12-27

## Contexto e diagnóstico

Na execução manual do deploy do Worker #99 (run 52141992948), o Wrangler publicou a versão Cloudflare `1c17b96f-3997-40c3-b172-fe5571fd175e`. O smoke falhou no primeiro GET de `/model-router/status` com HTTP 404.

A investigação do mesmo commit implantado (`b5763f41ccbf15c1989ab060809595add02a2e2f`) confirmou:

- O endpoint é implementado no handler publicado e reconhecido pelo roteamento explícito de `/model-router/status`.
- O smoke usa o host `wlf-assistente-fiscal.walisonl-ferreira.workers.dev`, o mesmo host em que a verificação CORS e a rota `/pesquisar` foram executadas imediatamente antes.
- A rota `/pesquisar` respondeu 405 ao GET, o comportamento esperado para o Worker correto, enquanto a rota de status respondeu 404.
- A publicação e o primeiro smoke ocorreram com intervalo de poucos segundos (deploy concluído em 17:04:13 UTC; falha em 17:04:15 UTC).

Isso afasta erro de base URL, bloqueio de Access e ausência da rota no código do commit implantado. O padrão é consistente com propagação eventual de versões do Worker entre edges: um edge ainda serviu uma versão anterior que não reconhecia a rota nova. A evidência disponível não permite inspecionar o estado interno de propagação da Cloudflare; portanto, a causa é classificada como provável e sustentada pelos sinais, não como telemetria interna confirmada.

## Decisão

- O smoke aplica retry somente ao HTTP 404 da rota read-only `/model-router/status`, por uma janela limitada (10 tentativas, backoff exponencial com teto de 5 segundos).
- O helper HTTP mantém 404 como falha permanente por padrão. A lista de status retryable é opt-in por chamada, evitando mascarar 404 de páginas, rotas de negócio ou recursos ausentes.
- HTTP 401/403, 5xx, falhas de rede e respostas 200 com protocolo/política incompatíveis continuam sendo falhas. O smoke não aceita status parcial nem converte 404 persistente em sucesso.
- Se o 404 persistir, o smoke falha após a janela e registra tentativas, status, content-type, servidor, CF-Ray e trecho limitado do corpo para distinguir resposta do handler antigo de erro da plataforma.
- O retry envia GET sem corpo, sem credenciais e sem cache; não altera flags, provedor, orçamento, D1 ou qualquer dado de produção.

## Critérios de aceite

1. 404 transitório seguido de 200 é aceito após retry.
2. 404 persistente continua falhando depois do limite.
3. 403 não é repetido e permanece falha imediata.
4. O restante dos smokes mantém a política padrão, sem retry de 404.
5. Uma execução manual posterior deve confirmar HTTP 200 e a política fail-closed no status real do Worker. **Atendido em 2026-12-27 pela execução #100 (run `52144942317`).**

## Evidências pós-merge e produção

- A correção foi integrada à `main` pela PR #460 (merge commit `5c99e25bd66f6ff4eb2dfb61832e463fe789ce78`).
- A execução manual #100 (run `52144942317`) publicou a versão Cloudflare `096f5cad-84b1-4027-991e-4718cca29f4d` no Worker `wlf-assistente-fiscal.walisonl-ferreira.workers.dev`.
- O smoke administrativo concluiu com sucesso e validou `/model-router/status` com HTTP 200, protocolo `WLF-ROUTER/1.0`, Router desabilitado, teto de custo zero, nenhum provedor autorizado/configurado e inferência pública/fallback Groq desabilitados.
- O smoke não emitiu o aviso `[Worker propagation]`, portanto não observou HTTP 404 transitório durante essa execução. O helper não expõe a contagem de tentativas no caminho de sucesso; não se afirma um número exato de tentativas.
- O monitoramento público #400 (run `52145081332`) também concluiu com sucesso. As verificações opcionais de Radar Tributário e API CNAE do IBGE foram `skipped` nessa execução e não fazem parte da confirmação do Model Router.
- A hipótese de propagação eventual da Cloudflare permanece classificada como provável, não como telemetria interna confirmada. A correção torna o smoke tolerante apenas à janela transitória especificada; 404 persistente continua sendo falha.
