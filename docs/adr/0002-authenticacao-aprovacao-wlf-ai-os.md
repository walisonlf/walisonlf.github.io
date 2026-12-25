# ADR 0002 — Identidade do proprietário e aprovação WLF-NX

- **Status:** proposta técnica implementada como contrato isolado; integração e ativação ainda não autorizadas.
- **Data:** 2026-12-24
- **Escopo:** autenticação do painel privado e autorização de decisões de aprovação.

## Decisão proposta

Usar Cloudflare Access como primeira barreira de identidade do painel administrativo, condicionado à confirmação da conta e configuração disponíveis. A página oficial de preços apresenta Zero Trust Free por US$ 0 para equipes de até 50 usuários. Isso é suficiente para um piloto interno de baixo volume, sem contratar serviço pago. Fonte: https://www.cloudflare.com/plans/.

Proteger apenas o hostname ou caminho administrativo, sem colocar o endpoint público do Radar/assistente atrás de login. A documentação dos Workers permite aplicações Access por hostname ou caminho específico. Fonte: https://developers.cloudflare.com/workers/configuration/cloudflare-access/.

## Fluxo de confiança

1. Cloudflare Access autentica a sessão antes de encaminhar a chamada ao Worker.
2. O handler do Worker recebe o contexto ctx.access diretamente.
3. resolveOwnerPrincipal consulta ctx.access.getIdentity() e compara o e-mail com WLF_OWNER_EMAIL, definido na configuração do servidor.
4. Ausência de Access, identidade inválida, erro de consulta ou divergência de e-mail resulta em bloqueio.
5. O módulo devolve somente o papel owner; não inclui e-mail em mensagens WLF-NX nem na trilha de auditoria.
6. O browser nunca envia approvedBy, actor ou um papel como prova de identidade.

A documentação Cloudflare informa que ctx.access fica indefinido quando Access não autenticou a chamada, e que a identidade é obtida por ctx.access.getIdentity(). Ela também alerta que o contexto não é propagado automaticamente por Service Bindings e que Workers com Static Assets têm limitações específicas. Portanto, o endpoint administrativo deve ser chamado diretamente no Worker protegido, ou reautenticado na fronteira de serviço; não se deve presumir propagação de identidade. Fonte: https://developers.cloudflare.com/workers/configuration/cloudflare-access/.

## Contrato de aprovação

- Somente o e-mail configurado para o proprietário pode aprovar ou rejeitar tarefas.
- Agentes e automações não têm capacidade de aprovação.
- Apenas tarefas válidas, não expiradas, R2/R3, com política de aprovação e estado WAITING_APPROVAL/pending podem receber decisão.
- Aprovar move a tarefa para READY/approved; rejeitar move para BLOCKED/rejected.
- Toda decisão válida produz intenção de evento APPROVAL.GRANTED ou APPROVAL.REJECTED, com ator owner e código de motivo fixo.
- Aprovação não executa tarefa. A saída mantém executionStarted: false; o executor futuro deverá revalidar risco, evidências, expiração, política e aprovação imediatamente antes de qualquer efeito externo.
- Persistência futura deve aplicar compare-and-set (WHERE state = 'WAITING_APPROVAL' AND approval_status = 'pending') e gravar atualização, decisão e evento de auditoria na mesma transação. Uma segunda decisão concorrente não pode sobrescrever a primeira.
- Falhas de autenticação/autorização devem ser negadas por padrão.

## O que este incremento faz e não faz

O código wlf-ai-os/auth.mjs lê uma identidade fornecida pelo runtime Access e aplica a allowlist de um único proprietário. wlf-ai-os/approval.mjs apenas prepara uma transição determinística e os metadados de auditoria.

Este incremento não configura Zero Trust, não cria a aplicação Access, não define domínio/caminho, não grava no D1, não cria sessão própria, não expõe endpoint, não armazena documentos e não executa tarefa. A conta Cloudflare e as configurações reais ainda precisam ser verificadas antes da integração.

## Testes exigidos antes de ativar

- Ausência de ctx.access, falha em getIdentity, e-mail diferente e configuração ausente.
- Tentativa de forjar approvedBy, actor ou campos adicionais no corpo.
- Tarefa expirada, já decidida, em estado diferente, risco inválido ou ação sem política de aprovação.
- Duas decisões concorrentes para a mesma tarefa, com somente uma transição vencedora.
- Atualização da tarefa, registro da decisão e evento de auditoria na mesma transação.
- Chamadas diretas não autenticadas, chamadas via Service Binding e rota pública do Radar.
- Verificação de que nenhuma chamada de aprovação dispara executor, mensagem externa, publicação, pagamento ou deploy.

## Referências oficiais

- Cloudflare Access para Workers: https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- Validação de identidade/JWT do Access: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- Planos e limites do Zero Trust: https://www.cloudflare.com/plans/
