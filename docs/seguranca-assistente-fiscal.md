# Segurança e privacidade da Pesquisa Tributária WLF

- **Data:** 18/12/2026 (atualizado após a missão da plataforma local de análise tributária)
- **Responsável técnico:** Walison Leopoldino Ferreira
- **Status:** documento técnico em atualização (pesquisa pública separada; produção sem binding de modelo generativo)
- **Documentos relacionados:** [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md), [`docs/roteiro-publicacao.md`](roteiro-publicacao.md), [`docs/assistente-fiscal.md`](assistente-fiscal.md)

**Decisão de arquitetura:** a inferência generativa foi retirada da configuração de produção. O `wrangler.toml` não declara binding `AI`, modelo, provedor ou chave de inferência; o workflow de avaliação real foi removido. A pesquisa externa `POST /pesquisar` permanece separada, consentida e limitada à localização de fontes.\n\nEste documento registra os controles efetivamente implementados no repositório e as
lacunas conhecidas. Não declara conformidade jurídica, anonimização total, segurança
absoluta nem disponibilidade de serviços externos.

## 1. Resumo de controles e lacunas

| Risco / requisito | Controle atual | Estado | Pendência / limite |
|---|---|---|---|
| Publicação com pesquisa pública separada | `POST /pesquisar` é independente, exige checkbox não pré-marcado e envia somente a pergunta atual (até 400 caracteres); a interface não possui cliente generativo e `POST /` permanece bloqueado por `AI_PUBLIC_ENABLED=false` | Implementado; smoke de pesquisa externa real incluído no deploy | Retenção de DuckDuckGo/sites de destino não auditada; rota generativa legada bloqueada |
| Abuso por origem arbitrária | `Origin` obrigatória em POST/OPTIONS; allowlist `ALLOWED_ORIGIN`; 403 sem Origin permitida | Implementado e testado (fail-closed) | `Origin`/CORS não é autenticação nem rate limit |
| Dados pessoais em texto livre | 10 padrões de PII rejeitados no Worker em pergunta, histórico, trechos e alertas; erro 400 específico | Implementado e testado | Regex não detecta nomes/endereços/texto livre sem padrão; não declarar remoção total |
| Campo livre `naturezaOperacao` do XML | Removido do tipo do cliente, do resumo, do schema do Worker e do payload; defesa em profundidade no cliente | Implementado e testado | XML não é enviado no modo atual |
| XML de NF-e enviado a terceiros | Leitura exclusivamente local no navegador, sem consentimento/envio; limpeza manual | Implementado e testado | Não substitui validação fiscal/assinatura/SEFAZ |
| Logs com payload/PII | `[observability]` desativado no `wrangler.toml`; código sem `console.log` de payload | Configurado no repositório | Logs de borda da conta Cloudflare não são auditáveis sem acesso ao painel |
| Abuso / força bruta / custo | Rate limit Durable Object SQLite: pesquisa 4/min por cliente + 30/min global; geração 8/min por cliente + 40/min global; chave do cliente usa SHA-256; apenas rota/janela/contador são persistidos; geração também recebe cota global de 20 chamadas/dia | Rate limits por minuto implantados; cota diária incluída no código em revisão, ainda não publicada | Turnstile, quota mensal, teto global de tokens/custo e alertas continuam pendentes |
| Rate limit durável | Classe nativa `WlfRateLimiter`, SQLite, binding `WLF_RATE_LIMITER`, RPC `consume()` e limpeza de contadores por alarm; exige binding e falha fechada quando ausente/indisponível; cota generativa diária usa janela de 24 horas | Rate limit por minuto implantado; cota global de 20 gerações/dia adicionada ao código, pendente de publicação e smoke | Ainda faltam Turnstile, quota mensal, orçamento agregado de tokens/custo e alertas; IA generativa segue suspensa no site público |
| Retenção/DPA/LGPD | Não auditados para os serviços de pesquisa externos | Pendente | Depende de DuckDuckGo/sites de destino e revisão jurídica |
| Pesquisa externa e fontes | Rota `POST /pesquisar` usa plano determinístico por tema (DIFAL, ICMS-ST, PIS/COFINS, SPED, classificação, Reforma e ICMS), consulta DuckDuckGo em domínios oficiais pertinentes e fontes técnicas complementares, revalida HTTPS/allowlist no retorno, limita 4 resultados e distingue texto da página de título/resumo do índice | Implementado no modo pesquisa-only | Dependência de disponibilidade do índice/páginas, datas de publicação podem não estar disponíveis, retenção do terceiro não auditada |

## 2. Arquitetura no modo protegido

- **Site estático (GitHub Pages):** a página `/ferramentas/assistente-fiscal` recebe a base
  versionada (122 entradas no build atual, cada uma com fonte, data, tipo e link) e roda a
  plataforma local (14 atividades, 16 módulos puros, workspace por etapas e consulta
  determinística) no navegador. O formulário não usa `localStorage`/`sessionStorage` nem
  cookies; o estado do workspace e o histórico ficam apenas na memória da aba e são
  apagados por “Limpar” ou ao recarregar a página.
- **Tabelas oficiais reais:** a conferência de NCM, CST de IBS/CBS e cClassTrib usa duas
  tabelas públicas oficiais versionadas em `src/data/tabelas/` (Siscomex: 10.516 NCMs;
  IT 2025.002 v1.71: 18 CST e 173 cClassTrib com vínculo de CST). São dados públicos, sem
  PII de terceiros, consultados apenas localmente; a existência do código não confirma a
  classificação correta do produto.
- **Leitura local de XML:** o arquivo (até 1 MB, uma NF-e por análise) é lido com
  `fast-xml-parser` no navegador; DTD/ENTITY são rejeitados, o XML precisa ser bem-formado
  e do modelo 55. A prévia mostra totais e grupos agregados e alertas estruturais, e a
  análise da atividade confere NCM, CST de IBS/CBS e cClassTrib contra as tabelas oficiais;
  o arquivo e o resumo são processados exclusivamente no navegador; não há fluxo generativo no cliente. Botões
  “Limpar leitura do XML” e “Limpar” apagam a leitura da tela e o estado em memória.
- **Auditoria local de CSV:** um arquivo por vez (até 1 MB e 2.000 linhas), lido no
  navegador, sem armazenamento nem envio. Colunas não reconhecidas e possíveis dados
  pessoais são ignorados e não aparecem no resultado; NCM e cClassTrib são conferidos
  contra as mesmas tabelas oficiais, além de formato, duplicidade e CST/CSOSN simultâneos.
- **Worker Cloudflare:** origem `Origin` é validada antes de qualquer corpo;
  `OPTIONS` permitido responde 204. `POST /pesquisar` aceita apenas `{consulta}` (até
  400 caracteres), recusa PII reconhecível, usa pesquisa externa e devolve até quatro
  resultados HTTPS da allowlist. A rota legada `POST /` permanece bloqueada com 503 por
  `AI_PUBLIC_ENABLED=false`, antes de ler corpo ou chamar Workers AI.
- **Decisão de produto:** a IA generativa continua desativada no site público
  (\`PUBLIC_IA_ENABLED=false\`) e no Worker (\`AI_PUBLIC_ENABLED=false\`). O código contém uma
  seção condicional de geração com consentimento de uso único; quando habilitada, envia
  somente a pergunta atual e até seis trechos públicos selecionados da base WLF. O Worker
  rejeita histórico, documentos e campos extras; XML, CSV e SPED permanecem locais. A
  liberação depende de inferência real, bateria de qualidade fiscal, revisão de privacidade
  e segurança, teste de cota e aprovação do deploy.

## 3. Kill switch server-side (fail-closed)

Implementação em `ia-proxy/handler.mjs`:

```js
if (String(env.AI_PUBLIC_ENABLED ?? 'false').toLowerCase() !== 'true') {
  return responder(503, {
    erro: 'ia_temporariamente_desativada',
    mensagem: 'A análise externa assistida está temporariamente suspensa. A consulta local à base WLF continua disponível.',
  }, cors.headers);
}
```

- A verificação da rota generativa ocorre **depois** de validar origem/método e **antes**
  de ler o corpo, aplicar limite, pesquisar contexto ou chamar o modelo. A rota separada
  `/pesquisar` usa `WEB_SEARCH_ENABLED` e seu próprio limitador.
- Valores ausentes, `"false"`, `"0"`, `"FALSE"`, espaços ou qualquer outro valor diferente
  de `"true"` (case-insensitive) mantêm o bloqueio. Não há fallback silencioso para outro
  provedor.
- `wrangler.toml` fixa `AI_PUBLIC_ENABLED = "false"` e `WEB_SEARCH_ENABLED = "true"`.
  O site é compilado com `PUBLIC_IA_ENABLED=false` e sem `PUBLIC_IA_ENDPOINT`, mas inclui
  somente `PUBLIC_PESQUISA_ENDPOINT` para a rota `/pesquisar`. A pesquisa externa exige
  checkbox não pré-marcado e autorização por consulta.
- Evidência local: POST direto ao handler real com `AI_PUBLIC_ENABLED="false"`,
  `WEB_SEARCH_ENABLED="true"` e `fetchImpl` sentinela retornou 503
  `ia_temporariamente_desativada`, sem eco de sentinela e com **0 chamadas ao provedor**;
  POST sem `Origin` retornou 403; `GET` 405; `OPTIONS` com origem permitida 204.

## 4. Origem e CORS (fail-closed, sem confundir com autenticação)

- `ALLOWED_ORIGIN` aceita uma ou mais origens separadas por vírgula (padrão
  `https://wlfsolucoesfiscais.online`).
- `POST` e `OPTIONS` exigem cabeçalho `Origin` presente e permitido; ausência de `Origin`
  ou origem estranha recebe **403** `{ "erro": "origem_nao_permitida" }` antes de ler o
  corpo. Se `ALLOWED_ORIGIN` estiver vazio, só é aceita a mesma origem da URL do Worker
  (útil em desenvolvimento local); qualquer outro caso é bloqueado.
- Respostas permitidas incluem `Access-Control-Allow-Origin` apenas para a origem
  autorizada e `Vary: Origin`; preflight permitido responde 204 com métodos
  `POST, OPTIONS` e cabeçalho `content-type`.
- **Limite:** `Origin` é um cabeçalho controlado pelo cliente fora de navegadores e não
  autentica usuários. CORS/Origin reduz abuso casual por páginas de terceiros, mas não
  substitui Turnstile, rate limit durável, quotas ou autenticação.

## 5. Schema legado do Worker e minimização de dados (fora do cliente público)

Os campos abaixo descrevem apenas o schema server-side legado de `ia-proxy/lib.mjs`,
retido para validação defensiva da rota generativa bloqueada. **O site não monta nem envia
esse payload:** não há cliente generativo, histórico transmitido, trechos enviados a modelo
ou envio de XML/CSV/SPED. A pesquisa externa usa exclusivamente `{consulta}` na rota
separada `/pesquisar`.

| Campo | Limite no contrato | Observação |
|---|---|---|
| `pergunta` | 1.200 caracteres no schema legado | Sanitizada no Worker; não é enviada pelo cliente para a rota generativa |
| `trechos` | Até 8 no schema legado do Worker | ID `^[a-z0-9][a-z0-9_-]{1,159}# Segurança e privacidade da Pesquisa Tributária WLF

- **Data:** 18/12/2026 (atualizado após a missão da plataforma local de análise tributária)
- **Responsável técnico:** Walison Leopoldino Ferreira
- **Status:** documento técnico do estado publicado em 18/12/2026 (site e Worker implantados; pesquisa pública real validada; cliente sem integração generativa)
- **Documentos relacionados:** [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md), [`docs/roteiro-publicacao.md`](roteiro-publicacao.md), [`docs/assistente-fiscal.md`](assistente-fiscal.md)

Este documento registra os controles efetivamente implementados no repositório e as
lacunas conhecidas. Não declara conformidade jurídica, anonimização total, segurança
absoluta nem disponibilidade de serviços externos.

## 1. Resumo de controles e lacunas

| Risco / requisito | Controle atual | Estado | Pendência / limite |
|---|---|---|---|
| Publicação com pesquisa pública separada | `POST /pesquisar` é independente, exige checkbox não pré-marcado e envia somente a pergunta atual (até 400 caracteres); a interface não possui cliente generativo e `POST /` permanece bloqueado por `AI_PUBLIC_ENABLED=false` | Implementado; smoke de pesquisa externa real incluído no deploy | Retenção de DuckDuckGo/sites de destino não auditada; rota generativa legada bloqueada |
| Abuso por origem arbitrária | `Origin` obrigatória em POST/OPTIONS; allowlist `ALLOWED_ORIGIN`; 403 sem Origin permitida | Implementado e testado (fail-closed) | `Origin`/CORS não é autenticação nem rate limit |
| Dados pessoais em texto livre | 10 padrões de PII rejeitados no Worker em pergunta, histórico, trechos e alertas; erro 400 específico | Implementado e testado | Regex não detecta nomes/endereços/texto livre sem padrão; não declarar remoção total |
| Campo livre `naturezaOperacao` do XML | Removido do tipo do cliente, do resumo, do schema do Worker e do payload; defesa em profundidade no cliente | Implementado e testado | XML não é enviado no modo atual |
| XML de NF-e enviado a terceiros | Leitura exclusivamente local no navegador, sem consentimento/envio; limpeza manual | Implementado e testado | Não substitui validação fiscal/assinatura/SEFAZ |
| Logs com payload/PII | `[observability]` desativado no `wrangler.toml`; código sem `console.log` de payload | Configurado no repositório | Logs de borda da conta Cloudflare não são auditáveis sem acesso ao painel |
| Abuso / força bruta / custo | Rate limit Durable Object SQLite: pesquisa 4/min por cliente + 30/min global; geração 8/min por cliente + 40/min global; chave do cliente usa SHA-256; apenas rota/janela/contador são persistidos | Operacional no Worker publicado; smoke real de 18/12/2026 aprovou pesquisa e bloqueio da rota generativa; monitoramento pós-deploy aprovado | Turnstile, quotas diárias/mensais, teto global de tokens/custo e alertas continuam pendentes |
| Rate limit durável | Classe nativa `WlfRateLimiter`, SQLite, binding `WLF_RATE_LIMITER`, RPC `consume()` e limpeza de contadores por alarm; exige binding e falha fechada quando ausente/indisponível | Implantado e validado por smoke real no Cloudflare em 18/12/2026; pesquisa pública operacional e rota generativa bloqueada | Teste de produção confirma o caminho implantado; ainda faltam Turnstile, quotas diárias/mensais, orçamento agregado e alertas; IA generativa segue suspensa |
| Retenção/DPA/LGPD | Não auditados para os serviços de pesquisa externos | Pendente | Depende de DuckDuckGo/sites de destino e revisão jurídica |
| Pesquisa externa e fontes | Rota `POST /pesquisar` usa plano determinístico por tema (DIFAL, ICMS-ST, PIS/COFINS, SPED, classificação, Reforma e ICMS), consulta DuckDuckGo em domínios oficiais pertinentes e fontes técnicas complementares, revalida HTTPS/allowlist no retorno, limita 4 resultados e distingue texto da página de título/resumo do índice | Implementado no modo pesquisa-only | Dependência de disponibilidade do índice/páginas, datas de publicação podem não estar disponíveis, retenção do terceiro não auditada |

## 2. Arquitetura no modo protegido

- **Site estático (GitHub Pages):** a página `/ferramentas/assistente-fiscal` recebe a base
  versionada (122 entradas no build atual, cada uma com fonte, data, tipo e link) e roda a
  plataforma local (14 atividades, 16 módulos puros, workspace por etapas e consulta
  determinística) no navegador. O formulário não usa `localStorage`/`sessionStorage` nem
  cookies; o estado do workspace e o histórico ficam apenas na memória da aba e são
  apagados por “Limpar” ou ao recarregar a página.
- **Tabelas oficiais reais:** a conferência de NCM, CST de IBS/CBS e cClassTrib usa duas
  tabelas públicas oficiais versionadas em `src/data/tabelas/` (Siscomex: 10.516 NCMs;
  IT 2025.002 v1.71: 18 CST e 173 cClassTrib com vínculo de CST). São dados públicos, sem
  PII de terceiros, consultados apenas localmente; a existência do código não confirma a
  classificação correta do produto.
- **Leitura local de XML:** o arquivo (até 1 MB, uma NF-e por análise) é lido com
  `fast-xml-parser` no navegador; DTD/ENTITY são rejeitados, o XML precisa ser bem-formado
  e do modelo 55. A prévia mostra totais e grupos agregados e alertas estruturais, e a
  análise da atividade confere NCM, CST de IBS/CBS e cClassTrib contra as tabelas oficiais;
  o arquivo e o resumo são processados exclusivamente no navegador; não há fluxo generativo no cliente. Botões
  “Limpar leitura do XML” e “Limpar” apagam a leitura da tela e o estado em memória.
- **Auditoria local de CSV:** um arquivo por vez (até 1 MB e 2.000 linhas), lido no
  navegador, sem armazenamento nem envio. Colunas não reconhecidas e possíveis dados
  pessoais são ignorados e não aparecem no resultado; NCM e cClassTrib são conferidos
  contra as mesmas tabelas oficiais, além de formato, duplicidade e CST/CSOSN simultâneos.
- **Worker Cloudflare:** origem `Origin` é validada antes de qualquer corpo;
  `OPTIONS` permitido responde 204. `POST /pesquisar` aceita apenas `{consulta}` (até
  400 caracteres), recusa PII reconhecível, usa pesquisa externa e devolve até quatro
  resultados HTTPS da allowlist. A rota legada `POST /` permanece bloqueada com 503 por
  `AI_PUBLIC_ENABLED=false`, antes de ler corpo ou chamar Workers AI.
- **Decisão de produto:** a interface e o cliente públicos não oferecem IA generativa.
  Foram removidos endpoint, consentimento, histórico enviado, painel e chamadas ao modelo.
  A consulta local determinística e a pesquisa pública consentida são os únicos caminhos
  de pesquisa. Qualquer reconsideração exigirá nova decisão formal, revisão de segurança,
  privacidade, custo e implementação separada.

## 3. Kill switch server-side (fail-closed)

Implementação em `ia-proxy/handler.mjs`:

```js
if (String(env.AI_PUBLIC_ENABLED ?? 'false').toLowerCase() !== 'true') {
  return responder(503, {
    erro: 'ia_temporariamente_desativada',
    mensagem: 'A análise externa assistida está temporariamente suspensa. A consulta local à base WLF continua disponível.',
  }, cors.headers);
}
```

- A verificação da rota generativa ocorre **depois** de validar origem/método e **antes**
  de ler o corpo, aplicar limite, pesquisar contexto ou chamar o modelo. A rota separada
  `/pesquisar` usa `WEB_SEARCH_ENABLED` e seu próprio limitador.
- Valores ausentes, `"false"`, `"0"`, `"FALSE"`, espaços ou qualquer outro valor diferente
  de `"true"` (case-insensitive) mantêm o bloqueio. Não há fallback silencioso para outro
  provedor.
- `wrangler.toml` fixa `AI_PUBLIC_ENABLED = "false"` e `WEB_SEARCH_ENABLED = "true"`.
  O site é compilado com `PUBLIC_IA_ENABLED=false` e sem `PUBLIC_IA_ENDPOINT`, mas inclui
  somente `PUBLIC_PESQUISA_ENDPOINT` para a rota `/pesquisar`. A pesquisa externa exige
  checkbox não pré-marcado e autorização por consulta.
- Evidência local: POST direto ao handler real com `AI_PUBLIC_ENABLED="false"`,
  `WEB_SEARCH_ENABLED="true"` e `fetchImpl` sentinela retornou 503
  `ia_temporariamente_desativada`, sem eco de sentinela e com **0 chamadas ao provedor**;
  POST sem `Origin` retornou 403; `GET` 405; `OPTIONS` com origem permitida 204.

## 4. Origem e CORS (fail-closed, sem confundir com autenticação)

- `ALLOWED_ORIGIN` aceita uma ou mais origens separadas por vírgula (padrão
  `https://wlfsolucoesfiscais.online`).
- `POST` e `OPTIONS` exigem cabeçalho `Origin` presente e permitido; ausência de `Origin`
  ou origem estranha recebe **403** `{ "erro": "origem_nao_permitida" }` antes de ler o
  corpo. Se `ALLOWED_ORIGIN` estiver vazio, só é aceita a mesma origem da URL do Worker
  (útil em desenvolvimento local); qualquer outro caso é bloqueado.
- Respostas permitidas incluem `Access-Control-Allow-Origin` apenas para a origem
  autorizada e `Vary: Origin`; preflight permitido responde 204 com métodos
  `POST, OPTIONS` e cabeçalho `content-type`.
- **Limite:** `Origin` é um cabeçalho controlado pelo cliente fora de navegadores e não
  autentica usuários. CORS/Origin reduz abuso casual por páginas de terceiros, mas não
  substitui Turnstile, rate limit durável, quotas ou autenticação.

## 5. Schema legado do Worker e minimização de dados (fora do cliente público)

Os campos abaixo descrevem apenas o schema server-side legado de `ia-proxy/lib.mjs`,
retido para validação defensiva da rota generativa bloqueada. **O site não monta nem envia
esse payload:** não há cliente generativo, histórico transmitido, trechos enviados a modelo
ou envio de XML/CSV/SPED. A pesquisa externa usa exclusivamente `{consulta}` na rota
separada `/pesquisar`.

| Campo | Limite no contrato | Observação |
|---|---|---|
| `pergunta` | 1.200 caracteres no schema legado | Sanitizada no Worker; não é enviada pelo cliente para a rota generativa |
 (até 160); título 160, texto 1.600, `fonteNome` 120; `fonteUrl` HTTPS; validação server-side; não há envio público desses trechos a modelo |
| `historico` | Até 8 mensagens no schema legado | Papéis `user`/`assistant`, conteúdo até 1.600 caracteres e validação de PII no Worker; o cliente público não transmite histórico |
| `documento` (XML) | Opcional no schema legado | O Worker mantém validação de um resumo agregado NFE_XML, mas o cliente público não constrói nem envia esse campo; o XML original permanece local |
| Corpo HTTP | 48.000 bytes | `content-length` ou leitura acima disso → 413 |
| `locale` / `schemaVersao` | `pt-BR` / `1` | Valores exatos |
| Saída | resposta até 4.200 caracteres, até 8 fontes | Validada estruturalmente e por IDs/URLs enviados; `validacaoHumana: true` obrigatório |

**Controles de PII no Worker (`contemDadoPessoal`):** padrões para CPF e CNPJ (com ou sem
pontuação/espaços), e-mail, telefone com DDD, telefone com rótulo, CEP com rótulo ou
hífen, chave de acesso/sequência de 44 dígitos, sequência numérica de 10+ dígitos e rótulo
explícito `CPF`/`CNPJ` seguido de dígitos. A rejeição retorna HTTP 400 com detalhe
`pergunta_com_dado_pessoal`, `historico_com_dado_pessoal`, `trecho_com_dado_pessoal` ou
`documento_nfe_invalido` (alertas). O cliente exibe mensagem específica orientando a
remover os dados.

**Limitações:** a detecção é baseada em padrões e não é um classificador de PII. Nomes
próprios, endereços, dados de saúde, números sem formato reconhecível ou dados em texto
livre podem passar; também pode haver falso positivo em números longos legítimos (ex.:
identificador de norma). Por isso a minimização do contrato (não pedir campos livres,
não enviar XML, avisos na interface) continua essencial. **Não há promessa de remoção
total de PII nem de anonimização.**

**Remoção de `naturezaOperacao`:** o campo de texto livre do XML foi removido do tipo de
resumo e de `extrairResumoNFe` (`src/lib/nfe-xml.ts`), e o schema do Worker não o aceita.
O cliente público não monta payload generativo nem transmite o resumo. A proteção passou
a ser a eliminação do campo, além da leitura exclusivamente local.

## 6. XML de NF-e: leitura local sem envio

- O arquivo original nunca é transmitido nem armazenado no servidor; a leitura ocorre no
  navegador (limite de 1 MB, um arquivo por análise, rejeição de DTD/ENTITY, XML
  bem-formado, modelo 55).
- A prévia local mostra: modelo, emissão, tipo de operação (entrada/saída/indefinida), UF
  de origem/destino, quantidade de itens, grupos tributários e valor da NF-e, além de
  alertas estruturais. Não exibe CNPJ/CPF, nomes, endereços, chave de acesso nem o XML.
- Não existe checkbox de consentimento de envio de XML, autorização ou promessa de
  tratamento por Cloudflare/NVIDIA na página; a seção explica que a leitura é local e
  oferece “Limpar leitura do XML” e “Limpar” (que também restauram o formulário).
- O leitor é estrutural: não valida assinatura digital, protocolo de autorização, schema
  oficial completo nem status da NF-e na SEFAZ, e não equivale a validação fiscal.
- A análise confere NCM, CST de IBS/CBS e cClassTrib contra as tabelas oficiais reais
  (existência e vínculo CST × cClassTrib), além de formatos e campos ausentes; divergências
  viram achados com fonte e versão da tabela, sem concluir o enquadramento correto.
- Teste funcional local com `tests/fixtures/nfe-tecnica-55.xml` (massa técnica com códigos
  oficiais `10063021` e `000001`/`000`) e variante com CPF, CNPJ, e-mail e número de pedido
  sintéticos em texto livre: prévia exibida corretamente, PII não exibida nos campos da
  prévia/alertas e **0 requisições de rede**; limpeza por botão específico e pelo botão
  global “Limpar” confirmada.

## 7. Logs e observabilidade

- `wrangler.toml`: `[observability]` com `enabled = false` e
  `redact_query_string = true`; `[observability.logs]` com `enabled = false`,
  `invocation_logs = false` e `persist = false`; `[observability.traces]` e
  `[observability.issues]` com `enabled/persist = false`.
- O código de `ia-proxy/` não contém chamadas de `console.log/error/warn/info` que
  registrem payload, pergunta ou PII; erros retornados ao cliente são genéricos e não
  incluem a chave.
- **Limitação importante:** logs de borda/analytics da conta Cloudflare não são
  auditáveis sem acesso ao painel do responsável. A configuração do repositório reduz a
  coleta no Worker, mas não permite afirmar que a conta não gera registros externos
  (faturamento, segurança ou borda). Confirmar no painel e revisar DPA/política de
  retenção antes de reativar.

## 8. Rate limit, Turnstile e abuso

- **Rate limit operacional:** `WLF_RATE_LIMITER` usa Durable Object SQLite e RPC nativo.
  Pesquisa: 4 requisições/minuto por cliente e 30/minuto global; geração: 8/minuto por
  cliente e 40/minuto global. A chave por cliente deriva de `cf-connecting-ip` e é
  transformada em SHA-256; o IP em claro não é persistido. O SQLite guarda somente rota,
  início da janela e contador. O smoke real do deploy de 18/12/2026 confirmou pesquisa
  pública funcional e bloqueio da rota generativa; falha do binding/RPC/SQLite responde
  503 (fail-closed), sem downgrade silencioso para `Map`.
- **Pendências para IA generativa:** Turnstile server-side, quotas diárias e mensais,
  limite global de tokens/custo, alertas de pico e custo, identidade de sessão (caso
  necessária) e aprovação formal. Nenhuma credencial, ID de conta, tarifa ou serviço pago
  foi criado/inventado nesta fase. O passo a passo está em
  [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md).

## 9. Governança Cloudflare Workers AI e fornecedores (pendências externas)

| Item | Situação atual | Necessário antes de reativar |
|---|---|---|
| Modelo | `@cf/google/gemma-4-26b-a4b-it` configurado no binding `AI` do PR de preparação; IA pública continua bloqueada | Confirmar disponibilidade, limites, qualidade fiscal e termos/licença |
| Endpoint | Binding interno `env.AI.run()`; sem URL externa e sem chave NVIDIA | Validar comportamento, disponibilidade e limites na conta |
| Autenticação | Binding Cloudflare Workers AI; caminho NVIDIA legado exige confirmação explícita de assinatura de produção | Confirmar permissões mínimas e impedir uso de chave de avaliação em produção |
| Dados que seriam enviados | Pergunta sanitizada, até 8 mensagens de histórico e até 6 trechos públicos locais; nenhum XML/CSV/SPED; a geração não inicia pesquisa externa | Não existe consentimento generativo nem cliente de modelo na interface pública; qualquer reintrodução exigiria nova decisão e revisão completa |
| Tokens / timeout | `AI_MAX_TOKENS = "6000"`; `AI.run()` ainda não tem timeout/cancelamento validado; corpo limitado a 48.000 bytes | Medir uso e latência; definir timeout, orçamentos por chamada/dia/mês e comportamento de cancelamento |
| Custos | Modelo possui preço público por token; nenhum consumo real foi medido nem teto configurado | Confirmar preço no painel, definir teto e alertas; não prometer custo zero |
| Retenção / logs | Cloudflare documenta zero data retention para inferência padrão não stateful e não uso de conteúdo para treinamento, com exceções e metadados operacionais; configuração local desativa observabilidade | Revisar contrato/DPA, exceções, logs externos da conta e retenção; confirmar no painel |
| DPA / LGPD | Não revisado; nenhuma conformidade jurídica declarada. A interface pública não oferece IA generativa nem coleta consentimento para envio a modelo | Revisão jurídica de base legal, texto/registro do consentimento e transferência internacional |
| Pesquisa externa | DuckDuckGo HTML + allowlist de domínios HTTPS (`ia-proxy/search.mjs`) | Revisar rastreabilidade, avisos de bloqueio e conformidade |

## 10. Riscos residuais e limitações conhecidas

- Sem acesso ao painel Cloudflare/DNS/Workers, não é possível auditar logs externos,
  alterar WAF/Turnstile nem verificar se a configuração publicada corresponde ao
  repositório até o deploy autorizado.
- O Durable Object SQLite com RPC nativo foi implantado e o smoke real de 18/12/2026
  confirmou pesquisa externa operacional e bloqueio da rota generativa. O monitoramento
  pós-deploy também passou. Turnstile, quotas diárias/mensais, orçamento agregado e alertas
  continuam necessários antes de habilitar IA generativa.
- O bloqueio de PII é heurístico e cobre formatos reconhecíveis; não cobre nomes,
  endereços ou texto livre sem padrão. A minimização do contrato é parte do controle.
- A validação estrutural da saída reduz respostas inventadas, mas não certifica correção
  jurídica nem substitui validação humana.
- O Worker continua com `workers_dev = true` e endpoint público em `workers.dev`.
  `POST /` segue em 503 sem chamar modelo enquanto `AI_PUBLIC_ENABLED=false`.
  `POST /pesquisar` faz chamadas externas ao índice e às páginas permitidas quando
  `WEB_SEARCH_ENABLED=true`; o rate limit durável com Durable Object SQLite está implantado
  e foi validado pelo smoke real de 18/12/2026. Permanecem pendentes Turnstile, quotas
  diárias/mensais, orçamento agregado e alertas antes de qualquer reativação generativa.
- `RADAR_PR_TOKEN` é opcional: o workflow do Radar usa esse secret quando configurado e,
  na ausência, usa `GITHUB_TOKEN` como fallback. Antes de abrir PR, executa `npm run verify` e o dry-run
  do Worker. Não faz push direto em `main` nem merge automático.
- A regressão de ID longo pertence ao contrato generativo e só poderá ser confirmada
  contra NVIDIA após reativação autorizada; isso não afeta o endpoint independente de
  pesquisa-only.

## 11. Evidências de verificação (locais, sem push)

- `npm run verify` → EXIT 0: check, **230 testes** (230 pass, 0 fail), build (152
  páginas), 7.194 links e SEO (149 indexáveis, 3 noindex).
- `npm audit --omit=dev` → 0 vulnerabilidades; `git diff --check` sem erros.
- `tests/ia-proxy.test.ts`: contrato (IDs até 160, rejeição acima, PII em pergunta,
  histórico, trechos e alertas, `naturezaOperacao` rejeitada e validação do schema server-side),
  handler (503 com `AI_PUBLIC_ENABLED` ausente/false/arbitrário antes do provedor e antes
  de corpo grande, 403 sem Origin, 204 OPTIONS, 405 GET, 429 em memória quando habilitado).
- `tests/assistente-fiscal.test.ts`: base sem casos fictícios, IDs únicos, busca/recusa,
  resumo XML local sem `naturezaOperacao` e PII, e mensagem de WhatsApp; não contém mais
  testes de payload ou resposta generativa do cliente.
- `tests/assistente-plataforma.test.ts`: 20/20 cenários puros, incluindo bloqueio de PII
  sem eco, validação oficial de NCM/CST/cClassTrib (códigos oficiais reais e vínculo
  CST × cClassTrib), CSV local, relatório sem PII e limpeza do workspace.
- `tests/worker-privacy-smoke.mjs`: smoke sem provedor (página pública com modo protegido e
  XML local sem consentimento/endpoint; OPTIONS 204, GET 405, POST 503 sem eco de sentinela).
  Executado localmente contra o build + handler real do Worker: aprovado, com 0 chamadas ao
  provedor.
- `tests/live-assistant-smoke.mjs`: bloqueado por `ALLOW_LIVE_NVIDIA_TESTS=true`; não
  executado.
- Teste funcional local com Edge headless/CDP (`funcional-modo-protegido-report.json` em
  `C:/Users/tatit/AppData/Local/Temp/opencode/audit/`): 13/13 critérios aprovados, 49
  combinações de layout (360–1440 px) sem overflow, 695 requisições locais e **0 hosts
  externos**, Worker local bloqueando 503 sem chamar provedor, XML local com variante
  técnica de PII sintética sem exposição e com 0 requisições.
- Build inspecionado: “Modo protegido temporário” e “Análise local de XML de NF-e”
  presentes; ausentes `data-assistente-xml-autorizacao`, `data-assistente-xml-consentimento`,
  “Autorizo o envio”, “Cloudflare/NVIDIA” e o host do Worker.

## 12. Referências

- [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md) — 20 itens e critérios de liberação.
- [`docs/roteiro-publicacao.md`](roteiro-publicacao.md) — publicação e rollback após aprovação.
- [`docs/assistente-fiscal.md`](assistente-fiscal.md) — arquitetura e contrato do Assistente.
- [`docs/auditoria-integral-wlf.md`](auditoria-integral-wlf.md) — auditoria e conciliação com o PR #56.
- [`ia-proxy/README.md`](../ia-proxy/README.md) — Worker, modelo, testes e limites.
- [`politica-de-privacidade`](../src/pages/politica-de-privacidade.astro) e
  [`termos-de-uso`](../src/pages/termos-de-uso.astro) — textos públicos atuais.

## 13. Atualizações da missão WLF Intelligence 2.0 (18/12/2026, local)

- **IA externa permanece desligada:** `AI_PUBLIC_ENABLED="false"` no Worker e
  `PUBLIC_IA_ENABLED=false` no site, sem endpoint no HTML. Nenhum secret ou variável da
  Cloudflare foi alterado; `ALLOW_LIVE_NVIDIA_TESTS` não foi definido.
- **Novos processamentos locais:** arquivos SPED (`.txt`/`.sped`, até 5 MB) são lidos
  apenas no navegador pelo validador estrutural `src/lib/assistente/sped.ts`; nenhum
  conteúdo é transmitido ou armazenado, e CNPJ/CPF/nome/IE não são reproduzidos nos
  achados. A página também valida XML (até 1 MB) e CSV (até 1 MB/2.000 linhas)
  localmente, sem envio.
- **CBS sem rede:** `src/lib/cbs/contratos.ts` não faz chamadas, não lê segredos do
  ambiente e mantém a integração bloqueada por credencial; token jamais aparece em
  configuração, estado ou teste.
- **Governança de fontes:** `src/lib/assistente/governanca-fontes.ts` bloqueia domínio
  não oficial (quando exigido), HTTP sem TLS, datas inválidas/futuras/incoerentes,
  vigência ausente e conteúdo com prova social ou promessa inventada. A página
  `/fontes-e-tabelas` publica a auditoria (0 problemas críticos) e o registro de
  integridade das tabelas.
- **Scripts e workflows:** coleta/atualização de tabelas em `scripts/tabelas/` com
  dry-run padrão, escrita atômica, verificação pós-gravação e restauração em falha;
  workflows `dados-ncm.yml`, `dados-classificacao.yml`, `fontes-cfop.yml`,
  `fontes-sped.yml`, `fontes-nfse.yml` e `radar.yml` (com `dry_run`) usam PR e nunca
  gravam diretamente em `main`; usam `RADAR_PR_TOKEN` quando configurado ou `GITHUB_TOKEN`
  como fallback, com validação integral antes da abertura de PR.
- **Evidências desta rodada:** `npm run verify` EXIT 0 (273 testes, 0 falhas; 153
  páginas; 7.383 links; SEO OK com 150 indexáveis e 3 noindex; `astro check` 0 erros);
  `git diff --check` sem erros; `npm run tabelas:verificar` OK; atualização NCM e
  classificação em dry-run sem alterações; `fontes:monitorar` 5/5 fontes acessíveis;
  smoke local do Worker (`tests/worker-privacy-smoke.mjs` + handler real local)
  aprovado com `providerCalls=0`; teste funcional CDP local `aprovado: true`, 695
  requisições locais, 0 hosts externos e 0 erros de console. Nenhum push, merge ou
  deploy foi realizado.

## Aditivo de segurança — PR #118 (20/12/2026)

A PR #118 reintroduz, apenas na branch de revisão, um cliente generativo condicional com consentimento de uso único. Isso diverge do estado descrito nas seções históricas deste documento, que corresponde ao site publicado em 18/12/2026. Não interpretar a interface presente na branch como prova de ativação em produção. Os flags de site e Worker permanecem desligados; não fazer merge/deploy nem alterar flags enquanto os itens bloqueantes do plano de reativação estiverem pendentes.

O escopo de dados autorizado pelo responsável em 19/12/2026 é restrito à pergunta atual e aos trechos públicos selecionados da base WLF. A autorização não comprova DPA, base legal, retenção, segurança do fornecedor, limites de custo ou aprovação de piloto. A detecção de PII continua heurística e não garante anonimização. O payload do cliente deve continuar sem histórico, documentos fiscais, XML, CSV, SPED ou dados do workspace; o Worker deve rejeitar qualquer campo extra antes de chamar o provedor.
