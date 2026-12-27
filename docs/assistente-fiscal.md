# Pesquisa Tributária WLF e módulos de análise

**Rota pública:** `/ferramentas/assistente-fiscal`  
**Revisão:** 27/12/2026

## Produto

A Pesquisa Tributária WLF combina conteúdo versionado, regras determinísticas e ferramentas de análise local. A consulta rápida recupera trechos reais da base WLF e se recusa a responder quando não há evidência suficiente.

A busca também possui uma expansão contextual **WLF GraphRAG-Lite**: após uma correspondência lexical válida, consulta um grafo local construído com os termos e as fontes HTTPS já cadastrados nas entradas públicas. Pode acrescentar no máximo um documento relacionado e exibe a relação de metadados que justificou a conexão. Essa relação não demonstra vínculo jurídico, vigência, incidência, revogação ou aplicabilidade.

A pesquisa pública opcional envia somente a pergunta atual (até 400 caracteres) ao Worker para localizar fontes públicas autorizadas. A inferência generativa está desativada nesta versão: o Model Router está em modo fail-closed, sem provedores autorizados, com limite de custo zero e fallback para a busca local.

Editar a pergunta cancela a pesquisa externa anterior e limpa os trechos selecionados.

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
- Painel de status do Model Router, consultando o Worker em tempo real e exibindo provedores autorizados, limite de custo e métricas agregadas.
- Inferência generativa bloqueada enquanto não houver autorização explícita, custo zero comprovado, quotas e adaptador aprovado.

## Privacidade

| Operação | Processamento |
|---|---|
| Busca lexical e grafo WLF | Local, em memória no navegador; sem chamada de rede ou persistência |
| XML de NF-e | Local, no navegador |
| CSV e SPED | Local, no navegador |
| Cálculos, diagnósticos e workspace | Local, no navegador |
| Pesquisa pública | Pergunta atual (até 400 caracteres), após consentimento |
| Resposta assistida | Desativada; nenhuma pergunta é enviada a modelo generativo |

O grafo usa apenas a base pública versionada já entregue à página; não recebe arquivos, XML, CSV, SPED, histórico, dados do workspace ou dados de clientes. A construção e a consulta do grafo são locais e não fazem chamadas externas. A seleção de contexto permanece local; nenhum trecho é enviado a um modelo generativo enquanto o roteador estiver desativado.

A inferência generativa permanece bloqueada nesta versão. O Worker não recebe prompts para geração e o binding de modelo não é chamado. A pesquisa pública continua sendo um serviço separado, com consentimento específico.

## Arquitetura

- `src/lib/assistente-fiscal.ts`: normalização, busca local, pontuação, expansão contextual limitada, recusa e sanitização.
- `src/lib/assistente-grafo.ts`: projeção imutável de documentos, termos e fontes da base pública; recuperação por metadados explícitos.
- `src/lib/assistente-base.ts`: montagem da base WLF com conteúdo próprio e publicações do Radar.
- `src/lib/assistente/*.ts`: módulos puros para intenção, atividades, coleta, fontes, riscos, XML, cadastro, cálculos, diagnóstico, calendário, obrigações, Reforma, relatórios, workspace e governança de fontes.
- `src/lib/nfe-xml.ts`: leitura estrutural local de NF-e modelo 55.
- `src/scripts/assistente-fiscal.ts`: controlador da interface, pesquisa externa consentida, renderização e ferramentas locais.
- `src/pages/ferramentas/assistente-fiscal.astro`: página e componentes do Assistente.
- `ia-proxy/handler.mjs`: rota `/pesquisar`, status read-only do Model Router e bloqueio de `/responder-ia` sem provedor autorizado.
- `ia-proxy/search.mjs`: planejamento da pesquisa, allowlist e recuperação de fontes.
- `wlf-ai-os/model-router.mjs`: seleção por capacidade, qualidade, confiabilidade, custo zero, allowlist e quotas; catálogo de produção vazio.
- `ia-proxy/handler.mjs`: endpoint read-only de status e bloqueio de inferência sem provedor autorizado.
- `src/scripts/model-router-status.ts`: consulta o estado efetivo do Worker e apresenta métricas agregadas no Assistente Fiscal.
- `ia-proxy/rate-limiter.mjs`: limitador persistente para pesquisa externa.
- `wrangler.toml`: configuração do Worker, binding Workers AI e Durable Object.

## Fontes e tabelas

As tabelas de NCM, IBS/CBS e cCredPres são versionadas no repositório com origem, versão, data, hash e limitações descritas na página Fontes e Tabelas. A verificação de integridade é executada pelo comando `npm run tabelas:verificar`.

CFOP permanece como verificação estrutural/contextual parcial até a integração de sua planilha oficial com vigência e indicadores. As tabelas específicas do Imposto Seletivo (cClassTribIS/CSTIS/NCMIS) ainda não estão integradas. A presença de um código em uma tabela não determina, isoladamente, o tratamento fiscal da operação.

## Validação

Os testes automatizados cobrem busca lexical, projeção GraphRAG-Lite sobre a base real, relações explícitas, recusa, seleção de contexto, módulos, XML, CSV, SPED, cálculos, fontes, governança, privacidade e seleção/fallback do Model Router. Os testes do Worker cobrem pesquisa, status read-only, bloqueio de inferência, origem e limites. O smoke de produção consulta o status efetivo do Worker e confirma inferência desativada, sem executar modelo.

Comandos úteis:

```bash
npm run check
npm run test
npm run tabelas:verificar
npm run build
node tests/worker-privacy-smoke.mjs
```

A aprovação do build não substitui a validação humana da legislação, vigência e aplicação ao caso concreto. A reativação de qualquer provedor exige nova decisão explícita, comprovação do custo zero, quota/limites, adaptador revisado e atualização do painel.

