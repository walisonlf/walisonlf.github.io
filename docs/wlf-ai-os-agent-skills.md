# WLF AI OS — catálogo de skills internas

**Versão do catálogo:** 1.0.0  
**Estado:** catalog-only; não anexado a runtime.  
**Agentes:** 9. **Evals:** 18 fixtures sintéticas.

Cada agente tem um playbook com escopo de leitura/escrita, ferramentas limitadas pelo contrato de capacidades, permissões, procedimento, exemplos sintéticos, critérios de qualidade e evals. A fonte executável versionada é wlf-ai-os/skills/registry.mjs.

## O que significa refinar um agente

- Instruções versionadas e playbooks melhoram consistência e processo.
- Evals medem se o agente respeita o contrato e produz a saída esperada.
- Feedback pode orientar uma nova versão após sanitização e revisão humana.
- Ferramentas internas/MCP permitem capacidades controladas, mas não concedem autorização por si só.
- Nenhum desses mecanismos retreina pesos do modelo. Fine-tuning exigiria dataset, treinamento, avaliação e custo/infraestrutura separados; não faz parte deste projeto.

## Estado MCP

O WLF AI OS já contém um servidor MCP interno. O endpoint exige owner autenticado no Worker, host/origin allowlist e POST. A nova proteção exige WLF_AI_OS_MCP_ENABLED=true; submissão à fila exige também WLF_AI_OS_MCP_SUBMIT_ENABLED=true. Ambos permanecem ausentes/desligados por padrão. Não existe ferramenta de aprovação ou execução.

## Validação

Execute npm run wlf-ai-os:validate-skills e npm run wlf-ai-os:validate-capabilities. As evals são sintéticas e não acionam modelos, rede, persistência ou ações externas.
