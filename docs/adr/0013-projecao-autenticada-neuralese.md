# ADR 0013 — Projeção autenticada de tarefas Neuralese no painel privado

- **Status:** Proposta implementada em branch; depende de CI aprovada e merge.
- **Data:** 2026-12-25
- **Escopo:** endpoint GET autenticado e interface administrativa de consulta read-only.

## Contexto

O runtime Neuralese já reconstrói estados de tarefas a partir do histórico WLF-AUDIT em D1. O painel privado ainda não apresentava essa projeção. A próxima capacidade útil é tornar a leitura visível sem introduzir comandos de aprovação, execução ou mutação.

## Decisão

Adicionar `GET /api/neuralese/tasks` ao Worker administrativo existente. A rota só é alcançada depois da validação do principal proprietário pelo Cloudflare Access, pois a autenticação ocorre antes de qualquer tratamento de rota. A rota lê `env.DB` por `inspectD1NeuraleseRuntime`, que usa somente consultas SELECT e valida a cadeia auditável antes de produzir qualquer snapshot.

A interface administrativa mostra identificador abreviado, estado, aprovação, estado de execução observado, último evento e quantidade de eventos. A renderização usa `createElement`, `textContent` e `replaceChildren`; payloads, referências de evidência e dados de clientes não são enviados ao browser.

## Falha fechada

- Sem `env.DB`, a rota responde HTTP 503 com `d1_binding_not_configured`, sem inventar tarefa vazia ou estado operacional.
- Histórico ausente, incompleto ou acima do limite permanece indisponível; hash ou transições inválidas não expõem estados parciais.
- Respostas são `private, no-store`; somente GET/HEAD são aceitos pelo Worker.
- Os campos `readOnly: true` e `executionStarted: false` acompanham as respostas.

## Limites operacionais

- Não adicionar binding D1 ao `wrangler.wlf-ai-os.toml`, secrets, hostname, route, `workers_dev`, política Access ou qualquer configuração remota.
- Não publicar nem fazer deploy do Worker administrativo por esta decisão.
- O D1 local continua sendo o único runtime de integração testado. A rota ficará indisponível até que um operador configure e autorize separadamente o D1 remoto e a proteção Access em nível de Worker.
- A visão não cria, aprova, edita, executa nem remove tarefas.

## Validação

Os testes verificam que Access é validado antes de tocar no binding, que a ausência do D1 gera 503 sem dados presumidos, que uma cadeia válida produz somente os campos mínimos e que as consultas são exclusivamente SELECT. Os testes da interface verificam a renderização segura e a ausência de armazenamento local ou ações do browser.

## Consequências

O painel terá uma seção de acompanhamento de tarefas preparada para o futuro binding privado, sem transformar a integração local em integração de produção e sem ativar capacidades de execução.

