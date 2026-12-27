# ADR 0041 — Adaptador Cloudflare Workers AI com orçamento Free

- **Status:** Implementação isolada proposta; ativação bloqueada por padrão.
- **Data:** 2026-12-27

## Decisão

Implementar Cloudflare Workers AI como adaptador do contrato universal WLF-MODEL/1.0 definido no ADR 0040. O adaptador usa o binding nativo env.AI, sem SDK adicional, API key, URL externa ou fallback comercial. O modelo fixado nesta fase é @cf/google/gemma-4-26b-a4b-it.

## Portões obrigatórios

A inferência só pode ocorrer quando todos forem verdadeiros:
- WLF_AI_OS_MODEL_ROUTER_ENABLED=true;
- WLF_AI_OS_WORKERS_AI_PROVIDER_AUTHORIZED=true;
- WLF_AI_OS_MODEL_PROVIDER_ENABLED=true;
- WLF_AI_OS_MODEL_KILL_SWITCH=false (ausente ou qualquer outro valor mantém o kill switch ligado);
- WLF_AI_OS_WORKERS_AI_FREE_PLAN_CONFIRMED=true, confirmação explícita do proprietário após conferir o plano Free da conta;
- binding AI disponível;
- D1 do Preview conectado e auditado, com a migration de orçamento aplicada.

O orçamento interno reserva atomicamente no máximo 8.000 Neurons por dia UTC, deixando margem de 2.000 Neurons frente à franquia pública de 10.000 Neurons/dia do Workers Free. A reserva usa estimativa conservadora (4 tokens por unidade UTF-16 de entrada e o máximo de saída permitido), nunca libera reserva após falha e falha fechada quando o D1 ou a operação de orçamento não está disponível. O limite da plataforma Cloudflare continua sendo a última barreira.

## Privacidade e execução

- A rota manual de diagnóstico chama o Model Router WLF-ROUTER/1.0 e recebe apenas o ID de um agente cadastrado; o prompt didático é fixo no servidor. O adaptador não invoca o contrato diretamente nem contorna a allowlist, a seleção de capacidades ou o budgetStore.
- Nenhum texto enviado pelo proprietário, documento, CPF/CNPJ, XML, SPED, EFD, credencial ou dado fiscal é aceito nessa rota.
- A tabela diária guarda somente dia UTC, Neurons reservados, quantidade de inferências concluídas e metadados não sensíveis do último agente/modelo; nunca guarda prompt ou resposta.
- A resposta do modelo é devolvida apenas à sessão autenticada que iniciou o diagnóstico.
- Inferência não concede permissão de ferramenta, execução de tarefa, aprovação ou efeito externo.
- O contrato universal atual não oferece function calling; uso de ferramentas é reportado como não instrumentado/não observado, nunca inferido de raciocínio ou ciclos internos.
- Tarefa efetivamente executada só é contada a partir de eventos de execução validados no ledger D1 de tarefas.

## Operação

As flags são versionadas como OFF no Preview. Nenhuma inferência é executada por cron ou automaticamente. O Worker público do Assistente Fiscal não é alterado. Ativação real exige confirmação do plano Free na conta Cloudflare e implantação autenticada do Worker Preview.
