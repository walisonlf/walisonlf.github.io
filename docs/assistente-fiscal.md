# Pesquisa Tributária WLF e módulos de análise

**Rota pública:** `/ferramentas/assistente-fiscal`  
**Revisão:** 27/12/2026

## Produto

A Pesquisa Tributária WLF combina conteúdo versionado, regras determinísticas e ferramentas de análise local. A consulta rápida recupera trechos reais da base WLF e se recusa a responder quando não há evidência suficiente.

A busca também possui uma expansão contextual **WLF GraphRAG-Lite**: após uma correspondência lexical válida, consulta um grafo local construído com os termos e as fontes HTTPS já cadastrados nas entradas públicas. Pode acrescentar no máximo um documento relacionado e exibe a relação de metadados que justificou a conexão. Essa relação não demonstra vínculo jurídico, vigência, incidência, revogação ou aplicabilidade.

Há dois serviços externos opcionais, separados e com consentimentos independentes:
1. Pesquisa pública: envia apenas a pergunta atual (até 400 caracteres) ao Worker para localizar fontes públicas autorizadas.
2. Resposta assistida por IA: envia somente a pergunta atual e até quatro trechos públicos selecionados da base WLF ao Worker e ao Cloudflare Workers AI. Produz um rascunho com referências; não é parecer nem orientação fiscal conclusiva e exige revisão humana.

Editar a pergunta cancela a geração anterior, limpa os trechos selecionados e exige uma nova busca local e um novo consentimento.

## Recursos disponíveis

- Busca local na base WLF com pontuação, correspondência de termos, trechos e referências.
- Recuperação contextual WLF GraphRAG-Lite por termos fiscais e referências públicas explicitamente indexados, limitada a um resultado adicional.
- Recusa explícita quando a base não apresenta evidência suficiente.
- Conteúdo de Reforma Tributária, legislação, guias, glossário, Central Fiscal e Radar.
- Leitura estrutural local de XML de NF-e modelo 55, com rejeição de DTD/ENTITY e minimização dos dados exibidos.
- Leitura e conferência local de CSV e arquivos SPED, sem envio de arquivos.
- Conferências de cadastro e códigos fiscais, cálculos, margem e split payment.
- Diagnóstico guiado, calendário, obrigações, riscos, relatório executivo e workspace por etapas.
- Pesquisa pública opcional e consentida por consulta.
- Resposta assistida opcional com consentimento separado, fontes numeradas e apresentação como rascunho.

## Privacidade

| Operação | Processamento |
|---|---|
| Busca lexical e grafo WLF | Local, em memória no navegador; sem chamada de rede ou persistência |
| XML de NF-e | Local, no navegador |
| CSV e SPED | Local, no navegador |
| Cálculos, diagnósticos e workspace | Local, no navegador |
| Pesquisa pública | Pergunta atual (até 400 caracteres), após consentimento |
| Resposta assistida | Pergunta atual + até quatro trechos públicos WLF, após consentimento separado |

O grafo usa apenas a base pública versionada já entregue à página; não recebe arquivos, XML, CSV, SPED, histórico, dados do workspace ou dados de clientes. A construção e a consulta do grafo são locais e não fazem chamadas externas. A seleção opcional para IA preserva o consentimento atual e pode incluir no máximo um trecho relacionado pelo grafo, dentro do limite de quatro trechos públicos.

A geração não envia arquivos, XML, CSV, SPED, histórico, resultados da pesquisa externa, dados do workspace ou dados internos de clientes. O contrato do Worker rejeita campos extras e padrões reconhecíveis de dados pessoais, mas esses filtros não garantem anonimização. A Cloudflare processa as entradas e saídas de Workers AI conforme seus termos e política de uso de dados; a documentação vigente descreve retenção zero do conteúdo para inferência padrão depois do processamento, sujeita a exceções, e admite retenção de metadados operacionais. A WLF não controla a infraestrutura do provedor.

## Arquitetura

- `src/lib/assistente-fiscal.ts`: normalização, busca local, pontuação, expansão contextual limitada, recusa e sanitização.
- `src/lib/assistente-grafo.ts`: projeção imutável de documentos, termos e fontes da base pública; recuperação por metadados explícitos.
- `src/lib/assistente-base.ts`: montagem da base WLF com conteúdo próprio e publicações do Radar.
- `src/lib/assistente/*.ts`: módulos puros para intenção, atividades, coleta, fontes, riscos, XML, cadastro, cálculos, diagnóstico, calendário, obrigações, Reforma, relatórios, workspace e governança de fontes.
- `src/lib/nfe-xml.ts`: leitura estrutural local de NF-e modelo 55.
- `src/scripts/assistente-fiscal.ts`: controlador da interface, pesquisa externa consentida, consentimento de IA, renderização e ferramentas locais.
- `src/pages/ferramentas/assistente-fiscal.astro`: página e componentes do Assistente.
- `ia-proxy/handler.mjs`: rotas `/pesquisar` e `/responder-ia`, validação de contrato, CORS, limites e consentimento.
- `ia-proxy/search.mjs`: planejamento da pesquisa, allowlist e recuperação de fontes.
- `ia-proxy/generation.mjs`: prompt controlado e chamada ao modelo Gemma 4 por Workers AI.
- `ia-proxy/rate-limiter.mjs`: limitador persistente para pesquisa e geração.
- `wrangler.toml`: configuração do Worker, binding Workers AI e Durable Object.

## Fontes e tabelas

As tabelas de NCM, IBS/CBS e cCredPres são versionadas no repositório com origem, versão, data, hash e limitações descritas na página Fontes e Tabelas. A verificação de integridade é executada pelo comando `npm run tabelas:verificar`.

CFOP permanece como verificação estrutural/contextual parcial até a integração de sua planilha oficial com vigência e indicadores. As tabelas específicas do Imposto Seletivo (cClassTribIS/CSTIS/NCMIS) ainda não estão integradas. A presença de um código em uma tabela não determina, isoladamente, o tratamento fiscal da operação.

## Validação

Os testes automatizados cobrem busca lexical, projeção GraphRAG-Lite sobre a base real, relações explícitas, recusa, seleção de contexto consentido, módulos, XML, CSV, SPED, cálculos, fontes, governança e privacidade. Para as duas rotas do Worker, testes mockados cobrem os contratos, consentimento, allowlist, detecção de dados pessoais e limites. O smoke de produção testa pesquisa externa, CORS e recusa de geração sem consentimento; não executa inferência automática para não consumir orçamento nem simular consentimento.

Comandos úteis:

```bash
npm run check
npm run test
npm run tabelas:verificar
npm run build
node tests/worker-privacy-smoke.mjs
```

A aprovação do build não substitui a validação humana da legislação, vigência e aplicação ao caso concreto. O primeiro teste real de inferência deve ser feito manualmente pela interface, com autorização consciente e monitoramento do consumo Cloudflare.

