# ADR 0014 — Interoperabilidade aberta do WLF AI OS

- **Status:** Aceita.
- **Data:** 2026-12-25
- **Escopo:** exposição controlada das capacidades Neuralese para clientes e agentes externos.

## Referência estudada

O repositório público `whassan007/neuralese-agent` usa uma camada enxuta de distribuição: manifesto MCP, configuração de plugin, Agent Skills e instruções para diferentes clientes. O código público é principalmente um adaptador para um serviço hospedado; não é o motor de execução do Neuralese. O padrão aproveitável é separar o contrato de integração do núcleo e documentar como cada cliente se conecta.

## Decisões

### MCP
- Usar o SDK oficial TypeScript v2 e o transporte Streamable HTTP em um endpoint do Worker administrativo.
- Manter o núcleo `NEURALESE/1 → WLF-NX policy → D1 queue → WLF-AUDIT` como fonte de verdade; MCP é somente uma interface de entrada/consulta.
- Publicar um catálogo pequeno de ferramentas com schemas estritos e descrições explícitas.
- Exigir identidade do proprietário via Cloudflare Access e validar host/origin antes de processar o protocolo.
- Separar leitura/validação de submissão. Não expor ferramenta MCP para aprovar tarefas nem executar ações externas. A aprovação permanece em uma interação humana explícita no painel privado.
- Não persistir credenciais MCP em arquivos ou no browser.

### OpenTelemetry
- Adotar o padrão para rastrear causalidade entre chamadas MCP, fila e agentes quando a etapa de observabilidade distribuída for ativada.
- Não enviar dados para SaaS pago. Exportação dependerá de coletor/endpoint escolhido e autorizado.
- A instrumentação sem exportador, ou um trace ID simples de correlação, não será apresentada como telemetria distribuída completa.
- O suporte de instrumentação MCP documentado pelo SDK v2 ainda é experimental; manter desligado até avaliar estabilidade e privacidade dos atributos emitidos.

### LangGraph
- Considerar somente para fluxos longos, com ramificações, checkpoints e retomada após interrupções.
- Não substituir o parser, as políticas WLF-NX, a fila D1, o ledger de idempotência nem a máquina de estados auditada.
- Qualquer integração futura deverá chamar os use cases existentes, preservando a autorização e as transições determinísticas.

### NATS / JetStream
- Adiar até haver necessidade comprovada de consumidores distribuídos ou desacoplamento entre múltiplos serviços.
- D1 continua como fila e registro de auditoria nesta fase. Introduzir JetStream exigirá definir fonte de verdade, ordenação, deduplicação, ACK/reentrega e reconciliação para evitar dois ledgers concorrentes.

### Docker
- Usar quando for necessário um ambiente local reproduzível, coletor OpenTelemetry ou dependências de infraestrutura adicionais.
- Não adicionar Docker ao caminho de execução do Worker Cloudflare enquanto o Wrangler local já cobre os testes necessários.

## Sequência

1. Implementar MCP no Worker privado com leitura, validação e submissão limitada.
2. Testar protocolo, schemas, autenticação, host/origin, falhas e ausência de binding D1.
3. Publicar Skill/manifesto WLF para clientes MCP depois que endpoint e Access estiverem configurados.
4. Adicionar correlação/telemetria OpenTelemetry sem exportação externa por padrão.
5. Reavaliar LangGraph, JetStream e Docker conforme volume e necessidades operacionais reais.

## Consequência

O WLF AI OS mantém independência de framework e de fornecedor. MCP padroniza a fronteira externa; a lógica de negócio, o estado, a política e a auditoria continuam sob controle do núcleo WLF.
