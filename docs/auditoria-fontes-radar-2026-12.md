# Auditoria das fontes do Radar Tributário — dezembro de 2026

**Data da verificação:** 16 de dezembro de 2026  
**Escopo:** 7 fontes ativas herdadas + nova fonte ConJur Tributário + 13 fontes monitoradas
(automáticas e editoriais) de `radar/sources.config.mjs`.  
**Método:** `npm run radar:doctor`, `npm run radar:collect -- --dry-run`, requisições HTTP
de verificação (sem scraping de artigos) e conferência de `robots.txt` pelo diagnóstico.

## Decisão geral

- Nenhuma das 7 fontes ativas foi removida ou substituída.
- A única fonte automática adicionada nesta etapa foi **ConJur — Tributário** (feed RSS oficial
  da seção Tributário), marcada como `naturezaFonte: analise_juridica`.
- Nenhuma outra fonte automatizada foi incluída (CONFAZ, DOU, Planalto e demais portais seguem
  monitorados editorialmente).
- As fontes que já funcionam foram preservadas sem alteração de URL ou seletor.
- Duas URLs de fontes monitoradas editoriais apresentaram falha e foram corrigidas para o
  endereço oficial ativo da mesma fonte: **SEFAZ** (link do CONFAZ com espaços codificados
  retornava 404) e **Simples Nacional** (domínio `www8.receitafederal.gov.br` não resolvia;
  portal oficial ativo em `www8.receita.fazenda.gov.br`). Não houve troca de fonte.

## Fontes ativas (coleta automática)

| Fonte | Tipo | Verificação em 16/12/2026 | Decisão |
|---|---|---|---|
| `rfb-noticias` — Receita Federal | RSS | OK — HTTP 200, feed válido; 15 itens no diagnóstico | Preservada |
| `cgibs-noticias` — CGIBS Notícias | RSS | OK — HTTP 200 (uma primeira tentativa da auditoria falhou por rede e a repetição retornou RSS 2.0); 10 itens | Preservada |
| `cgibs-atos-conjuntos` | HTML | OK — HTTP 200, robots sem restrição, 15 itens | Preservada |
| `cgibs-atos-tecnicos` | HTML | OK — HTTP 200, robots sem restrição, 15 itens | Preservada |
| `cgibs-resolucoes` | HTML | OK — HTTP 200, robots sem restrição, 24 itens | Preservada |
| `cgibs-regulamentos` | HTML | OK — HTTP 200, robots sem restrição, 4 itens | Preservada |
| `nfse-noticias` — Portal Nacional da NFS-e | JSON (API Plone) | OK — HTTP 200, JSON válido, 24 itens | Preservada |
| `conjur-tributario` — ConJur Tributário | RSS | OK — HTTP 200, RSS 2.0, 10 itens; robots sem restrição; somente o feed, sem baixar a página do artigo | Adicionada como análise jurídica complementar |

### Coleta simulada completa (16/12/2026)

`npm run radar:collect -- --dry-run`: **8 fontes ativas**, todas OK. Resultado: 1 item novo em
`cgibs-noticias` e 10 itens novos em `conjur-tributario` (11 novos no total, sem duplicação).
Como a simulação não grava, o acervo publicado permaneceu com 50 notícias e o estado de
deduplicação do coletor manteve 60 entradas. Falha isolada de qualquer fonte é tratada pelo
coletor sem interromper as demais.

## Fontes monitoradas (sem nova automação)

| Fonte | Coleta automática | Verificação em 16/12/2026 | Observação |
|---|---|---|---|
| Receita Federal (`rfb`) | Sim (via `rfb-noticias`) | HTTP 200 | Portal institucional; notícias vêm do feed ativo |
| Comitê Gestor do IBS (`cgibs`) | Sim (via fontes CGIBS) | HTTP 200 (redireciona para `/inicial`) | Portal institucional |
| Portal Nacional da NFS-e (`nfse`) | Sim (via `nfse-noticias`) | HTTP 200 | Página de notícias |
| ConJur Tributário (`conjur`) | Sim (via `conjur-tributario`) | HTTP 200 | Página da seção e feed RSS |
| Ministério da Fazenda (`fazenda`) | Não | HTTP 200 | Sem feed estável; conferência editorial |
| Reforma Tributária do Consumo — RFB (`reforma`) | Não | HTTP 200 | Página de referência; conferência editorial |
| CONFAZ (`confaz`) | Não | HTTP 200 | Boletim/convênios; conferência editorial |
| Diário Oficial da União (`dou`) | Não | HTTP 200 com redirecionamento para `gov.br/imprensanacional` | Sem feed estável; consulta manual. Observação atualizada na auditoria |
| Portal Nacional da NF-e (`nfe`) | Não | Falha de TLS no cliente Node (`UNABLE_TO_GET_ISSUER_CERT_LOCALLY`) | Mantido como conferência editorial; não promovido a automático |
| Portal Nacional do CT-e (`cte`) | Não | HTTP 200 | Sem feed estável; conferência editorial |
| Secretarias Estaduais de Fazenda (`sefaz`) | Não | URL antiga retornava 404; URL corrigida do CONFAZ retornou HTTP 200 | Mesma fonte, link corrigido; conferência editorial por UF |
| Simples Nacional (`simples`) | Não | Domínio antigo não resolvia (DNS/timeout); portal oficial ativo retornou HTTP 200 | Mesma fonte, URL atualizada para `www8.receita.fazenda.gov.br/simplesnacional/` |
| Planalto — Legislação (`planalto`) | Não | HTTP 200 | Textos legais citados por link oficial |

## Limites e cuidados

- A ConJur é **análise jurídica complementar**: não é ato oficial, não confirma obrigação
  tributária por si só e é sempre separada da informação oficial no Radar.
- A coleta da ConJur usa apenas o feed RSS da seção Tributário, sem enriquecimento na página do
  artigo e sem reproduzir o texto integral.
- Fontes mantidas em conferência editorial não são apresentadas como coleta automática.
- Recomenda-se repetir `npm run radar:doctor` e a checagem das URLs monitoradas a cada revisão
  trimestral ou quando um workflow acusar falha recorrente.
