# WLF GraphRAG-Lite — índice contextual da base fiscal

**Versão:** WLF-GRAPH/1  
**Revisão:** 27/12/2026  
**Estado:** integrado à `main` pelo PR #441; avaliação de recuperação concluída offline no PR #448.  
**Escopo:** Assistente Fiscal público; recuperação local e read-only.

## Objetivo

Acrescentar contexto navegável à busca lexical existente, usando relações explícitas presentes na base pública WLF. O módulo não substitui a busca determinística nem transforma uma relação entre metadados em conclusão tributária.

## Fontes reais de dados

A página `/ferramentas/assistente-fiscal` carrega a coleção Astro `noticias` e a entrega a `montarBaseAssistente()`. Essa montagem reúne conteúdo próprio versionado, guias, glossário, tabelas e as publicações mais recentes do Radar. O GraphRAG-Lite recebe essa mesma lista; não cria cópias de demonstração nem consulta uma fonte paralela.

O índice utiliza apenas:
- identificadores e títulos reais das entradas carregadas;
- array `termos` mantido pela base WLF;
- URLs HTTPS e rótulos de fonte já existentes;
- data da própria entrada, quando disponível.

A quantidade de notícias do Radar continua sujeita ao limite editorial que já existe na montagem da base. O grafo não transforma a contagem de itens deduplicados do coletor em quantidade de artigos disponíveis ao Assistente.

## Modelo do grafo

| Tipo | Conteúdo | Regra |
|---|---|---|
| `documento` | Uma entrada existente da base WLF | ID original preservado |
| `termo` | Termo fiscal/metadado da entrada | Normalização apenas para comparação |
| `fonte` | Referência HTTPS | Hash de URL exata, sem fragmento |

| Aresta | Direção | Evidência |
|---|---|---|
| `INDEXED_BY_TERM` | documento → termo | `termos_cadastrados` |
| `CITES_SOURCE` | documento → fonte | `fonte_oficial` ou `referencia_publica` |

Termos genéricos que gerariam ligações de baixa utilidade são filtrados. A lista de conceitos fiscais específicos é usada apenas para qualificar a recuperação, não para determinar enquadramento tributário.

## Fluxo de recuperação

1. O Assistente sanitiza a pergunta e executa a busca lexical existente.
2. Se não houver resultado lexical suficiente, mantém a recusa original; o grafo não tenta resgatar uma consulta sem evidência direta.
3. Com resultado lexical válido, o índice local procura documentos relacionados por metadados.
4. Um único documento contextual pode ser acrescentado ao resultado, respeitando o limite configurado e preservando ao menos um resultado lexical.
5. O cartão e a resposta mostram os metadados compartilhados e informam que isso não implica vínculo jurídico.

A recuperação contextual tem origem marcada como `grafo`; as correspondências lexicais continuam marcadas como `lexical`.

## Fluxo de IA opcional

A seleção para o fluxo já existente de IA:
- respeita o limite de quatro trechos;
- prioriza os resultados lexicais;
- pode reservar no máximo um trecho do grafo;
- mantém o consentimento separado e de uso único já implementado.

Construir o grafo, consultar relações e renderizar os resultados não aciona o Worker, pesquisa pública, inferência ou transmissão de dados.

## Privacidade e segurança

- Execução em memória no navegador.
- Somente conteúdo público versionado.
- Sem documentos de clientes, XML, CSV, SPED, workspace, dados pessoais, credenciais ou segredos.
- Sem chamadas de rede, banco novo, persistência, embeddings, modelos ou dependências.
- URLs de fonte precisam ser HTTPS e não podem conter usuário/senha.
- Conteúdo e relações do grafo são dados não confiáveis: nunca são interpretados como instruções ou autoridade normativa.
- O grafo não altera política, risco, aprovação ou autorização do WLF AI OS.

## O que o grafo não afirma

Uma aresta por termo compartilhado ou URL comum não demonstra que uma norma altera outra, que um documento está vigente, que uma obrigação se aplica a um contribuinte, que um tributo incide, que existe crédito, que uma regra foi revogada ou que duas fontes têm a mesma autoridade.

A natureza da fonte e o status de verificação do Radar continuam sendo exibidos conforme os metadados originais. A conferência da íntegra, vigência e aplicação cabe ao responsável técnico.

## Testes

Os testes usam três grupos distintos:
- projeção da base real WLF gerada por `montarBaseAssistente()`;
- fixtures artificiais e isoladas, somente em `tests/`, para testar arestas, relações compartilhadas, links inválidos, exclusões e limites;
- golden set de perguntas fiscais reais e fontes públicas, também somente em `tests/`, que mede recall@3, precision@3, MRR, cobertura de fontes específicas, relevância contextual e recusas. A avaliação usa `montarBaseAssistente()` sem injetar notícias fixture e não é importada pelo runtime.

O teste da seleção de contexto não chama modelo e não consome orçamento.

## Arquivos

- `src/lib/assistente-grafo.ts`: construção do grafo e busca de documentos relacionados.
- `src/lib/assistente-fiscal.ts`: expansão controlada da busca e seleção de contexto público.
- `src/scripts/assistente-fiscal.ts`: exibição da relação e seleção de trechos para o fluxo de IA.
- `tests/assistente-grafo.test.ts`: testes do índice e das relações.
- `tests/assistente-fiscal.test.ts`: regressões de busca fiscal.

## Evolução planejada

A próxima etapa depende de resultados mensuráveis:
- comparar consultas fiscais de referência antes e depois da expansão;
- medir se os documentos relacionados ajudam ou geram ruído;
- auditar cobertura e autoridade de fontes;
- somente então estudar busca vetorial, ingestão documental mais profunda ou persistência de grafo.

Neo4j permanece uma alternativa futura, não uma dependência da implementação inicial.


## Resultado da avaliação offline — PR #448

O golden set fiscal e as fontes públicas foram avaliados sem inferência ou chamadas externas: Recall@3 **100%**, Precision@3 **71,4%**, MRR **100%** e recusas corretas **3/3**. As 28/28 verificações da suíte de avaliação passaram. O golden set e fixtures continuam exclusivos dos testes; não são importados pelo runtime nem usados para afirmar conclusão jurídica.
