# ADR 0003 — Adoção seletiva de práticas ECC

- **Status:** Proposto. Permanece Proposto enquanto o PR #315 estiver em draft ou aguardando revisão; passa a **Aceito** somente quando o PR for mesclado.
- **Data:** 2026-12-25
- **Decisores:** responsável pela WLF, com revisão técnica assistida.
- **Escopo:** práticas de engenharia e governança aplicadas ao desenvolvimento do WLF AI OS e do repositório WLF.

## Contexto

A WLF avaliou o repositório aberto [affaan-m/ECC](https://github.com/affaan-m/ECC), cuja linha de versão consultada é **2.2.3**, fixando como referência o commit **`88e768f5966094ce7ee163d205ce61c0a566ae31`**, de **23/12/2026**. A fixação de versão e hash permite reproduzir a análise mesmo que o projeto ECC evolua.

O ECC reúne práticas e recursos para agentes de desenvolvimento, incluindo papéis, skills, comandos, regras, hooks, memória, integrações e verificação. A WLF precisa aproveitar melhorias do ciclo de engenharia sem introduzir execução automática, dependências externas, custos recorrentes ou acesso ampliado ao ambiente local.

A análise técnica detalhada, incluindo os recursos avaliados e seus portões de segurança/custo, está em [docs/wlf-ai-os-ecc-adoption.md](../wlf-ai-os-ecc-adoption.md).

## Alternativas consideradas

### A. Adotar o ECC integralmente

Instalar o conjunto completo de agentes, skills, comandos, regras, hooks, observadores, memória e integrações disponíveis.

- **Vantagens:** maior automação do ciclo de desenvolvimento, execução de ações em eventos de ferramenta, observabilidade de sessões e acesso a integrações já empacotadas.
- **Desvantagens:** amplia a superfície de execução e permissões, pode alterar configurações globais, exige auditoria contínua de scripts e integrações e pode introduzir APIs, serviços hospedados, credenciais ou custos de provedores. Não é proporcional às necessidades atuais da WLF.

### B. Não adotar nenhum recurso ou prática

Manter o processo atual sem incorporar práticas do ECC.

- **Vantagens:** nenhuma nova convenção ou etapa de manutenção; nenhuma superfície adicional decorrente da adoção.
- **Desvantagens:** perde-se a oportunidade de padronizar descoberta, planejamento, TDD, revisão independente, evidências verificáveis e aprendizado técnico governado entre ferramentas.

### C. Adoção seletiva — escolhida

Adotar apenas práticas de engenharia que possam ser aplicadas com ferramentas e recursos já existentes, documentadas no repositório e submetidas aos portões atuais da WLF.

- **Vantagens:** melhora repetibilidade, rastreabilidade e qualidade sem importar a infraestrutura operacional do ECC.
- **Desvantagens:** preserva trabalho manual que poderia ser automatizado por hooks, observadores ou integrações; exige que os checkpoints sejam executados e registrados explicitamente.

## Decisão

Adotar seletivamente as seguintes práticas:

1. **Investigação antes da edição:** inspecionar arquivos, chamadas, contratos, dependências, testes e documentação relevantes.
2. **Planejamento explícito:** registrar escopo, critérios de aceite, riscos, arquivos afetados e estratégia de validação.
3. **TDD:** criar teste comportamental, confirmar RED quando viável, implementar o mínimo para GREEN e refatorar mantendo os testes.
4. **Revisão independente:** realizar revisão somente leitura de comportamento, segurança, privacidade, custos, dependências e regressões.
5. **Evidências obrigatórias:** registrar comandos, resultados, limitações, SHA exato e execução da CI.
6. **Aprendizado controlado:** incorporar padrões recorrentes apenas após revisão humana, em documentação ou ADR versionado.
7. **Instruções portáveis:** manter o processo do repositório documentado em `AGENTS.md`, sem pressupor um harness específico.

Ficam fora da adoção nesta etapa:

- Hooks executáveis, hooks de shell e observadores de sessão.
- Instalador global, plugin global e alterações automáticas em configurações pessoais.
- Coleta automática de memória, loops autônomos e execução em background.
- MCPs, conectores e integrações externas do ECC.
- ECC Pro, GitHub App hospedado, dashboards ou serviços comerciais.
- Catálogo integral de agentes, skills e comandos.
- Provedores externos de IA, busca, APIs, gateways ou compute.

Os papéis de explorer, planner, implementer, reviewer e security reviewer são checkpoints lógicos; não representam agentes automaticamente em execução. A adoção não altera a arquitetura WLF-NX, a política R0–R3, os mecanismos de aprovação ou os limites de execução definidos nos demais ADRs.

## Consequências

### Positivas

- O ciclo de engenharia passa a ter etapas rastreáveis e critérios de aceite mais objetivos.
- Revisão independente e evidências vinculadas ao SHA reduzem a dependência de memória informal do processo.
- As instruções ficam versionadas e portáveis entre ferramentas.
- **A adoção não introduz custo recorrente nem dependência externa.** Esta afirmação vale para o escopo seletivo registrado neste ADR: práticas e documentação, sem instalação de pacotes ECC, serviços hospedados, APIs, MCPs ou provedores adicionais.
- A WLF mantém controle humano sobre decisões, memória persistente, integrações e efeitos externos.

### Negativas e perdas aceitas

- Sem hooks, não há automação disparada automaticamente por eventos de ferramenta (por exemplo, validações ou bloqueios automáticos antes/depois de uma ação).
- Sem observadores, a WLF não recebe captura automática de eventos/contexto de sessão nem acompanhamento contínuo do fluxo de trabalho.
- Sem memória automática e loops de aprendizado, padrões recorrentes precisam ser identificados, revisados e documentados manualmente.
- Sem MCPs/conectores, não há acesso padronizado às integrações opcionais do catálogo ECC; tarefas externas dependem de ferramentas já autorizadas no ambiente.
- Sem ECC Pro/GitHub App hospedado, a WLF não recebe os recursos hospedados/comerciais correspondentes, como serviços para repositórios privados.
- Os checkpoints manuais acrescentam disciplina e esforço operacional; se não forem registrados, a rastreabilidade pretendida não se materializa.

Essas perdas são intencionais e revisáveis. A automação eventual só poderá ser reconsiderada mediante análise específica do código, permissões, dados tratados, custo, dependências, reversão e aprovação explícita.

## Fora do escopo

Este ADR não autoriza instalar o ECC, executar scripts ou hooks, ativar observadores, configurar MCPs, criar contas, fornecer credenciais, contratar serviços, chamar APIs, enviar dados a terceiros, alterar infraestrutura ou habilitar agentes/executores.

A análise técnica anexa [docs/wlf-ai-os-ecc-adoption.md](../wlf-ai-os-ecc-adoption.md) detalha a comparação dos recursos, as exclusões e os portões operacionais. Em caso de divergência, este ADR define a decisão; o documento de análise funciona como anexo técnico.

## Revisão da decisão

Reavaliar este ADR se houver mudança material de versão do ECC, proposta de importar executáveis/hooks/observadores, nova integração externa, mudança de preço/licença, ou necessidade comprovada de automação que justifique ampliar permissões e superfície operacional.

## Referências

- [ECC — repositório oficial](https://github.com/affaan-m/ECC)
- [ECC 2.2.3 — release npm](https://www.npmjs.com/package/ecc-universal/v/2.2.3)
- [Commit ECC analisado](https://github.com/affaan-m/ECC/commit/88e768f5966094ce7ee163d205ce61c0a566ae31)
- [Análise técnica de adoção na WLF](../wlf-ai-os-ecc-adoption.md)
