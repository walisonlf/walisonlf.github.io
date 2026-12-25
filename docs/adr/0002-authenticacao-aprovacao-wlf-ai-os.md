# ADR 0002 — Identidade do proprietário e aprovação WLF-NX

- **Status:** contrato, adaptador D1 e integração local real validados no CI; Access real, D1 remoto e ativação em produção não autorizados.
- **Data:** 2026-12-25
- **Escopo:** autenticação do painel privado e autorização de decisões de aprovação.

## Decisão proposta

Usar Cloudflare Access como primeira barreira de identidade do painel administrativo, condicionado à confirmação da conta e configuração disponíveis. A página oficial de preços apresenta Zero Trust Free por US$ 0 para equipes de até 50 usuários. Isso é suficiente para um piloto interno de baixo volume, sem contratar serviço pago. Fonte: https://www.cloudflare.com/plans/.

Proteger apenas o hostname ou caminho administrativo, sem colocar o endpoint público do Radar/assistente atrás de login. A documentação dos Workers permite aplicações Access por hostname ou caminho específico. Fonte: https://developers.cloudflare.com/workers/configuration/cloudflare-access/.

Para o preview WLF, a opção preferida é proteger **um único Worker**. No painel, selecionar Workers & Pages → `wlf-ai-os-admin-preview` → Access → Protect this Worker behind Access → **All traffic**. A documentação atual define `All traffic` como produção e preview desse Worker; a opção `Previews only` deixa o hostname `workers.dev` de produção fora dessa proteção. Não selecionar o cartão **Protect all Workers** nem criar `all_workers`/`all_preview_workers`, pois isso amplia o alcance para os demais Workers da conta. A política deve permitir somente a identidade individual do proprietário usando o seletor **Emails** em uma regra **Include**. Não usar **Emails ending in**, **Everyone** ou **Login Methods** como regra de inclusão. Fonte: https://developers.cloudflare.com/cloudflare-one/access-controls/policies/. Fonte: https://developers.cloudflare.com/workers/configuration/cloudflare-access/ (seções “Protect one Worker” e “Policy options”).

## Fluxo de confiança

1. Cloudflare Access autentica a sessão antes de encaminhar a chamada ao Worker.
2. O handler do Worker recebe o contexto `ctx.access` diretamente.
3. `resolveOwnerPrincipal` consulta `ctx.access.getIdentity()` e compara o e-mail com `WLF_OWNER_EMAIL`, definido na configuração do servidor.
4. Ausência de Access, identidade inválida, erro de consulta ou divergência de e-mail resulta em bloqueio.
5. O módulo devolve somente o papel `owner`; o e-mail não é propagado para mensagens WLF-NX nem para a trilha de auditoria.
6. O endpoint administrativo deve ser chamado diretamente no Worker protegido, ou reautenticado na fronteira de serviço; não se deve presumir propagação de identidade por Service Bindings.

## Contrato de aprovação persistente

- O browser envia somente `taskId` e decisão (`approve` ou `reject`). Não escolhe ator, aprovador, papel ou risco.
- A identidade é validada antes da consulta de metadados da tarefa.
- Só tarefas pendentes e não expiradas, R2/R3, com ação conhecida e política válida podem transicionar. A aprovação humana é exigida quando a política-base da ação exige aprovação ou quando o risco declarado é elevado para R2/R3, mesmo que a ação seja normalmente automática.
- Antes de planejar a transição, o adaptador lê `json_array_length(evidence_json)` diretamente do D1 e compara a quantidade persistida com `evidenceMinimum` da política. Registros com JSON inválido, contagem fora do intervalo ou evidência insuficiente falham fechados; o browser não fornece nem escolhe essa contagem.
- `wlf_ai_approvals.task_id` é UNIQUE: existe no máximo uma decisão por tarefa.
- A decisão, o compare-and-set do estado e o evento de auditoria são gravados em um único D1 batch.
- O INSERT de auditoria exige a existência da decisão correspondente e a tarefa no estado final esperado; qualquer conflito de hash aborta o batch inteiro.
- Depois do batch, o adaptador relê tarefa, aprovação e evento de auditoria usando os identificadores exatos e só retorna sucesso quando os três registros persistidos coincidem com a transição planejada. Assim, não depende apenas de meta.changes do runtime.
- A integração foi exercitada no runtime D1 local real com aprovação, rejeição, concorrência e verificação criptográfica da cadeia; isso não equivale a provisionamento ou validação de D1 remoto.
- O estado e a decisão são imutáveis no registro de aprovações; correções futuras devem ser novos eventos compensatórios.
- Aprovar não executa. O resultado mantém `executionStarted:false`; executor futuro deverá revalidar política, risco, evidências, expiração e aprovação imediatamente antes de qualquer efeito externo.

## Implementação

- `wlf-ai-os/auth.mjs`: valida identidade runtime do Access.
- `wlf-ai-os/approval.mjs`: valida transição autorizada e produz evento de auditoria.
- `wlf-ai-os/d1-approval-storage.mjs`: aplica transação D1 com retry limitado para cabeça de auditoria concorrente.
- `tests/wlf-ai-os-approval.test.ts` e `tests/wlf-ai-os-approval-d1.test.ts`: cobrem contagem de evidências inválida/insuficiente, inclusive uma tarefa persistida sem evidências.
- `migrations/0002_wlf_ai_os_approvals.sql`: tabela de decisão única e triggers append-only.
- `tests/wlf-ai-os-approval-d1.test.ts`: cobre autorização negativa, aprovação/rejeição, dupla decisão concorrente, auditoria e rollback.

## O que não foi ativado

Este incremento não configura Zero Trust, não cria aplicação Access, não define domínio/caminho, não provisiona D1, não adiciona binding ao Worker, não cria endpoint, não cria sessão própria, não armazena documentos e não executa tarefas. A configuração real da conta precisa ser verificada antes da integração. A primeira publicação planejada é apenas o Worker de preview em `workers.dev`, que deve permanecer com o secret `WLF_OWNER_EMAIL` ausente até o Access do próprio Worker estar aplicado. Como `workers.dev` fica publicamente acessível quando habilitado, o handler permanece fail-closed (401) e o endereço não deve ser compartilhado antes da proteção externa.

## Testes exigidos antes de ativar

- Ausência de `ctx.access`, falha em `getIdentity`, e-mail diferente e configuração ausente.
- Tentativa de forjar `approvedBy`, `actor` ou campos adicionais no corpo.
- Tarefa expirada, já decidida, em estado diferente, risco inválido ou ação sem política.
- Ação normalmente automática com risco elevado R2/R3: deve permanecer pendente de aprovação e aceitar decisão do proprietário; a política-base não pode bloquear essa decisão apenas por ter `requiresApproval=false`.
- Contagem de evidências persistidas abaixo do mínimo da política, fora do intervalo permitido ou JSON inválido.
- Duas decisões concorrentes para a mesma tarefa, com somente uma transição vencedora.
- Atualização da tarefa, decisão e evento de auditoria na mesma transação.
- Falhas de banco e de integridade da auditoria, com rollback completo.
- Chamadas diretas não autenticadas, chamadas via Service Binding e preservação da rota pública do Radar.
- Confirmação de que nenhuma aprovação dispara executor, mensagem externa, publicação, pagamento ou deploy.

## Referências oficiais

- Cloudflare Access para Workers: https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- Validação de identidade/JWT do Access: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- Planos e limites do Zero Trust: https://www.cloudflare.com/plans/
