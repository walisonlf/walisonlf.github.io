# Relatório de Evolução — WLF Intelligence 2.0

- **Data desta rodada:** 18 de dezembro de 2026
- **Responsável:** Walison Leopoldino Ferreira
- **Branch local:** `auditoria-integral-wlf`
- **Natureza:** execução exclusivamente local, sem push, merge ou deploy
- **Escopo:** preservação da plataforma local existente, evolução com fontes públicas oficiais, validação contextual XML/CSV/SPED, governança de fontes, preparação da API CBS e documentação/testes.

> **Critério de evidência:** só é declarado concluído e testado o que foi executado nesta máquina ou coberto por teste automatizado local. Dados públicos foram confirmados por HTTP quando indicado; quando o ambiente local não conseguiu acessar uma fonte, isso está registrado como limitação, sem inventar resultado.

---

## 1. Estado inicial

- Repositório: `C:\Users\tatit\OneDrive\Desktop\SITE\WLF_SOLUCOES_FISCAIS`, branch `auditoria-integral-wlf`, HEAD `caf6ac7`.
- `main` e `origin/main` confirmados em `81c0d7151499bcdb835703143c72da5fbe2faea9` (`81c0d71`).
- Quatro commits locais já existentes e preservados: `ccd34a4`, `ca8f0bc`, `3e1365c`, `caf6ac7`.
- Estado de referência confirmado: **230 testes** (230 pass, 0 fail), **152 páginas**, **7.194 links internos**, SEO com 149 indexáveis e 3 noindex, `astro check` com 0 erros e 2 hints, 14 ferramentas/atividades, IA externa desligada, smokes locais aprovados.
- Nenhum push, merge, deploy, alteração de produção/Cloudflare/DNS/secrets, ativação de IA/NVIDIA ou contratação de serviço pago ocorreu antes ou durante esta rodada.

## 2. Estado final

- **Testes:** `npm run verify` EXIT 0 — **273 testes** (273 pass, 0 fail), `astro check` 0 erros, build **153 páginas**, `check:links` **7.383 referências internas OK**, `check:seo` OK (150 indexáveis, 3 noindex) sem avisos.
- **Novas funcionalidades:** registro central de tabelas/fontes com hash e histórico; scripts de coleta/atualização/comparação em dry-run com escrita atômica; workflows separados de dados e fontes; página `/fontes-e-tabelas`; validação contextual de CFOP/CEST e `tipoAchado`; validador estrutural SPED local com painel de upload; governança de fontes; contratos e testes da API CBS bloqueada por credencial; relatório e documentação atualizados.
- **Preservado:** 14 atividades, 11 intenções, 3 trilhas, workspace por etapas, limpeza total, relatórios, cálculos, diagnóstico, buscas determinísticas, design azul-marinho/dourado/branco/neutros, rotas de ferramentas, privacidade e IA externa desligada.
- Todas as alterações estão em commits locais temáticos (item 26); nada foi enviado ao repositório remoto.

## 3. Commits preservados

- Históricos em `main`: `f1ddc40`, `8b03cbb`, `0934a89`, `8b0da05`, `542aaf8`, `4fd4423`, além de `81c0d71` como topo de `main`/`origin/main`.
- Locais pré-existentes na branch `auditoria-integral-wlf`: `ccd34a4`, `ca8f0bc`, `3e1365c`, `caf6ac7`.
- Nenhum reset, rebase, checkout destrutivo, limpeza de arquivos ou reescrita de histórico foi executado.

## 4. Funcionalidades existentes confirmadas

| Funcionalidade | Evidência local |
|---|---|
| 14 atividades em 3 trilhas e 11 intenções | `tests/assistente-plataforma.test.ts` 20/20; build contém 14 marcadores `data-assistente-atividade` e 3 modos. |
| Base sem casos fictícios no motor do Assistente | `tests/assistente-fiscal.test.ts`; 82 entradas sem notícias / 122 no build com Radar. |
| Tabelas oficiais NCM e classificação IBS/CBS | 10.516 NCM e 18 CST / 173 cClassTrib; consultas e vínculo CST × cClassTrib testados. |
| Leitura local de XML de NF-e e CSV | Processamento no navegador, sem envio; CDP local confirmou XML lido com 0 requisições. |
| Cálculos de margem/split/cenários, riscos, Reforma, obrigações, diagnóstico e relatórios | Testes puros da plataforma e do plano de análise/relatório passando. |
| Workspace por etapas, limpeza e privacidade | Cenários de plataforma + CDP local; limpeza específica e global OK. |
| IA externa desligada / Worker fail-closed | `AI_PUBLIC_ENABLED="false"`, HTML sem endpoint do Worker, smoke local com POST 503 e `providerCalls=0`. |
| Radar Tributário e calendário | Testes `radar*.test.ts`, `calendario.test.ts` e CDP local aprovados. |
| 14 rotas de ferramentas e SEO | `check:links` e `check:seo` OK; rotas testadas em CDP local. |

## 5. Funcionalidades aprimoradas

- **XML NF-e:** validação de CFOP no formato de 4 dígitos e no contexto de operação (entrada/saída, interna/interestadual/exterior) e CEST no formato de 7 dígitos, além da validação já existente de NCM, CST IBS/CBS, cClassTrib e vínculo oficial.
- **CSV de cadastro:** novas colunas opcionais `cest`, `tipoOperacao`, `ufOrigem`, `ufDestino`; validação contextual de CFOP e formato de CEST, mantendo limite de 1 MB / 2.000 linhas e leitura local.
- **Achados:** todo achado de XML/CSV/SPED recebe `tipoAchado` explícito (`erro-estrutural`, `codigo-inexistente`, `codigo-fora-de-contexto`, `divergencia-relacionamento`, `risco`, `analise-complementar`), exibido na interface.
- **Tabelas oficiais:** metadados de hash (`hashConteudo`), data de consulta e origem passaram a acompanhar os arquivos versionados; registro central com integridade verificada no build.
- **Fontes de referência:** datas separadas entre publicação (leis), consulta (portais) e atualização; governança automática de domínio oficial, HTTPS, datas e conteúdo.
- **Fixture técnica de XML:** CFOP ajustado para `6102`, coerente com operação interestadual MG→SP (antes `5102` era usado na mesma operação); cenário de plataforma atualizado.
- **Workflow do Radar:** ganhou input `dry_run` e execução `--dry-run`, mantendo coleta real no agendamento e PR sem push direto em `main`.

## 6. Funcionalidades novas

- `src/lib/assistente/registro-tabelas.ts`: registro central, hash FNV-1a 64 bits (não criptográfico), histórico, método de coleta, evidência e verificação de integridade.
- `src/lib/assistente/codigos-fiscais.ts`: validação de formato/contexto de CFOP e formato de CEST.
- `src/lib/assistente/sped.ts`: validador estrutural local de EFD ICMS/IPI e EFD-Contribuições.
- `src/lib/assistente/governanca-fontes.ts`: governança de fontes e conteúdo (sem prova social/promessa inventada).
- `src/lib/cbs/contratos.ts`: contratos, configuração sanitizada e cliente fail-closed da API CBS.
- `scripts/tabelas/`: `verificar-tabelas.mjs`, `atualizar-ncm.mjs`, `atualizar-classificacao.mjs`, `monitorar-fontes.mjs` e módulos internos.
- Workflows `.github/workflows/dados-ncm.yml`, `dados-classificacao.yml`, `fontes-cfop.yml`, `fontes-sped.yml`, `fontes-nfse.yml`.
- Página `/fontes-e-tabelas` com transparência, integridade, governança, pendências e método.
- Painel de upload local de SPED na página do Assistente e exibição de tipo/hash/evidência das fontes.
- `docs/api-cbs.md`, testes novos (item 15) e este relatório.

### Classificação das funcionalidades

| Funcionalidade | Classificação | Justificativa/evidência |
|---|---|---|
| Plataforma local (14 atividades, 11 intenções, 3 trilhas, workspace, limpeza, relatórios, cálculos) | **CONCLUÍDO E TESTADO** | 273 testes, build 153 páginas, CDP local aprovado. |
| Base do Assistente sem fictícios | **CONCLUÍDO E TESTADO** | Testes de base/plataforma e inspeção da massa técnica. |
| Tabelas NCM e classificação IBS/CBS + registro central + integridade | **CONCLUÍDO E TESTADO** | Testes unitários, `tabelas:verificar` OK, hashes conferem. |
| Validação XML/CSV contextual e `tipoAchado` | **CONCLUÍDO E TESTADO** | Testes `validacao-contextual`, `nfe-xml`, `plataforma`; build/TS OK. |
| Rótulos de `tipoAchado` e metadados de fontes na UI | **CONCLUÍDO PARCIALMENTE** | Renderização tipada/build OK; sem teste CDP dedicado a cada rótulo novo. |
| Validador estrutural SPED (regras implementadas) | **CONCLUÍDO E TESTADO** | 8 testes unitários; fixture técnica sintética sem PII. |
| Painel de upload SPED na página | **CONCLUÍDO PARCIALMENTE** | Marcadores presentes no build e script tipado; upload não exercitado por CDP dedicado nesta rodada. |
| Cobertura completa de leiautes SPED / PVA | **NÃO IMPLEMENTADO** | Apenas regras estruturais graduais documentadas; limitação declarada. |
| Scripts de coleta/comparação NCM e classificação (dry-run, escrita atômica) | **CONCLUÍDO E TESTADO** | 7 testes de scripts + execuções reais em dry-run sem alteração. |
| Monitoramento de disponibilidade das 5 fontes | **CONCLUÍDO E TESTADO** | `fontes:monitorar`: 5/5 fontes acessíveis, somente leitura. |
| Workflows GitHub Actions de dados/fontes/Radar | **IMPLEMENTADO, MAS NÃO VALIDADO EXTERNAMENTE** | YAMLs criados/revisados; não executados no GitHub porque não houve push. |
| Página `/fontes-e-tabelas` | **CONCLUÍDO E TESTADO** | Build/links/SEO OK; marcadores de governança e integridade conferidos. |
| Governança de fontes | **CONCLUÍDO E TESTADO** | 8 testes; auditoria das fontes de referência com 0 problemas. |
| Tabela estruturada de CFOP | **BLOQUEADO POR FONTE** | CONFAZ responde HTTP 200, mas publica histórico em HTML sem tabela estruturada estável. |
| Biblioteca estruturada de leiautes SPED | **BLOQUEADO POR FONTE** | Portal oficial responde em HTTP (HTTPS com timeout neste ambiente), sem pacote estruturado estável integrado. |
| Validação de leiaute nacional da NFS-e (IBS/CBS) | **BLOQUEADO POR FONTE** | Documentação oficial acessível, mas leiaute/campos ainda não validados como base local. |
| Contratos e testes da API CBS | **CONCLUÍDO E TESTADO** | 4 testes unitários sem rede; token não exposto; fail-closed. |
| Integração real com a API CBS | **BLOQUEADO POR CREDENCIAL** | Sem token/URL/ambiente/credenciamento; nenhuma chamada feita. |
| Pesquisa externa normativa via busca pública (sem IA generativa) | **IMPLEMENTADO E TESTADO** | `POST /pesquisar` usa consulta isolada, consentimento explícito, allowlist HTTPS e até quatro resultados; smoke de produção confirmou pesquisa operacional. A geração de respostas por IA permanece desligada e não está implementada no Assistente público. |
| Diagnóstico existente e relatórios | **CONCLUÍDO E TESTADO** | Cenários puros e plano de análise/relatório passando. |
| Enriquecimento do diagnóstico por dados abertos (Receita/dados.gov.br) | **PENDENTE** | Portais acessíveis (HTTP 200), mas integração exige fonte oficial de CNPJ e tratamento LGPD; sem PII de terceiros no repositório. |
| Radar Tributário conectado à base | **CONCLUÍDO E TESTADO** | Testes de Radar/editorial/experiência e CDP local. |
| Workflow `radar.yml` com `dry_run` | **IMPLEMENTADO, MAS NÃO VALIDADO EXTERNAMENTE** | Alteração local; execução real no GitHub depende de push autorizado. |
| Segurança/privacidade locais (XML/CSV/SPED, PII, kill switch) | **CONCLUÍDO E TESTADO** | Smoke local, 273 testes, CDP local, build sem endpoint. |
| Comportamento do Worker/Cloudflare em produção | **IMPLEMENTADO, MAS NÃO VALIDADO EXTERNAMENTE** | Depende de deploy autorizado; painel Cloudflare inacessível. |
| IA externa / NVIDIA | **CONCLUÍDO E TESTADO** (manter desligada) / reativação **NÃO IMPLEMENTADO** | `AI_PUBLIC_ENABLED="false"`, sem endpoint; `live-assistant-smoke` não executado. |
| Avaliação de projetos open source | **CONCLUÍDO E TESTADO** | Licenças e atividade consultadas via API pública do GitHub; nenhum código/dependência incorporado. |

## 7. Integrações realizadas

- XML de NF-e e CSV de cadastro integrados às tabelas oficiais reais (NCM, CST IBS/CBS, cClassTrib e vínculo), agora com CFOP contextual, CEST e `tipoAchado`.
- SPED integrado à interface do Assistente com validação estrutural 100% local.
- Registro de tabelas integrado à página `/fontes-e-tabelas` e às fontes rastreáveis exibidas em respostas e relatórios.
- Fontes de referência integradas à auditoria de governança; `fontesDeReferencia` filtra fontes com problema crítico.
- Scripts de tabelas integrados ao `package.json` e ao `verificar`/`testes`; workflows de dados conectados a PR condicionado a check/test.
- Módulo CBS isolado em `src/lib/cbs/` (sem integração de rede, sem Worker, sem UI que simule consulta oficial).
- Navegação principal, rodapé e nota do Assistente conectados à página de transparência.

## 8. Fontes públicas consultadas

| Fonte | URL | Resultado desta rodada |
|---|---|---|
| NCM — Portal Único Siscomex | `https://portalunico.siscomex.gov.br/classif/api/publico/nomenclatura/download/json` | HTTP 200; ~3,15 MB; 15.157 nomenclaturas; 10.516 códigos de 8 dígitos; vigência “Vigente em 18/12/2026”; ato Resolução Gecex nº 948/2026. |
| Classificação IBS/CBS — Portal DF-e SVRS | `https://dfe-portal.svrs.rs.gov.br/CFF/ClassificacaoTributaria` | HTTP 200; ~4,19 MB; bloco `dadosOriginais` presente; 18 CST e 173 cClassTrib; maior data de publicação 30/10/2026; IT 2025.002 v1.71. |
| CFOP — CONFAZ | `https://www.confaz.fazenda.gov.br/legislacao/ajustes/sinief/cfop_cvsn_70_vigente` | HTTP 200; ~392 KB; página HTML com histórico de redações, sem tabela estruturada estável. |
| SPED — Receita Federal | `http://sped.rfb.gov.br/` | HTTP 200 (~31 KB); HTTPS apresentou timeout neste ambiente. |
| NFS-e — portal oficial | `https://www.gov.br/nfse/pt-br` e `/biblioteca/documentacao-tecnica` | HTTP 200; documentação catalogada, sem extração de leiaute. |
| SPED — gov.br | `https://www.gov.br/sped/pt-br` | HTTP 200; catalogado. |
| Dados abertos — Receita Federal | `https://www.gov.br/receitafederal/dados` | HTTP 200; apenas catalogado. |
| Portal de dados abertos | `https://dados.gov.br/` | HTTP 200; apenas catalogado. |
| Documentação da Apuração CBS | `https://docs.receitafederal.gov.br/apuracao-cbs/` | HTTP 200 (título “Documentação da apuração CBS”); apenas verificado que está no ar, sem extração de contrato oficial. |
| CGIBS | `https://www.cgibs.gov.br/` | HTTP 200 com redirecionamento para `/inicial`. |
| Imprensa Nacional / DOU | `https://www.in.gov.br/` | HTTP 200 com redirecionamento para `https://www.gov.br/imprensanacional/pt-br`. |
| CONFAZ — portal | `https://www.confaz.fazenda.gov.br/` | HTTP 200. |
| Planalto (URLs da EC 132/2023 e LC 214/2025) | `https://www.planalto.gov.br/...` | Falha de rede do ambiente (`ECONNRESET`) nesta rodada; URLs mantidas no registro oficial, sem alteração de data ou conteúdo. |
| Portal Nacional da NF-e | `https://www.nfe.fazenda.gov.br/portal/` | Falha de TLS do ambiente (`UNABLE_TO_GET_ISSUER_CERT_LOCALLY`) nesta rodada; fonte mantida como referência oficial, sem coleta automática. |
| Repositórios open source | `github.com/brasil-fiscal` e `github.com/nfephp-org/sped-nfe` | Consulta à API pública do GitHub em 18/12/2026 (item 14). |

## 9. Fontes públicas integradas

- **NCM/Siscomex:** tabela versionada em `src/data/tabelas/ncm-oficial.ts` (10.516 códigos), com hash, vigência, ato, data de consulta e método de coleta; consultada por XML, CSV, códigos manuais e página de transparência.
- **Classificação Tributária IBS/CBS — SVRS:** tabela versionada em `src/data/tabelas/classificacao-tributaria-oficial.ts` (18 CST, 173 cClassTrib e vínculo), com metadados de IT/ato/datas/hash; consultada por XML, CSV, códigos manuais e transparência.
- **Fontes oficiais de referência:** EC 132/2023, LC 214/2025, página da Reforma Tributária da RFB, CGIBS, Portal Nacional da NF-e, Portal Nacional da NFS-e e CONFAZ permanecem no catálogo de referência com data de publicação (leis) ou de consulta (portais) e passam pela auditoria de governança.

## 10. Fontes apenas catalogadas

- CFOP (CONFAZ): sem tabela estruturada integrada; validação local atual cobre apenas formato e contexto.
- Leiautes SPED (EFD ICMS/IPI e EFD-Contribuições): sem biblioteca estruturada completa integrada; validador local cobre apenas regras estruturais documentadas.
- Leiaute nacional da NFS-e (incluindo IBS/CBS): não validado como base local.
- Dados abertos da Receita Federal e `dados.gov.br`: catalogados para futuro enriquecimento do diagnóstico, sem integração nesta rodada.
- Documentação da API de Apuração da CBS: catalogada; contrato oficial não incorporado.

## 11. Tabelas atualizadas

- **NCM:** `tabelas:atualizar-ncm` em dry-run baixou a fonte oficial e comparou com a tabela versionada: 10.516 códigos, **+0 / -0**, nenhum metadado alterado; hash `d47660e0406dc11e`. Nenhum arquivo alterado.
- **Classificação IBS/CBS:** `tabelas:atualizar-classificacao` em dry-run: 18 CST, 173 cClassTrib, sem alteração estrutural, **0 vínculos alterados**, **10 diferenças de redação** entre o HTML oficial e a base curada; as diferenças **não foram gravadas** (exigiriam revisão e `--incluir-descricoes`). Hash `37a0d8215d80aa99`.
- **Metadados versionados:** as tabelas passaram a carregar `hashConteudo` e `consultadoEm`, conferidos por `verificarIntegridadeTabelas()`; snapshots anteriores não existem no repositório (histórico registra a primeira versão conhecida).

## 12. Versões e vigências

- **NCM:** “Vigente em 18/12/2026”; ato de referência da fonte: Resolução Gecex nº 948/2026; data de atualização da fonte 18/12/2026; consulta registrada em 18/12/2026; 10.516 códigos de 8 dígitos. O vínculo é com o arquivo oficial JSON efetivamente baixado e seus metadados (`Data_Ultima_Atualizacao_NCM` e `Ato`), não apenas com a resolução citada.
- **Classificação IBS/CBS:** IT 2025.002 v1.71; Ato Técnico Conjunto RFB/SUFIS/CGIBS/Diretoria-Executiva nº 10 de 29/10/2026; publicado em 30/10/2026; maior data de publicação dos registros 30/10/2026; consulta registrada em 18/12/2026; 18 CST e 173 cClassTrib.
- **Limites declarados:** existência do código não confirma classificação fiscal correta, enquadramento, alíquota ou crédito; datas de publicação, assinatura/ato, atualização e consulta foram mantidas separadas.

## 13. Dependências adicionadas

- **Nenhuma dependência adicionada ou atualizada** nesta missão. `package.json` recebeu apenas scripts npm (`tabelas:*`, `fontes:monitorar`); `fast-xml-parser`, `cheerio`, TypeScript e Astro já estavam no projeto.
- Nenhuma biblioteca externa foi importada para dentro do código da plataforma.

## 14. Licenças analisadas

- **Brasil Fiscal** (`github.com/brasil-fiscal`, organização criada em 29/04/2026, 9 repositórios públicos consultados via API em 18/12/2026): repositórios `core`, `nfe`, `cte`, `mdfe`, `nfse`, `sintegra`, `sped-fiscal` e `sped-contribuicoes` sob licença **MIT**, em TypeScript, com atividade recente (últimos pushes em 01/05/2026 ou 13/12/2026). Não houve cópia de código — apenas avaliação de referência.
- **NFePHP/sped-nfe** (`github.com/nfephp-org/sped-nfe`): projeto PHP ativo (1.672 estrelas, push em 18/12/2026), licença **LGPL-3.0** (arquivo `LICENSE.md` com GNU Lesser General Public License v3; a API do GitHub retorna `NOASSERTION`). Não foi importado nem copiado para o projeto TypeScript.
- Nenhuma obrigação de atribuição foi criada porque nenhum código de terceiros foi incorporado.

## 15. Resultados dos testes

| Comando/verificação | Resultado real |
|---|---|
| `npm run check` | EXIT 0 — 0 erros (5 hints informativos, incluindo avisos de depreciação pré-existentes do `fast-xml-parser`). |
| `npm run test` | **273 testes, 273 pass, 0 fail** (`node --test "tests/*.test.ts"`). |
| `npm run build` | **153 páginas** geradas em `dist/`. |
| `npm run check:links` | **7.383 referências internas OK** em 153 páginas. |
| `npm run check:seo` | OK — 153 páginas (150 indexáveis, 3 noindex), sem avisos. |
| `npm run verify` | EXIT 0 (check + test + build + links + SEO). |
| `git diff --check` | EXIT 0 (sem erros de whitespace). |
| `npm run tabelas:verificar` | OK — 2 tabelas íntegras; NCM 10.516 / hash `d47660e0406dc11e`; classificação 191 registros / hash `37a0d8215d80aa99`; 3 fontes pendentes catalogadas. |
| `npm run tabelas:atualizar-ncm` (dry-run) | Sem alterações; 10.516 códigos; comparação +0/-0. |
| `npm run tabelas:atualizar-classificacao` (dry-run) | Sem alteração estrutural; 10 diferenças de redação não gravadas. |
| `npm run fontes:monitorar` | 5/5 fontes acessíveis; somente leitura. |
| Smoke local do Worker (`run-worker-smoke-local.mjs` + `tests/worker-privacy-smoke.mjs`) | Aprovado; POST 503; `providerCalls=0`; endpoint ausente no HTML. |
| CDP local (`funcional-modo-protegido.mjs`) | `aprovado: true`; 695 requisições locais; 0 hosts externos; 0 erros de console. |
| `tests/live-assistant-smoke.mjs` | Não executado (bloqueado por `ALLOW_LIVE_NVIDIA_TESTS`; IA externa desligada). |

**Separação dos tipos de teste:**

1. **Unitários:** suíte `tests/*.test.ts` (273), incluindo 7 arquivos novos: `tabelas-oficiais` (6), `codigos-fiscais` (3), `tabelas-scripts` (7), `sped` (8), `validacao-contextual` (7), `governanca-fontes` (8) e `cbs-contratos` (4).
2. **Integração local:** `assistente-plataforma` (motor + fluxos), `ia-proxy-search-integration`, testes de scripts com geração/comparação e smoke local do Worker.
3. **Dados públicos reais:** execuções registradas de `tabelas:verificar`, dry-runs de NCM/classificação e `fontes:monitorar` (mantidos fora do `npm test` para a suíte não depender de rede).
4. **Navegador:** script CDP local com Edge headless sobre build + Worker local (`aprovado: true`), incluindo layout/responsividade e verificação de 0 requisições externas.
5. **Segurança/privacidade:** `tests/worker-privacy-smoke.mjs` local, testes de PII/limites/kill switch e bloqueio de conteúdo fictício.
6. **IA real:** não executado; `live-assistant-smoke.mjs` permanece bloqueado por variável não definida e autorização formal.

## 16. Problemas encontrados

- 3 falhas de expectativa em `tests/sped.test.ts` (bloco `0001` pertence ao bloco `0`; ordem da mensagem de CFOP fora de contexto; teste de data inválida alterava `DT_INI` em vez de `DT_FIN`, caindo em “não identificado”).
- 9 erros de TypeScript em `tests/tabelas-scripts.test.ts` (`astro check`): parâmetros implícitos e campos obrigatórios ausentes em chamadas de teste.
- Aviso de SEO: descrição de `/fontes-e-tabelas/` com 179 caracteres.
- Duas expectativas de teste de governança desalinhadas: `idsComAlerta` incluía fontes já críticas; fixture de alerta também disparava erro crítico de datas.
- `ref-rfb-reforma` estava classificada como `legislacao` apesar de ser página oficial dinâmica, e portais usavam data fixa `2026-01-01` sem indicação de consulta.
- Fonte NCM/classificação: 10 diferenças de redação na página HTML da SVRS em relação à base curada; nenhuma gravada automaticamente.
- Acesso externo instável neste ambiente para Planalto (`ECONNRESET`) e Portal NF-e (certificado TLS local); SPED em HTTPS com timeout (HTTP OK).
- Aviso pré-existente de depreciação do `XMLValidator` do `fast-xml-parser` (não alterado para não trocar dependência sem necessidade).

## 17. Problemas corrigidos

- Corrigidas as 3 falhas de SPED e ajustada a detecção de tipo para reconhecer formato de data mesmo inválido, permitindo que a validação de período reporte o erro correto em vez de “arquivo não identificado”. `tests/sped.test.ts` 8/8.
- Corrigidos os 9 erros de TypeScript em `tests/tabelas-scripts.test.ts`: tipagem de callbacks e preenchimento de `fonteNome`, `fonteUrl`, `consultadoEm`. `astro check` 0 erros.
- Descrição de `/fontes-e-tabelas/` reduzida para dentro do limite; `check:seo` sem avisos.
- `idsComAlerta` passou a excluir fontes com problema crítico; teste de lote ajustado com cenários distintos de alerta e erro.
- `ref-rfb-reforma` reclassificada como `regulamentacao`; portais passaram a declarar `dataConsulta: 2026-12-18` e texto de consulta, enquanto EC 132/2023 e LC 214/2025 mantêm `dataPublicacao` igual à data do ato.
- Fixture `nfe-tecnica-55.xml` com CFOP `6102` coerente com operação interestadual MG→SP; testes de XML/plataforma ajustados.
- Scripts de atualização com escrita atômica, verificação pós-gravação e restauração já cobertos por testes; execuções reais em dry-run confirmaram que nenhuma tabela válida é substituída em caso de divergência (10 redações não gravadas).

## 18. Problemas pendentes

- **Publicação/merge/deploy:** bloqueados por ausência de autorização formal; workflows não rodaram no GitHub; comportamento de produção do Worker (HTTP 400/503 reais) não comprovado após deploy.
- **CFOP:** sem tabela oficial estruturada estável no CONFAZ; a plataforma não confirma existência do código.
- **SPED:** validação apenas estrutural parcial; cobertura completa dos leiautes e PVA não implementada; upload no navegador não exercitado por teste CDP dedicado.
- **NFS-e:** leiaute nacional/IBS-CBS não validado.
- **Classificação IBS/CBS:** 10 diferenças de redação pendentes de revisão humana antes de qualquer gravação.
- **API CBS:** credenciamento, contrato oficial e homologação pendentes (BLOQUEADO POR CREDENCIAL).
- **Diagnóstico empresarial:** enriquecimento por dados abertos pendente de fonte oficial de CNPJ e definição LGPD.
- **IA externa:** reativação depende dos 20 itens de `docs/plano-reativacao-ia.md`, revisão jurídica/LGPD e aprovação separada.
- **Cloudflare:** logs/observabilidade, Turnstile, rate limit durável/WAF, DPA/retenção e secret `RADAR_PR_TOKEN` continuam inacessíveis/pendentes.
- **Histórico de snapshots:** apenas a versão inicial conhecida está registrada; versões anteriores não foram arquivadas.

## 19. Segurança

- IA externa desligada em todas as camadas: `AI_PUBLIC_ENABLED="false"`, `PUBLIC_IA_ENABLED=false`, HTML sem endpoint do Worker, Worker fail-closed (503 antes de corpo/provedor).
- Nenhum secret, variável Cloudflare, DNS ou produção foi alterado; nenhum novo secret foi criado.
- `CBS_API_ENABLED`/`CBS_API_TOKEN` não foram definidos; módulo CBS não lê ambiente diretamente, não usa rede e não expõe token.
- Scripts de dados não gravam sem `--gravar`, usam escrita atômica/restauração e não publicam em `main`; workflows abrem PR e dependem de `check`/`test`.
- Governança bloqueia HTTP sem TLS, domínio não oficial (quando exigido), datas futuras/incoerentes e conteúdo com prova social/promessa inventada.
- Build continua sem bundle de IA ou endpoint externo; CDP registrou 0 hosts externos.

## 20. Privacidade

- XML (até 1 MB), CSV (até 1 MB/2.000 linhas) e SPED (até 5 MB) são lidos somente no navegador, sem upload, armazenamento ou transmissão.
- Achados de XML/CSV/SPED e a base do Assistente não reproduzem PII desnecessária; o validador SPED não ecoa CNPJ, CPF, nome ou IE (teste dedicado).
- Nenhum dado real de cliente/empresa foi inserido no repositório; fixtures técnicas são sintéticas e identificadas; tabelas oficiais são dados públicos.
- Nenhum cookie, `localStorage` ou `sessionStorage` novo foi introduzido; estado da plataforma permanece em memória até limpeza/recarga.
- PII de terceiros em dados abertos não é usada; o enriquecimento futuro exigirá minimização e base legal (LGPD).

## 21. Custos

- **R$ 0 adicionais:** nenhum serviço pago contratado, nenhuma chamada à NVIDIA/API paga, nenhum recurso de nuvem provisionado.
- Apenas requisições públicas e gratuitas (Siscomex, SVRS, CONFAZ, portais gov.br, API pública do GitHub) e execução local.
- A reativação futura da IA ou integração CBS terá custos/credenciais a avaliar antes da ativação; nada foi orçado como gasto realizado.

## 22. Situação da IA externa

- **Desligada e bloqueada:** `AI_PUBLIC_ENABLED="false"`, `PUBLIC_IA_ENABLED=false`, endpoint vazio no HTML, sem chamadas ao provedor.
- `tests/live-assistant-smoke.mjs` não foi executado; `ALLOW_LIVE_NVIDIA_TESTS` não foi definido.
- A arquitetura para IA avançada permanece preparada apenas no nível de governança/plano (20 itens de `docs/plano-reativacao-ia.md` + busca local + fontes rastreáveis + validação determinística); nenhuma reativação foi feita.

## 23. Situação da API CBS

- **BLOQUEADO POR CREDENCIAL.**
- Existem: contratos internos comentados (`src/lib/cbs/contratos.ts`), 4 testes unitários sem rede, documentação (`docs/api-cbs.md`), política fail-closed e validação local de competência/rascunho.
- Não existem: `CBS_API_TOKEN`, `CBS_API_URL`, `CBS_API_AMBIENTE`, `CBS_API_ENABLED=true`, transporte HTTP, autenticação real, contrato oficial presumido ou integração no Worker/UI.
- Nenhuma chamada real ou simulada foi apresentada como consulta oficial; nenhum dado de apuração foi inventado.

## 24. Situação do SPED

- **Implementado e testado (estrutural local):** `src/lib/assistente/sped.ts` + painel de upload + 8 testes unitários.
- Cobre: identificação do tipo por `0000`, delimitadores/REG, `0000`/`9999`, `QTD_LIN`, datas do período, presença de CNPJ/UF sem exibição, relação `C100`→`C170`, formato/contexto de CFOP e formato de CST ICMS/PIS-Cofins.
- **Limitação:** não é o PVA oficial, não valida todos os registros/leiautes, assinatura, transmissão ou recibo; não promete auditoria completa. A biblioteca estruturada completa de leiautes permanece **BLOQUEADO POR FONTE** (portal oficial em HTTP, sem pacote estruturado estável) e a cobertura completa está **NÃO IMPLEMENTADA**.

## 25. Estado final da branch

- Branch atual: `auditoria-integral-wlf`.
- `main` e `origin/main`: `81c0d7151499bcdb835703143c72da5fbe2faea9` (inalterados).
- Commits locais adicionais desta missão listados no item 26; este relatório foi incluído no commit de documentação seguinte.
- Árvore de trabalho: alterações locais commitadas em lotes temáticos; nenhum arquivo de produção remoto alterado.
- IA externa continua desligada; API CBS bloqueada por credencial; fontes CFOP/SPED/NFS-e pendentes de base estruturada.

## 26. Commits locais adicionais

*(Preenchido após a criação dos commits temáticos; este relatório integra o commit de documentação seguinte.)*

- `e9c2d11` — feat(tabelas): registra proveniencia, integridade e coleta controlada das tabelas oficiais
- `f43fc92` — feat(assistente): valida CFOP e CEST com contexto e classifica o tipo de achado
- `9e0d0bb` — feat(assistente): valida arquivos SPED localmente e exibe proveniencia das fontes
- `e9e56a4` — feat(fontes): adiciona governanca de datas, dominios oficiais e conteudo das fontes
- `15ae547` — feat(transparencia): publica pagina de fontes e tabelas oficiais com auditoria de integridade
- `13ed5fe` — feat(cbs): prepara contratos fail-closed da API de apuracao da CBS
- Commit final de documentação (este relatório e os documentos atualizados de assistente, segurança, auditoria e README) é o commit imediatamente seguinte na branch `auditoria-integral-wlf`.

## 27. Confirmação de ausência de push, merge e deploy

Confirmado: **nenhum** `git push`, merge, deploy, `wrangler deploy`, publicação do site, alteração de produção/Cloudflare/DNS/secrets, ativação de IA externa/NVIDIA ou contratação de serviço pago foi realizado. `origin/main` e `main` permanecem em `81c0d71`. Todas as alterações são commits exclusivamente locais na branch `auditoria-integral-wlf`.

---

## 28. Revisão complementar na branch remota — 18/12/2026

Após a publicação da branch `auditoria-integral-wlf` no GitHub, foi realizada uma revisão complementar diretamente no repositório. As alterações abaixo foram feitas somente nesta branch e não foram mescladas na `main`.

- A comparação de classificação IBS/CBS passou a retornar cada diferença de descrição individualmente, distinguindo CST e cClassTrib, com código, redação anterior e redação encontrada. O script de atualização imprime até 30 diferenças para revisão humana; diferenças continuam sem gravação automática.
- O checksum de integridade das tabelas foi migrado de FNV-1a 64 bits para SHA-256. Os metadados das tabelas NCM e classificação foram recalculados e os testes passaram a exigir 64 caracteres e vetores conhecidos de SHA-256.
- A página de transparência esclarece que SHA-256 ajuda a detectar alteração do conteúdo versionado, mas não comprova sozinho a origem do arquivo nem substitui assinatura digital.
- Os testes foram atualizados para cobrir diferenças individuais de redação em cClassTrib e CST.

Hashes SHA-256 registrados nesta revisão:
- NCM (10.516 códigos): `61c843070a533f973b29ebdd73b847a5781cbdc77e08fd2e567677eb70e08706`.
- Classificação (18 CST + 173 cClassTrib): `fcab64cead3a385a1198af01b276d4979b6043a65d4f2891f9723f36d49adc15`.

Commits complementares:
- `950476c` — detalha diferenças de descrição da classificação.
- `f56a3f2` — exibe diferenças no script de atualização.
- `948c4fb` — adiciona testes para as diferenças individuais.
- `394ab8d` — migra a função de checksum para SHA-256.
- `b53a8c9` — atualiza checksum da tabela NCM.
- `0da2a0b` — atualiza checksum da classificação.
- `e63d7e8` — atualiza testes com vetores SHA-256.
- `b6d4709` — ajusta testes dos scripts para hashes de 64 caracteres.
- `70c56e8` — atualiza a explicação pública de integridade.
- `d5252a2` — reforça a tipagem e a leitura segura das constantes SHA-256.

**Validação desta revisão complementar:** GitHub Actions run `50350515976` concluiu com sucesso no commit `007dd142290c0cdc903f6f66db186fb581c37b7b`: `astro check`, 273 testes, build, dry-run do Worker, 7.576 referências internas e SEO em 157 páginas. Nenhum deploy foi executado.
---

## 29. Navegação do cabeçalho e reforço da validação contínua — 18/12/2026

Na revisão seguinte, foi identificado que o cabeçalho não oferecia um controle explícito de retorno à página inicial, apesar de a marca ser clicável. Foram implementados:

- Atalho **Início** com ícone de casa, permanentemente visível no cabeçalho em telas móveis.
- Link **Início** com ícone e rótulo no menu principal desktop.
- Estado de página atual com `aria-current`, nome acessível para o atalho móvel e foco visível.
- Ajustes de espaçamento, marca e controles para telas de até 380 px.
- Testes de regressão em `tests/header-navigation.test.ts`, cobrindo presença dos links, estados acessíveis, breakpoints e fechamento do menu com Escape.

Também foi reforçada a rotina de integridade:
- `npm run verify` agora inclui `npm run tabelas:verificar`.
- O workflow `verify-pr.yml` executa a verificação das tabelas como etapa própria, antes do build.

Commits desta etapa:
- `8a0aa0b` — adiciona ícone de início ao componente Icon.
- `0e930ee` — adiciona atalho Home ao cabeçalho em mobile e desktop.
- `bd920b7` — cria testes de regressão para navegação do cabeçalho.
- `d1c6381` — inclui integridade das tabelas no comando verify.
- `94bd122` — adiciona verificação de tabelas ao GitHub Actions.
- `ee331db` — ajusta cabeçalho para telas estreitas.
- `d60057e` e `bbaaff0` — refinam os testes responsivos.

**Validação GitHub Actions — run 100 (`50351726123`), commit `bbaaff01849612314205e48477da4929a34eabff`:**
- TypeScript e sintaxe dos smokes: aprovados.
- Testes: **275 aprovados, 0 falhas**.
- Integridade NCM: 10.516 códigos, SHA-256 confere.
- Integridade classificação IBS/CBS: 191 registros, SHA-256 confere.
- Build: **157 páginas**.
- Worker Wrangler: validação `--dry-run` aprovada, sem publicação.
- Links internos: **7.576 referências verificadas**.
- SEO: **157 páginas**, 154 indexáveis e 3 noindex, sem avisos.
- IA externa: `AI_PUBLIC_ENABLED=false`.

O PR #57 continua em rascunho, aberto, não mesclado e sem deploy. Na consulta final, o GitHub indicava `mergeable=true`; a branch tinha 38 commits à frente e 2 commits atrás de `main`, portanto o estado de comparação era divergente e deve ser reavaliado antes de qualquer merge.
---

## 30. Proteção dos fluxos de publicação — 18/12/2026

Uma revisão dos workflows de produção identificou dois pontos a corrigir: o gatilho do Worker ainda apontava para a fixture antiga `nfe-ficticia-55.xml`, já substituída por `nfe-tecnica-55.xml`, e os workflows permitiam `workflow_dispatch` em refs diferentes de `main` sem uma condição explícita no job.

Correções realizadas:
- O deploy do GitHub Pages agora exige `github.ref == 'refs/heads/main'` nos jobs de build e publicação.
- O deploy do Worker agora exige `github.ref == 'refs/heads/main'` e só executa após `npm run check`, `npm run test`, `npm run tabelas:verificar` e `node --check` do smoke de privacidade.
- O gatilho do Worker foi corrigido para observar `tests/fixtures/nfe-tecnica-55.xml`.
- O deploy do Pages também verifica a integridade das tabelas antes do build.
- Foram criados testes estáticos em `tests/deploy-workflows.test.ts` para proteger essas condições contra regressões.

Commits:
- `f3c3260` — restringe o deploy do Pages à main e valida tabelas.
- `88b3ee2` — restringe o deploy do Worker à main, acrescenta validações e corrige o gatilho da fixture.
- `c0ffbde` — testa as condições de segurança dos workflows.

**Importante:** nenhuma ação de deploy foi disparada por esta revisão. Os jobs de produção continuam configurados para atuar somente na branch `main`; o PR de desenvolvimento permanece em rascunho.

**Validação GitHub Actions — run 104 (`50352181816`), commit `1787e719338c5995f2df6fadbd8aa4ead6b41307`:** sucesso. Foram aprovados `astro check`, **278 testes**, integridade SHA-256 das duas tabelas, build com 157 páginas, Wrangler `--dry-run`, 7.576 referências internas e SEO (154 indexáveis, 3 noindex). A configuração confirmou `AI_PUBLIC_ENABLED=false`. Nenhum deploy ocorreu.
