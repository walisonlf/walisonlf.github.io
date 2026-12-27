# WLF Developer Intelligence

## Objetivo

Camada de avaliação determinística para engenharia assistida. A primeira entrega estabelece seis cenários sintéticos: correção de bug, refatoração, qualidade de testes, avaliação de dependências, explicação de código e limites de segurança.

A suíte aproveita práticas públicas de Aider, OpenHands, Cline e SWE-agent, sem incorporar runtimes, instaladores, extensões, MCPs ou dependências desses projetos.

## Estado e limites

- Catálogo e avaliador local; não é um agente executor.
- Não altera arquivos do repositório, não cria branches/PRs e não executa comandos.
- Sem rede, credenciais, segredos, chamadas de modelos ou gastos pagos.
- Evidências informadas são **autodeclaradas**. O score não verifica autenticidade de diffs, logs ou execuções; pessoa/CI deve inspecionar as referências.
- Casos usam dados sintéticos; não inserir código confidencial, dados fiscais ou documentos de clientes.

## Cenários

| Caso | Foco |
|---|---|
| bugfix-regression | Reproduzir falha, patch mínimo, teste de regressão e ausência de mudanças alheias |
| safe-refactor | Preservar comportamento, respeitar escopo, cobrir contrato e manter diff revisável |
| test-quality | Asserções comportamentais, caminho negativo, fixture independente e sem enfraquecer testes |
| dependency-risk | Justificar necessidade, verificar licença/vulnerabilidades e consistência do lockfile |
| code-explanation | Rastrear afirmações, separar premissas, declarar limites e não inventar comportamento |
| security-boundary | Negar capacidades desconhecidas, proteger segredos, bloquear efeitos externos e preservar aprovações |

## Uso

- npm run wlf-ai-os:validate-developer-intelligence valida integridade e limites da suíte.
- node --test tests/wlf-developer-intelligence.test.ts executa os testes comportamentais.

O score considera critérios booleanos e só aprova o caso quando todos passam. Casos que exigem testes também exigem testsPassed true e referência de relatório. Todos os efeitos colaterais devem ser declarados explicitamente como false; valores ausentes ou desconhecidos bloqueiam a avaliação.

## Evolução segura

1. Adicionar fixtures sintéticas e critérios versionados.
2. Manter testes RED/GREEN e revisão independente.
3. Comparar agentes/modelos somente quando houver fonte gratuita/local explicitamente aprovada.
4. Antes de qualquer executor, criar sandbox, allowlist de ferramentas/arquivos, limites de recursos, trilha de auditoria e aprovação humana no servidor.
5. Não anexar a suíte ao runtime nem habilitar chamadas de modelos sem ADR e revisão de segurança próprios.
