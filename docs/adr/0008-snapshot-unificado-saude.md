# ADR 0008 — Snapshot unificado e fail-closed de saúde do WLF AI OS

- **Status:** Aceito (efetivo a partir do merge do PR #324). A aceitação não produz efeito antes da incorporação à `main`.
- **Data:** 2026-12-25
- **Escopo:** contrato versionado e somente leitura para consolidar observações da requisição atual, declarações de configuração e estados não observados.

## Contexto

O endpoint `GET /api/health` existente informa a casca do Worker e valores declarados de integrações. O catálogo de agentes e o diagnóstico de governança ficam em outro endpoint; a cadeia de auditoria só foi exercitada com D1 local. Sem um contrato que diferencie essas fontes, a interface pode sugerir um nível de saúde mais abrangente do que a evidência disponível.

## Alternativas

### A. Manter os campos declarativos existentes sem envelope
- **Vantagens:** nenhuma alteração.
- **Desvantagens:** continua fácil confundir resposta do Worker, configuração, estado dos agentes e auditoria remota.

### B. Adicionar sondas remotas e monitoramento contínuo
- **Vantagens:** poderia observar disponibilidade de dependências e persistência real.
- **Desvantagens:** exigiria bindings, serviços, políticas, retenção, custo, credenciais e avaliação de privacidade; além disso, mudaria o nível de acesso do Worker. Fora do escopo desta fase.

### C. Compor um snapshot tipado, sem I/O externo — escolhida
- **Vantagens:** sem novos recursos, deixa explícita a evidência e a ausência de observação, com compatibilidade dos campos existentes.
- **Desvantagens:** continua sendo uma fotografia da requisição autenticada e das declarações compiladas; não fornece histórico, uptime ou telemetria real.

## Decisão

1. Criar `inspectSystemHealth()` como função pura, com versão `WLF-HEALTH/1.0`.
2. Preservar os campos atuais de `GET /api/health` para compatibilidade e acrescentar `diagnostics`.
3. Classificar a resposta do Worker apenas como `responding_for_this_request`, limitada à requisição autenticada corrente.
4. Marcar fila, banco, Radar, modelo e ações externas como declarações de configuração; qualquer valor não reconhecido deve ser fail-closed.
5. Marcar auditoria de produção como `not_observed`; o D1 exercitado localmente não pode ser descrito como persistência remota.
6. Marcar execução dos agentes como `not_observed`; o diagnóstico de governança continua sendo análise do catálogo e das políticas estáticas.
7. Não utilizar estado global `healthy`: contrato consistente permanece `partial`; inconsistências ou declarações desconhecidas tornam-no `degraded`.
8. Atualizar o painel privado com os estados separados, usando `textContent` e apresentando desconhecido quando payload ou versão não forem reconhecidos.
9. Não adicionar sondas externas, D1 remoto, persistência, serviço de métricas, agente, executor ou dependência.

## Consequências

### Positivas
- Uma única resposta reúne evidência do Worker, declarações de integração, auditoria e governança.
- A semântica impede que a resposta atual seja interpretada como uptime e que agentes sejam apresentados como processos observados.
- Nenhum estado global `healthy` é emitido sem telemetria real.
- Não há serviços, dependências ou custos adicionais.

### Negativas e limitações
- Não fornece séries temporais, uptime, alertas proativos ou histórico.
- Não valida a conectividade real das integrações declaradas.
- Não consulta a auditoria persistida no D1 remoto, pois esse recurso não foi provisionado.
- Requer atualização dos testes quando novas fontes de observação forem adicionadas.

## Segurança e privacidade

- Endpoint existente continua protegido pela identidade do Cloudflare Access e autorização server-side do proprietário.
- Somente metadados de configuração e códigos de estado; sem payload, dados pessoais/fiscais, documentos, tokens ou segredos.
- Sem chamadas externas, gravação, D1 remoto, execução, publicação ou alteração de permissões.
- Diagnóstico e renderização permanecem somente leitura e fail-closed.

## Validação e reversão

- Testes cobrem snapshot parcial, separação entre observação e declaração, auditoria não observada, governança inválida, entrada malformada, estados desconhecidos e ausência de mutação.
- CI deve executar testes, bundle administrativo, smokes D1/Worker/Access, `npm run verify` e verificação no SHA exato.
- Reversão: reverter os commits desta PR; não há infraestrutura para remover.

## Referências
- [ADR 0004 — Observabilidade read-only](0004-observabilidade-read-only.md)
- [ADR 0005 — Integridade da auditoria](0005-integridade-auditoria-read-only.md)
- [ADR 0007 — Governança dos agentes](0007-diagnostico-governanca-agentes.md)
- [Observabilidade WLF AI OS](../wlf-ai-os-observability.md)
