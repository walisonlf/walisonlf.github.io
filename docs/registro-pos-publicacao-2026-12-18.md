# Publicação, pesquisa pública e rollback — Assistente Fiscal WLF

- **Atualizado em:** 18/12/2026
- **Estado:** site e Worker publicados; pesquisa pública-only validada com consulta real; IA generativa continua desativada.
- **PR de evolução da plataforma local:** [#57](https://github.com/walisonlf/walisonlf.github.io/pull/57)
- **PR de qualidade operacional:** [#58](https://github.com/walisonlf/walisonlf.github.io/pull/58)
- **PR de pesquisa pública independente:** [#59](https://github.com/walisonlf/walisonlf.github.io/pull/59)
- **Merge da pesquisa pública:** `90e18f0298dd154b4b5dd7f8f10ec7f10469ea46`

## 1. Evidências de publicação

| Componente | Execução | Resultado |
|---|---|---|
| Validação do PR #59 | [Workflow #109](https://github.com/walisonlf/walisonlf.github.io/actions/runs/50357580375) | `success` — tipos, testes, integridade de tabelas, build, dry-run do Worker, links e SEO |
| Site GitHub Pages | [Workflow #119](https://github.com/walisonlf/walisonlf.github.io/actions/runs/50357776288) | `success` — build, verificações, artefato e publicação concluídos |
| Cloudflare Worker | [Workflow #38](https://github.com/walisonlf/walisonlf.github.io/actions/runs/50357776409) | `success` — testes, integridade, deploy e smoke de privacidade/pesquisa concluídos |

### Evidências do smoke pós-deploy

O job do Worker executou `tests/worker-privacy-smoke.mjs` na versão publicada. O log registrou:

- Página pública do Assistente acessível, consulta local e leitura local de XML disponíveis; a pesquisa pública aparece como recurso que exige autorização explícita.
- Consulta real à rota `POST /pesquisar` para localizar fontes sobre LC 214/2025, IBS e CBS. O teste recebeu fontes HTTPS de domínios permitidos, validou a categoria oficial/complementar e confirmou que o endpoint não devolve campos de uso de modelo ou tokens.
- Rota generativa `POST /` continuou respondendo 503 com `AI_PUBLIC_ENABLED=false`, sem chamada ao provedor.
- Resultado final registrado: **consulta local operacional; XML local sem envio; pesquisa pública externa operacional; IA generativa bloqueada**.

O smoke consulta diretamente o Worker para comprovar a pesquisa real e inspeciona o HTML público para verificar a presença do consentimento. Não equivale a um teste manual completo de cliques em todos os navegadores, nem a uma revisão jurídica ou auditoria de retenção dos terceiros.

## 2. Estado funcional publicado

- **Site:** `https://wlfsolucoesfiscais.online`.
- **Assistente Fiscal:** consulta local determinística, trilhas e atividades guiadas, análise local de arquivos conforme os limites descritos no manual, tabelas fiscais versionadas e relatórios imprimíveis.
- **Pesquisa pública externa:** recurso separado e opcional, visível em “Consultar fontes públicas fora da base WLF”. O checkbox não vem marcado e a autorização é consumida após uma busca.
- **Worker:** `https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev`.
- **Rota de pesquisa:** `POST /pesquisar`, controlada por `WEB_SEARCH_ENABLED=true`; sem modelo generativo.
- **Rota generativa:** `POST /`, permanece bloqueada por `AI_PUBLIC_ENABLED=false`.

## 3. Dados enviados e limites

No uso normal, a consulta local permanece no navegador. Quando o visitante autoriza a pesquisa pública e clica no botão próprio:

- somente a pergunta atual é enviada ao Worker e ao índice público DuckDuckGo (limite de 400 caracteres);
- páginas HTTPS de domínios oficiais e técnicos permitidos podem ser consultadas para recuperar texto;
- histórico, XML, CSV e SPED não são enviados pela pesquisa;
- o Worker rejeita padrões reconhecíveis de dados pessoais, valida novamente os domínios e devolve até quatro fontes;
- os resultados distinguem fonte oficial/complementar e texto da página consultado/título e resumo do índice;
- o horário mostrado é o da consulta; não se presume que seja a data de publicação da fonte.

**Limitações importantes:** a detecção por expressão regular não identifica todos os nomes, endereços ou dados confidenciais. O limite de uso é em memória (4/min por cliente e 30/min por isolate), não durável nem global. O tratamento e a retenção do lado do DuckDuckGo e dos sites consultados não foram auditados pela WLF. A interface instrui a usar apenas perguntas gerais sobre legislação e não incluir dados de clientes, valores internos ou informações confidenciais.

## 4. IA generativa — continua suspensa

Não alterar `AI_PUBLIC_ENABLED` para `true` nem publicar `PUBLIC_IA_ENDPOINT` até que os 20 controles do [Plano de reativação da IA](plano-reativacao-ia.md) tenham evidências de conclusão e aprovação formal. As dependências incluem proteção antiabuso adequada, rate limit durável/global, quotas, orçamento de tokens/custos, termos e retenção dos provedores, base legal/consentimento, testes monitorados e rollback. Nenhuma credencial foi habilitada nesta publicação.

A pesquisa pública-only **não** representa reativação da IA e não escreve parecer nem responde por modelo; apresenta fontes e trechos para conferência humana.

## 5. O que a publicação não comprova

Os workflows comprovam os testes automatizados, build, deploy e smoke descritos. Não comprovam:

- teste manual de todas as jornadas no desktop e em diferentes aparelhos móveis;
- resultados de Core Web Vitals de campo ou análise de tráfego;
- acessibilidade auditada por leitor de tela em toda a aplicação;
- precisão jurídica dos resultados para todos os temas ou a disponibilidade contínua do índice público;
- revisão jurídica independente da política de privacidade/termos ou auditoria de retenção de terceiros.

Esses itens devem ser tratados como melhoria contínua, com evidências próprias.

## 6. Rollback

1. Preservar o link e os logs da execução que apresentou problema.
2. Se houver abuso ou falha da pesquisa pública, desabilitar `WEB_SEARCH_ENABLED` no ambiente do Worker e publicar a alteração controlada; a consulta local do site continua funcionando.
3. Se houver incidente da IA generativa, manter `AI_PUBLIC_ENABLED=false`; não há razão para ativá-la para restaurar a pesquisa-only.
4. Para reverter código, abrir Pull Request com a reversão necessária; não fazer force-push na `main`.
5. Após revisão e merge, aguardar os workflows de Pages e Worker e confirmar os resultados.
6. Revalidar o smoke de privacidade, a rota de pesquisa e a consulta local.

## 7. Próximas verificações de qualidade

- Revisão manual da página em desktop e mobile, navegação por teclado e leitor de tela.
- Testar consultas de temas distintos (DIFAL, ICMS-ST, PIS/COFINS, SPED, IBS/CBS), observar relevância e registrar consultas sem fontes.
- Monitorar disponibilidade e limites do índice público sem armazenar perguntas sensíveis.
- Melhorar controles de abuso se o volume justificar; preferir solução gratuita ou de custo aprovado.
- Medir Core Web Vitals e conversão de contato quando houver dados reais.
- Revisar periodicamente as fontes oficiais e as datas de atualização das tabelas fiscais.
