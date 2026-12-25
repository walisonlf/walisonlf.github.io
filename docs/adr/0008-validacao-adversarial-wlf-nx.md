# ADR 0008 — Validação adversarial das fronteiras WLF-NX

- **Status:** Proposta implementada em branch; passa a valer após merge e CI aprovada.
- **Data:** 2026-12-25
- **Escopo:** lookups de ações/risco, contrato de entrada do planejador e testes adversariais determinísticos.

## Contexto

A política e as rotas WLF-NX são tabelas congeladas em objetos JavaScript comuns. A leitura direta por chave pode alcançar propriedades herdadas como `constructor`, `toString` e `__proto__`. Em paralelo, o avaliador de risco precisa aceitar somente os quatro valores definidos pelo contrato (`R0` a `R3`).

A validação do envelope já rejeita riscos fora do enum, e o planejador também valida o envelope antes de retornar um plano. Portanto, a constatação não demonstra uma execução externa indevida no fluxo atual. Ainda assim, a função isolada de decisão podia classificar certos valores herdados de modo incorreto, contrariando o contrato fail-closed e criando risco para consumidores futuros.

## Decisão

1. Consultar políticas e rotas somente quando a chave existir como propriedade própria da tabela.
2. Consultar níveis de risco somente quando forem strings que correspondam a propriedades próprias de `RISK_SCORE`.
3. Diferenciar risco omitido (usar o mínimo definido pela política) de risco fornecido como `null`, objeto ou outro tipo inválido (bloquear).
4. Preservar o envelope estrito: instruções, campos de aprovação, destino, execução e autoridade não podem ser adicionados à entrada do planejador.
5. Continuar tratando `payloadRef` como referência opaca `wlf://`, nunca como campo para texto livre ou prompt.
6. Manter evidências tipadas e sem campos extras. Uma referência HTTPS é metadado de evidência; esta camada não a busca nem interpreta seu conteúdo.
7. Acrescentar uma suíte adversarial executada pela CI para nomes herdados, riscos não textuais, tentativa de falsificar aprovação, instruções em campos de payload/evidência e elevação de risco.

## Limites explícitos

- A suíte avalia políticas determinísticas e validação de envelopes. Ela **não** executa testes de prompt injection contra um LLM, porque o Neuralese não tem um modelo generativo nem executor de agentes conectado nesta fase.
- Passar os testes não comprova resistência de um futuro modelo a instruções maliciosas presentes em páginas, documentos ou ferramentas. Quando existir um adaptador de conteúdo externo ou modelo, deverá haver um conjunto separado de testes de red team para o respectivo limite de confiança.
- A mudança não adiciona inferência, dependências, APIs, armazenamento, permissões, agentes em execução ou efeitos externos.

## Segurança, custo e implantação

- Sem provedores pagos, créditos, chamadas externas, segredos, D1 remoto, Access, DNS ou alteração do Worker fiscal.
- A alteração é limitada ao código versionado e aos testes executados pela CI.
- O Worker administrativo e o executor permanecem desligados/não publicados; nenhuma ação externa passa a ser automática.

## Validação e reversão

- A CI deve executar a suíte de testes atual, incluindo `tests/wlf-ai-os-red-team.test.ts`, e as verificações canônicas do repositório.
- O teste deve demonstrar bloqueio explícito e `executionStarted: false` para entradas adversariais.
- Reversão: reverter os commits desta alteração. Não há infraestrutura remota para remover.

## Referências

- [Arquitetura WLF-NX](../wlf-ai-os-neuralese.md)
- [ADR 0007 — Diagnóstico de governança dos agentes](0007-diagnostico-governanca-agentes.md)
