# Monitoramento do site — script pronto, alerta de 6h ainda NÃO ativo

Estado em 22/12/2026:

- `scripts/monitorar-site.mjs` está pronto e testado: verifica no site
  publicado 9 páginas-chave (200 + marcador) e os links internos
  encontrados nelas, saindo com código 1 em falha.
- O alerta automático a cada 6 horas **não está ativo**. Ele só passa a
  existir quando o workflow abaixo for adicionado como
  `.github/workflows/monitorar-site.yml`. O App do Muse não tem a
  permissão `workflows` do GitHub (403 ao gravar `.github/workflows/*`),
  por isso esse arquivo precisa ser criado pela interface web do GitHub
  pelo dono do repositório (Walison), colando o YAML pronto abaixo.
- Enquanto isso, nada roda sozinho a cada 6 horas e nenhuma issue de
  alerta é aberta automaticamente. O script pode ser rodado manualmente
  com `node scripts/monitorar-site.mjs`.
- Depois de adicionado o workflow: em falha, ele abre ou atualiza uma
  issue de alerta e o job fica vermelho; em recuperação, comenta e fecha
  a issue. Custo zero (repositório público), sem segredo novo — usa apenas
  o token padrão do Actions.
- O teste `tests/monitoramento-video.test.ts` valida o conteúdo deste
  YAML documentado enquanto o workflow não existe; quando o arquivo real
  for adicionado, o mesmo teste passa a validar o workflow em si.

## YAML pronto para `.github/workflows/monitorar-site.yml`

```yaml
name: Monitorar site no ar e links internos

# Custo zero (repositório público): a cada 6 horas verifica o site publicado.
# Em falha, abre (ou atualiza) uma issue de alerta neste repositório e o job
# fica vermelho — o GitHub avisa o dono por e-mail/app e o Muse lê a issue.
# Em recuperação, comenta e fecha a issue automaticamente.
# Sem segredo novo: usa apenas o GITHUB_TOKEN padrão do Actions.

'on':
  schedule:
    - cron: '17 */6 * * *'
  workflow_dispatch:
  pull_request:
    branches: [main]
    paths:
      - '.github/workflows/monitorar-site.yml'
      - 'scripts/monitorar-site.mjs'
      - 'tests/monitoramento-video.test.ts'
  push:
    branches: [main]
    paths:
      - '.github/workflows/monitorar-site.yml'
      - 'scripts/monitorar-site.mjs'

permissions:
  contents: read
  issues: write

concurrency:
  group: monitorar-site-wlf
  cancel-in-progress: false

jobs:
  monitorar:
    name: Site no ar e links internos íntegros
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - name: Baixar código
        uses: actions/checkout@v7.0.1
        with:
          persist-credentials: false

      - name: Configurar Node.js
        uses: actions/setup-node@v7.2.0
        with:
          node-version: 24

      - name: Verificar site publicado e links internos
        id: checagem
        continue-on-error: true
        run: node scripts/monitorar-site.mjs --relatorio "$RUNNER_TEMP/relatorio-monitoramento.md"

      - name: Abrir ou atualizar issue de alerta
        if: steps.checagem.outcome == 'failure' && github.event_name != 'pull_request'
        env:
          GH_TOKEN: ${{ github.token }}
          TITULO: '🚨 Alerta: site WLF fora do ar ou com link quebrado'
        run: |
          gh label create monitoramento --color B60205 --description 'Alerta automático do site' 2>/dev/null || true
          numero=$(gh issue list --state open --label monitoramento --search "$TITULO in:title" --json number --jq '.[0].number // empty')
          corpo=$(cat "$RUNNER_TEMP/relatorio-monitoramento.md")
          corpo="$corpo

          Execução: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}
          Próxima checagem automática em até 6 horas. Esta issue fecha sozinha quando o site voltar ao normal."
          if [ -n "$numero" ]; then
            gh issue comment "$numero" --body "$corpo"
            echo "Issue de alerta atualizada: #$numero"
          else
            gh issue create --title "$TITULO" --label monitoramento --body "$corpo"
          fi

      - name: Fechar issue de alerta (site recuperado)
        if: steps.checagem.outcome == 'success' && github.event_name != 'pull_request'
        env:
          GH_TOKEN: ${{ github.token }}
          TITULO: '🚨 Alerta: site WLF fora do ar ou com link quebrado'
        run: |
          numero=$(gh issue list --state open --label monitoramento --search "$TITULO in:title" --json number --jq '.[0].number // empty')
          if [ -n "$numero" ]; then
            gh issue comment "$numero" --body "✅ Site recuperado: páginas-chave e links internos íntegros na checagem de $(date -u '+%Y-%m-%d %H:%M UTC'). Fechando o alerta."
            gh issue close "$numero"
            echo "Issue de alerta fechada: #$numero"
          else
            echo "Sem alerta aberto; nada a fechar."
          fi

      - name: Falhar o job se o site estiver com problema
        if: steps.checagem.outcome == 'failure'
        run: |
          echo "::error::Site publicado com problema — veja o relatório e a issue de alerta."
          exit 1
```
