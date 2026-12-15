# Rascunhos editoriais

Os arquivos gerados nesta pasta são **rascunhos internos** e não são publicados pelo site.

- `npm run radar:resumo-semanal` gera o resumo da semana civil (segunda a domingo) a partir do acervo de notícias do Radar.
- `npm run radar:rascunho-editorial -- --tema="Split Payment" --dias=14` gera um rascunho editorial determinístico ou assistido por IA (quando `AI_API_KEY` estiver configurada), com fallback automático.
- Use `--dry-run` para ver o Markdown sem gravar.
- Para publicar qualquer conteúdo derivado, é obrigatório revisar as fontes oficiais, ajustar a data de revisão editorial, marcar `revisado: true` apenas quando a revisão humana tiver sido feita e não manter `status: "rascunho"`.

Os arquivos gerados são ignorados pelo git; apenas este README é versionado.
