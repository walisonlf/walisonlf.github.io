# ADR 0040 — Memória operacional compartilhada, somente leitura

- **Status:** aceita para implementação incremental.
- **Data:** 2026-12-27.
- **Decisores:** proprietário da WLF, com revisão técnica assistida.
- **Escopo:** recuperação pesquisável do histórico operacional dos ciclos determinísticos dos agentes WLF AI OS.

## Contexto

A inspiração da PingCAP/TiDB é válida para persistência, concorrência e recuperação compartilhada, mas introduzir outro banco, serviço vetorial ou provedor aumentaria custos e complexidade. O WLF AI OS já mantém o ledger append-only `wlf_ai_agent_cycles` no D1 de Preview, com idempotência por agente/slot e hash SHA-256 validado na leitura.

O histórico é persistido e observado, mas ainda não possui uma projeção de memória pesquisável própria. Não há necessidade de duplicar os registros nem criar nova tabela para entregar a primeira capacidade útil.

## Decisão

Criar `wlf-ai-os/agent-memory.mjs` como uma projeção pura, limitada e somente leitura sobre o resultado de `inspectAgentCycleLedger()`. A rota autenticada `GET /api/agent-memory` expõe essa projeção exclusivamente após as verificações já existentes de Cloudflare Access, principal do proprietário, schema D1 e integridade do ledger.

Parâmetros:
- `q`: consulta lexical opcional, até 80 caracteres e no máximo oito termos;
- `agent`: filtro opcional por um dos nove IDs lógicos;
- `limit`: 1 a 50 resultados, padrão 20.

O Worker carrega no máximo os 100 registros de ciclo mais recentes e o módulo retorna apenas campos agregados allowlisted. A pesquisa exige correspondência de todos os termos, ignora diferenças de maiúsculas e acentos, e não interpreta entrada como SQL.

## Limites de segurança e custo

1. Nenhuma migration ou alteração de schema D1.
2. Nenhum banco, índice vetorial, embedding, modelo, API externa, dependência npm, Queue ou serviço adicional.
3. Nenhuma escrita, execução, aprovação, mutação de fila ou efeito externo.
4. A rota fica atrás da autenticação já existente do Cloudflare Access e da identidade do proprietário.
5. A consulta opera somente sobre os últimos 100 registros de ciclo verificados; não declara memória semântica, busca vetorial ou recuperação de documentos.
6. Só são retornados estados, códigos de motivo, timestamps e campos agregados explicitamente allowlisted. Prompts, payloads, segredos, documentos fiscais e dados pessoais não são armazenados nem retornados.
7. Se o D1, schema, ledger ou qualquer registro não puder ser validado, a operação falha fechada.

## Consequências

- A plataforma ganha uma primeira camada de memória operacional compartilhada, consultável e sem duplicar persistência.
- A implementação não torna a memória automaticamente disponível aos agentes durante a execução. Uma futura delegação aos agentes exige extensão explícita de capabilities, revisão de privacidade e testes próprios.
- Busca semântica/embeddings e memória de conteúdo livre permanecem fora do escopo até que exista caso de uso aprovado e alternativa de custo zero comprovada.

## Validação

- Testes unitários cobrem consulta, filtro, limite, normalização de acentos, allowlist de campos e falha fechada.
- CI deve executar `npm run verify`, smokes D1/Worker e auditoria de dependências.
- Nenhuma migration remota ou publicação de Worker é autorizada por este ADR.


## Fronteira de produto

Esta rota é uma ferramenta interna do proprietário para consultar ciclos operacionais verificados. Ela não constitui portal de clientes, não cria contas de clientes e não recebe documentos fiscais ou dados de clientes. Qualquer área multiempresa exigirá identidade individual, isolamento por tenant, política de retenção e armazenamento separado aprovados antes de receber dados reais.
