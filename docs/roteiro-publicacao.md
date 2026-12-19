# Roteiro de publicação e rollback — Assistente Fiscal em modo protegido

- **Data:** 17/12/2026
- **Responsável técnico:** Walison Leopoldino Ferreira
- **Status:** ROTEIRO NÃO EXECUTADO — nada foi enviado ao remoto, mesclado na `main` ou publicado.
- **Documentos relacionados:** [`docs/auditoria-integral-wlf.md`](auditoria-integral-wlf.md), [`docs/seguranca-assistente-fiscal.md`](seguranca-assistente-fiscal.md), [`docs/plano-reativacao-ia.md`](plano-reativacao-ia.md)

Este roteiro descreve o que deve ser feito **somente depois de aprovação formal** do
responsável. Ele não autoriza, por si só, push, merge, deploy, alteração de DNS/Workers/
secrets, ativação de serviço pago nem reativação da IA pública. Enquanto não houver
aprovação registrada, o estado correto é permanecer local e em modo protegido.

## 1. Estado preparado no branch local

- Branch local: `auditoria-integral-wlf`, criada a partir de `main` em `81c0d71`, com os 4
  commits históricos da auditoria (`f1ddc40`, `8b03cbb`, `0934a89`, `8b0da05`) e os commits
  locais de conciliação/documentação.
- `main` local e `origin/main` permanecem em `81c0d71` (sem alteração).
- PR #56 (`origin/security/production-safeguards-2026-12-17`, commit `aef4578`) foi
  conciliado no branch local, **sem merge**, preservando a correção do limite de ID (160),
  a leitura local de XML sem envio, o Radar independente e as melhorias de SEO/design.
- Estado atual do código: Worker fail-closed (`AI_PUBLIC_ENABLED = "false"` → 503), origem
  fail-closed (403 sem `Origin` permitida), PII bloqueada no contrato, `naturezaOperacao`
  removida, observabilidade desativada, site compilado com `PUBLIC_IA_ENABLED=false` e sem
  endpoint, XML apenas local.
- Nada foi enviado ao remoto, mesclado, publicado ou configurado em Cloudflare/GitHub.

## 2. Pré-requisitos obrigatórios (todos verdes antes de qualquer ação remota)

- [ ] Aprovação formal registrada do responsável, com escopo (Worker em modo protegido +
      site em modo protegido + destino da branch/PR #56), data e responsável pelo rollback.
- [ ] Confirmar `git config user.name` = `Walison Leopoldino Ferreira`.
- [ ] Working tree limpo (`git status --short` vazio) e commits locais revisados
      (`git log --oneline main..HEAD`).
- [ ] `main` local/origin ainda em `81c0d71` ou divergência conhecida e aprovada.
- [ ] `npm ci` sem erros.
- [ ] `npm run verify` **EXIT 0** (checagem de tipos, todos os testes atuais, build, links, SEO e integridade das tabelas oficiais).
- [ ] `npm audit --omit=dev` sem vulnerabilidades altas/críticas (idealmente 0).
- [ ] `node --check tests/live-assistant-smoke.mjs` e
      `node --check tests/worker-privacy-smoke.mjs` OK.
- [ ] `git diff --check` sem erros e busca por segredos no diff sem achados
      (`nvapi-`, `sk-`, `ghp_`, `github_pat_`, `CLOUDFLARE_API_TOKEN=`).
- [ ] Nenhum `.env` rastreado ou incluído em commit.
- [ ] Secrets/variáveis existentes nos ambientes GitHub/Cloudflare conferidos pelo
      responsável (sem imprimir valores): `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
      `RADAR_PR_TOKEN` (opcional; o `GITHUB_TOKEN` é o fallback padrão do Radar), `AI_API_KEY`
      (somente se existir contrato para o Radar; não é necessária para o modo protegido do
      Assistente).

## 3. Decisão sobre a branch e o PR #56

- O PR #56 original **não deve ser mesclado cegamente** sobre o branch: as duas linhas de
  trabalho alteraram os mesmos arquivos e o PR remove a leitura local de XML, que foi
  preservada de propósito.
- Opções propostas (escolher uma na aprovação formal):
  1. **Publicar a branch `auditoria-integral-wlf`** (enviar ao remoto e abrir PR para a
     `main` ou fazer merge aprovado) e fechar o PR #56 como conciliado/substituído,
     registrando a decisão.
  2. **Atualizar a branch do PR #56** com os commits deste branch e seguir o fluxo de PR
     dele. Nesse caso, revisar o diff combinado antes de marcar como pronto.
- Em qualquer opção, não fazer push direto na `main` sem PR/revisão quando o fluxo do
  repositório exigir PR; mesclar somente após `verify-pr.yml` verde.

## 4. Sequência proposta após aprovação formal

### Etapa A — Verificação local final (sem alterar remoto)

```powershell
npm ci
npm run verify
npm audit --omit=dev
node --check tests/live-assistant-smoke.mjs
node --check tests/worker-privacy-smoke.mjs
git diff --check
git status --short
```

Resultado esperado: `verify` EXIT 0 em todos os testes, páginas e referências atuais, SEO
sem avisos bloqueantes e tabelas oficiais íntegras; zero segredos no diff. Salvar a saída
em evidência local (ex.: `verify-final.log`).

### Etapa B — Envio da branch e revisão (após autorização)

1. Enviar a branch ao remoto (`git push -u origin auditoria-integral-wlf`) — somente após
   aprovação formal.
2. Abrir PR para `main` (ou atualizar o PR #56 conforme decisão da seção 3).
3. Aguardar `verify-pr.yml`: check, sintaxe dos dois smokes, testes, build,
   `wrangler deploy --dry-run`, links e SEO verdes.
4. Revisar o diff final: sem segredos, sem alteração de DNS/Workers além do previsto, sem
   reativação de IA, sem remoção do modo protegido.

### Etapa C — Publicação do Worker em modo protegido

Pré-condição: aprovação formal e `wrangler.toml` com `AI_PUBLIC_ENABLED = "false"`.
Nunca alterar para `"true"` nesta etapa; reativação é outro processo (20 itens).

- Opção 1 (recomendada): após merge aprovado na `main`, o workflow
  `.github/workflows/deploy-worker.yml` publica o Worker quando arquivos de `ia-proxy/**`,
  `wrangler.toml`, `nfe-xml.ts`, fixtures/testes ou o próprio workflow mudam.
- Opção 2 (se o fluxo exigir publicação manual pelo responsável): executar Wrangler em
  ambiente com `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` configurados fora do
  repositório.
- Concluída a publicação, o workflow executa `tests/worker-privacy-smoke.mjs` contra a
  página pública e o endpoint do Worker (sem chamar NVIDIA): exige página com modo
  protegido/XML local sem consentimento e endpoint; `OPTIONS` da origem oficial → 204,
  `GET` → 405, `POST` com payload → **503** `ia_temporariamente_desativada` sem eco de
  sentinela.
- **Não executar** `tests/live-assistant-smoke.mjs` nesta etapa: ele exige
  `ALLOW_LIVE_NVIDIA_TESTS=true` e só faz sentido após reativação autorizada.

### Etapa D — Publicação do site em modo protegido

- Após merge aprovado na `main`, `.github/workflows/deploy.yml` roda `npm ci`, check,
  testes, build com `PUBLIC_IA_ENABLED: 'false'` e sem `PUBLIC_IA_ENDPOINT`, links, SEO e
  publica no GitHub Pages.
- Verificar no build/artefato publicado que a página
  `/ferramentas/assistente-fiscal/` contém “Modo protegido temporário” e “Análise local de
  XML de NF-e”, e **não** contém `data-assistente-xml-autorizacao`,
  `data-assistente-xml-consentimento`, “Autorizo o envio”, “Cloudflare/NVIDIA” nem o host
  do Worker.

### Etapa E — Verificação pós-publicação

Checklist objetivo (a executar pelo responsável ou por quem ele autorizar):

- [ ] Home, `/ferramentas/`, `/ferramentas/assistente-fiscal/`, `/servicos-e-planos/`,
      `/radar-tributario/`, `/calendario-tributario/`, políticas e termos retornam HTTP 200.
- [ ] 404 retorna 404; sitemap e `robots.txt` coerentes com as páginas indexáveis; RSS e
      `calendario.ics` geram conteúdo válido e atualizado; `npm run check:links` e
      `npm run check:seo` OK.
- [ ] Página do Assistente: banner de modo protegido, busca local com trechos/fontes,
      recusa honesta para pergunta fora da base, XML fictício com prévia/alertas/limpeza e
      **0 requisições externas** no painel de rede do navegador; nenhum consentimento de
      envio de XML e nenhum endpoint do Worker embutido.
- [ ] Worker em produção: `OPTIONS` origem oficial → 204; `GET` → 405; `POST` sem `Origin`
      → 403; `POST` com payload → **503** `ia_temporariamente_desativada`, sem eco de
      sentinela e sem custo de provedor. (O smoke `tests/worker-privacy-smoke.mjs` cobre
      esses itens e não chama a NVIDIA.)
- [ ] Radar Tributário funcionando sem IA externa; filtros e persistência local salvos em
      “Meu Radar” continuam no navegador; calendário e `.ics` intactos.
- [ ] 14 rotas de ferramentas HTTP 200; preços inalterados (Diagnóstico Essencial R$ 990;
      Completo Reforma 2027 R$ 2.200; Completo + Correção Assistida a partir de R$ 3.900).
- [ ] Layout sem overflow global em 360, 390, 430, 768, 1024, 1366 e 1440 px, sem erros
      inesperados de console.
- [ ] Nenhuma reativação de IA: `AI_PUBLIC_ENABLED` continua `"false"` e o site não tem
      endpoint. Registro da janela de observação e do responsável.
- [ ] `radar.yml`: confirmar que o workflow abre/atualiza PR usando `RADAR_PR_TOKEN` quando
      configurado ou `GITHUB_TOKEN` como fallback; executar `npm run verify` e dry-run do
      Worker antes do PR. Confirmar que não há push direto em `main` nem merge automático.

### Etapa F — HTTP 400 e ID longo (somente após reativação autorizada)

- Em modo protegido o POST retorna 503 antes de validar IDs; portanto o HTTP 400 não é
  exercitado em produção enquanto o kill switch estiver ativo.
- A correção do limite de ID (80 → 160) e os testes de regressão são validados por
  `npm run verify`. A confirmação ponta a ponta (pergunta com ID longo do Radar → HTTP 200
  com resposta validada e fontes) só deve ser feita após cumprir o plano de reativação e
  com autorização formal, usando `tests/live-assistant-smoke.mjs` com
  `ALLOW_LIVE_NVIDIA_TESTS=true`.
- Não declarar “HTTP 400 corrigido em produção” antes dessa comprovação; no modo protegido
  o resultado esperado e verificado é 503 controlado.

## 5. Rollback

### Site (GitHub Pages)

1. Reverter o merge/commit na `main` (novo commit de reversão ou `git revert`) e aguardar o
   `deploy.yml` republicar; ou, se necessário, acionar rollback do artefato do Pages pelo
   responsável.
2. Confirmar que a página voltou ao estado anterior e que `npm run verify` continua verde
   no commit revertido.
3. Se a falha envolver exposição de dados ou comportamento inesperado, manter o Worker em
   modo bloqueado (`AI_PUBLIC_ENABLED = "false"`) até conclusão da análise.

### Worker (Cloudflare)

1. Contenção imediata: garantir `AI_PUBLIC_ENABLED = "false"` (kill switch responde 503
   antes de corpo/pesquisa/provedor), sem alterar segredos fora do processo aprovado.
2. Reverter o deploy para a versão anterior pelo histórico do Cloudflare/Wrangler
   (responsável com acesso à conta), registrando data/hora e motivo.
3. Validar após o rollback: `OPTIONS` 204, `GET` 405, `POST` sem Origin 403, `POST` com
   Origin → se a versão anterior não tiver o kill switch, **não** testar com pergunta real
   nem acionar a IA; priorizar manter bloqueio de origem/rede até a correção.
4. Não fazer rollback para uma versão que aceite POST sem Origin ou que chame o provedor
   sem aprovação; em caso de dúvida, manter o tráfego desativado/configuração bloqueada
   pelo responsável.

### Radar e automações

- Se o workflow do Radar causar efeito indesejado, desabilitar o workflow no GitHub ou
  remover o secret `RADAR_PR_TOKEN`; não fazer push direto em `main`. O coletor local pode
  ser reexecutado com `npm run radar:collect -- --dry-run` para diagnóstico.

## 6. Comunicação e registro

- Registrar no PR/issue a decisão formal, os commits publicados, a saída do `verify`, o
  resultado do smoke de privacidade e a janela de observação.
- Comunicar no site apenas o que for verdadeiro: modo local/protegido enquanto a IA externa
  estiver suspensa; nunca prometer análise externa, economia tributária ou disponibilidade
  de IA que não esteja ativa.
- Preservar a identidade do responsável: **Walison Leopoldino Ferreira** (nunca usar
  “Ferreira Sol” ou outro nome).

## 7. Critérios de aceite e veto da publicação

A publicação só é aceita se: `npm run verify` verde no commit publicado; nenhum segredo no
diff; Worker responde 503 a POST e 403 sem Origin; página pública sem endpoint e com
leitura local de XML sem consentimento/envio; Radar/calendário/ferramentas preservados;
SEO e preços intactos; nenhuma reativação de IA; rollback documentado e responsável ciente.

**Vetos automáticos:** qualquer segredo no diff; `verify` vermelho; `AI_PUBLIC_ENABLED`
diferente de `"false"`; `PUBLIC_IA_ENABLED=true` ou endpoint embutido; consentimento de
envio de XML de volta; remoção do kill switch/origem fail-closed; ausência de aprovação
formal registrada.