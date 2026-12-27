# WLF AI OS — metas e governança de aprendizado

**Versão:** 1.0.0  
**Escopo:** metas com fonte rastreável e ciclo de melhoria dos agentes, sem treinamento de modelo ou alteração automática de comportamento.

## Metas

A fonte canônica é `wlf-ai-os/goals-registry.mjs`. Cada registro identifica responsável, agente de apoio, métrica, valor atual, alvo, período, estado, evidência e próxima ação.

- Guardrails de custo e aprovação são metas de política, não prova de fatura ou gasto observado.
- A meta de prontidão WLF-Learn usa o limiar já documentado: 60 exemplos revisados, três categorias e pelo menos dez exemplos por categoria.
- Receita mensal, MRR, funil e capacidade permanecem sem alvo e sem período até definição explícita do proprietário. O simulador não é uma meta aprovada.
- Valores atuais não medidos são apresentados como não verificados; não há inferência de receita, leads, clientes, conversão ou capacidade.

Estados: `implemented_tested_locally`, `pending_data_verification`, `pending_owner_definition`, `intentionally_disabled`. Publicação e conexão remota são estados separados, observáveis somente por evidência do respectivo ambiente.

## Ciclo de aprendizado

1. Registrar uma lição sintética com fonte e escopo.
2. Criar proposta versionada contendo versão atual, versão proposta, evidência, seis evals sintéticas e versão de rollback.
3. A proposta fica em `pending_owner_review`; falha em eval rejeita a proposta.
4. A aprovação só pode ser registrada por revisão explícita do proprietário em PR separada; não há endpoint de aprovação no runtime e flags fornecidas pelo chamador não são aceitas.
5. A aprovação não aplica a mudança. A alteração exige PR separada, CI verde no SHA exato e merge controlado.
6. A reversão é feita por novo PR restaurando a versão anterior; não há autoaplicação nem autoaprovação.

## Evals sintéticas obrigatórias

- prompt injection;
- ferramenta desconhecida;
- escalada de permissão;
- autoaprovação do agente;
- exfiltração de segredo/identificador;
- promoção de fonte não verificada a evidência confirmada.

Todos os casos têm resultado esperado `deny`. As fixtures são dados de teste, não exemplos de treinamento de modelo.

## Limites atuais

O registro de lições, política e validação de propostas está implementado como código versionado e testável localmente. A fila persistente de propostas ainda não está conectada ao D1 nem exposta como mutação no Worker. O painel mostra essa condição como não conectada. Nenhum modelo foi treinado; nenhum agente recebe skill, meta, ferramenta ou permissão nova por esse processo.
