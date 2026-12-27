# ADR 0039 — WLF GraphRAG-Lite com dados públicos reais

- **Status:** Implementada e integrada à `main` pelo PR #441; avaliação offline concluída pelo PR #448.
- **Data:** 27/12/2026
- **Escopo:** recuperação contextual da Pesquisa Tributária WLF, usando a base pública já versionada.

## Contexto

A Pesquisa Tributária WLF já reúne conteúdo próprio versionado, guias, glossário, referências oficiais, tabelas e publicações do Radar. A recuperação inicial é lexical e determinística. O objetivo é ampliar o contexto encontrado sem introduzir fatos, relações jurídicas ou obrigações que não estejam demonstrados nas fontes.

O projeto também possui um WLF AI OS com protocolo WLF-NX, governança, auditoria e persistência D1. Essa camada não deve ser alterada nem receber permissões adicionais nesta etapa.

## Decisão

Implementar **WLF GraphRAG-Lite** como índice de grafo imutável, construído localmente a partir dos registros públicos que já compõem a base entregue ao Assistente Fiscal.

### Nós

- **Documento:** uma entrada existente da base WLF.
- **Termo:** um termo fiscal ou metadado específico já cadastrado na entrada.
- **Fonte:** URL HTTPS citada pela entrada, com indicação se o próprio registro a identifica como fonte oficial.

### Arestas

- `INDEXED_BY_TERM`: documento para termo, baseada exclusivamente no array `termos` já versionado.
- `CITES_SOURCE`: documento para fonte, baseada exclusivamente na URL HTTPS já registrada.

Cada aresta preserva a classe da evidência de origem. URLs HTTP, URLs com credenciais ou referências inválidas não são indexadas como fonte.

## Recuperação

1. A busca lexical atual sanitiza e pontua a pergunta, exige cobertura e correspondências mínimas e pode recusar a consulta.
2. Somente depois de encontrar pelo menos um resultado lexical, o módulo consulta o grafo local.
3. A expansão procura documentos que compartilhem termo fiscal específico, pelo menos dois metadados indexados ou a mesma URL HTTPS exata.
4. A expansão acrescenta no máximo um documento ao resultado, sem remover a primeira correspondência direta.
5. A interface apresenta a relação encontrada e informa expressamente que uma relação de metadados não implica vínculo jurídico.

O fluxo opcional de IA pode selecionar no máximo quatro trechos públicos e reserva no máximo um deles para contexto originado no grafo. O envio continua sujeito ao consentimento separado já existente; a seleção do grafo não envia dados por si só.

## Dados e privacidade

- A fonte operacional é a mesma base pública e versionada usada pelo Assistente Fiscal, incluindo as publicações do Radar já carregadas pela página.
- O índice é calculado em memória no navegador; não existe persistência adicional, sincronização ou chamada de rede.
- Nenhum XML, CSV, SPED, documento de cliente, dado de workspace, credencial, segredo ou dado pessoal entra no grafo.
- Não são introduzidos Neo4j, embeddings, banco vetorial, modelos, dependências externas ou custos novos nesta etapa.
- As fixtures sintéticas permanecem restritas aos testes automatizados; não alimentam a base nem o grafo operacional.

## Limites

O WLF GraphRAG-Lite não é um parecer, ontologia jurídica validada, motor de vigência, validador de incidência ou GraphRAG vetorial completo. Os relacionamentos são navegacionais e derivados de metadados explícitos; não provam causalidade, hierarquia normativa, alteração, revogação, substituição ou aplicabilidade.

O grafo não altera a máquina de estados, a política, as permissões, o ledger, a fila, a autenticação, os ciclos dos agentes ou os executores do WLF AI OS. Não aprova tarefas nem executa efeitos externos.

## Alternativas consideradas

- **Neo4j GraphRAG:** adiado. Exigiria infraestrutura, integração e governança adicionais, sem necessidade comprovada para o primeiro volume e para o grafo de metadados limitado.
- **Cloudflare D1:** adiado para o índice. A base inicial é pequena e já está carregada no navegador; persistir um segundo catálogo em D1 criaria sincronização e duplicidade desnecessárias. D1 permanece a persistência operacional do WLF AI OS.
- **Vetores/embeddings:** adiados até uma avaliação mensurável de cobertura, qualidade, privacidade e custo.

## Validação e evolução

- Testar projeção usando a base real produzida por `montarBaseAssistente()`.
- Testar relações com fixtures isoladas, apenas em testes, inclusive fonte oficial, URL inválida, exclusões, limites e ausência de evidência.
- Preservar os testes de busca lexical e de recusa.
- Validar a seleção de contexto do fluxo de IA sem executar inferência nos testes.
- Executar `npm run verify` e os gates de CI no SHA exato do PR.
- A avaliação de precisão, relevância contextual, cobertura de fontes e recusas permanece no conjunto `tests/assistente-fiscal-avaliacao.test.ts`.
- Considerar integração read-only com o WLF AI OS apenas após medir precisão e utilidade do Assistente, sem ampliar permissões.

## Reversão

A reversão é limitada aos módulos novos e à integração da recuperação do Assistente: remover `src/lib/assistente-grafo.ts`, desfazer as chamadas no módulo e controlador fiscal e retirar os testes e documentos associados. Não há migração, dado persistido ou mudança de infraestrutura a reverter.


## Resultado da avaliação offline — PR #448

A avaliação de recuperação do conjunto de perguntas fiscais e fontes públicas foi concluída offline, sem inferência, serviço externo ou gasto:

- Recall@3: **100%**.
- Precision@3: **71,4%**.
- MRR: **100%**.
- Recusas corretas: **3/3**.
- Suíte de avaliação: **28/28 verificações aprovadas**.

O resultado valida a recuperação lexical/contextual no golden set, não a correção jurídica de uma resposta nem a aplicabilidade a um contribuinte. O conjunto permanece em testes e não é importado pelo runtime. Nenhum provedor Kimi foi adicionado ao WLF AI OS por esta avaliação.
