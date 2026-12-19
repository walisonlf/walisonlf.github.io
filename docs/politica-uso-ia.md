# Política de uso de IA na WLF

- **Revisão:** 19/12/2026
- **Responsável:** Walison Leopoldino Ferreira

## Decisão de produto

A WLF não terá um chatbot generativo público respondendo legislação ou cálculos fiscais sem controle. A IA será um recurso auxiliar, delimitado por tarefa, com fontes rastreáveis, indicação de incerteza e revisão humana.

## Onde a IA pode atuar

### 1. Pesquisa Tributária pública

- A busca local é determinística e roda no navegador.
- A pesquisa pública externa é opcional, depende de consentimento específico por consulta e envia somente o texto da pergunta.
- A pesquisa externa não chama modelo generativo.
- A rota generativa pública do Worker permanece bloqueada por `AI_PUBLIC_ENABLED=false`.

### 2. Radar Tributário — apoio editorial interno

A IA pode preparar rascunhos de resumo, classificação contextual e possíveis impactos a partir de publicações públicas coletadas. Ela não cria norma, não confirma vigência, não determina obrigação e não substitui a fonte oficial.

A política operacional passa a ser:

- Coletas agendadas: somente regras determinísticas, sem receber a chave da IA.
- Execução manual: IA generativa somente quando o operador marcar explicitamente `usar_ia`.
- Verificação por segundo modelo: desligada por padrão e exige marcação separada em `verificar_ia`.
- Saídas de IA permanecem rascunhos; itens não verificados são identificados como tal.
- O Radar só propõe mudanças por Pull Request. A revisão humana continua obrigatória antes da publicação.
- Se a IA falhar, exceder o tempo ou retornar conteúdo inválido, o sistema usa o classificador determinístico e registra a limitação; não transforma fallback em confirmação legal.

### 3. Ferramentas fiscais e cálculos

Cálculos, validações de XML/CSV/SPED, conferência de NCM/cClassTrib, regras de consistência e memória de cálculo permanecem determinísticos. Uma futura IA poderá explicar resultados já calculados, mas não poderá substituir fórmulas, alterar premissas ou inventar alíquotas.

### 4. Futuro ambiente privado

Uma eventual IA privada para clientes só será considerada depois de existir autenticação, isolamento de dados por empresa, controle de acesso, política de retenção, orçamento de uso, proteção contra prompt injection, trilha de auditoria e testes de segurança. Não faz parte da versão pública atual.

## Dados e limites

- Arquivos XML, CSV e SPED continuam sendo processados localmente no navegador; não são enviados à IA.
- Segredos de provedores ficam somente no ambiente de execução do GitHub Actions ou no backend, nunca no navegador.
- Não se promete uso ilimitado, gratuito ou sem retenção por parte dos provedores.
- Nenhum resumo ou interpretação de IA deve ser apresentado como texto oficial.
- A ausência de resultado não prova ausência de obrigação.
- Toda conclusão tributária aplicável a um caso concreto exige conferência da norma completa e validação do responsável fiscal.

## Estado de liberação

| Recurso | Estado |
|---|---|
| Busca determinística local | Ativo |
| Pesquisa pública consentida | Ativo, separado de IA |
| IA generativa no Assistente Fiscal público | Bloqueada |
| IA editorial no Radar agendado | Desligada por padrão |
| IA editorial no Radar manual | Opt-in por execução |
| Verificação por segundo modelo | Opt-in separado |
| IA generativa para clientes | Não liberada; exige projeto privado e nova aprovação |

Esta política não equivale a uma certificação jurídica ou de segurança. Ela descreve os controles técnicos e operacionais adotados pela WLF.
