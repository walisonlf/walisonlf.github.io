# ADR 0011 — Projeção read-only do runtime Neuralese a partir do D1

- **Status:** Implementada em branch; depende de CI aprovada e merge.
- **Data:** 2026-12-25
- **Escopo:** composição do leitor D1 de auditoria com o interpretador determinístico Neuralese.

## Contexto

O runtime Neuralese já reconstrói estados a partir de uma cadeia WLF-AUDIT carregada e validada. O WLF AI OS também possui um leitor D1 limitado a consultas, com leitura consistente da cabeça da cadeia, dos eventos ordenados e da contagem total. Faltava uma composição reutilizável entre essas duas camadas.

## Decisão

Adicionar `inspectD1NeuraleseRuntime(db, options)`, que:

1. obtém cabeça, eventos e contagem em um único lote D1 somente de leitura;
2. recusa snapshots truncados ou incompletos;
3. verifica a cadeia SHA-256 e a correspondência da cabeça persistida;
4. interpreta os eventos em estados determinísticos por tarefa;
5. retorna snapshots imutáveis e nenhuma tarefa parcial em caso de erro.

## Limites de segurança

- A camada só executa consultas `SELECT`; não grava, aprova, despacha ou executa tarefas.
- O módulo não autentica usuários e não expõe uma rota HTTP. Deve ser chamado somente por um contexto de servidor que já tenha autenticado o principal.
- Eventos `EXECUTION.*` continuam sendo estados históricos observados; a chamada sempre mantém `executionStarted: false`.
- A integração real com o Worker administrativo permanece bloqueada até a configuração e validação explícitas de Cloudflare Access, identidade do proprietário e binding D1 remoto.
- O smoke de integração usa apenas D1 local efêmero. Nenhum recurso remoto, DNS, segredo, dado de cliente ou serviço pago é alterado.

## Validação

A suíte cobre aprovação/rejeição, integridade da cadeia, transição impossível com hash válido, truncamento, contagem divergente, falha de armazenamento sem vazamento de detalhes e garantia de consultas somente de leitura. O smoke local do Worker valida o fluxo completo de persistência D1 até os snapshots Neuralese.

## Consequências e próxima etapa

O WLF AI OS passa a reconstruir estados a partir de eventos persistidos sem criar uma nova fonte de verdade. A próxima etapa é integrar a projeção ao dashboard administrativo protegido, somente depois de os requisitos de autenticação e configuração de banco remoto serem comprovados separadamente.
