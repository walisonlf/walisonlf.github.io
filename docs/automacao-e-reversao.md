# Automação com pouca manutenção — WLF Soluções Fiscais

Objetivo (diretriz de Walison, 22/12/2026): **o site roda automático, sem
precisar de muita manutenção e sem custo**. Este documento é o mapa do que
roda sozinho, do que só pede o toque dele e de como desfazer qualquer
mudança. Horários de cron do GitHub Actions são em UTC; entre parênteses,
horário de Brasília (UTC-3).

## O que roda sozinho

| Automação | Quando | O que faz | Onde ver |
|---|---|---|---|
| Radar Tributário (`radar.yml`) | 4x/dia (00h, 06h, 12h, 18h) | Coleta fontes, classifica por regras e propõe por PR; **mescla sozinho somente se** `npm run verify` passar e a trava de qualidade (`radar/trava-publicacao.mjs`) aprovar todos os itens — fonte oficial ou externa rotulada permitida, filtro fiscal, análise externa só com revisão editorial, sem duplicado/superado, datas/fontes válidas. Qualquer falha mantém o PR aberto para revisão humana, sem publicar | Actions → Radar Tributário; PRs abertos |
| Saúde das fontes do Radar (`radar-health.yml`) | 2x/dia (05h23, 17h23) | Confere se as fontes respondem, sem coletar | Actions |
| Classificação IBS/CBS (`dados-classificacao.yml`) | Seg 02h47 | Reconfere a tabela oficial CST/cClassTrib; mudança vira PR | Actions / PRs |
| Crédito presumido (`dados-credito-presumido.yml`) | Seg 03h17 | Monitora cCredPres, somente leitura (dry-run) | Actions |
| NCM (`dados-ncm.yml`) | Dia 1º, 01h23 | Reconfere a tabela oficial de NCM; mudança vira PR | Actions / PRs |
| Fontes CFOP / NFS-e / SPED (`fontes-*.yml`) | Seg 02h37 | Monitoram as páginas oficiais, somente leitura | Actions |
| Anexo 07 CFOP (`inspecionar-cfop-anexo07.yml`) | Seg 04h41 | Inspeciona a fonte oficial SEFAZ-PB | Actions |
| Verificação de PR (`verify-pr.yml`) | Todo PR para `main` | Auditoria de dependências, tipos, testes das ferramentas, tabelas oficiais, build, Worker (dry-run), links internos, SEO técnico **e acessibilidade** (`scripts/check-acessibilidade.mjs`, encadeada no `check:seo`) | Check "Validar site antes da publicação" no PR |
| Publicação do site (`deploy.yml`) | Push na `main` | Repete tipos/testes/tabelas/build/links/SEO/acessibilidade e só então publica no GitHub Pages | Actions → Publicar site |
| Publicação do Worker (`deploy-worker.yml`) | Push na `main` que toca o Assistente | Publica o Worker do Assistente Fiscal na Cloudflare (plano gratuito) | Actions |
| Monitor público (`monitor-public.yml`) | Após cada deploy + seg 09h30 | Testa site e Assistente publicados e a API CNAE do IBGE | Actions |
| Dependabot (`.github/dependabot.yml`) | Seg (semanal) | Propõe atualizações de npm e GitHub Actions por PR agrupado, máx. 3 abertos, espera de 7 dias, sem salto major de Astro/TypeScript | PRs com label `dependencies` |
| Visitas (Cloudflare Web Analytics) | Contínuo | Contador gratuito de visitas; resumo diário preparado pelo Muse (~09h) | Painel Cloudflare / resumo do Muse |

Monitoramento reforçado do site no ar (a cada 6h, com issue de alerta que
abre em falha e fecha sozinha na recuperação) foi preparado em PR próprio
(`scripts/monitorar-site.mjs` + workflow `monitorar-site.yml`); o arquivo de
workflow precisa ser adicionado pela interface web do GitHub, porque o App
do Muse não tem permissão para gravar em `.github/workflows/`. Até lá, o
monitor público semanal + pós-deploy acima continua valendo.

## O que só precisa do toque de Walison

1. **Aprovar PRs** que mudam conteúdo fiscal, preços, textos ou dependências
   major. PR verde do Dependabot (minor/patch) pode ser mesclado com um
   clique; se o check ficar vermelho, não mesclar — o site segue como está.
2. **Aprovar o guia semanal** antes de publicar (fluxo abaixo).
3. **Segredos e contas** (nunca em chat, commit ou issue): segredos do
   Worker na Cloudflare, `RADAR_PR_TOKEN` opcional no GitHub, renovação do
   domínio e contas Google/Cloudflare/GitHub. Nenhuma automação nova deve
   pedir segredo sem necessidade comprovada.
4. **Alertas reais**: issue de monitoramento aberta ou workflow vermelho
   repetido. Falha isolada de fonte externa costuma se resolver na próxima
   execução agendada; o acervo publicado não é apagado por falha de coleta.

## Backup: o GitHub já é o backup

- Todo o conteúdo do site (páginas, guias, notícias do Radar, tabelas,
  imagens e configurações) vive versionado neste repositório. Cada merge na
  `main` é um ponto de restauração com data, autor e diff.
- O site publicado (`dist/`) é gerado do repositório a cada deploy; não há
  banco de dados nem conteúdo que exista só no servidor.
- Cópia extra opcional, gratuita: em qualquer computador,
  `git clone https://github.com/walisonlf/walisonlf.github.io.git` guarda o
  histórico completo. Repetir de tempos em tempos é suficiente.
- Segredos **não** estão no repositório (e nunca devem estar): eles vivem
  nas configurações da Cloudflare/GitHub e precisam ser recriados à mão se
  a conta for perdida — por isso o acesso às contas é o item crítico.

## Como desfazer (reversão simples)

1. **PR ainda aberto e errado:** fechar o PR sem mesclar. Nada muda no site.
2. **PR já mesclado e publicado:** abrir o PR no GitHub → botão **Revert**
   → criar o PR de reversão → aguardar o check verde → mesclar. O deploy
   republica o site sem aquela mudança em poucos minutos.
3. **Commit direto problemático:** `git revert <sha>` em branch nova, PR,
   check verde, merge. Nunca usar `push --force` na `main`.
4. **Deploy falhou:** o site continua na última versão boa publicada; basta
   corrigir a causa e rodar **Actions → Publicar site → Run workflow**
   (redeploy manual) ou mesclar a correção.
5. **Worker do Assistente:** mesma lógica — revert do PR que tocou o Worker
   republica a versão anterior pelo `deploy-worker.yml`.

Regra de ouro: **reverter por PR, nunca apagar histórico**. Assim o backup
continua íntegro e qualquer reversão também pode ser desfeita.

## Guia semanal: rascunho automático, publicação só com aprovação

1. O Muse prepara o **rascunho** do guia da semana (modelo e pauta em
   `ritmo-guia-semanal-2026-12-22.md`, na pasta de arquivos da consultoria),
   com fontes oficiais conferidas e vigente/futuro/pendente separados.
2. Walison lê e aprova, pede ajuste ou troca o tema. **Nenhuma afirmação
   fiscal nova é publicada sem esse "sim".**
3. Aprovado, o guia entra por branch → PR → check verde → merge → deploy
   automático, como qualquer mudança do site.
4. Reaproveitamento (post no LinkedIn respeitando link do site no máximo
   2x/semana, bloco da newsletter de sexta e versão institucional na página
   WLF) também nasce como rascunho para aprovação.

Não há rotina nova criada por este documento: o fluxo acima é o combinado;
agendar a preparação semanal é decisão separada de Walison.

## Regras que a automação nunca quebra

- Custo zero: nada de robô pago, API paga ou upgrade de plano sem decisão
  explícita de Walison.
- Nada de dado fiscal publicado sem verificação em fonte oficial; proposta
  nunca vira norma no texto.
- Preços, WhatsApp e atendimento 100% online não mudam por automação.
- Automação propõe (PR/issue/rascunho); quem publica afirmação nova é
  Walison, com check verde antes do merge.
