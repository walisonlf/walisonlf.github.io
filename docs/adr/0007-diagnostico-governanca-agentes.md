# ADR 0007 — Diagnóstico de governança dos agentes sem execução

- **Status:** Aceito (efetivo a partir do merge do PR #321). A aceitação não produz efeito antes da incorporação à `main`.
- **Data:** 2026-12-25
- **Escopo:** validação determinística e somente leitura do catálogo lógico, permissões declaradas e roteamento WLF-NX.

## Contexto

O protocolo aceita IDs de agentes e o ator humano `owner`, enquanto o catálogo contém nove agentes lógicos. A distinção precisa ser explícita para que o proprietário nunca seja interpretado como um agente. Também é necessário verificar se as ações possuem políticas e rotas correspondentes e se decisões de alto risco permanecem sob aprovação humana.

## Alternativas

### A. Manter apenas as verificações pontuais atuais
- **Vantagens:** nenhuma lógica adicional.
- **Desvantagens:** invariantes de catálogo, separação de identidade e cobertura de rotas ficam espalhadas por testes e endpoints.

### B. Criar executor de agentes e observar o estado por execução
- **Vantagens:** poderia apresentar estado dinâmico quando houver infraestrutura e processos reais.
- **Desvantagens:** exigiria executor, persistência, permissões, monitoramento, custo e controles operacionais ainda inexistentes. É prematuro e permanece excluído.

### C. Diagnóstico puro do contrato estático — escolhida
- **Vantagens:** centraliza invariantes e falhas determinísticas, sem I/O, infraestrutura ou efeitos colaterais.
- **Desvantagens:** não detecta desvios de runtime, não observa processos e depende do código de política/roteamento disponível no instante da verificação.

## Decisão

1. Definir `LOGICAL_AGENT_IDS` com os nove agentes e `HUMAN_ACTOR_IDS` com o proprietário; manter `AGENT_IDS` como união compatível para validação de envelopes e atores.
2. Criar `inspectAgentGovernance()`, função pura que confere catálogo, duplicidade, ausências, campos essenciais e negação explícita de aprovação.
3. Validar cobertura 1:1 entre políticas e rotas, destinos lógicos conhecidos e exceção explícita para o ator humano `owner`.
4. Exigir aprovação humana e `automatic: false` para rotas destinadas ao proprietário e para ações R2/R3.
5. Expor o resumo somente pelo endpoint já autenticado `GET /api/agents`, sem nova rota mutável ou integração.
6. Apresentar o resultado no painel privado com renderização segura via `textContent`. Falhas devem ser desconhecidas ou alertas, nunca convertidas em estado íntegro.
7. Declarar `executionState: not_observed`; o diagnóstico não representa telemetria de processos, não ativa agentes e não executa tarefas.

## Consequências

### Positivas
- A identidade humana é separada do conjunto de agentes lógicos sem alterar a aceitação existente de envelopes.
- Permissões de aprovação e cobertura do roteamento passam a ter uma verificação única e determinística.
- Inconsistências são detectadas antes de qualquer proposta de autonomia adicional.
- Não são adicionados dependências, serviços ou custos.

### Negativas e limitações
- O resultado reflete contratos estáticos e não observa configurações efetivas de runtime ou processos.
- Mudanças futuras de agente, política ou rota precisam atualizar as invariantes e testes.
- Um resultado íntegro não autoriza execução e não comprova a segurança de integrações externas.

## Segurança e privacidade

- Entrada e saída são limitadas a metadados do catálogo e códigos de erro.
- Sem dados de cliente, documentos fiscais, payloads, credenciais, segredos ou chamadas externas.
- Somente leitura; nenhuma alteração em D1, filas, permissões, DNS, Access ou Workers remotos.
- O endpoint continua subordinado à autenticação Access e identidade do proprietário no servidor.

## Validação e reversão

- Testes cobrem catálogo íntegro, ID duplicado/ausente, ator humano indevidamente registrado, permissão de aprovação, rota ausente/orfã, destino desconhecido, política R2/R3 inadequada, política inválida e ausência de mutação.
- CI deve executar `npm run test`, `npm run verify`, smokes WLF AI OS e build determinístico da interface.
- Reversão: reverter os commits desta PR; não há infraestrutura para remover.

## Referências
- [ADR 0004 — Observabilidade read-only](0004-observabilidade-read-only.md)
- [ADR 0005 — Integridade da auditoria](0005-integridade-auditoria-read-only.md)
- [ADR 0006 — Leitura local da auditoria D1](0006-leitura-local-auditoria-d1.md)
- [Arquitetura WLF-NX](../wlf-ai-os-neuralese.md)
