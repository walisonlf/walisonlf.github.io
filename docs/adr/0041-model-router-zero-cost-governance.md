# ADR 0041 — Model Router com política fail-closed e custo zero

- **Status:** Implementado no código; deploy do Worker depende do workflow manual e da verificação pós-publicação.
- **Data:** 2026-12-27

## Contexto

O contrato WLF-MODEL/1.0 define a fronteira universal de inferência, mas não seleciona fornecedores nem aplica autorização, orçamento, quotas, fallback ou observabilidade. A configuração anterior do Worker público mantinha AI_ENABLED=true, portanto o binding Cloudflare Workers AI podia executar inferência mediante consentimento individual.

## Decisão

Implementar WLF-ROUTER/1.0 em wlf-ai-os/model-router.mjs, sobre o contrato universal existente.

- Seleção determinística por capacidade requerida, autorização explícita, habilitação explícita, qualidade, confiabilidade, limites de entrada/saída e quota diária.
- Custo máximo do roteador é fixado em zero. Um adaptador só é elegível com custo unitário conhecido igual a zero e verificação explícita de franquia gratuita (freeTierVerified=true).
- Provedores precisam constar na allowlist de IDs autorizados. Toda chamada também exige um budgetStore com reserva atômica de quota; sem essa dependência o roteador falha fechado. Nenhum budgetStore nem provider é registrado no runtime desta entrega.
- Falha ou ausência de provedores retorna fallback honesto para fontes públicas locais; não cria texto sintético nem simula resposta.
- Fallback entre provedores ocorre apenas entre adaptadores explicitamente autorizados e verificados como gratuitos.
- O orçamento diário do roteador é uma defesa adicional em memória; antes de ativar qualquer provider, o host deverá fornecer um budgetStore atômico e durável para coordenar quotas entre isolates. Métricas são contadores agregados em memória; não armazenam prompt, resposta, request ID, PII, segredo ou ID de provedor.
- O Worker publica endpoint read-only /model-router/status, que informa as flags efetivas de inferência e os contadores sem expor segredo.
- AI_ENABLED=false e GROQ_ENABLED=false; a rota pública de inferência permanece desligada. O roteador no Worker é criado com allowlist e catálogo vazios e bloqueia a inferência mesmo se apenas a flag antiga AI_ENABLED for alterada.

## Limites e não objetivos

Não foi adicionado adaptador real Cloudflare, Groq, OpenAI, Anthropic ou outro fornecedor. Não há chamadas de inferência, discovery de provedor, credencial, secret, persistência de métricas, fila, retry automático, cobrança, dependência nova ou dado de teste em produção. O Worker mantém binding legado declarado, mas sem chamada; o estado operacional é reportado pelo endpoint de status.

## Validação

- Testes locais do roteador usam somente adaptadores sintéticos definidos no arquivo de teste.
- Testes do Worker verificam status read-only, bloqueio de inferência, origem e método.
- Smoke público consulta /model-router/status por GET e confirma as flags efetivas após publicação; não chama /responder-ia.
- CI executa npm run verify e dry-run do Worker. O deploy do Worker e do Pages é acompanhado separadamente.
