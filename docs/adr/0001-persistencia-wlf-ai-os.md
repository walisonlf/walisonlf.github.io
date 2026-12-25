# ADR 0001 — Persistência privada da WLF AI OS

- **Status:** proposta técnica para validação; nenhuma infraestrutura foi provisionada.
- **Data:** 2026-12-24
- **Decisores:** responsável pela WLF, com revisão técnica assistida.
- **Escopo:** fila de tarefas, aprovações, idempotência e trilha de auditoria da WLF AI OS.

## Contexto

As fases iniciais do WLF-NX usam estruturas em memória. Elas validam o protocolo, mas não sobrevivem a reinícios, não coordenam múltiplas instâncias e não constituem uma fila operacional. A próxima camada precisa de persistência privada, operações transacionais, autenticação no servidor, controle de acesso, recuperação e auditoria.

O site institucional permanece estático e público. A fila administrativa deve ficar atrás de um serviço privado autenticado. Nenhum documento fiscal, dado pessoal ou arquivo de cliente deve ser armazenado no repositório público, em Issues, Actions artifacts ou logs públicos.

## Opções avaliadas

### A. Cloudflare D1 + Worker (candidato recomendado)

A documentação oficial consultada informa, para Workers Free, até 5 milhões de linhas lidas por dia, 100 mil linhas escritas por dia, 5 GB de armazenamento total por conta e até 10 bancos por conta. O limite de tamanho por banco no plano Free é 500 MB. O D1 oferece SQL e transações, úteis para reservar chaves de idempotência e mudar estados da fila de forma atômica.

**Vantagens**
- Alinha-se à infraestrutura Cloudflare já existente no projeto.
- Não exige introduzir outro fornecedor para o primeiro backend privado.
- Modelo relacional facilita estados, índices, unicidade e transações.
- Cotas gratuitas documentadas são compatíveis com um piloto de baixo volume, sujeito a monitoramento.

**Riscos e condições**
- Cotas são limites operacionais, não garantia de disponibilidade; exceder limites gratuitos pode interromper consultas até a renovação.
- D1 não fornece, por si só, autenticação administrativa nem autorização de negócio.
- Antes de armazenar qualquer dado de cliente, validar região/transferência internacional, contrato, retenção, backups/exportação e política de privacidade.
- O Worker deverá autenticar cada chamada no servidor, aplicar autorização por ação e registrar auditoria sem conteúdo sensível.
- Nunca expor credenciais administrativas ou bindings privilegiados ao navegador.

### B. Cloudflare Durable Objects com SQLite

A documentação oficial informa disponibilidade no Workers Free com SQLite, incluindo cotas gratuitas diárias de requisições e linhas lidas/escritas. O modelo de objeto único e execução serializada pode ser útil para coordenação de uma fila ou limitador.

**Vantagens**
- Bom encaixe para coordenação stateful e concorrência localizada.
- Já existe uso de Durable Object no Worker para rate limiting.

**Limitações**
- Não substitui autenticação nem autorização.
- Para consultas relacionais, relatórios e administração de múltiplas filas, D1 tende a ser mais simples.
- Adicionar DO como segunda camada de estado desde o início aumentaria a complexidade operacional.

**Conclusão:** manter Durable Objects para coordenação especializada quando necessário; não adicioná-los como requisito inicial da fila.

### C. Supabase Free

A documentação oficial consultada informa 500 MB de banco, 1 GB de Storage, 50 mil usuários ativos mensais incluídos e limite de dois projetos Free ativos. Projetos com baixa atividade podem ser pausados após uma semana. Backups automáticos não estão incluídos no plano Free.

**Vantagens**
- PostgreSQL, Auth e Storage integrados.
- Bom caminho alternativo caso a WLF precise de recursos específicos do ecossistema Supabase.

**Limitações**
- Pausa por inatividade e ausência de backup automático exigem plano operacional de exportação e recuperação.
- Introduz outro fornecedor e uma nova superfície de configuração.
- RLS e políticas precisam ser projetadas corretamente; autenticação isolada não equivale a autorização por recurso.

**Conclusão:** manter como alternativa, não como primeira escolha enquanto o Worker Cloudflare já existente atender ao caso.

## Decisão proposta

Adotar **Cloudflare D1 como primeiro candidato para a fila privada**, acessado exclusivamente pelo Worker, condicionado à inspeção da conta real, confirmação de plano Free, cotas disponíveis, região, política de dados e possibilidade de exportação/backup.

A decisão não autoriza criar banco, alterar bindings, configurar variáveis, criar credenciais, publicar Worker ou ativar qualquer integração em produção. A escolha só será efetivada após validação explícita desses pré-requisitos.


### Consideração de localização de dados D1

A revisão da documentação oficial de localização (atualizada em 8 de dezembro de 2026) identificou que D1 não oferece hint `sam` para América do Sul. As jurisdições documentadas são apenas `eu`, `fedramp` e `us`; não há jurisdição Brasil. O hint também não garante a localização exata, e a região escolhida pode ser a alternativa suportada mais próxima. Portanto, D1 **não deve ser considerado residência de dados no Brasil**. Para o protótipo, limitar o uso a metadados operacionais não sensíveis, sem documentos de cliente, CPF/CNPJ, XML, SPED ou dados pessoais. A decisão sobre qualquer dado pessoal depende de avaliação jurídica/privacidade e confirmação dos termos aplicáveis. Fonte: https://developers.cloudflare.com/d1/configuration/data-location/.

### Semântica transacional D1

A API do Worker usa `db.batch([...])` para executar statements em ordem dentro de uma transação SQLite; qualquer falha desfaz todas as alterações. O Worker binding não aceita controle manual `BEGIN/COMMIT/ROLLBACK`. Para a cadeia de auditoria, a proposta deve usar trigger SQLite que valide o `previous_hash` contra a cabeça atual e avance a cabeça na mesma transação. Em caso de conflito concorrente, a transação inteira falha e pode ser reintentada após reler a cabeça. Fonte: https://developers.cloudflare.com/d1/worker-api/d1-database/.

## Modelo mínimo de dados (proposta)

- `tasks`: ID UUID, tipo de ação allowlisted, agente responsável, risco, estado, chave de idempotência única, referência privada ao payload, timestamps e prazo de expiração.
- `approvals`: ID, task ID, decisão, identidade autenticada do aprovador obtida no servidor, timestamp e código de motivo.
- `audit_events`: ID, task ID, evento allowlisted, ator, decisão, código de motivo, timestamp, hash anterior e hash do registro.
- `schema_migrations`: versão e timestamp da migração.

Não guardar payload fiscal, CPF/CNPJ, XML, SPED, senha, token ou documento de cliente nessas tabelas. Os campos de referência devem apontar para armazenamento privado futuro, com autorização independente.

## Invariantes obrigatórios

1. Chave de idempotência tem restrição UNIQUE no banco; reservar tarefa e registrar estado inicial na mesma transação.
2. Estados permitidos são transições explícitas; nenhuma atualização livre de estado pelo navegador.
3. Aprovação exige sessão autenticada e autorização server-side do proprietário; o cliente não escolhe o próprio papel nem envia `approvedBy=owner` como prova.
4. Agentes podem propor, classificar e bloquear; não podem aprovar.
5. Ações R2/R3 não executam sem aprovação individual, válida, vinculada à tarefa e não expirada.
6. A execução futura deve revalidar política, risco, expiração, aprovação e idempotência imediatamente antes do efeito externo.
7. Eventos de auditoria são append-only para a aplicação; correções geram novos eventos, nunca edição retroativa.
8. Falha de autenticação, autorização, auditoria ou banco resulta em fail-closed.
9. Conteúdo de cliente nunca aparece em logs, mensagens WLF-NX, erros, métricas ou artefatos de CI.
10. Exportação e restauração devem ser testadas antes de qualquer dado operacional crítico.

## Plano de implementação

1. Validar plano/conta Cloudflare, localização dos dados, limites e fluxo de backup/exportação; nenhuma mudança de produção.
2. Definir autenticação do painel e autorização server-side antes de criar endpoints administrativos.
3. Escrever migrações D1 e testes de concorrência/idempotência em ambiente local ou isolado.
4. Implementar adaptador de armazenamento e transições de estado sem conectar executores externos.
5. Testar autorização negativa, expiração, repetição, concorrência, falha de banco e integridade da auditoria.
6. Só depois de revisão de segurança e aprovação explícita, planejar provisionamento e implantação controlada.

## Fontes oficiais consultadas

- Cloudflare D1 pricing: https://developers.cloudflare.com/d1/platform/pricing/
- Cloudflare D1 limits: https://developers.cloudflare.com/d1/platform/limits/
- Cloudflare Durable Objects pricing: https://developers.cloudflare.com/durable-objects/platform/pricing/
- Supabase pricing: https://supabase.com/pricing
- Supabase backups: https://supabase.com/docs/guides/platform/backups
- Supabase project pausing: https://supabase.com/docs/guides/platform/free-project-pausing

## Estado final desta ADR

Esta ADR registra uma recomendação técnica e suas condições. Não provisiona infraestrutura, não armazena dados, não altera configurações, não cria credenciais e não executa deploy.
