# Assistente Fiscal Fundamentado

- Ferramenta pública: `/ferramentas/assistente-fiscal`
- Revisão desta documentação: 18 de dezembro de 2026
- Responsável técnico: Walison Leopoldino Ferreira

## Estado atual: modo protegido

O Assistente Fiscal está **publicado no site público** e opera em **modo protegido**. A publicação do site e do Worker foi concluída em 18/12/2026 (merge `445120dfa745094bab1b03602acadf387348b816`; PR #57). O smoke test pós-deploy acessou a página pública, confirmou a consulta local e a leitura local de XML e verificou que o Worker rejeita POST sem chamar o provedor. A análise generativa externa por IA continua **temporariamente suspensa** por padrão:

- **Worker — IA generativa:** `AI_PUBLIC_ENABLED = "false"` no `wrangler.toml`. A rota
  generativa `POST /` responde HTTP **503** `ia_temporariamente_desativada` antes de ler
  o corpo, consultar fontes ou chamar o modelo. Não há fallback silencioso.
- **Worker — pesquisa pública:** a rota separada `POST /pesquisar` pode pesquisar fontes
  externas quando `WEB_SEARCH_ENABLED = "true"`. Ela aceita somente `{consulta}` com
  até 400 caracteres, bloqueia padrões reconhecíveis de PII, aplica limite local de
  4 consultas/minuto por cliente e 30/minuto por isolate e devolve até quatro fontes
  HTTPS permitidas. Não chama modelo generativo.
- **Site:** compilado com `PUBLIC_IA_ENABLED=false` e sem `PUBLIC_IA_ENDPOINT`. O build
  embute apenas `PUBLIC_PESQUISA_ENDPOINT`, apontando para a rota dedicada
  `/pesquisar`; não expõe endpoint generativo. A busca externa tem caixa de autorização
  não pré-marcada e exige novo aceite a cada consulta.
- **Preservado e ampliado:** consulta local determinística à base versionada (122
  entradas no build atual), trechos com fonte e data, recusa honesta quando não há base
  suficiente, leitura e conferência **local** de XML de NF-e e de cadastro CSV, 14
  atividades de análise em 3 trilhas, validação de códigos contra tabelas oficiais reais
  (NCM, CST de IBS/CBS e cClassTrib), limpeza do workspace e do formulário, CTA de
  WhatsApp e relatório imprimível.
- **IA generativa suspensa:** pergunta, histórico e trechos não são enviados a NVIDIA ou
  outro modelo. **Pesquisa pública opcional ativa:** somente a pergunta atual, após
  autorização específica, vai ao Worker e ao DuckDuckGo; o Worker pode consultar páginas
  HTTPS dos domínios permitidos. Histórico, XML, CSV e SPED nunca são enviados. O aceite
  vale para uma consulta. O checkbox de envio de XML permanece removido.

Documentos relacionados: [`docs/seguranca-assistente-fiscal.md`](seguranca-assistente-fiscal.md)
(controles, PII, logs, rate limit e governança), [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md)
(20 itens e critérios para reativar) e [`docs/roteiro-publicacao.md`](roteiro-publicacao.md).

## O que foi entregue

A página opera como **plataforma local de inteligência e análise tributária**, com 14
atividades, diagnóstico guiado, Central da Reforma, leitura local de XML de NF-e, auditoria
local de cadastro CSV, calculadora/comparador de margem e split payment, riscos classificados,
respostas adaptativas, fontes rastreáveis, relatório executivo imprimível e workspace por
etapas. Há também uma **rota independente de pesquisa pública externa**, opcional e consentida,
que retorna links e trechos; ela não gera parecer nem usa IA generativa. As tabelas oficiais
usadas na conferência de códigos são versionadas no repositório e descritas abaixo.

A consulta rápida continua respondendo perguntas em português do Brasil usando a base
versionada de trechos do próprio site (conteúdo próprio e publicações do Radar
identificadas por natureza). Não há geração de texto livre. Por padrão a pergunta é
consultada localmente; somente quando o usuário marca a autorização e aciona a pesquisa
externa, o texto da pergunta atual sai do navegador para o Worker/DuckDuckGo. Conteúdo
fictício de casos demonstrativos foi removido da base do Assistente.

- **Busca determinística:** normalização (sem acentos, minúsculas, sem pontuação),
  remoção de palavras de ligação, sinônimos simples (`custa`/`valor` → `preco`),
  singularização de plurais, pontuação por título/termos/texto, verificação de cobertura
  mínima de termos e recusa explícita quando não há base suficiente.
- **Resposta rastreável:** cada resultado lista até 3 trechos literais, com tipo de
  informação, data de revisão ou publicação, link para a página interna da WLF e link para
  a fonte oficial quando existir.
- **Recusa explícita:** sem correspondência mínima, a resposta diz que não encontrou base
  suficiente e não preenche lacunas com lei, alíquota, prazo, crédito ou obrigação.
- **Validação humana declarada:** toda resposta carrega limitações e o aviso de que a
  aplicação ao caso concreto exige validação humana.
- **Privacidade:** a pergunta não é gravada em `localStorage` nem persistida pela página.
  O parâmetro `?q=` executa somente a busca local. Na pesquisa pública, o checkbox não
  vem marcado, a autorização é consumida em uma consulta e apenas o texto atual (máximo
  400 caracteres) é enviado. Não são enviados histórico nem arquivos. A política dos
  serviços externos rege eventual retenção do lado deles.
- **Leitura local de XML de NF-e:** opcional, 100% no navegador; o arquivo original e o
  resumo extraído não são enviados enquanto a análise externa estiver suspensa.
- **Modo IA assistida (quando reativado após aprovação formal):** o site compilado poderá
  apontar `PUBLIC_IA_ENDPOINT` para o Worker Cloudflare, mantendo `AI_API_KEY` como secret
  do Worker e fora do navegador. O contrato e os limites estão descritos abaixo; a
  reativação exige cumprir [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md).

## Arquitetura

| Arquivo | Papel |
|---|---|
| `src/lib/assistente-fiscal.ts` | Núcleo puro: normalização, tokenização, busca, recusa, payload IA (sem `naturezaOperacao`), validação da resposta, mensagem de WhatsApp. Executado no navegador e nos testes. |
| `src/lib/assistente-base.ts` | Monta a base a partir de conteúdo já existente: Reforma Tributária, guias, glossário, Central de Inteligência Fiscal, planos, organizador de documentos e notícias do Radar (sem casos demonstrativos). Gera IDs ASCII com `slugId()` (todos válidos no contrato de até 160 caracteres). |
| `src/lib/assistente/*.ts` | Módulos puros da plataforma (sem DOM, rede ou storage): `tipos`, `atividades`, `intencao`, `coleta`, `fontes`, `riscos`, `xml-analise`, `cadastro`, `calculos`, `diagnostico`, `calendario-ponte`, `obrigacoes`, `reforma`, `relatorio`, `workspace`, `motor`, `tabelas-oficiais`, `registro-tabelas`, `codigos-fiscais`, `sped` e `governanca-fontes`. |
| `src/lib/assistente/registro-tabelas.ts` | Registro central das tabelas oficiais: proveniência, versão, ato, datas separadas, vigência, status, hash FNV-1a 64 bits (não criptográfico), histórico, método de coleta, evidência, limitações, verificação de integridade e fontes ainda não integradas. |
| `src/lib/assistente/codigos-fiscais.ts` | Validação de formato e contexto de CFOP (4 dígitos; entrada/saída; interna/interestadual/exterior) e CEST (7 dígitos), sem afirmar existência do código em tabela completa. |
| `src/lib/assistente/sped.ts` | Validador estrutural local de arquivos SPED (EFD ICMS/IPI e EFD-Contribuições), sem rede e sem reproduzir PII nos achados. |
| `src/lib/assistente/governanca-fontes.ts` | Governança de fontes: domínios oficiais, HTTPS, datas separadas e coerentes, vigência/status e bloqueio de prova social ou promessa inventada. |
| `src/lib/cbs/contratos.ts` | Contratos e cliente fail-closed de preparação para a API de Apuração da CBS; bloqueado por credencial, sem rede. |
| `src/pages/fontes-e-tabelas.astro` | Tela de transparência das tabelas oficiais, integridade, governança das fontes de referência, pendências e método de atualização. |
| `src/lib/assistente/tabelas-oficiais.ts` | Consulta às tabelas oficiais reais: existência de NCM (Siscomex), existência de CST de IBS/CBS e cClassTrib (IT 2025.002 v1.71) e vínculo oficial entre CST e cClassTrib; expõe fontes rastreáveis com status `vigente`. |
| `src/data/tabelas/ncm-oficial.ts` | Tabela oficial de NCM de 8 dígitos (10.516 códigos, Portal Único Siscomex, vigente em 18/12/2026, Resolução Gecex nº 948/2026), gerada a partir do download oficial. |
| `src/data/tabelas/classificacao-tributaria-oficial.ts` | Tabela oficial de classificação tributária do IBS/CBS (IT 2025.002 v1.71, Ato Técnico Conjunto RFB/SUFIS/CGIBS/Diretoria-Executiva nº 10 de 29/10/2026): 18 CST e 173 cClassTrib com vínculo de CST. |
| `src/lib/nfe-xml.ts` | Extração local do resumo de NF-e (modelo 55), limites, rejeição de DTD/ENTITY, sem `naturezaOperacao` nem identificadores pessoais. |
| `src/pages/ferramentas/assistente-fiscal.astro` | Página da ferramenta: hero, 14 atividades, filtros de trilha, workspace por etapas, formulário de consulta, pesquisa pública opcional com autorização explícita, renderização segura via DOM/`textContent`, leitura de `?q=`, leitura local de XML/CSV, painel generativo condicional, CTA de WhatsApp e impressão. |
| `src/scripts/assistente-fiscal.ts` | Controller client-side: estado em memória, coleta/validação, motor local, consulta externa autorizada por pergunta isolada, renderização segura de fontes, upload local XML/CSV, relatório imprimível, limpeza e integração com a base. |
| `src/styles/assistente.css` | Estilos da página (azul-marinho, dourado, branco e neutros), responsividade mobile e `@media print`. |
| `src/config/ferramentas.ts` e `src/config/fontes-ferramentas.ts` | Registro no catálogo (14 ferramentas) e fontes oficiais da ferramenta. |
| `ia-proxy/lib.mjs` | Funções puras do proxy: validação de payload, bloqueio de PII, prompt, extração de JSON, validação de saída, limitador em memória. |
| `ia-proxy/handler.mjs` | Handler do Worker: `POST /pesquisar` executa pesquisa externa de fontes permitidas sem IA; `POST /` permanece como rota generativa com kill switch, PII, validação, NVIDIA e resposta estruturada. |
| `ia-proxy/cloudflare-worker.mjs` | Adaptador de produção do handler para Cloudflare Workers. |
| `wrangler.toml` | Configuração do Worker: `AI_PUBLIC_ENABLED = "false"` mantém IA generativa suspensa; `WEB_SEARCH_ENABLED = "true"` habilita somente a rota independente de pesquisa pública; observabilidade continua desativada. |
| `.github/workflows/deploy-worker.yml` | Publica o Worker e executa `tests/worker-privacy-smoke.mjs` (sem chamar o provedor). |
| `.github/workflows/verify-pr.yml` | Valida tipos, sintaxe dos smokes, testes, build, `wrangler deploy --dry-run`, links e SEO. |
| `tests/assistente-fiscal.test.ts` | Base sem casos fictícios, IDs válidos/únicos, busca, recusa, payload, resumo XML sem `naturezaOperacao`/PII, validação de saída e WhatsApp. |
| `tests/assistente-plataforma.test.ts` | 20 cenários puros da plataforma: 11 intenções, 14 atividades/3 trilhas, coleta e PII, operação interestadual, fontes, XML local com validação oficial, CSV, margem/split/cenários, riscos, Reforma, obrigações, relatório, workspace e limpeza. Usa massas técnicas sintéticas sem PII e códigos oficiais reais. |
| `tests/ia-proxy.test.ts` e `tests/ia-proxy-search-integration.test.ts` | Contrato (ID 160, PII, `naturezaOperacao` rejeitada, payload real da base), kill switch, origem fail-closed, CORS, limites, provedor/busca simulados. |
| `tests/worker-privacy-smoke.mjs` | Smoke de produção: consulta local e XML sem envio, pesquisa externa real com autorização de teste e somente domínios permitidos, IA generativa ainda bloqueada em `POST /`. |
| `tests/live-assistant-smoke.mjs` | Único teste real com NVIDIA; bloqueado por `ALLOW_LIVE_NVIDIA_TESTS=true` e não executado sem autorização. |

### Base do assistente

A base é montada no build e serializada em `<script type="application/json">` com escape de
`<`. No build atual ela contém **122 entradas** (82 sem notícias nos testes + até 40
publicações do Radar no build) com trechos de:

- Reforma Tributária (visão geral, tributos, cronograma, impactos e perguntas frequentes);
- guias abertos (visão geral e seções);
- glossário fiscal (um trecho por termo);
- Central de Inteligência Fiscal (um trecho por departamento);
- planos e escopos publicados (Diagnóstico Essencial, Completo Reforma 2027 e
  Completo + Correção Assistida);
- organizador de documentos;
- publicações do Radar recebidas no build (mais recentes primeiro, limite padrão de 40).

Os antigos 7 casos demonstrativos fictícios foram removidos da base do Assistente, assim
como o tipo `caso`, seus rótulos e os textos de exemplo fictícios. As páginas editoriais
pré-existentes de casos práticos continuam fora do Assistente e explicitamente rotuladas
como conteúdo de estudo.

Cada trecho é um resumo literal limitado a 640 caracteres, com data ISO, tipo e href
interno. A base não inclui dados de clientes, arquivos ou conteúdo não publicado. Todos
os IDs (máximo 94 caracteres) atendem ao contrato do Worker
(`^[a-z0-9][a-z0-9_-]{1,159}$`); o bug de ID com acento em impacto/cronograma foi corrigido
com `slugId()` ASCII.

## Contrato do modo IA assistida (previsto, atualmente suspenso)

> Este fluxo **não está ativo**. Fica documentado para quando a reativação for aprovada e
> implementada. Enquanto `AI_PUBLIC_ENABLED` não for `"true"` e o site não for compilado
> com `PUBLIC_IA_ENABLED=true`, o Worker responde 503 e a página não chama o endpoint.

1. O navegador recupera até 6 trechos públicos localmente. Sem base suficiente, a busca
   continua honesta e o Worker, se reativado, poderia tentar a pesquisa externa
   configurada.
2. Com consentimento explícito, o navegador enviaria `POST` ao endpoint configurado:

```json
{
  "pergunta": "até 1200 caracteres",
  "trechos": [
    {
      "id": "reforma-tributo-ibs",
      "titulo": "até 160 caracteres",
      "texto": "até 1600 caracteres",
      "tipo": "legislacao|regulamentacao|guia|glossario|analise_juridica|radar|plano|central",
      "data": "AAAA-MM-DD",
      "fonteNome": "até 120 caracteres",
      "fonteUrl": "https://..."
    }
  ],
  "historico": [{ "role": "user|assistant", "content": "até 1600 caracteres (máx. 8 mensagens)" }],
  "locale": "pt-BR",
  "schemaVersao": 1
}
```

O campo `documento` ainda existe no schema do Worker (tipo `NFE_XML`, versão 1, modelo 55,
totais e grupos tributários agregados, até 30 grupos), mas **não é enviado pelo cliente**:
a página não envia XML nem resumo, e `montarPayloadIA` não inclui `documento`. O campo
livre `naturezaOperacao` foi removido do contrato e do resumo local; se um payload legado
o trouxer, o Worker rejeita e o cliente o remove por defesa em profundidade.

3. O Worker valida origem (`Origin` obrigatória e permitida; ausência/estranha → 403),
   método, tamanho do corpo (48.000 bytes), pergunta, até 6 trechos do cliente (até 8 no
   contrato) com IDs únicos de até 160 caracteres e URLs `https`, até 8 mensagens de
   histórico e PII reconhecível (CPF, CNPJ, e-mail, telefone, CEP, sequências longas,
   rótulos CPF/CNPJ) em pergunta, histórico, trechos e alertas. Aplica limite em memória
   (8/min por cliente e 40/min por instância por padrão — não durável), pesquisa fontes
   externas quando `WEB_SEARCH_ENABLED=true`, monta o prompt tratando pergunta e trechos
   como dados não confiáveis e chama `${AI_BASE_URL}/chat/completions` com `AI_API_KEY`,
   `AI_MODEL`, `max_tokens` até 6000 e timeout de 150 s (`AI_TIMEOUT_MS`). Caminhos
   internos são convertidos para URLs HTTPS absolutas antes de o navegador enviar o
   payload.
4. O modelo deve responder apenas um JSON com `resposta`, `fontes` (ids dos trechos
   enviados), `tipo`, `certeza`, `limitacoes` e `validacaoHumana: true`.
5. O proxy valida a saída: rejeita fonte fora dos ids enviados, URL não constante dos
   trechos, HTML/script, resposta fora dos limites, `validacaoHumana` diferente de `true`
   e campos inválidos. Em erro devolve 4xx/5xx com mensagem genérica.
6. No navegador, `validarRespostaIA` repete a validação contra o payload enviado. Em
   qualquer falha (rede, timeout, HTTP diferente de 200 ou saída inválida), a resposta
   local permanece como única exibida e um aviso discreto aparece no painel.

O proxy responde `{ resposta, modelo, uso: { tokensEntrada, tokensSaida }, duracaoMs }`.
Esses valores são exibidos apenas quando a chamada real acontece. Nenhuma chave é enviada
ao navegador, registrada em log ou incluída em resposta de erro.

## Contrato e limites atuais do Worker

- **Kill switch:** `AI_PUBLIC_ENABLED` deve ser `"true"` (comparação case-insensitive);
  ausente/`"false"`/outro → **503** `ia_temporariamente_desativada` antes de ler corpo,
  pesquisar ou chamar provedor.
- **Métodos/origem:** `OPTIONS` permitido → 204; `GET`/outros → 405; `POST`/`OPTIONS` sem
  `Origin` permitida → 403 antes do corpo. CORS/Origin não é autenticação.
- **Limites:** pergunta 1.200 caracteres; trechos 8 (cliente 6), texto 1.600, título 160,
  `fonteNome` 120, ID 160; histórico 8 mensagens de 1.600; corpo 48.000 bytes; resposta
  até 4.200 caracteres; até 12 alertas de documento. Saída inicial de erro nunca inclui a
  chave.
- **PII:** 10 padrões reconhecíveis bloqueados com HTTP 400; nomes próprios, endereços e
  texto livre sem padrão não são detectáveis — não há promessa de remoção total.
- **Sem logs de payload:** o código não registra payload/PII e `[observability]` está
  desativado em `wrangler.toml`. Logs externos da conta Cloudflare não são auditáveis sem
  acesso ao painel.

## Análise local de XML de NF-e (modelo 55)

A página aceita um XML por vez, limitado a 1 MB. A leitura é feita no navegador com
`fast-xml-parser`, rejeita DTD/ENTITY e XML malformado, identifica `infNFe`, exige modelo
55 e extrai somente dados fiscais selecionados. **O arquivo original não é transmitido e o
resumo não é enviado enquanto a análise externa estiver suspensa.**

A prévia local inclui data de emissão, tipo de operação (entrada/saída/indefinida), UFs de
origem/destino, quantidade de itens, grupos tributários, valor da NF-e e alertas
estruturais. Não exibe CNPJ, CPF, razão social, nomes, endereços, chave de acesso, código
interno, descrição individual do produto nem `naturezaOperacao` (campo removido). O resumo
estruturado (quando houver análise futura) exclui esses dados; hoje nada é enviado.

A leitura compara a soma dos valores de produtos extraídos dos itens com o total
`ICMSTot/vProd`, sinaliza ausência de NCM/CFOP ou grupo ICMS não reconhecido e alerta que
não valida assinatura digital, protocolo de autorização, schema oficial completo nem
status da NF-e na SEFAZ. Esses sinais são verificações estruturais, não conclusões de
irregularidade. A página oferece “Limpar leitura do XML” e “Limpar” (geral) para apagar a
leitura da tela e o estado em memória; o teste funcional local confirmou 0 requisições de
rede ao selecionar, ler ou limpar o XML.

Cada achado recebe um `tipoAchado` explícito para separar naturezas diferentes:
`erro-estrutural`, `codigo-inexistente`, `codigo-fora-de-contexto`,
`divergencia-relacionamento`, `risco` e `analise-complementar`. O CFOP é conferido no
formato de 4 dígitos e no contexto da operação (entrada/saída, UF interna,
interestadual ou exterior) — por exemplo, CFOP interestadual em operação interna ou
CFOP de saída em documento de entrada gera `codigo-fora-de-contexto`, sem afirmar que o
código não existe. O CEST é conferido no formato de 7 dígitos. A plataforma não confirma
autorização da NF-e na SEFAZ.

### Validação contra tabelas oficiais reais

A partir da missão de plataforma (18/12/2026), a análise local de XML e a auditoria de CSV
conferem os códigos contra tabelas oficiais públicas versionadas no repositório:

- **NCM:** 10.516 códigos de 8 dígitos do Portal Único Siscomex, vigentes em 18/12/2026
  (Resolução Gecex nº 948/2026). O código é normalizado para dígitos e conferido quanto ao
  formato e à existência na tabela oficial.
- **CST de IBS/CBS e cClassTrib:** IT 2025.002 v1.71, Ato Técnico Conjunto
  RFB/SUFIS/CGIBS/Diretoria-Executiva nº 10 de 29/10/2026, com 18 CST e 173 cClassTrib.
  Além do formato e da existência, o assistente verifica o **vínculo oficial** entre o
  cClassTrib e o CST de IBS/CBS informado; divergência gera achado de inconsistência.
- **Limite declarado:** a existência do código na tabela oficial não confirma que ele é a
  classificação correta do produto ou da operação; essa confirmação continua dependendo de
  análise humana e da legislação vigente. As fontes das tabelas entram na lista de fontes
  rastreáveis com status `vigente` e são anexadas às respostas de XML, CSV e códigos.

## Auditoria local de cadastro CSV e conferência de códigos

- A página aceita um CSV por vez (até 1 MB e 2.000 linhas de dados), lido no navegador com
  `FileReader`; o arquivo não é armazenado nem enviado.
- Colunas reconhecidas: `codigo`, `descricao`, `ncm`, `cest`, `cfop`, `tipoOperacao`,
  `ufOrigem`, `ufDestino`, `cst`, `csosn`, `cstIbsCbs`, `cClassTrib`, `unidade` e
  `preco` (com aliases de cabeçalho). Colunas não reconhecidas e possíveis dados pessoais
  são ignorados e não aparecem no resultado.
- Achados conferem formato, preenchimento, duplicidade, CST/CSOSN simultâneos, existência
  de NCM, existência de CST de IBS/CBS e cClassTrib, vínculo oficial entre CST e
  cClassTrib, formato de CEST e formato/contexto de CFOP (tipo de operação e UFs de origem
  e destino, quando informados), com severidade, `tipoAchado` e providência. A atividade
  `codigos` aplica as mesmas validações a códigos informados manualmente (incluindo o
  campo `cstIbsCbs`).
- O resultado é educativo e não define NCM correto, CFOP aplicável, CST aplicável,
  alíquota, crédito ou regime.

## Validação estrutural local de SPED

- A página do Assistente aceita um arquivo `.txt` ou `.sped` de até **5 MB**, lido
  exclusivamente no navegador; nenhum conteúdo é transmitido ou armazenado.
- O validador `src/lib/assistente/sped.ts` identifica o tipo de arquivo pelo registro
  `0000`: **EFD ICMS/IPI** ou **EFD-Contribuições** (quando reconhecível), sem presumir
  regras de versões não documentadas.
- **Regras estruturais cobertas nesta versão:** presença dos registros `0000` e `9999`,
  delimitador `|`, campo `REG` preenchido, contagem de linhas (`QTD_LIN`) quando
  informada, datas do período (`DT_INI`/`DT_FIN`) válidas e ordenadas, existência de
  CNPJ/UF sem reproduzir os valores, relação entre `C100` e `C170`, formato de CFOP com
  contexto de entrada/saída (`IND_OPER`) em `C170` e formato de CST de ICMS (3 dígitos)
  ou de PIS/COFINS (2 dígitos) conforme o tipo de arquivo.
- **PII:** CNPJ, CPF, nome, IE e demais identificadores não são reproduzidos nos achados
  nem no resumo; os testes usam apenas fixture técnica sintética.
- **Limitação declarada:** é um validador estrutural gradual. Não reproduz o PVA oficial,
  não confere todos os registros/blocos dos leiautes, não valida assinatura, transmissão
  ou recibo e não promete auditoria fiscal completa. Novas regras só devem ser
  incorporadas com fonte oficial documentada.

## Fontes, governança e transparência

- **Registro central:** `src/lib/assistente/registro-tabelas.ts` mantém identificador,
  nome, órgão, URL, versão, ato, datas de publicação/atualização/consulta, vigência,
  status, hash, histórico, método de coleta, evidência e limitações das tabelas
  versionadas (`ncm-siscomex` e `classificacao-tributaria-rt`).
- **Integridade:** `verificarIntegridadeTabelas()` confere contagem, formato,
  duplicidades, ordenação, vínculo CST × cClassTrib, hash FNV-1a 64 bits (impressão de
  integridade, não criptográfica) e datas. A verificação roda nos testes e no build.
- **Governança de fontes:** `governanca-fontes.ts` valida domínio oficial, HTTPS, datas
  ISO separadas e coerentes (documento, publicação, atualização e consulta), vigência,
  status e ausência de prova social/promessa inventada nas fontes de referência. As
  fontes dinâmicas de portais registram a data de consulta explicitamente, sem fingir data
  de publicação; leis mantêm a data do ato/publicação.
- **Transparência:** a página pública `/fontes-e-tabelas` exibe tabelas, versões, datas,
  hash, histórico, limitações, fontes ainda não integradas (CFOP, SPED, NFS-e),
  resultado da integridade e da auditoria de governança.
- **Coleta e atualização controlada:** `scripts/tabelas/` contém
  `verificar-tabelas.mjs`, `atualizar-ncm.mjs`, `atualizar-classificacao.mjs` e
  `monitorar-fontes.mjs`. O padrão é **dry-run**; a gravação exige `--gravar`, usa
  escrita atômica, verifica a integridade após gravar e restaura o arquivo anterior em
  caso de falha. Divergências de redação da classificação não são gravadas sem
  `--incluir-descricoes`. O monitoramento de CFOP/SPED/NFS-e é somente leitura.
- **GitHub Actions:** workflows separados `dados-ncm.yml`, `dados-classificacao.yml`,
  `fontes-cfop.yml`, `fontes-sped.yml`, `fontes-nfse.yml` e `radar.yml` (com input
  `dry_run`) permitem execução manual/agendada, teste de disponibilidade, registro de
  falhas, comparação de versões e gate de `check`/`test` antes de abrir PR. Eles nunca
  gravam em `main`; sem `RADAR_PR_TOKEN` apenas registram aviso.

## API de Apuração da CBS (bloqueada por credencial)

A integração com a API de Apuração da CBS está documentada em
[`docs/api-cbs.md`](api-cbs.md). O módulo `src/lib/cbs/contratos.ts` é puro, sem rede,
com kill switch `CBS_API_ENABLED`, validação HTTPS, token nunca exposto e cliente
fail-closed que não realiza chamadas. Status: **BLOQUEADO POR CREDENCIAL** — não há
transporte oficial, contrato oficial presumido nem simulação apresentada como consulta
real.

## Privacidade, segurança e limites

- **Sem armazenamento de perguntas ou análises:** o assistente não usa `localStorage`,
  `sessionStorage` nem cookies; o estado do workspace por etapas (atividades, respostas,
  XML/CSV lidos, resultado) fica apenas em memória na aba e é apagado por “Limpar” ou ao
  recarregar a página. O `?q=` fica na URL apenas quando o visitante chega por link
  contextual e a página não reescreve a URL ao consultar.
- **Injeção de prompt:** pergunta e trechos são serializados como dados não confiáveis no
  prompt; o sistema proíbe mudança de papel, uso de conhecimento externo e invenção de
  regras. A validação de saída exige fontes permitidas e `validacaoHumana`.
- **Saída renderizada com DOM APIs:** todo texto vindo da base ou do modelo é inserido com
  `textContent`; não há `innerHTML` para conteúdo dinâmico. Links só são criados para
  caminhos internos ou `https://`.
- **Sem promessa tributária:** a resposta local reproduz trechos versionados da base; o
  modo IA (quando reativado) é interpretação educativa validada por schema e não converte
  hipótese em obrigação.
- **Limitações conhecidas:** rate limit em memória não é durável/global; não há Turnstile
  nem quotas; DPA/LGPD/retenção da NVIDIA e Cloudflare pendentes; logs de borda da conta
  Cloudflare inacessíveis sem painel. Ver `docs/seguranca-assistente-fiscal.md`.

## Configuração atual

- `wrangler.toml`: `AI_PUBLIC_ENABLED = "false"` mantém a rota generativa bloqueada;
  `WEB_SEARCH_ENABLED = "true"` habilita exclusivamente `POST /pesquisar`, com pesquisa
  sem modelo; `[observability]` permanece desativada. O endpoint de NVIDIA e a chave
  (quando configurada) pertencem somente à rota generativa e ao secret do Worker.
- Site: `deploy.yml` define `PUBLIC_IA_ENABLED: 'false'`, não define `PUBLIC_IA_ENDPOINT`
  e inclui somente `PUBLIC_PESQUISA_ENDPOINT` para a rota `/pesquisar`. O `.env.example`
  mantém a IA generativa desativada até o cumprimento do plano.
- Worker publicado no endpoint
  `https://wlf-assistente-fiscal.walisonl-ferreira.workers.dev`. A rota `/pesquisar` atende
  pesquisa pública sem IA; `POST /` continua bloqueado pelo kill switch. A chave NVIDIA,
  quando configurada, é secret do Cloudflare e nunca é versionada.
- O Radar Tributário é independente: sem `AI_API_KEY` funciona com classificador por
  regras; `radar.yml` propõe atualizações via PR com `RADAR_PR_TOKEN` (sem push direto em
  `main`; sem o secret emite aviso e não publica).

## O que não está ativo / o que não foi medido nesta fase

- A IA generativa está suspensa e não há chamada real a NVIDIA. A pesquisa externa de fontes
  está disponível apenas pela rota `/pesquisar`, após consentimento, sem geração de texto.
- O smoke pós-deploy faz uma consulta real ao serviço de busca e às fontes permitidas; isso
  valida a disponibilidade no momento do teste, não garante continuidade do terceiro.
- Não há métricas longitudinais de latência, disponibilidade ou custo da pesquisa pública;
  ela não usa modelo generativo nem orçamento de tokens.
- `tests/live-assistant-smoke.mjs` não é executado sem `ALLOW_LIVE_NVIDIA_TESTS=true` e
  autorização formal; a confirmação do HTTP 200 com ID longo e do HTTP 400 original em
  produção só ocorrerá após reativação autorizada (no modo protegido o POST retorna 503).
- O Radar mantém seu histórico de medições no painel de transparência quando há execução
  real com IA; custo em dólar só aparece se `AI_PRECO_ENTRADA_USD_MILHAO` e
  `AI_PRECO_SAIDA_USD_MILHAO` forem configurados com valores oficiais.
- Não há backend, banco de dados, autenticação ou analytics configurados para o
  assistente. GSC/GA e CRC continuam pendentes de dados reais fornecidos pelo responsável.

## Evidências de validação

- `npm run verify` (rodada WLF Intelligence 2.0, 18/12/2026) → EXIT 0: **273 testes**
  (273 pass, 0 fail), **153 páginas**, **7.383 links** internos, SEO OK (150 indexáveis,
  3 noindex), `astro check` com 0 erros.
- Novos testes: `tests/tabelas-oficiais.test.ts` (6), `tests/codigos-fiscais.test.ts`
  (3), `tests/tabelas-scripts.test.ts` (7), `tests/sped.test.ts` (8),
  `tests/validacao-contextual.test.ts` (7), `tests/governanca-fontes.test.ts` (8) e
  `tests/cbs-contratos.test.ts` (4).
- Scripts reais: `npm run tabelas:verificar` OK (2 tabelas, hashes conferem, 10.516 NCM
  e 191 registros de classificação); `tabelas:atualizar-ncm` e
  `tabelas:atualizar-classificacao` em dry-run sem alteração (10 diferenças de redação
  não gravadas); `fontes:monitorar` 5/5 fontes acessíveis.
- Smoke local do Worker (`run-worker-smoke-local.mjs` + `tests/worker-privacy-smoke.mjs`):
  aprovado, POST 503 sem provedor, `providerCalls=0`; teste funcional CDP local
  (`funcional-modo-protegido.mjs`): `aprovado: true`, 695 requisições locais, 0 hosts
  externos, 0 erros de console; build contém o painel SPED e o link para
  `/fontes-e-tabelas`; endpoint do Worker ausente do HTML.
- `tests/assistente-plataforma.test.ts`: 20/20 cenários aprovados, incluindo validação de
  NCM oficial (`10063021` existe; `12345678` não existe), cClassTrib oficial com vínculo
  de CST (`000001` → CST `000`; `999999` inexistente; divergência CST × cClassTrib) e
  presença das fontes oficiais nas respostas.
- `tests/assistente-fiscal.test.ts`: base sem casos fictícios, sem IDs
  duplicados/inválidos, metadados completos, limites, casos golden, recusa explícita,
  injeção, payload sem `naturezaOperacao`, defesa contra campo legado, validação de saída
  e WhatsApp.
- `tests/ia-proxy.test.ts` e `tests/ia-proxy-search-integration.test.ts`: validação de
  payload, ID de 160 (aceita) e 161 (rejeitada), payload real da base, PII em pergunta,
  histórico, trechos e alertas, `naturezaOperacao` rejeitada, prompt resistente, extração
  de JSON, validação de saída, limitador em memória, handler com origem fail-closed, kill
  switch 503 (ausente/false/arbitrário) sem provedor, CORS, métodos, timeout e proteção da
  chave.
- `tests/worker-privacy-smoke.mjs`: smoke sem chamada ao provedor.
- Teste funcional local em Edge headless/CDP (build + Worker real local;
  `funcional-modo-protegido.mjs` atualizado para o fixture `nfe-tecnica-55.xml`): 13/13
  critérios, 49 combinações de layout sem overflow, 695 requisições registradas e 0 hosts
  externos, Worker local bloqueando POST com 503 sem chamada ao provedor, XML local (com
  variante técnica contendo dados pessoais sintéticos) sem exposição de PII e com 0
  requisições, limpeza específica e global OK.
- `tests/worker-privacy-smoke.mjs` executado contra build local + handler real do Worker:
  página com marcadores do modo protegido e sem consentimento/envio; OPTIONS 204, GET 405,
  POST sem `Origin` 403 e POST protegido 503 sem eco de sentinela, com 0 chamadas ao
  provedor.
- `tests/live-assistant-smoke.mjs`: permanece bloqueado por `ALLOW_LIVE_NVIDIA_TESTS=true`
  (não executado); a IA externa não foi ativada.
- QA de navegador anterior (baseline): consulta local, exemplos, `?q=`, recusa, limpeza,
  ausência do painel IA sem endpoint, fallback local com endpoint simulado, impressão e
  largura móvel.

## Pendências e próximos passos

- Aprovação formal para publicar o branch/Worker/site em modo protegido (ver
  `docs/roteiro-publicacao.md`).
- Cumprir os 20 itens de `docs/plano-reativacao-ia.md` antes de reativar a IA externa:
  Turnstile server-side, rate limit durável/global, quotas, orçamento de tokens, custos,
  kill switch operacional, bloqueio PII, minimização, retenção/descarte, política de logs,
  DPA, consentimento granular, pesquisa rastreável, validação de fontes, timeout, erros,
  monitoramento, testes reais supervisionados e rollback.
- Revisar a base periodicamente quando guias, glossário, planos ou notícias do Radar forem
  atualizados, e atualizar as tabelas oficiais (`src/data/tabelas/`) quando houver novo ato
  ou versão publicada (NCM/Siscomex e IT da classificação tributária), rerodando os testes.
- Manter fora do Assistente, como conteúdo editorial pré-existente e explicitamente
  rotulado, as páginas de casos práticos e blocos demonstrativos de outras páginas; elas
  não alimentam mais a base, o diagnóstico nem as respostas do Assistente.
- GSC/GA, CRC e secrets de automação (`RADAR_PR_TOKEN`, `CLOUDFLARE_*`) pendentes de
  configuração pelo responsável com dados reais.